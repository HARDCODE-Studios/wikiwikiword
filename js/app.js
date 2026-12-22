/**
 * WikiWikiWord – app bootstrap, view switching, profile, theme.
 */
(function () {
    'use strict';

    const PROFILE_KEY = 'wikiwikiword_profile';
    const THEME_COOKIE = 'wikiwikiword_theme';
    const COOKIE_DAYS = 365;

    const defaultProfile = {
        completedOnboarding: false,
        topics: [],
        customTopics: [],
        theme: 'dark',
        likedPageIds: [],
        likedArticleTitles: {},
        viewedPageIds: [],
        sharedPageIds: [],
        contentWarningAccepted: false,
        firstVisitAt: null
    };

    function getProfile() {
        try {
            const raw = localStorage.getItem(PROFILE_KEY);
            if (!raw) return Object.assign({}, defaultProfile);
            const p = JSON.parse(raw);
            return {
                ...defaultProfile,
                ...p,
                topics: Array.isArray(p.topics) ? p.topics : [],
                customTopics: Array.isArray(p.customTopics) ? p.customTopics : [],
                likedPageIds: Array.isArray(p.likedPageIds) ? p.likedPageIds : [],
                likedArticleTitles: p.likedArticleTitles && typeof p.likedArticleTitles === 'object' ? p.likedArticleTitles : {},
                viewedPageIds: Array.isArray(p.viewedPageIds) ? p.viewedPageIds : [],
                sharedPageIds: Array.isArray(p.sharedPageIds) ? p.sharedPageIds : []
            };
        } catch (e) {
            return Object.assign({}, defaultProfile);
        }
    }

    function saveProfile(profile) {
        localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    }

    function escapeHtml(str) {
        var div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    function setThemeCookie(theme) {
        document.cookie = THEME_COOKIE + '=' + encodeURIComponent(theme) + '; path=/; max-age=' + (COOKIE_DAYS * 86400) + '; SameSite=Lax';
    }

    function applyTheme(theme) {
        const root = document.documentElement;
        root.classList.remove('theme-light', 'theme-dark');
        root.classList.add(theme === 'light' ? 'theme-light' : 'theme-dark');
        const meta = document.getElementById('meta-theme-color');
        if (meta) meta.setAttribute('content', theme === 'light' ? '#f0f2f5' : '#1a1d24');
        setThemeCookie(theme);
    }

    function showView(viewId, focusSelector) {
        const view = document.getElementById(viewId);
        if (view) {
            view.classList.add('active');
            view.setAttribute('aria-hidden', 'false');
        }
        if (view && focusSelector) {
            var el = typeof focusSelector === 'string' ? view.querySelector(focusSelector) : focusSelector;
            if (el && el.focus) el.focus();
        }
        document.querySelectorAll('.view').forEach(function (v) {
            if (v.id !== viewId) {
                v.classList.remove('active');
                v.setAttribute('aria-hidden', 'true');
            }
        });
    }

    function init() {
        const profile = getProfile();
        applyTheme(profile.theme || 'dark');

        if (profile.completedOnboarding) {
            if (!profile.firstVisitAt) {
                profile.firstVisitAt = Date.now();
                saveProfile(profile);
            }
            showView('feed-view', '#feed-main');
            if (window.WikiWikiWord && window.WikiWikiWord.feedInit) window.WikiWikiWord.feedInit();
        } else {
            showView('onboarding-view', '#content-warning-accept, #btn-start-reading, .onboarding-form');
            if (!profile.contentWarningAccepted) {
                document.getElementById('content-warning').style.display = 'block';
                document.getElementById('onboarding-form').style.display = 'none';
            } else {
                document.getElementById('content-warning').style.display = 'none';
                document.getElementById('onboarding-form').style.display = 'block';
            }
            if (window.WikiWikiWord && window.WikiWikiWord.onboardingInit) window.WikiWikiWord.onboardingInit();
        }
    }

    function registerSw() {
        if (!('serviceWorker' in navigator)) return;
        navigator.serviceWorker.register('sw.js').catch(function () {});
    }

    var deferredInstallPrompt = null;
    function setupInstallPrompt() {
        window.addEventListener('beforeinstallprompt', function (e) {
            e.preventDefault();
            deferredInstallPrompt = e;
        });
    }

    // Sidebar panel (Settings / Profiles / Stats)
    function openSidebarPanel(panelId) {
        const panel = document.getElementById('sidebar-panel');
        const wrap = document.getElementById('sidebar-panel-wrap');
        const content = document.getElementById('panel-content');
        if (!panel || !content) return;

        if (panel.classList.contains('open') && panel.getAttribute('data-current-panel') === panelId) {
            closeSidebarPanel();
            return;
        }

        if (panelId === 'settings') {
            content.innerHTML = '<h3>Settings</h3><p class="panel-label">Theme</p><div class="settings-theme"><button type="button" data-theme="light">Light</button><button type="button" data-theme="dark">Dark</button></div><p class="panel-label" style="margin-top:1rem;">Install app</p><button type="button" id="install-pwa-btn-panel" class="btn btn-secondary" style="display:none;">Install app</button><p class="panel-credit"><a href="https://www.hardcode-studios.com" target="_blank" rel="noopener">Made by Hardcode Studios</a></p>';
            var profile = getProfile();
            var currentTheme = profile.theme || 'dark';
            content.querySelectorAll('[data-theme]').forEach(function (btn) {
                btn.classList.toggle('active', btn.getAttribute('data-theme') === currentTheme);
            });
            var installPanelBtn = document.getElementById('install-pwa-btn-panel');
            if (installPanelBtn && deferredInstallPrompt) {
                installPanelBtn.style.display = 'block';
                installPanelBtn.onclick = function () {
                    if (!deferredInstallPrompt) return;
                    deferredInstallPrompt.prompt();
                    deferredInstallPrompt.userChoice.then(function (r) {
                        if (r.outcome === 'accepted') installPanelBtn.style.display = 'none';
                        deferredInstallPrompt = null;
                    });
                };
            }
        } else if (panelId === 'liked') {
            if (window.WikiWikiWord && window.WikiWikiWord.showLikedFeed) window.WikiWikiWord.showLikedFeed();
            return;
        } else if (panelId === 'stats') {
            var profile = getProfile();
            var viewed = (profile.viewedPageIds || []).length;
            var liked = (profile.likedPageIds || []).length;
            var shared = (profile.sharedPageIds || []).length;
            var firstVisit = profile.firstVisitAt ? new Date(profile.firstVisitAt) : null;
            var daysUsed = firstVisit ? Math.max(1, Math.floor((Date.now() - firstVisit) / 86400000)) : 1;
            content.innerHTML =
                '<h3>Stats</h3>' +
                '<div class="stats-grid">' +
                '<div class="stat-item"><span class="stat-value">' + viewed + '</span><span class="stat-label">Articles viewed</span></div>' +
                '<div class="stat-item"><span class="stat-value">' + liked + '</span><span class="stat-label">Articles liked</span></div>' +
                '<div class="stat-item"><span class="stat-value">' + shared + '</span><span class="stat-label">Articles shared</span></div>' +
                '<div class="stat-item"><span class="stat-value">' + daysUsed + '</span><span class="stat-label">Days exploring</span></div>' +
                '</div>';
        } else if (panelId === 'profiles') {
            showView('onboarding-view', '#btn-start-reading');
            closeSidebarPanel();
            if (document.getElementById('sidebar')) document.getElementById('sidebar').classList.remove('open');
            if (window.WikiWikiWord && window.WikiWikiWord.onboardingInit) window.WikiWikiWord.onboardingInit({ editMode: true });
            return;
        }
        panel.setAttribute('data-current-panel', panelId);
        panel.classList.add('open');
        if (wrap) wrap.classList.add('open');
    }

    function closeSidebarPanel() {
        var panel = document.getElementById('sidebar-panel');
        var wrap = document.getElementById('sidebar-panel-wrap');
        if (panel) { panel.classList.remove('open'); panel.removeAttribute('data-current-panel'); }
        if (wrap) wrap.classList.remove('open');
    }

    $(function () {
        registerSw();
        setupInstallPrompt();
        init();

        $(document).on('click', '#sidebar-panel-backdrop', closeSidebarPanel);

        $('.sidebar-item[data-panel]').on('click', function () {
            var panelId = $(this).data('panel');
            openSidebarPanel(panelId);
        });

        $('#sidebar-toggle').on('click', function () {
            document.getElementById('sidebar').classList.toggle('open');
        });

        $('#sidebar-close').on('click', function () {
            document.getElementById('sidebar').classList.remove('open');
        });

        $('#content-warning-accept').on('click', function () {
            var p = getProfile();
            p.contentWarningAccepted = true;
            saveProfile(p);
            document.getElementById('content-warning').style.display = 'none';
            document.getElementById('onboarding-form').style.display = 'block';
        });

        $('#btn-reset-profile').on('click', function () {
            localStorage.removeItem(PROFILE_KEY);
            showView('onboarding-view');
            document.getElementById('content-warning').style.display = 'block';
            document.getElementById('onboarding-form').style.display = 'none';
            if (window.WikiWikiWord && window.WikiWikiWord.onboardingInit) window.WikiWikiWord.onboardingInit();
        });

        $(document).on('click', '#panel-content [data-theme]', function (e) {
            e.stopPropagation();
            var t = $(this).attr('data-theme');
            if (!t) return;
            var p = getProfile();
            p.theme = t;
            saveProfile(p);
            applyTheme(t);
            $('#panel-content [data-theme]').removeClass('active').filter('[data-theme="' + t + '"]').addClass('active');
        });
    });

    window.WikiWikiWord = window.WikiWikiWord || {};
    window.WikiWikiWord.getProfile = getProfile;
    window.WikiWikiWord.saveProfile = saveProfile;
    window.WikiWikiWord.showView = showView;
    window.WikiWikiWord.applyTheme = applyTheme;
})();
