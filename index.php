<?php
/**
 * WikiWikiWord PWA – single entry point.
 * Serves HTML shell; theme from cookie for FOUC prevention.
 */
$theme = 'dark';
if (!empty($_COOKIE['wikiwikiword_theme']) && $_COOKIE['wikiwikiword_theme'] === 'light') {
    $theme = 'light';
}
$themeClass = $theme === 'light' ? 'theme-light' : 'theme-dark';
$baseUrl = (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] === 'on' ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? '');
$basePath = rtrim(dirname($_SERVER['REQUEST_URI'] ?? '/'), '/') . '/';
/* Absolute URL so crawlers always get the image (no path/build issues). Use your production domain. */
$ogImageUrl = 'images/WikiWikiWord.png';
?>
<!DOCTYPE html>
<html lang="en" class="<?php echo htmlspecialchars($themeClass); ?>">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#1a1d24" id="meta-theme-color">
    <title>WikiWikiWord – Replace doomscrolling with random Wikipedia</title>
    <meta name="description" content="Replace doomscrolling with random Wikipedia articles. Learn something new – installable PWA, works offline, no account needed.">
    <meta name="application-name" content="WikiWikiWord">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <meta property="og:type" content="website">
    <meta property="og:title" content="WikiWikiWord – Replace doomscrolling with random Wikipedia">
    <meta property="og:description" content="Replace doomscrolling with random Wikipedia. Learn something new – installable PWA, no account needed.">
    <meta property="og:url" content="<?php echo htmlspecialchars((isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] === 'on' ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? '') . ($_SERVER['REQUEST_URI'] ?? '/')); ?>">
    <meta property="og:image" content="<?php echo htmlspecialchars($ogImageUrl); ?>">
    <meta property="og:image:secure_url" content="<?php echo htmlspecialchars($ogImageUrl); ?>">
    <meta property="og:image:type" content="image/png">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="WikiWikiWord – Replace doomscrolling with random Wikipedia">
    <meta name="twitter:description" content="Replace doomscrolling with random Wikipedia. Learn something new – installable PWA, no account needed.">
    <meta name="twitter:image" content="<?php echo htmlspecialchars($ogImageUrl); ?>">
    <link rel="manifest" href="manifest.json">
    <link rel="icon" type="image/png" href="images/WikiWikiWord.png">
    <link rel="apple-touch-icon" href="images/WikiWikiWord.png">
    <link rel="stylesheet" href="css/app.css">
