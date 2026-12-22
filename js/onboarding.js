/**
 * WikiWikiWord – onboarding: preset topics, custom search, save profile.
 */
(function () {
    'use strict';

    const WIKI_API = 'https://en.wikipedia.org/w/api.php';
    const PRESET_TOPICS = ['Nature', 'Science', 'Animals', 'History', 'Art', 'Technology', 'Music', 'Geography', 'Mathematics', 'Sports', 'Literature', 'Philosophy'];

    var searchTimeout = null;

    function getProfile() { return window.WikiWikiWord ? window.WikiWikiWord.getProfile() : {}; }
    function saveProfile(p) { if (window.WikiWikiWord) window.WikiWikiWord.saveProfile(p); }
    function showView(id, focusSel) { if (window.WikiWikiWord) window.WikiWikiWord.showView(id, focusSel); }

    function renderPresetTopics(selected) {
        var container = document.getElementById('preset-topics');
        if (!container) return;
        container.innerHTML = '';
        PRESET_TOPICS.forEach(function (topic) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'topic-chip' + (selected.indexOf(topic) !== -1 ? ' selected' : '');
            btn.textContent = topic;
            btn.setAttribute('data-topic', topic);
            container.appendChild(btn);
        });
    }

    function fetchSuggestions(query, cb) {
        if (!query.trim()) { cb([]); return; }
        var url = WIKI_API + '?action=opensearch&search=' + encodeURIComponent(query) + '&limit=8&format=json&origin=*';
        fetch(url).then(function (r) { return r.json(); }).then(function (arr) {
            // opensearch returns [ term, titles[], descriptions[], urls[] ]
            var titles = (arr && arr[1]) ? arr[1] : [];
            cb(titles.filter(function (t) { return t && t.trim(); }));
        }).catch(function () { cb([]); });
    }

    function showSuggestions(list) {
        var ul = document.getElementById('custom-topic-suggestions');
        if (!ul) return;
        ul.innerHTML = '';
        ul.setAttribute('aria-hidden', list.length ? 'false' : 'true');
        list.forEach(function (title) {
            var li = document.createElement('li');
            li.textContent = title;
            li.setAttribute('data-title', title);
            ul.appendChild(li);
        });
    }

    function addCustomTopic(title) {
        var profile = getProfile();
        var custom = profile.customTopics || [];
        if (custom.indexOf(title) !== -1) return;
        custom.push(title);
        profile.customTopics = custom;
        saveProfile(profile);
        renderCustomTopicsList(profile.customTopics);
    }

    function removeCustomTopic(title) {
        var profile = getProfile();
        profile.customTopics = (profile.customTopics || []).filter(function (t) { return t !== title; });
        saveProfile(profile);
        renderCustomTopicsList(profile.customTopics || []);
    }

    function renderCustomTopicsList(customTopics) {
        var container = document.getElementById('custom-topics-list');
        if (!container) return;
        container.innerHTML = '';
        (customTopics || []).forEach(function (title) {
            var chip = document.createElement('span');
            chip.className = 'topic-chip selected';
            chip.textContent = title;
            var rm = document.createElement('button');
            rm.type = 'button';
            rm.className = 'remove';
            rm.textContent = '×';
            rm.setAttribute('aria-label', 'Remove ' + title);
            chip.appendChild(rm);
            rm.addEventListener('click', function (e) { e.preventDefault(); removeCustomTopic(title); });
            container.appendChild(chip);
        });
    }

    function completeOnboarding(reloadFeed) {
        var profile = getProfile();
        profile.completedOnboarding = true;
        if (!profile.firstVisitAt) profile.firstVisitAt = Date.now();
        saveProfile(profile);
        showView('feed-view', '#feed-main');
        if (reloadFeed !== false && window.WikiWikiWord && window.WikiWikiWord.feedInit) window.WikiWikiWord.feedInit();
    }

    function goBackToFeed() {
        showView('feed-view', '#feed-main');
    }

    function init(options) {
        options = options || {};
        var profile = getProfile();
        var selected = profile.topics || [];
        renderPresetTopics(selected);
        renderCustomTopicsList(profile.customTopics || []);

        $('#preset-topics').off('click', '.topic-chip').on('click', '.topic-chip', function () {
            var topic = $(this).data('topic');
            if (!topic) return;
            var p = getProfile();
            var topics = p.topics || [];
            var idx = topics.indexOf(topic);
            if (idx === -1) topics.push(topic); else topics.splice(idx, 1);
            p.topics = topics;
            saveProfile(p);
            $(this).toggleClass('selected', topics.indexOf(topic) !== -1);
        });

        var $input = $('#custom-topic-input');
        var $suggestions = $('#custom-topic-suggestions');
        $input.off('input').on('input', function () {
            clearTimeout(searchTimeout);
            var q = $(this).val().trim();
            searchTimeout = setTimeout(function () {
                fetchSuggestions(q, showSuggestions);
            }, 250);
        });
        $input.off('blur').on('blur', function () {
            setTimeout(function () { showSuggestions([]); }, 150);
        });
        $suggestions.off('click', 'li').on('click', 'li', function () {
            var title = $(this).data('title');
            if (title) addCustomTopic(title);
            $input.val('');
            showSuggestions([]);
        });

        $('#btn-start-reading').off('click').on('click', function () {
            completeOnboarding(!options.editMode);
        });
        $('#btn-skip').off('click').on('click', function () {
            if (options.editMode) {
                goBackToFeed();
                return;
            }
            var p = getProfile();
            p.topics = p.topics || [];
            p.customTopics = p.customTopics || [];
            completeOnboarding(true);
        });

        var closeBtn = document.getElementById('onboarding-close');
        if (closeBtn) {
            closeBtn.style.display = options.editMode ? 'block' : 'none';
            closeBtn.onclick = function () { goBackToFeed(); };
        }

        if (options.editMode) {
            document.querySelector('.onboarding-header h1').textContent = 'Edit your topics';
            document.getElementById('btn-start-reading').textContent = 'Save and go to feed';
        }
    }

    window.WikiWikiWord = window.WikiWikiWord || {};
    window.WikiWikiWord.onboardingInit = init;
})();
