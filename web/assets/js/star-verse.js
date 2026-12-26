const clean = (value) => typeof value === 'string' ? value.trim() : '';
// Keep a blank line inside one article. Only explicit array entries start new comments.
export function verseComments(line, id, zh) {
    const comments = [];
    const book = zh ? '书中鉴赏' : 'Book commentary';
    const label = line.reviewKind === 'author' ? (zh ? '作者自述与典故' : 'Author and sources') :
        line.reviewKind === 'notes' ? (zh ? '经文注释' : 'Commentary') : (zh ? '名家评说' : 'Critical views');
    const background = id === 'astra' ? (zh ? '创作缘起' : 'Inspiration') : (zh ? (id === 'bible' ? '经文背景' : '作品背景') : 'Background');
    function append(item) {
        if (!item.text)
            return;
        if (item.url) {
            try {
                if (new URL(item.url).protocol !== 'https:')
                    return;
            }
            catch {
                return;
            }
        }
        comments.push(item);
    }
    for (const review of Array.isArray(line.reviews) ? line.reviews : []) {
        const credit = clean(review?.credit);
        if (!credit)
            continue;
        const quote = clean(review.quote), note = clean(review.note), text = clean(review.text);
        if ([quote, note, text].filter(Boolean).length !== 1)
            continue;
        if (text)
            append({ label: book, title: credit, text, url: review.url });
        else
            append({ label, title: credit, text: quote || note, quoted: !!quote, url: review.url,
                translation: zh && quote ? clean(review.translation) : '',
                credit: quote ? (zh ? '原文摘录' : 'Excerpt') : (zh ? '观点转述' : 'Paraphrase') });
    }
    if (clean(line.reviewCredit))
        append({ label: book, title: clean(line.reviewCredit), text: clean(line.reviewText) });
    function articles(label, value) {
        for (const item of Array.isArray(value) ? value : [value]) {
            if (typeof item === 'string')
                append({ label, text: clean(item) });
            else if (item)
                append({ label, title: clean(item.title), text: clean(item.text), credit: clean(item.credit), url: item.url });
        }
    }
    articles(zh ? '赏析' : 'Reading', line.comment);
    articles(background, line.context);
    return comments;
}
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
    const catalog = dialog.querySelector('#verse-catalog');
    const items = catalog.querySelector('div');
    const count = [...styles.values()].reduce((n, s) => n + s.verses.length, 0);
    catalog.querySelector('summary').textContent = zh ? '按篇阅读 · ' + count + ' 篇' : 'Browse all ' + count + ' works';
    let returnTo;
    catalog.ontoggle = () => {
        if (!catalog.open || items.childElementCount)
            return;
        for (const [id, style] of styles) {
            add(items, 'h3', style.name);
            for (const line of style.verses) {
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = line.work || line.text;
                if (line.author)
                    add(button, 'small', line.author);
                button.onclick = () => {
                    returnTo = { button, scroll: dialog.scrollTop };
                    dialog.close();
                    open(line, id);
                };
                items.append(button);
            }
        }
    };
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
        catalog.open = false;
        apply.disabled = false;
        dialog.showModal();
        dialog.scrollTop = 0;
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
    const reader = document.getElementById('verse-reader');
    const font = options.readerFont;
    const size = options.readerSizePx;
    reader.style.setProperty('--reading-body', font === 'serif' || font === 'wenkai' ? 'var(--' + font + ')' : 'var(--sans)');
    reader.style.setProperty('--verse-size', (typeof size === 'number' && Number.isFinite(size) ? Math.min(28, Math.max(16, size)) : 20) + 'px');
    const head = reader.querySelector('header');
    const title = reader.querySelector('h2');
    const body = reader.querySelector('.reading');
    const original = reader.querySelector('.verse-original');
    const chapters = reader.querySelector('nav');
    const story = reader.querySelector('article');
    const more = reader.querySelector('footer button');
    const bridge = window.Xunxing;
    const commentsTitle = zh ? '评论' : 'Comments';
    chapters.setAttribute('aria-label', commentsTitle);
    let selectedCard, contentsScroll = 0;
    const positions = new WeakMap();
    function back() {
        if (selectedCard) {
            positions.set(selectedCard, body.scrollTop);
            story.hidden = true;
            original.hidden = chapters.hidden = false;
            body.scrollTop = contentsScroll;
            selectedCard.focus({ preventScroll: true });
            selectedCard = undefined;
            return;
        }
        reader.hidden = true;
        bridge?.setReading?.(!!document.querySelector('#tour:not([hidden]),#object-details[data-level="2"]:not([hidden])'));
        if (returnTo) {
            dialog.showModal();
            dialog.scrollTop = returnTo.scroll;
            returnTo.button.focus({ preventScroll: true });
            returnTo = undefined;
        }
    }
    more.onclick = back;
    function handleBack(event) {
        if (reader.hidden)
            return;
        event.stopImmediatePropagation();
        event.preventDefault();
        back();
    }
    window.addEventListener('xunxingDetailsBack', handleBack, true);
    window.addEventListener('keydown', event => { if (event.key === 'Escape')
        handleBack(event); }, true);
    let start = 0;
    head.onpointerdown = event => {
        if (!event.isPrimary || event.button !== 0)
            return;
        start = event.clientY;
        head.setPointerCapture(event.pointerId);
    };
    head.onpointerup = event => {
        if (head.hasPointerCapture(event.pointerId) && event.clientY - start > 32)
            back();
    };
    function add(parent, tag, value, cls = '') {
        const node = document.createElement(tag);
        node.textContent = value;
        node.className = cls;
        parent.append(node);
        return node;
    }
    function chapter({ label, title: name, text, quoted, translation, credit, url }) {
        const button = document.createElement('button');
        add(button, 'span', label, 'chapter-label');
        if (name)
            add(button, 'span', name, 'chapter-title');
        const first = Array.from(text.split(/\r?\n/, 1)[0]);
        add(button, 'span', first.length > 90 ? first.slice(0, 89).join('') + '…' : first.join(''), 'chapter-summary');
        chapters.append(button);
        button.onclick = () => {
            contentsScroll = body.scrollTop;
            selectedCard = button;
            chapters.hidden = original.hidden = true;
            story.replaceChildren();
            add(story, 'h3', name || label);
            if (quoted)
                add(story, 'blockquote', text);
            else
                paragraphs(text);
            if (translation)
                add(story, 'p', '试译 · ' + translation, 'verse-translation');
            if (url) {
                const source = add(story, 'details', '', 'reference');
                add(source, 'summary', credit || (zh ? '查看出处' : 'Source'));
                add(source, 'cite', url);
            }
            else if (credit)
                add(story, 'cite', credit);
            story.hidden = false;
            body.scrollTop = positions.get(button) ?? 0;
            more.focus({ preventScroll: true });
        };
    }
    function paragraphs(value) {
        for (const part of value.trim().split(/\r?\n\s*\r?\n/)) {
            add(story, 'p', part);
        }
    }
    function open(line, id) {
        title.textContent = line.work || msg.starVerse;
        head.querySelector('small').textContent = [line.author, line.edition].filter(Boolean).join(' · ');
        original.replaceChildren();
        chapters.replaceChildren();
        story.hidden = true;
        original.hidden = false;
        const full = typeof line.full === 'string' && line.full.trim() ? line.full : line.text;
        const poem = add(original, 'blockquote', full);
        const at = full.indexOf(line.text);
        if (at >= 0 && full !== line.text) {
            const mark = document.createElement('mark');
            mark.textContent = line.text;
            poem.replaceChildren(full.slice(0, at), mark, full.slice(at + line.text.length));
        }
        if (zh && typeof line.zh === 'string' && line.zh.trim()) {
            add(original, 'h3', full === line.text ? '译文' : '摘句译文');
            add(original, 'p', line.zh, 'verse-translation');
        }
        const comments = verseComments(line, id, zh);
        chapters.hidden = !comments.length;
        if (comments.length)
            add(chapters, 'h3', commentsTitle + ' · ' + comments.length);
        for (const comment of comments)
            chapter(comment);
        layer.hidden = true;
        reader.hidden = false;
        body.scrollTop = 0;
        more.focus({ preventScroll: true });
        bridge?.setReading?.(true);
    }
    function show() {
        if (document.hidden || !reader.hidden || document.querySelector('dialog[open],#object-details:not([hidden]),#tour:not([hidden])'))
            return;
        const { id, line } = drawVerse(styles, selected, state);
        state.lastVerse = line.text;
        const quote = document.createElement('span');
        quote.textContent = line.text;
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-controls', 'verse-reader');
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
