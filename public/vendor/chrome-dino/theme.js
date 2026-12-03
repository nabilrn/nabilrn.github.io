// Same-origin frame: inherit the portfolio theme without global key handlers.
(function () {
    try {
        var root = parent.document.documentElement;
        function sync() { document.documentElement.dataset.theme = root.dataset.theme === 'light' ? 'light' : 'dark'; }
        sync();
        var observer = new MutationObserver(sync);
        observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
        window.addEventListener('pagehide', function () { observer.disconnect(); }, { once: true });
    } catch (_) {}
})();
