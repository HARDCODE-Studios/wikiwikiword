/**
 * WikiWikiWord – feed: random articles, cards, like, share.
 */
(function () {
    'use strict';

    const WIKI_API = 'https://en.wikipedia.org/w/api.php';
    const WIKI_PAGE = 'https://en.wikipedia.org/wiki/';
    const GRNLIMIT = 25;  /* request extra so we can prefer pages with thumbnails */
    const CARDS_PER_PAGE = 10;

    function getProfile() { return window.WikiWikiWord ? window.WikiWikiWord.getProfile() : {}; }
    function saveProfile(p) { if (window.WikiWikiWord) window.WikiWikiWord.saveProfile(p); }

    function toggleLike(pageId, title) {
        var p = getProfile();
        var ids = p.likedPageIds || [];
        var titles = p.likedArticleTitles || {};
        var idx = ids.indexOf(pageId);
        if (idx === -1) {
            ids.push(pageId);
            if (title) titles[pageId] = title;
        } else {
            ids.splice(idx, 1);
            delete titles[pageId];
        }
        p.likedPageIds = ids;
        p.likedArticleTitles = titles;
        saveProfile(p);
    }

    function isLiked(pageId) {
        return (getProfile().likedPageIds || []).indexOf(pageId) !== -1;
    }

    function recordViewed(pageId) {
        var p = getProfile();
        var viewed = p.viewedPageIds || [];
        if (viewed.indexOf(pageId) === -1) {
            viewed.push(pageId);
            p.viewedPageIds = viewed;
            saveProfile(p);
        }
    }

    function recordShared(pageId) {
        var p = getProfile();
        var shared = p.sharedPageIds || [];
        if (shared.indexOf(pageId) === -1) {
            shared.push(pageId);
            p.sharedPageIds = shared;
            saveProfile(p);
        }
    }

    function shareArticle(title, url, pageId) {
        if (navigator.share) {
            navigator.share({ title: title, url: url }).then(function () { if (pageId) recordShared(pageId); }).catch(function () {});
            return;
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(function () {
                if (pageId) recordShared(pageId);
                if (window.WikiWikiWord && window.WikiWikiWord.showToast) window.WikiWikiWord.showToast('Link copied');
            }).catch(function () { window.open(url, '_blank'); });
            return;
        }
        window.open(url, '_blank');
        if (pageId) recordShared(pageId);
    }

    var sessionPillPalette = null;
    function getPillPalette() {
        if (sessionPillPalette) return sessionPillPalette;
        var base = ['#5c7cfa', '#51cf66', '#ff922b', '#ff6b6b', '#cc5de8', '#339af0', '#69db7c', '#ffd43b', '#ff8787', '#9775fa', '#20c997', '#f783ac'];
        sessionPillPalette = base.slice();
        for (var i = sessionPillPalette.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var t = sessionPillPalette[i]; sessionPillPalette[i] = sessionPillPalette[j]; sessionPillPalette[j] = t;
        }
        return sessionPillPalette;
    }
    function hashStr(s) {
        var h = 0;
        for (var i = 0; i < s.length; i++) h = ((h << 5) - h) + s.charCodeAt(i) | 0;
        return Math.abs(h);
    }
    function categoryToPillColor(categoryTitle) {
        var name = (categoryTitle || '').replace(/^Category:\s*/i, '').trim() || 'Other';
        var palette = getPillPalette();
        return palette[hashStr(name) % palette.length];
    }

    /** Return dark or light text hex so contrast is readable on the given background hex. */
    function pillTextColor(hexBg) {
        var hex = (hexBg || '').replace(/^#/, '');
        if (hex.length !== 6) return '#fff';
        var r = parseInt(hex.slice(0, 2), 16) / 255;
        var g = parseInt(hex.slice(2, 4), 16) / 255;
        var b = parseInt(hex.slice(4, 6), 16) / 255;
        var luminance = 0.299 * r + 0.587 * g + 0.114 * b;
        return luminance > 0.55 ? '#1a1d24' : '#fff';
    }

    var currentTopicCategory = null;
    var subFeedContinue = null;
    var mainFeedTopicIndex = 0;
    var mainFeedSearchOffset = 0;

    function fetchArticlesBySearch(searchQuery, cb, offset) {
        offset = offset || 0;
        if (!searchQuery || !String(searchQuery).trim()) { cb([]); return; }
        var url = WIKI_API + '?action=query&list=search&srsearch=' + encodeURIComponent(String(searchQuery).trim()) +
            '&srlimit=' + CARDS_PER_PAGE + '&sroffset=' + offset + '&srnamespace=0&format=json&origin=*';
        fetch(url).then(function (r) { return r.json(); }).then(function (data) {
            var results = (data && data.query && data.query.search) ? data.query.search : [];
            if (results.length === 0) { cb([]); return; }
            var pageids = results.map(function (r) { return r.pageid; }).join('|');
            var url2 = WIKI_API + '?action=query&pageids=' + pageids +
                '&prop=pageimages|extracts|categories&piprop=thumbnail&pithumbsize=400&exintro&explaintext&exsentences=10&cllimit=6&clshow=!hidden&format=json&origin=*';
            fetch(url2).then(function (r) { return r.json(); }).then(function (data2) {
                var pages = (data2 && data2.query && data2.query.pages) ? data2.query.pages : {};
                var list = results.map(function (r) { return pages[String(r.pageid)]; }).filter(Boolean);
                cb(list);
            }).catch(function () { cb([]); });
        }).catch(function () { cb([]); });
    }

    function fetchRandomArticles(cb) {
        var url = WIKI_API + '?action=query&generator=random&grnnamespace=0&grnlimit=' + GRNLIMIT +
            '&prop=pageimages|extracts|categories&piprop=thumbnail&pithumbsize=400&exintro&explaintext&exsentences=10&cllimit=6&clshow=!hidden&format=json&origin=*';
        fetch(url).then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.json();
        }).then(function (data) {
            var pages = (data && data.query && data.query.pages) ? data.query.pages : {};
            var list = Object.keys(pages).map(function (k) { return pages[k]; });
            /* Prefer pages that have a thumbnail so more cards show images */
            list.sort(function (a, b) {
                var aHas = (a.thumbnail && a.thumbnail.source) ? 1 : 0;
                var bHas = (b.thumbnail && b.thumbnail.source) ? 1 : 0;
                return bHas - aHas;
            });
            cb(list.slice(0, CARDS_PER_PAGE));
        }).catch(function (err) {
            if (typeof console !== 'undefined' && console.warn) console.warn('WikiWikiWord: could not load articles', err);
            cb([]);
        });
    }

    function fetchArticlesByCategory(categoryTitle, cb, continueToken) {
        var params = 'action=query&list=categorymembers&cmtitle=' + encodeURIComponent(categoryTitle) +
            '&cmlimit=' + CARDS_PER_PAGE + '&cmtype=page&cmnamespace=0&format=json&origin=*';
        if (continueToken) params += '&cmcontinue=' + encodeURIComponent(continueToken);
        fetch(WIKI_API + '?' + params).then(function (r) { return r.json(); }).then(function (data) {
            var members = (data && data.query && data.query.categorymembers) ? data.query.categorymembers : [];
            var nextContinue = (data && data.continue && data.continue.cmcontinue) ? data.continue.cmcontinue : null;
            if (members.length === 0) {
                cb([], nextContinue);
                return;
            }
            var pageids = members.map(function (m) { return m.pageid; }).join('|');
            var url2 = WIKI_API + '?action=query&pageids=' + pageids +
                '&prop=pageimages|extracts|categories&piprop=thumbnail&pithumbsize=400&exintro&explaintext&exsentences=10&cllimit=6&clshow=!hidden&format=json&origin=*';
            fetch(url2).then(function (r) { return r.json(); }).then(function (data2) {
                var pages = (data2 && data2.query && data2.query.pages) ? data2.query.pages : {};
                var list = members.map(function (m) { return pages[String(m.pageid)]; }).filter(Boolean);
                cb(list, nextContinue);
            }).catch(function () { cb([], nextContinue); });
        }).catch(function () { cb([]); });
    }

    function openSubFeed(categoryTitle, displayName) {
        currentTopicCategory = categoryTitle;
        subFeedContinue = null;
        var header = document.getElementById('sub-feed-header');
        var titleEl = document.getElementById('sub-feed-title');
        var container = document.getElementById('feed-cards');
        var loading = document.getElementById('feed-loading');
        var loadBtn = document.getElementById('feed-load-more');
        if (header) { header.style.display = 'flex'; header.setAttribute('aria-hidden', 'false'); }
        if (titleEl) titleEl.textContent = displayName;
        if (container) container.innerHTML = '';
        if (loading) loading.style.display = 'block';
        if (loadBtn) loadBtn.style.display = 'none';
        fetchArticlesByCategory(categoryTitle, function (list, nextContinue) {
            subFeedContinue = nextContinue;
            if (loading) loading.style.display = 'none';
            if (loadBtn) loadBtn.style.display = list.length >= CARDS_PER_PAGE && nextContinue ? 'block' : 'none';
            (list || []).forEach(function (page) { if (container) container.appendChild(buildCard(page)); });
        });
    }

    function backToMainFeed() {
        currentTopicCategory = null;
        subFeedContinue = null;
        var header = document.getElementById('sub-feed-header');
        var container = document.getElementById('feed-cards');
        var loadBtn = document.getElementById('feed-load-more');
        if (header) { header.style.display = 'none'; header.setAttribute('aria-hidden', 'true'); }
        if (container) container.innerHTML = '';
        if (loadBtn) loadBtn.style.display = 'block';
        loadMore();
    }

    function fetchLikedPages(cb) {
        var profile = getProfile();
        var ids = profile.likedPageIds || [];
        if (ids.length === 0) { cb([]); return; }
        var pageids = ids.slice(0, 50).join('|');
        var url = WIKI_API + '?action=query&pageids=' + pageids +
            '&prop=pageimages|extracts|categories&piprop=thumbnail&pithumbsize=400&exintro&explaintext&exsentences=10&cllimit=6&clshow=!hidden&format=json&origin=*';
        fetch(url).then(function (r) { return r.json(); }).then(function (data) {
            var pages = (data && data.query && data.query.pages) ? data.query.pages : {};
            var list = ids.map(function (id) { return pages[String(id)]; }).filter(Boolean);
            cb(list);
        }).catch(function () { cb([]); });
    }

    /** When the main request returns no extract (e.g. intro in template), try first N sentences from full page. */
    function fetchExtractFallback(pageid, cb) {
        var url = WIKI_API + '?action=query&pageids=' + pageid +
            '&prop=extracts&exintro=false&exsentences=8&explaintext&format=json&origin=*';
        fetch(url).then(function (r) { return r.json(); }).then(function (data) {
            var pages = (data && data.query && data.query.pages) ? data.query.pages : {};
            var page = pages[String(pageid)];
            var extract = (page && page.extract) ? page.extract.trim() : '';
            cb(extract);
        }).catch(function () { cb(''); });
    }

    function showLikedFeed() {
        var wrap = document.getElementById('liked-feed-wrap');
        var container = document.getElementById('feed-container');
        var cardsEl = document.getElementById('liked-feed-cards');
        var emptyEl = document.getElementById('liked-feed-empty');
        var backBtn = document.getElementById('liked-feed-back');
        if (!wrap || !container) return;
        wrap.style.display = 'block';
        wrap.setAttribute('aria-hidden', 'false');
        container.style.display = 'none';
        if (cardsEl) cardsEl.innerHTML = '';
        if (emptyEl) emptyEl.style.display = 'none';
        if (backBtn && !backBtn._likedBackWired) {
            backBtn._likedBackWired = true;
            backBtn.addEventListener('click', backFromLikedFeed);
        }
        fetchLikedPages(function (list) {
            if (!cardsEl) return;
            if (list.length === 0) {
                if (emptyEl) emptyEl.style.display = 'block';
                return;
            }
            list.forEach(function (page) { cardsEl.appendChild(buildCard(page)); });
        });
    }

    function backFromLikedFeed() {
        var wrap = document.getElementById('liked-feed-wrap');
        var container = document.getElementById('feed-container');
        if (wrap) { wrap.style.display = 'none'; wrap.setAttribute('aria-hidden', 'true'); }
        if (container) container.style.display = 'block';
    }

    function truncateExtract(text, maxSentences, maxChars) {
        if (!text || !text.trim()) return { short: '', full: text || '' };
        var full = text.trim();
        var sentences = full.match(/[^.!?]+[.!?]+/g) || [full];
        var short = sentences.slice(0, maxSentences).join(' ').trim();
        if (short.length > maxChars) short = short.slice(0, maxChars).replace(/\s+\S*$/, '') + '…';
        else if (sentences.length > maxSentences) short += ' …';
        return { short: short || full.slice(0, maxChars) + '…', full: full };
    }

    function buildCard(page) {
        var pageId = page.pageid;
        var title = page.title || 'Untitled';
        var fullExtract = (page.extract || '').trim();
        var extracted = fullExtract ? truncateExtract(fullExtract, 2, 220) : { short: '', full: '' };
        var thumb = page.thumbnail && page.thumbnail.source ? page.thumbnail.source : null;
        /* Thumbnail URL can be image or GIF; we use as-is so animated GIFs display correctly */
        var thumbUrl = thumb ? (thumb.indexOf('//') === 0 ? 'https:' + thumb : thumb) : null;
        var articleUrl = WIKI_PAGE + encodeURIComponent(title).replace(/%20/g, '_');
        var liked = isLiked(pageId);
        var categories = (page.categories || []).map(function (c) { return (c.title || '').replace(/^Category:\s*/i, '').trim(); }).filter(Boolean).slice(0, 5);

        var card = document.createElement('article');
        card.className = 'feed-card';
        card.setAttribute('data-page-id', pageId);

        var imgWrap = null;
        if (thumb) {
            imgWrap = document.createElement('div');
            imgWrap.className = 'feed-card-image-wrap';
            imgWrap.setAttribute('role', 'button');
            imgWrap.setAttribute('tabindex', '0');
            imgWrap.setAttribute('aria-label', 'View image');
            var img = document.createElement('img');
            img.src = thumbUrl;
            img.alt = '';
            img.loading = 'lazy';
            img.setAttribute('data-full-url', thumbUrl);
            img.onerror = function () {
                imgWrap.style.display = 'none';
            };
            imgWrap.appendChild(img);
        }

        var body = document.createElement('div');
        body.className = 'feed-card-body';
        var titleEl = document.createElement('h2');
        titleEl.className = 'feed-card-title';
        var a = document.createElement('a');
        a.href = articleUrl;
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = title;
        titleEl.appendChild(a);
        var extractWrap = document.createElement('div');
        extractWrap.className = 'feed-card-extract-wrap';
        var extractEl = document.createElement('p');
        extractEl.className = 'feed-card-extract';
        extractEl.textContent = fullExtract ? extracted.short : 'Loading summary…';
        extractEl.setAttribute('data-full', extracted.full);
        extractEl.setAttribute('data-short', extracted.short);
        extractWrap.appendChild(extractEl);
        var canExpand = extracted.full.length > (extracted.short.length + 20);
        var readMoreBtn = null;
        function addReadMoreIfNeeded() {
            var full = extractEl.getAttribute('data-full') || '';
            var short = extractEl.getAttribute('data-short') || '';
            if (full.length <= short.length + 20) return;
            if (readMoreBtn && extractWrap.contains(readMoreBtn)) return;
            readMoreBtn = document.createElement('button');
            readMoreBtn.type = 'button';
            readMoreBtn.className = 'feed-card-read-more';
            readMoreBtn.textContent = 'Read more';
            readMoreBtn.addEventListener('click', function (e) {
                e.preventDefault();
                var expanded = extractEl.getAttribute('data-expanded') === 'true';
                extractEl.setAttribute('data-expanded', !expanded);
                extractEl.textContent = expanded ? extractEl.getAttribute('data-short') : extractEl.getAttribute('data-full');
                readMoreBtn.textContent = expanded ? 'Read more' : 'Read less';
            });
            extractWrap.appendChild(readMoreBtn);
        }
        if (canExpand) addReadMoreIfNeeded();
        if (!fullExtract) {
            fetchExtractFallback(pageId, function (fallbackText) {
                if (fallbackText) {
                    extracted = truncateExtract(fallbackText, 2, 220);
                    extractEl.textContent = extracted.short;
                    extractEl.setAttribute('data-full', extracted.full);
                    extractEl.setAttribute('data-short', extracted.short);
                    addReadMoreIfNeeded();
                } else {
                    extractEl.textContent = 'Summary not available. Tap the title to read on Wikipedia.';
                }
            });
        }
        body.appendChild(titleEl);
        body.appendChild(extractWrap);
        if (categories.length) {
            var pillsWrap = document.createElement('div');
            pillsWrap.className = 'feed-card-pills';
            categories.forEach(function (catName) {
                var pill = document.createElement('button');
                pill.type = 'button';
                pill.className = 'feed-card-pill';
                pill.textContent = catName;
                pill.setAttribute('data-category', 'Category:' + catName);
                pill.setAttribute('aria-label', 'Open feed for topic: ' + catName);
                var bg = categoryToPillColor('Category:' + catName);
                pill.style.setProperty('--pill-color', bg);
                pill.style.setProperty('--pill-text', pillTextColor(bg));
                pill.addEventListener('click', function (e) {
                    e.preventDefault();
                    openSubFeed('Category:' + catName, catName);
                });
                pillsWrap.appendChild(pill);
            });
            body.appendChild(pillsWrap);
        }

        var actions = document.createElement('div');
        actions.className = 'feed-card-actions';
        var likeBtn = document.createElement('button');
        likeBtn.type = 'button';
        likeBtn.className = 'like-btn' + (liked ? ' liked' : '');
        likeBtn.setAttribute('aria-label', liked ? 'Unlike' : 'Like');
        likeBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="' + (liked ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
        var shareBtn = document.createElement('button');
        shareBtn.type = 'button';
        shareBtn.setAttribute('aria-label', 'Share');
        shareBtn.textContent = 'Share';
        actions.appendChild(likeBtn);
        actions.appendChild(shareBtn);
        body.appendChild(actions);
        if (imgWrap) card.appendChild(imgWrap);
        card.appendChild(body);

        likeBtn.addEventListener('click', function () {
            toggleLike(pageId, title);
            var nowLiked = isLiked(pageId);
            likeBtn.classList.toggle('liked', nowLiked);
            likeBtn.setAttribute('aria-label', nowLiked ? 'Unlike' : 'Like');
            var svg = likeBtn.querySelector('svg');
            if (svg) svg.setAttribute('fill', nowLiked ? 'currentColor' : 'none');
        });
        shareBtn.addEventListener('click', function () { shareArticle(title, articleUrl, pageId); });

        recordViewed(pageId);

        if (imgWrap) {
            imgWrap.addEventListener('click', function () {
                var imgEl = imgWrap.querySelector('img');
                if (imgEl && thumbUrl && window.WikiWikiWord && window.WikiWikiWord.lightboxOpen) {
                    window.WikiWikiWord.lightboxOpen(thumbUrl);
                }
            });
            imgWrap.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    var imgEl = imgWrap.querySelector('img');
                    if (imgEl && thumbUrl && window.WikiWikiWord && window.WikiWikiWord.lightboxOpen) window.WikiWikiWord.lightboxOpen(thumbUrl);
                }
            });
        }

        return card;
    }

    function loadMore() {
        var container = document.getElementById('feed-cards');
        var loading = document.getElementById('feed-loading');
        var loadBtn = document.getElementById('feed-load-more');
        if (!container) return;
        if (currentTopicCategory) {
            loading.style.display = 'block';
            if (loadBtn) loadBtn.style.display = 'none';
            fetchArticlesByCategory(currentTopicCategory, function (list, nextContinue) {
                subFeedContinue = nextContinue;
                loading.style.display = 'none';
                if (loadBtn) loadBtn.style.display = nextContinue ? 'block' : 'none';
                (list || []).forEach(function (page) { container.appendChild(buildCard(page)); });
            }, subFeedContinue);
            return;
        }
        loading.style.display = 'block';
        if (loadBtn) loadBtn.style.display = 'none';
        var emptyEl = document.getElementById('feed-empty');
        if (emptyEl) emptyEl.style.display = 'none';

        var profile = getProfile();
        var topics = [].concat(profile.topics || [], profile.customTopics || []).filter(Boolean);
        var useTopic = topics.length > 0 ? topics[mainFeedTopicIndex % topics.length] : null;
        if (useTopic) {
            mainFeedTopicIndex += 1;
            mainFeedSearchOffset += CARDS_PER_PAGE;
        } else {
            mainFeedSearchOffset = 0;
        }

        function onMainFeedResult(list) {
            if (list.length === 0 && useTopic && topics.length > 0) {
                fetchRandomArticles(function (fallbackList) {
                    finishMainFeedLoad(fallbackList);
                });
                return;
            }
            finishMainFeedLoad(list || []);
        }

        function finishMainFeedLoad(list) {
            loading.style.display = 'none';
            if (loadBtn) {
                loadBtn.style.display = 'block';
                loadBtn.textContent = list.length === 0 && container.children.length === 0 ? 'Try again' : 'Load more';
            }
            list.forEach(function (page) { container.appendChild(buildCard(page)); });
            if (emptyEl && container.children.length === 0) emptyEl.style.display = 'block';
        }

        if (useTopic) {
            var offset = mainFeedSearchOffset - CARDS_PER_PAGE;
            fetchArticlesBySearch(useTopic, onMainFeedResult, offset < 0 ? 0 : offset);
        } else {
            fetchRandomArticles(function (list) {
                finishMainFeedLoad(list || []);
            });
        }
    }

    function feedInit() {
        var container = document.getElementById('feed-cards');
        var loadBtn = document.getElementById('feed-load-more');
        var backBtn = document.getElementById('sub-feed-back');
        var emptyEl = document.getElementById('feed-empty');
        if (!container) return;
        currentTopicCategory = null;
        subFeedContinue = null;
        mainFeedSearchOffset = 0;
        var header = document.getElementById('sub-feed-header');
        if (header) { header.style.display = 'none'; header.setAttribute('aria-hidden', 'true'); }
        container.innerHTML = '';
        if (emptyEl) emptyEl.style.display = 'none';
        if (loadBtn) loadBtn.textContent = 'Load more';
        loadMore();
        if (loadBtn) loadBtn.addEventListener('click', loadMore);
        if (backBtn) backBtn.addEventListener('click', backToMainFeed);
    }

    window.WikiWikiWord = window.WikiWikiWord || {};
    window.WikiWikiWord.feedInit = feedInit;
    window.WikiWikiWord.showLikedFeed = showLikedFeed;
    window.WikiWikiWord.backFromLikedFeed = backFromLikedFeed;
    window.WikiWikiWord.showToast = function (msg) {
        var t = document.createElement('div');
        t.className = 'toast';
        t.textContent = msg;
        t.style.cssText = 'position:fixed;bottom:1rem;left:50%;transform:translateX(-50%);background:var(--card-bg);border:1px solid var(--border);padding:0.5rem 1rem;border-radius:8px;z-index:1002;font-size:0.9rem;';
        document.body.appendChild(t);
        setTimeout(function () { t.remove(); }, 2000);
    };
})();