</head>
<body>
    <div id="app">
        <!-- Onboarding view -->
        <section id="onboarding-view" class="view" aria-hidden="true">
            <div class="onboarding-inner">
                <header class="onboarding-header">
                    <img src="images/WikiWikiWord.png" alt="" class="onboarding-logo" width="120" height="120">
                    <h1>WikiWikiWord</h1>
                    <p class="tagline">Replace doomscrolling with random Wikipedia. Pick topics you like, then explore.</p>
                </header>
                <div id="content-warning" class="content-warning" style="display: none;">
                    <p>Content and images come from random Wikipedia articles and may include sensitive or NSFW material. Continue only if you're an adult.</p>
                    <div class="content-warning-actions">
                        <button type="button" id="content-warning-accept" class="btn btn-primary">I understand</button>
                    </div>
                </div>
                <button type="button" id="onboarding-close" class="onboarding-close" aria-label="Back to feed" style="display: none;">← Back to feed</button>
                <div id="onboarding-form" class="onboarding-form">
                    <h2>Pick some categories to get started (optional)</h2>
                    <div id="preset-topics" class="topic-chips"></div>
                    <div class="add-your-own">
                        <label for="custom-topic-input">Or add your own</label>
                        <div class="custom-topic-row">
                            <input type="text" id="custom-topic-input" placeholder="Search topics..." autocomplete="off">
                            <ul id="custom-topic-suggestions" class="suggestions" aria-hidden="true"></ul>
                        </div>
                        <div id="custom-topics-list" class="custom-topics-list"></div>
                    </div>
                    <div class="onboarding-actions">
                        <button type="button" id="btn-start-reading" class="btn btn-primary">Start reading</button>
                        <button type="button" id="btn-skip" class="btn btn-secondary">Skip</button>
                    </div>
                    <p class="onboarding-privacy">No user data is saved on any server. Topics, likes, and preferences are stored only on your device.</p>
                    <button type="button" id="btn-reset-profile" class="btn btn-secondary btn-reset-profile">Reset profile / algorithm</button>
                </div>
            </div>
        </section>

        <!-- Feed view -->
        <section id="feed-view" class="view" aria-hidden="true">
            <aside id="sidebar" class="sidebar">
                <div class="sidebar-header">
                    <img src="images/WikiWikiWord.png" alt="" class="sidebar-logo-img">
                    <button type="button" id="sidebar-close" class="sidebar-close" aria-label="Close menu">&times;</button>
                </div>
                <nav class="sidebar-nav">
                    <button type="button" class="sidebar-item" data-panel="profiles" aria-label="Edit topics">
                        <span class="sidebar-icon" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></span>
                        <span>Profiles</span>
                    </button>
                    <button type="button" class="sidebar-item" data-panel="liked" aria-label="Find liked articles">
                        <span class="sidebar-icon" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg></span>
                        <span>Liked</span>
                    </button>
                    <button type="button" class="sidebar-item" data-panel="stats" aria-label="Your stats">
                        <span class="sidebar-icon" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg></span>
                        <span>Stats</span>
                    </button>
                    <button type="button" class="sidebar-item" data-panel="settings" aria-label="Settings">
                        <span class="sidebar-icon" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></span>
                        <span>Settings</span>
                    </button>
                </nav>
            </aside>
            <button type="button" id="sidebar-toggle" class="sidebar-toggle" aria-label="Open menu">&#9776;</button>
            <main id="feed-main" class="feed-main" tabindex="-1">
                <div id="sidebar-panel-wrap" class="sidebar-panel-wrap">
                    <div class="sidebar-panel-backdrop" id="sidebar-panel-backdrop" aria-hidden="true"></div>
                    <div id="sidebar-panel" class="sidebar-panel closed">
                        <div id="panel-content"></div>
                    </div>
                </div>
                <div class="feed-container" id="feed-container">
                    <div id="sub-feed-header" class="sub-feed-header" style="display: none;" aria-hidden="true">
                        <button type="button" id="sub-feed-back" class="sub-feed-back">← Back</button>
                        <span id="sub-feed-title" class="sub-feed-title"></span>
                    </div>
                    <div id="feed-cards" class="feed-cards"></div>
                    <p id="feed-empty" class="feed-empty" style="display: none;">No articles loaded. Tap the button below to try again.</p>
                    <div id="feed-loading" class="feed-loading" style="display: none;">Loading...</div>
                    <button type="button" id="feed-load-more" class="btn btn-secondary load-more">Load more</button>
                </div>
                <div class="liked-feed-wrap" id="liked-feed-wrap" style="display: none;" aria-hidden="true">
                    <div class="liked-feed-header">
                        <button type="button" id="liked-feed-back" class="sub-feed-back">← Back to feed</button>
                        <span class="sub-feed-title">Liked articles</span>
                    </div>
                    <div id="liked-feed-cards" class="feed-cards"></div>
                    <p id="liked-feed-empty" class="liked-feed-empty" style="display: none;">No liked articles yet. Like articles from the feed to see them here.</p>
                </div>
            </main>
            <nav id="bottom-nav" class="bottom-nav" aria-label="Main navigation">
                <button type="button" class="sidebar-item bottom-nav-item" data-panel="profiles" aria-label="Edit topics">
                    <span class="sidebar-icon"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></span>
                    <span>Profiles</span>
                </button>
                <button type="button" class="sidebar-item bottom-nav-item" data-panel="liked" aria-label="Find liked articles">
                    <span class="sidebar-icon"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg></span>
                    <span>Liked</span>
                </button>
                <button type="button" class="sidebar-item bottom-nav-item" data-panel="stats" aria-label="Your stats">
                    <span class="sidebar-icon"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg></span>
                    <span>Stats</span>
                </button>
                <button type="button" class="sidebar-item bottom-nav-item" data-panel="settings" aria-label="Settings">
                    <span class="sidebar-icon"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></span>
                    <span>Settings</span>
                </button>
            </nav>
        </section>
    </div>

    <!-- Lightbox -->
    <div id="lightbox" class="lightbox" role="dialog" aria-modal="true" aria-label="Image preview" hidden>
        <button type="button" id="lightbox-close" class="lightbox-close" aria-label="Close">&times;</button>
        <div class="lightbox-backdrop"></div>
        <div class="lightbox-content">
            <div class="lightbox-viewport" id="lightbox-viewport">
                <div class="lightbox-image-wrap" id="lightbox-image-wrap">
                    <img id="lightbox-img" src="" alt="">
                </div>
            </div>
        </div>
    </div>

    <script src="https://cdnjs.cloudflare.com/ajax/libs/jquery/3.7.1/jquery.min.js"></script>
    <script src="js/app.js"></script>
    <script src="js/onboarding.js"></script>
    <script src="js/feed.js"></script>
    <script src="js/lightbox.js"></script>
</body>
</html>
