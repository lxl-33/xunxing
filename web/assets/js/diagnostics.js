export function diagnostics(msg, stars, faint) {
    const el = (id) => document.getElementById(id);
    const panel = el('diagnostics-settings'), toggle = el('show-fps'), overlay = el('sky-fps');
    const fps = el('render-fps'), memory = el('memory-usage'), scope = el('memory-scope');
    const faintStatus = el('faint-catalog');
    const loaded = (count) => msg.catalogReady + ' · ' + count.toLocaleString(document.documentElement.lang);
    el('main-catalog').textContent = loaded(stars);
    function catalog() {
        const status = faint?.status() ?? 'catalogOff';
        faintStatus.textContent = typeof status === 'number' ? loaded(status) : msg[status];
    }
    function showMemory(kib) {
        memory.textContent = kib && Number.isFinite(kib) && kib > 0 ? (kib / 1024).toFixed(1) + ' MiB' : msg.unavailable;
    }
    const bridge = window.FieldSky;
    window.addEventListener('fieldSkyMainPss', event => {
        if (!panel.hidden && !document.hidden)
            showMemory(event.detail?.kib);
    });
    function sampleMemory() {
        if (bridge?.requestMainPss) {
            scope.textContent = msg.memoryPss;
            try {
                bridge.requestMainPss();
            }
            catch {
                showMemory();
            }
        }
        else {
            const heap = performance.memory;
            scope.textContent = heap ? msg.memoryHeap : '';
            showMemory(heap && heap.usedJSHeapSize / 1024);
        }
    }
    let timer = 0, frames = 0, start = 0, lastMemory = 0;
    function tick() {
        const now = performance.now();
        const text = (frames * 1000 / Math.max(1, now - start)).toFixed(1) + ' FPS';
        frames = 0;
        start = now;
        if (!overlay.hidden)
            overlay.textContent = text;
        if (panel.hidden)
            return;
        fps.textContent = text;
        catalog();
        if (now - lastMemory >= 3000) {
            lastMemory = now;
            sampleMemory();
        }
    }
    function sync() {
        clearInterval(timer);
        timer = 0;
        if (document.hidden || panel.hidden && overlay.hidden)
            return;
        start = performance.now();
        frames = 0;
        if (!panel.hidden) {
            fps.textContent = '—';
            catalog();
            lastMemory = start;
            sampleMemory();
        }
        timer = window.setInterval(tick, 1000);
    }
    toggle.onclick = () => {
        overlay.hidden = !overlay.hidden;
        toggle.setAttribute('aria-checked', String(!overlay.hidden));
        overlay.textContent = fps.textContent;
    };
    new MutationObserver(sync).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
    document.addEventListener('visibilitychange', sync);
    return () => { if (timer)
        frames++; };
}
