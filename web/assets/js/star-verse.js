async function library(options) {
    const read = async (path) => {
        const response = await fetch(path, { cache: 'no-store' });
        if (!response.ok)
            throw new Error(path);
        return response.json();
    };
    try {
        const [rows, picks] = await Promise.all([
            read(options.library ?? 'verses.json'), read(options.selection ?? 'verse-selection.json')
        ]);
        if (!Array.isArray(rows) || !(picks === null || Array.isArray(picks)))
            throw new Error('Invalid verse library');
        return rows.filter((row) => row && typeof row.id === 'string' && (!picks || picks.includes(row.id)));
    }
    catch (error) {
        console.warn('Could not load star verses', error);
        return [];
    }
}
function readVerses(items) {
    const result = [];
    for (const item of Array.isArray(items) ? items : []) {
        const verse = typeof item === 'string' ? { text: item, author: '', work: '' } : item;
        if (verse && typeof verse.text === 'string' && verse.text.trim() &&
            typeof verse.author === 'string' && typeof verse.work === 'string')
            result.push(verse);
    }
    return result;
}
function drawVerse(styles, selected, state) {
    const key = (v) => v.text.trim();
    const texts = new Set(selected.flatMap(id => styles.get(id).verses.map(key)));
    const previous = typeof state.lastVerse === 'string' ? [state.lastVerse.trim()] : [];
    const history = (value) => Array.isArray(value) ? value.filter((s) => typeof s === 'string') : previous;
    const seen = new Set(history(state.verseSeen).filter(text => texts.has(text)));
    if (seen.size === texts.size)
        seen.clear();
    // Keep a short rolling exclusion window even when a new round starts.
    const recent = history(state.verseRecent).slice(-8);
    const available = [...texts].filter(text => !seen.has(text));
    const blocked = new Set(recent);
    while (available.every(text => blocked.has(text)))
        blocked.delete(recent.shift());
    const choices = selected.map(id => ({
        id, verses: styles.get(id).verses.filter(v => !seen.has(key(v)) && !blocked.has(key(v)))
    })).filter(group => group.verses.length);
    const group = choices[Math.floor(Math.random() * choices.length)];
    const line = group.verses[Math.floor(Math.random() * group.verses.length)];
    state.verseSeen = [...seen, key(line)];
    state.verseRecent = [...recent, key(line)].slice(-8);
    return { id: group.id, line };
}
export async function starVerse(options, locale, state, msg) {
    if (!options.enabled)
        return;
    const rows = await library(options);
    const styles = new Map();
    const zh = locale.startsWith('zh');
    const names = {
        chinese: msg.chinesePoets, western: msg.foreignPoets, astra: zh ? '原创短句' : 'Originals',
        fiction: zh ? '小说选段' : 'Fiction', bible: zh ? '圣经' : 'Bible', prose: zh ? '散文与名句' : 'Prose and quotations'
    };
    for (const [id, name] of Object.entries(names)) {
        const verses = readVerses(rows.filter(row => row.style === id));
        if (verses.length)
            styles.set(id, { name, verses });
    }
    const custom = readVerses(options.verses ?? []);
    if (custom.length)
        styles.set('custom', { name: msg.customVerse, verses: custom });
    for (const [id, collection] of Object.entries(options.collections ?? {})) {
        if (!id.trim() || Object.hasOwn(names, id) || id === 'custom' || typeof collection?.name !== 'string')
            continue;
        const verses = readVerses(collection.verses);
        if (collection.name.trim() && verses.length)
            styles.set(id, { name: collection.name, verses });
    }
    if (!styles.size) {
        document.getElementById('verse-control').hidden = true;
        return;
    }
    const fallback = custom.length ? ['custom'] : [...styles.keys()];
    const saved = Array.isArray(options.styles) ? options.styles : options.style ? [options.style] : fallback;
    let selected = Array.from(new Set(saved.filter(id => styles.has(id))));
    if (!selected.length)
        selected = fallback;
    // Keep configured styles that temporarily have no selected works.
    const trigger = document.getElementById('verse-control');
    const dialog = document.querySelector('#verse-picker');
    const choices = document.getElementById('verse-choices');
    const apply = document.querySelector('#verse-apply');
    const inputs = [];
    for (const [id, style] of styles) {
        const label = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = id;
        inputs.push(input);
        label.append(input, style.name);
        choices.append(label);
    }
    function summary() {
        document.getElementById('verse-summary').textContent = selected.length === 1 ?
            styles.get(selected[0]).name : msg.verseCount.replace('{count}', String(selected.length));
    }
    summary();
    trigger.onclick = () => {
        const menu = trigger.closest('details');
        if (menu)
            menu.open = false;
        for (const input of inputs)
            input.checked = selected.includes(input.value);
        apply.disabled = false;
        dialog.showModal();
    };
    choices.onchange = () => { apply.disabled = !inputs.some(input => input.checked); };
    dialog.querySelector('button').onclick = () => dialog.close();
    apply.onclick = () => {
        selected = inputs.filter(input => input.checked).map(input => input.value);
        options.styles = [...selected, ...saved.filter(id => Object.hasOwn(names, id) && !styles.has(id))];
        delete options.style;
        summary();
        dialog.close();
        show();
    };
    const layer = document.getElementById('star-verse');
    const reader = document.querySelector('#verse-reader');
    const content = reader.querySelector('article');
    reader.querySelector('button').onclick = () => reader.close();
    function open(line, id) {
        reader.querySelector('h2').textContent = line.work || msg.starVerse;
        content.replaceChildren();
        function add(tag, value) {
            if (typeof value !== 'string' || !value.trim())
                return;
            const node = document.createElement(tag);
            node.textContent = value;
            content.append(node);
            return node;
        }
        add('small', [line.author, line.edition].filter(Boolean).join(' · '));
        const full = typeof line.full === 'string' && line.full.trim() ? line.full : line.text;
        const poem = add('blockquote', full);
        const at = full.indexOf(line.text);
        if (at >= 0 && full !== line.text) {
            const mark = document.createElement('mark');
            mark.textContent = line.text;
            poem.replaceChildren(full.slice(0, at), mark, full.slice(at + line.text.length));
        }
        if (zh && line.zh) {
            add('h3', full === line.text ? '译文' : '摘句译文');
            add('p', line.zh)?.classList.add('verse-translation');
        }
        if (line.comment) {
            add('h3', zh ? '点评' : 'Reading');
            add('p', line.comment);
        }
        if (line.context) {
            add('h3', id === 'astra' ? (zh ? '创作缘起' : 'Inspiration') : (zh ? (id === 'bible' ? '经文背景' : '作品背景') : 'Background'));
            add('p', line.context);
        }
        layer.hidden = true;
        reader.showModal();
        content.scrollTop = 0;
    }
    function show() {
        if (document.hidden || document.querySelector('dialog[open]'))
            return;
        const { id, line } = drawVerse(styles, selected, state);
        state.lastVerse = line.text;
        const quote = document.createElement('span');
        quote.textContent = line.text;
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-haspopup', 'dialog');
        button.onclick = () => open(line, id);
        button.append(quote);
        layer.replaceChildren(button);
        if (locale.startsWith('zh') && typeof line.zh === 'string' && line.zh.trim()) {
            const translation = document.createElement('span');
            translation.className = 'verse-translation';
            translation.textContent = line.zh;
            button.append(translation);
        }
        if (line.author && line.work) {
            const credit = document.createElement('small');
            credit.textContent = id !== 'western' && locale.startsWith('zh') ? line.author + '《' + line.work + '》' : line.author + ' · ' + line.work;
            button.append(credit);
        }
        const hint = document.createElement('em');
        hint.textContent = zh ? '轻触查看详情  ›' : 'Read more  ›';
        button.append(hint);
        layer.hidden = false;
    }
    document.addEventListener('visibilitychange', () => {
        if (layer.hidden)
            show();
    });
    function dismiss(event) {
        if (event.target instanceof Node && layer.contains(event.target) && event.type !== 'wheel')
            return;
        layer.hidden = true;
    }
    // Capture before controls handle the same event, including non-pointer activation.
    for (const event of ['pointerdown', 'click', 'wheel', 'keydown', 'input', 'change', 'contextmenu']) {
        document.addEventListener(event, dismiss, { capture: true, passive: true });
    }
    show();
}
