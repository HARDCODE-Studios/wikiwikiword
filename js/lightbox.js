/**
 * WikiWikiWord – lightbox: fullscreen, zoom (wheel), pan (drag). Close on backdrop/Escape/button.
 */
(function () {
    'use strict';

    var lb = document.getElementById('lightbox');
    var viewport = document.getElementById('lightbox-viewport');
    var wrap = document.getElementById('lightbox-image-wrap');
    var lbImg = document.getElementById('lightbox-img');
    var lbClose = document.getElementById('lightbox-close');
    var backdrop = lb && lb.querySelector('.lightbox-backdrop');

    var scale = 1;
    var translateX = 0;
    var translateY = 0;
    var isDragging = false;
    var startX, startY, startTx, startTy;
    var minScale = 0.5;
    var maxScale = 5;
    var zoomStep = 0.15;
    var previousActiveElement = null;

    function applyTransform() {
        if (!wrap) return;
        wrap.style.transform = 'translate(' + translateX + 'px, ' + translateY + 'px) scale(' + scale + ')';
    }

    function resetZoomPan() {
        scale = 1;
        translateX = 0;
        translateY = 0;
        applyTransform();
    }

    function open(src) {
        if (!lb || !lbImg) return;
        previousActiveElement = document.activeElement && document.body.contains(document.activeElement) ? document.activeElement : null;
        lbImg.src = src;
        lbImg.alt = 'Enlarged image';
        lb.hidden = false;
        lb.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        resetZoomPan();
        if (viewport) viewport.style.cursor = 'default';
        lbClose.focus();

        if (lb.requestFullscreen) {
            lb.requestFullscreen().catch(function () {});
        }
    }

    function close() {
        if (!lb) return;
        if (document.fullscreenElement === lb && document.exitFullscreen) {
            document.exitFullscreen().catch(function () {});
        }
        if (previousActiveElement && typeof previousActiveElement.focus === 'function' && document.body.contains(previousActiveElement)) {
            previousActiveElement.focus();
        }
        previousActiveElement = null;
        lb.hidden = true;
        lb.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        isDragging = false;
    }

    function onWheel(e) {
        if (!lb || lb.hidden || !viewport || !wrap) return;
        e.preventDefault();
        var delta = e.deltaY > 0 ? -zoomStep : zoomStep;
        var newScale = Math.min(maxScale, Math.max(minScale, scale + delta));
        if (newScale === scale) return;
        if (viewport) viewport.style.cursor = newScale > 1 ? 'grab' : 'default';
        var rect = viewport.getBoundingClientRect();
        var cx = e.clientX - rect.left - rect.width / 2;
        var cy = e.clientY - rect.top - rect.height / 2;
        translateX -= cx * (newScale / scale - 1);
        translateY -= cy * (newScale / scale - 1);
        scale = newScale;
        applyTransform();
    }

    function onPointerDown(e) {
        if (!wrap || e.button !== 0) return;
        isDragging = true;
        startX = e.clientX;
        startY = e.clientY;
        startTx = translateX;
        startTy = translateY;
        if (viewport) viewport.style.cursor = 'grabbing';
    }

    function onPointerMove(e) {
        if (!isDragging) return;
        e.preventDefault();
        translateX = startTx + (e.clientX - startX);
        translateY = startTy + (e.clientY - startY);
        applyTransform();
    }

    function onPointerUp() {
        isDragging = false;
        if (viewport) viewport.style.cursor = scale > 1 ? 'grab' : 'default';
    }

    if (lbClose) {
        lbClose.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            close();
        });
        lbClose.addEventListener('mousedown', function (e) {
            e.stopPropagation();
        });
    }
    if (backdrop) backdrop.addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            if (document.fullscreenElement === lb && document.exitFullscreen) {
                document.exitFullscreen();
            } else if (lb && !lb.hidden) {
                close();
            }
        }
    });

    if (viewport) {
        viewport.addEventListener('wheel', onWheel, { passive: false });
        viewport.addEventListener('mousedown', onPointerDown);
    }
    document.addEventListener('mousemove', onPointerMove);
    document.addEventListener('mouseup', onPointerUp);
    document.addEventListener('mouseleave', onPointerUp);

    if (lb) {
        lb.addEventListener('click', function (e) {
            if (e.target === backdrop) close();
        });
    }

    document.addEventListener('fullscreenchange', function () {
        if (!document.fullscreenElement && lb && !lb.hidden) close();
    });

    window.WikiWikiWord = window.WikiWikiWord || {};
    window.WikiWikiWord.lightboxOpen = open;
})();
