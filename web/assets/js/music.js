export function musicControl(button, options, failed, changed) {
    const audio = new Audio();
    audio.loop = true;
    audio.volume = Number.isFinite(options.volume) ? Math.max(0, Math.min(1, options.volume)) : 0.25;
    let enabled = options.initial !== false, revision = 0;
    let loaded;
    function sync() {
        button.setAttribute('aria-pressed', String(enabled));
        changed?.(enabled);
    }
    async function update() {
        const request = ++revision;
        sync();
        if (!enabled || document.hidden) {
            audio.pause();
            return;
        }
        try {
            if (!options.file)
                throw Error('music.file');
            if (loaded !== options.file || audio.error) {
                audio.src = options.file;
                loaded = options.file;
            }
            await audio.play();
        }
        catch {
            if (request !== revision)
                return;
            enabled = false;
            sync();
            failed();
        }
    }
    button.onclick = () => { enabled = !enabled; void update(); };
    document.addEventListener('visibilitychange', update);
    void update();
    return (file) => {
        enabled = file !== options.file || !enabled;
        options.file = file;
        void update();
    };
}
async function tracks(options) {
    const entries = new Map();
    if (options.catalog)
        try {
            const response = await fetch(options.catalog);
            if (!response.ok)
                throw Error(options.catalog);
            const rows = await response.json();
            if (!Array.isArray(rows))
                throw Error(options.catalog);
            for (const row of rows) {
                if (typeof row?.file === 'string' && row.file.trim() && typeof row.zh === 'string' && typeof row.en === 'string')
                    entries.set(row.file, row);
            }
        }
        catch (error) {
            console.warn('Music catalog unavailable', error);
        }
    // Keep a custom file selectable even after switching to a bundled track.
    if (options.file && !entries.has(options.file)) {
        const name = options.file.split('/').pop() || options.file;
        entries.set(options.file, { file: options.file, zh: name, en: name });
    }
    return entries;
}
export async function musicPicker(options, zh, errorText, report) {
    const button = document.getElementById('music');
    const list = document.getElementById('music-list');
    const summary = document.getElementById('music-name');
    const error = document.getElementById('music-error');
    const dialog = document.getElementById('music-picker');
    function sync(on) {
        if (on)
            error.textContent = '';
        for (const row of Array.from(list.querySelectorAll('button'))) {
            const current = row.dataset.file === options.file;
            row.setAttribute('aria-current', String(current));
            row.setAttribute('aria-pressed', String(current && on));
            if (current)
                summary.textContent = row.querySelector('span').textContent;
        }
    }
    const select = musicControl(button, options, () => {
        if (dialog.open)
            error.textContent = errorText;
        else
            report(errorText);
    }, sync);
    const entries = await tracks(options);
    if (!entries.size)
        error.textContent = errorText;
    for (const track of entries.values()) {
        const row = document.createElement('button');
        row.dataset.file = track.file;
        const title = document.createElement('span');
        title.textContent = zh ? track.zh : track.en;
        const style = document.createElement('small');
        style.textContent = (zh ? track.styleZh : track.styleEn) ?? '';
        const duration = document.createElement('small');
        duration.textContent = track.duration ?? '';
        row.append(title, style, duration);
        row.onclick = () => select(track.file);
        list.append(row);
    }
    sync(button.getAttribute('aria-pressed') === 'true');
}
