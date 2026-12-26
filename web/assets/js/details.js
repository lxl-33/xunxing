import { annualRecords, eraRecords, yearLabel } from './earth-history.js';
// Distances are approximate. Use calendar months and avoid day-of-month rollover.
export function lightJourney(ms, months, events) {
    const date = new Date(ms);
    const month = date.getFullYear() * 12 + date.getMonth() - months;
    const nearby = events.filter(event => {
        const [y, m] = event.date.split('-').map(Number);
        return Math.abs(y * 12 + m - 1 - month) <= 1;
    }).sort((a, b) => Number(!!a.background) - Number(!!b.background));
    // The Date constructor interprets years 0–99 as 1900–1999.
    const departure = new Date(ms);
    departure.setFullYear(Math.floor(month / 12), ((month % 12) + 12) % 12, 1);
    departure.setHours(0, 0, 0, 0);
    return { departure, nearby };
}
export async function objectDetails(options, zh, name, go, redraw, cards, extra = {}) {
    let entries = {};
    try {
        if (!options.catalog)
            throw Error('No encyclopedia configured');
        const response = await fetch(options.catalog);
        if (!response.ok)
            throw Error('Object details unavailable');
        entries = await response.json();
    }
    catch (error) {
        if (!cards && !Object.keys(extra).length)
            throw error;
        console.warn('Encyclopedia unavailable', error);
    }
    Object.assign(entries, extra);
    const lang = zh ? 'zh' : 'en';
    for (const [id, entry] of Object.entries(entries)) {
        const copy = entry[lang];
        if (entry.guide && (entry.guide.ids.length < 2 || (entry.guide.fitFov !== undefined && !Number.isFinite(entry.guide.fitFov))))
            throw Error('Invalid guide ' + id);
        if (!copy?.intro || !Array.isArray(copy.sections) || !Array.isArray(copy.facts))
            throw Error('Invalid entry ' + id);
    }
    const has = (id) => Object.hasOwn(entries, id) || !!cards?.has(id);
    const lookup = (id) => Object.hasOwn(entries, id) ? entries[id] : cards.entry(id);
    function relatedIds(entry) {
        if (options.showRelated === false)
            return [];
        const ids = Array.isArray(entry.related) ? entry.related : [entry.related];
        return ids.filter(has);
    }
    function read(id) {
        if (!has(id))
            return null;
        const entry = lookup(id), { subtitle, intro, facts } = entry[lang];
        const guide = options.showGuide !== false && entry.guide;
        return { id, title: name(id), subtitle, intro, facts: facts.map(pair => pair.slice()), related: relatedIds(entry),
            guide: guide ? { name: guide[lang], ids: guide.ids.slice(), closed: !!guide.closed } : undefined };
    }
    function findGuides(query) {
        const normalize = (s) => s.toLowerCase().replace(/[\s'’]/g, '');
        const term = normalize(query), seen = new Set();
        const matches = [];
        if (options.showGuide === false || !term)
            return matches;
        // The same asterism can be reached from several different stars.
        for (const [id, { guide }] of Object.entries(entries)) {
            if (!guide || term !== '*' && ![guide.zh, guide.en].some(text => normalize(text).includes(term)))
                continue;
            const key = guide.ids.slice().sort().join(',');
            if (seen.has(key))
                continue;
            seen.add(key);
            matches.push({ id, zh: guide.zh, en: guide.en });
            if (matches.length === 12)
                break;
        }
        return matches;
    }
    const sheet = document.createElement('section');
    sheet.id = 'object-details';
    sheet.hidden = true;
    sheet.setAttribute('aria-labelledby', 'object-title');
    document.querySelector('main').append(sheet);
    function add(parent, tag, text = '', cls = '') {
        const node = document.createElement(tag);
        node.className = cls;
        node.textContent = text;
        parent.append(node);
        return node;
    }
    const head = add(sheet, 'header');
    const handle = add(head, 'button', '', 'grip');
    handle.setAttribute('aria-label', zh ? '切换详情高度' : 'Resize details');
    const art = add(head, 'div', '', 'portrait');
    const title = add(head, 'h2');
    title.id = 'object-title';
    const subtitle = add(head, 'small');
    const close = add(head, 'button', '×', 'dismiss');
    close.setAttribute('aria-label', zh ? '关闭' : 'Close');
    const body = add(sheet, 'div', '', 'reading');
    const chapters = add(body, 'nav', '', 'chapters');
    chapters.setAttribute('aria-label', zh ? '阅读栏目' : 'Reading sections');
    const overview = add(body, 'div');
    const intro = add(overview, 'p');
    const summary = add(overview, 'div', '', 'star-summary');
    const magnitude = add(summary, 'span');
    const distance = add(summary, 'span');
    const earth = add(summary, 'button', '', 'earth-link');
    earth.onclick = () => resize(2, 'earth');
    const guide = add(overview, 'button', '', 'guide-toggle');
    const hint = add(overview, 'small', zh ? '有星点不在视野内，试试缩小星图。' : 'Zoom out to see all the stars.');
    let active;
    function highlight(next) {
        hint.hidden = true;
        active = next;
        guide.setAttribute('aria-pressed', String(!!active));
        const label = entries[current]?.guide?.[lang] ?? '';
        guide.textContent = (active ? (zh ? '收起标记' : 'Hide guide') : (zh ? '点亮' : 'Show')) + '  ·  ' + label;
        redraw(next);
    }
    guide.onclick = () => {
        if (level === 2)
            resize(1);
        highlight(active ? undefined : entries[current].guide);
    };
    function highlightGuide(id) {
        if (id !== current || sheet.hidden || guide.hidden || !has(id) || !entries[id]?.guide)
            return false;
        highlight(entries[id].guide);
        return true;
    }
    const facts = add(overview, 'div', '', 'facts');
    const observation = add(overview, 'div', '', 'observation');
    const article = add(overview, 'article');
    const storyPanel = add(body, 'section', '', 'story-panel');
    const related = add(body, 'div', '', 'related');
    let journey;
    let lastMonth = NaN, months = 0, observed = NaN;
    let chapter = 'sky', selectedCard, contentsScroll = 0;
    const labels = zh ? { sky: '观测', myth: '神话', culture: '各地星空', poem: '诗词', observation: '观测短章', earth: '那年', explore: '一起看' } :
        { sky: 'Observing', myth: 'Myth', culture: 'Cultures', poem: 'Poetry', observation: 'Observing note', earth: 'On Earth', explore: 'Explore' };
    function card(section, preview, item) {
        const button = add(chapters, 'button');
        button.dataset.chapter = section;
        add(button, 'span', labels[section], 'chapter-label');
        if (item)
            add(button, 'span', item.title, 'chapter-title');
        const summary = add(button, 'span', preview, 'chapter-summary');
        button.onclick = () => {
            contentsScroll = body.scrollTop;
            selectedCard = button;
            choose(section, item);
            more.focus({ preventScroll: true });
        };
        return summary;
    }
    let earthPreview;
    function source(parent, value, credit) {
        const label = zh ? '来源 · ' : 'Source · ';
        if (!value.startsWith('https://')) {
            add(parent, 'cite', label + value);
            return;
        }
        // The offline WebView blocks navigation. Keep the exact address selectable.
        const ref = add(parent, 'details', '', 'reference');
        const short = value.replace('https://zh.wikisource.org/wiki/', '').replace(/^https:\/\/(?:www\.)?([^/]+).*/, '$1');
        const name = credit && (zh || !/[\u3400-\u9fff]/.test(credit)) ? credit : short;
        add(ref, 'summary', label + name);
        add(ref, 'cite', value);
    }
    let history, loading, failed = false;
    const historyPath = options.history ?? 'encyclopedia/years.json';
    const monthFormat = new Intl.DateTimeFormat(zh ? 'zh-CN' : 'en', { year: 'numeric', month: 'long' });
    const dayFormat = new Intl.DateTimeFormat(zh ? 'zh-CN' : 'en', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    function enableJourney(travel) {
        if (options.showLightTravel === false || !Number.isFinite(travel) || travel <= 0 || months)
            return;
        months = travel;
        earthPreview = card('earth', zh ? '正在估算星光出发时间…' : 'Estimating travel time…');
        // Keep the date next to the observing and myth cards, even for late star data.
        const next = chapters.querySelector('[data-chapter=culture],[data-chapter=poem],[data-chapter=observation]');
        if (next)
            chapters.insertBefore(earthPreview.parentElement, next);
        if (Number.isFinite(observed))
            updateJourney(observed);
    }
    function updateJourney(ms) {
        if (!months || !current)
            return;
        const date = new Date(ms);
        const month = date.getFullYear() * 12 + date.getMonth();
        if (month === lastMonth)
            return;
        lastMonth = month;
        journey = lightJourney(ms, months, entries[current]?.events ?? []);
        const year = journey.departure.getFullYear();
        if (!journey.nearby.length && historyPath && !loading) {
            loading = fetch(historyPath).then(async (response) => {
                if (!response.ok)
                    throw Error(historyPath);
                const data = await response.json();
                if (!data?.events || data.periods !== undefined && !Array.isArray(data.periods))
                    throw Error('Invalid history');
                history = data;
            }).catch(error => { failed = true; console.warn('History unavailable', error); }).then(() => {
                if (!current || !months || !Number.isFinite(observed))
                    return;
                lastMonth = NaN;
                updateJourney(observed);
            });
        }
        const key = year + '-' + String(journey.departure.getMonth() + 1).padStart(2, '0');
        const first = journey.nearby.find(e => e.date.startsWith(key)) ?? journey.nearby[0];
        const when = first ? monthFormat.format(journey.departure) : yearLabel(year, zh);
        const event = first?.[lang][0] ?? history?.events[year]?.[0]?.[lang][1];
        const background = !event && history && eraRecords(history, year)[0]?.[lang][1];
        const headline = event ?? (background ? (zh ? '时代背景 · ' : 'Historical context · ') + background : '');
        earth.hidden = false;
        earthPreview.textContent = (zh ? '星光出发约在 ' + when : 'Light left around ' + when) + (headline ? '  ·  ' + headline : '');
        if (Object.hasOwn(entries, current))
            earth.textContent = earthPreview.textContent + '  →';
        if (chapter === 'earth')
            choose('earth');
        if (chapter === 'explore') {
            const inline = storyPanel.querySelector('.question-events');
            if (inline)
                showHistoryQuestion(inline);
        }
    }
    function showYear(panel, year) {
        const when = yearLabel(year, zh);
        add(panel, 'h3', zh ? '约 ' + when + ' · 星光出发时' : 'Around ' + when + ' · On Earth');
        const distance = Number((months / 12).toFixed(1));
        add(panel, 'p', zh ? '星光走了约 ' + distance + ' 年，推算的年份可能有偏差。' :
            'Light travelled for about ' + distance + ' years. The estimated year depends on the distance measurement.');
        if (!history) {
            add(panel, 'p', failed ? (zh ? '离线年表加载失败。' : 'The offline timeline could not be loaded.') :
                historyPath ? (zh ? '正在读取年表…' : 'Loading timeline…') :
                    (zh ? '未启用离线年表。' : 'The offline timeline is disabled.'));
            return;
        }
        const rows = annualRecords(history, year);
        const context = rows.length < 3 ? eraRecords(history, year) : [];
        if (!rows.length && !context.length) {
            add(panel, 'p', zh ? '这一年还没有收录大事记。' : 'No events are stored for this year.');
            return;
        }
        function render(event) {
            const [date, title, text] = event[lang];
            const row = add(panel, 'section', '', 'earth-event');
            add(row, 'span', date, 'event-date');
            add(row, 'h3', title);
            add(row, 'p', text);
            source(row, event.source);
        }
        rows.forEach(render);
        if (context.length) {
            add(panel, 'small', zh ? '时代背景' : 'Historical context', 'era-label');
            context.forEach(render);
        }
    }
    function showEarth(panel) {
        panel.replaceChildren();
        if (!journey)
            return;
        if (!journey.nearby.length)
            return showYear(panel, journey.departure.getFullYear());
        const when = monthFormat.format(journey.departure);
        add(panel, 'h3', zh ? '约 ' + when + ' · 星光出发前后' : 'Around ' + when + ' · On Earth');
        const background = journey.nearby.find(e => e.background);
        for (const event of journey.nearby) {
            if (event === background)
                add(panel, 'small', zh ? '时代背景' : 'Historical context', 'era-label');
            const row = add(panel, 'section', '', 'earth-event');
            const [title, text] = event[lang];
            const date = new Date(event.date);
            const sameYear = date.getUTCFullYear() === journey.departure.getFullYear();
            add(row, 'time', sameYear ? dayFormat.format(date) : event.date).dateTime = event.date;
            add(row, 'h3', title);
            add(row, 'p', text);
            source(row, event.source, event.credit);
        }
    }
    function showHistoryQuestion(parent) {
        showEarth(parent);
        // Later discoveries belong to the question, outside the departure timeline.
        for (const { followUp } of journey?.nearby ?? []) {
            if (!followUp)
                continue;
            const item = followUp[lang];
            const more = add(parent, 'details', '', 'question-timeline');
            add(more, 'summary', item.title);
            for (const paragraph of item.body.split('\n\n'))
                add(more, 'p', paragraph);
            source(more, followUp.source, item.credit);
        }
    }
    function findInPhoto(parent, photo) {
        const figure = add(parent, 'figure', '', 'sky-photo');
        add(figure, 'p', photo[lang]);
        const toggle = add(figure, 'button', '', 'photo-clue');
        const frame = add(toggle, 'span');
        const image = add(frame, 'img');
        image.alt = '';
        image.onerror = () => figure.remove();
        image.loading = 'lazy';
        image.src = photo.src;
        const ring = add(frame, 'span', '', 'photo-ring');
        ring.style.left = photo.x + '%';
        ring.style.top = photo.y + '%';
        const caption = add(toggle, 'span');
        function mark(on) {
            ring.hidden = !on;
            toggle.setAttribute('aria-pressed', String(on));
            caption.textContent = on ? (zh ? '收起标记，再找一次' : 'Hide the circle and try again') :
                (zh ? '点照片，看看找对了吗？' : 'Tap the photo to check your guess');
        }
        mark(false);
        toggle.onclick = () => mark(ring.hidden === true);
        add(figure, 'figcaption', photo.credit);
    }
    function weekExperiment(parent) {
        const button = add(parent, 'button', zh ? '用星图时间算一次' : 'Try it with the sky chart time');
        const result = add(parent, 'output', '', 'week-result');
        button.onclick = () => {
            if (!Number.isFinite(observed)) {
                result.textContent = zh ? '请等星图时间就绪后再试。' : 'Try again when the sky chart clock is ready.';
                return;
            }
            // Seven sidereal rotations. Format both instants locally, even across clock changes.
            const clock = new Intl.DateTimeFormat(zh ? 'zh-CN' : 'en', { year: 'numeric', month: 'short', day: 'numeric',
                hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
            result.textContent = (zh ? '星图时间  ' : 'Chart time  ') + clock.format(observed) + '\n' +
                (zh ? '回到原位约在  ' : 'Back here around  ') + clock.format(observed + 7 * 86164090);
            result.scrollIntoView({ block: 'nearest' });
        };
    }
    function showQuestions() {
        for (const [i, q] of (entries[current].questions ?? []).entries()) {
            const item = q[lang];
            const row = add(storyPanel, 'details', '', 'sky-question');
            add(row, 'summary', item.title);
            const paragraphs = item.body.split('\n\n');
            add(row, 'p', paragraphs[0]);
            if (q.photo && options.showIllustration !== false)
                findInPhoto(row, q.photo);
            for (const paragraph of paragraphs.slice(1))
                add(row, 'p', paragraph);
            if (q.activity === 'earth' && months) {
                const timeline = add(row, 'details', '', 'question-timeline');
                add(timeline, 'summary', zh ? '那年，地球上发生了什么？' : 'What happened on Earth that year?');
                showHistoryQuestion(add(timeline, 'div', '', 'question-events'));
            }
            if (q.activity === 'week')
                weekExperiment(row);
            source(row, q.source ?? item.credit, item.credit);
            if (!i)
                row.open = true;
            else
                row.ontoggle = () => {
                    if (row.open && row.isConnected)
                        row.scrollIntoView({ block: 'start' });
                };
        }
    }
    function choose(section, item) {
        chapter = section;
        chapters.hidden = section !== 'contents';
        overview.hidden = section !== 'sky';
        storyPanel.hidden = section === 'contents' || section === 'sky';
        storyPanel.replaceChildren();
        if (section === 'earth')
            showEarth(storyPanel);
        else if (section === 'explore')
            showQuestions();
        else if (item) {
            add(storyPanel, 'h3', item.title);
            if (item.quote)
                add(storyPanel, 'blockquote', item.quote);
            for (const paragraph of item.body.split('\n\n'))
                add(storyPanel, 'p', paragraph);
            source(storyPanel, item.credit);
        }
        if (section === 'sky' && level === 2)
            updateHorizon();
        body.scrollTop = 0;
    }
    const actions = add(sheet, 'footer');
    const center = add(actions, 'button', zh ? '居中观测' : 'Center');
    const more = add(actions, 'button');
    const bridge = window.Xunxing;
    let current = '', level = 1;
    function back() {
        if (level === 2 && selectedCard) {
            choose('contents');
            body.scrollTop = contentsScroll;
            selectedCard.focus({ preventScroll: true });
            selectedCard = undefined;
        }
        else
            resize(level === 2 ? 1 : -1);
    }
    window.addEventListener('xunxingDetailsBack', () => { if (level === 2)
        back(); });
    let transition, summaryScroll = 0;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    function resize(next, section = next === 2 ? 'contents' : 'sky') {
        selectedCard = undefined;
        const previous = level;
        const moving = next === 2 && previous === 1 || next === 1 && previous === 2;
        const from = moving && !reduced.matches ? sheet.getBoundingClientRect() : undefined;
        transition?.cancel();
        sheet.classList.remove('resizing');
        if (next === 2 && previous === 1)
            summaryScroll = body.scrollTop;
        const reading = next >= 2;
        const wasReading = level === 2;
        if (reading !== wasReading) {
            bridge?.setReading?.(reading);
            handle.hidden = reading;
            close.hidden = reading;
        }
        level = Math.min(2, next);
        if (next < 0) {
            sheet.hidden = true;
            current = '';
            highlight();
            return;
        }
        sheet.dataset.level = String(level);
        body.hidden = actions.hidden = level === 0;
        related.hidden = article.hidden = level !== 2;
        choose(section);
        if (wasReading && level === 1)
            body.scrollTop = summaryScroll;
        more.textContent = reading ? (zh ? '返回' : 'Back') : entries[current]?.photo && options.showIllustration !== false
            ? (zh ? '实拍与详情  →' : 'Photo & details  →') : (zh ? '查看详情  →' : 'Read more  →');
        more.setAttribute('aria-expanded', String(reading));
        if (reading || wasReading && level === 1)
            more.focus({ preventScroll: true });
        if (from) {
            // Anchor both layouts to the bottom. Animate the frame, never stretch text.
            const to = sheet.getBoundingClientRect();
            const origin = sheet.offsetParent.getBoundingClientRect().left;
            const frame = (rect) => ({ height: rect.height + 'px', width: rect.width + 'px',
                left: (rect.left - origin) + 'px', transform: 'none', maxHeight: 'none' });
            sheet.classList.add('resizing');
            const motion = sheet.animate([frame(from), frame(to)], {
                duration: reading ? 280 : 220, easing: 'cubic-bezier(.22,.75,.22,1)'
            });
            transition = motion;
            motion.onfinish = () => {
                if (transition !== motion)
                    return;
                sheet.classList.remove('resizing');
                transition = undefined;
                if (!reading)
                    body.scrollTop = summaryScroll;
            };
        }
    }
    close.onclick = () => resize(-1);
    center.onclick = () => { resize(0); go(current); };
    more.onclick = () => level === 2 ? back() : resize(2);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden)
        back(); });
    let start = 0;
    head.onpointerdown = e => {
        if (e.target === close || !e.isPrimary || e.button !== 0)
            return;
        start = e.clientY;
        head.setPointerCapture(e.pointerId);
    };
    head.onpointerup = e => {
        if (!head.hasPointerCapture(e.pointerId))
            return;
        const dy = e.clientY - start;
        if (level === 2) {
            if (dy > 32)
                back();
        }
        else if (Math.abs(dy) > 24)
            resize(level - Math.sign(dy));
        else
            resize((level + 1) % 3);
    };
    handle.onclick = e => { if (!e.detail)
        resize((level + 1) % 3); };
    function show(id, withGuide = false) {
        if (!has(id)) {
            resize(-1);
            return;
        }
        const entry = lookup(id);
        const copy = entry[lang];
        current = id;
        lastMonth = observed = NaN;
        months = 0;
        journey = undefined;
        earth.hidden = true;
        const stellar = /^(HIP|Gaia|FS) /.test(id);
        sheet.classList.toggle('stellar', stellar);
        head.style.setProperty('--star', stellar && entry.accent ? entry.accent : '');
        const curated = Object.hasOwn(entries, id);
        sheet.classList.toggle('basic-star', !curated);
        magnitude.hidden = curated;
        if (!curated)
            magnitude.textContent = copy.facts[0].join('  ');
        distance.hidden = true;
        earth.removeAttribute('aria-label');
        intro.hidden = !curated;
        const label = name(id);
        const longId = label === id && id.startsWith('Gaia ');
        title.textContent = longId ? (copy.subtitle || (zh ? '恒星' : 'Star')) : label;
        subtitle.textContent = longId ? id : copy.subtitle;
        intro.replaceChildren();
        let rest = curated ? copy.intro : '';
        for (const [i, word] of (copy.highlights ?? []).entries()) {
            const index = rest.indexOf(word);
            if (index < 0)
                continue;
            intro.append(rest.slice(0, index));
            add(intro, 'em', word, 'tone-' + i);
            rest = rest.slice(index + word.length);
        }
        intro.append(rest);
        guide.hidden = !entry.guide || options.showGuide === false;
        highlight(withGuide && !guide.hidden ? entry.guide : undefined);
        art.replaceChildren();
        art.hidden = !entry.image || options.showIllustration === false || !!entry.photo || id === 'Sun' || id === 'Moon';
        if (entry.image && !art.hidden) {
            const img = add(art, 'img');
            img.alt = '';
            img.onerror = () => img.remove();
            img.src = entry.image;
        }
        facts.replaceChildren();
        for (const [label, value] of copy.facts) {
            const item = add(facts, 'div');
            add(item, 'small', label);
            add(item, 'strong', value);
        }
        observation.textContent = '';
        observation.hidden = options.showObservation === false;
        chapters.replaceChildren();
        related.replaceChildren();
        const first = entry.questions?.[0]?.[lang];
        if (first && options.showQuestions !== false)
            card('explore', first.summary || first.body.split('\n')[0], first);
        card('sky', copy.intro);
        if (options.showStories !== false) {
            for (const [i, item] of (copy.stories ?? []).entries()) {
                card(i ? 'culture' : 'myth', item.summary || item.body.split('\n')[0], item);
            }
            if (copy.poem)
                card('poem', copy.poem.summary || copy.poem.quote || copy.poem.body.split('\n')[0], copy.poem);
            if (copy.observation)
                card('observation', copy.observation.summary || copy.observation.quote || copy.observation.body.split('\n')[0], copy.observation);
        }
        enableJourney(entry.lightMonths ?? Math.round((entry.lightYears ?? 0) * 12));
        article.replaceChildren();
        if (entry.photo && options.showIllustration !== false) {
            const figure = add(article, 'figure', '', 'sky-photo');
            const image = add(figure, 'img');
            image.alt = label;
            image.onerror = () => figure.remove();
            image.src = entry.photo.src;
            add(figure, 'figcaption', entry.photo.credit + ' · CC BY 4.0');
        }
        if (cards?.has(id)) {
            const group = add(article, 'section', '', 'star-data');
            // Append to this card's own node so a late fetch cannot populate a different star.
            cards.measurements(id, curated).then(({ rows, note, lightYears }) => {
                if (!group.isConnected || !rows.length)
                    return;
                if (lightYears && current === id) {
                    const label = zh ? '距离约 ' + lightYears + ' 光年' : 'Distance ≈ ' + lightYears + ' ly';
                    if (options.showLightTravel === false) {
                        distance.textContent = label;
                        distance.hidden = false;
                    }
                    else {
                        earth.textContent = label + '  ›';
                        earth.setAttribute('aria-label', label + ' · ' + labels.earth);
                        enableJourney(Math.round(lightYears * 12));
                    }
                }
                add(group, 'h3', zh ? '星表参数' : 'Stellar parameters');
                const list = add(group, 'dl');
                for (const [label, value] of rows) {
                    add(list, 'dt', label);
                    add(list, 'dd', value);
                }
                if (note)
                    add(group, 'small', note);
            });
        }
        for (const [heading, text] of copy.sections) {
            add(article, 'h3', heading);
            add(article, 'p', text);
        }
        if (cards?.has(id) && options.showObservation !== false) {
            add(article, 'h3', zh ? '未来 24 小时 · 几何估算' : 'Next 24 hours · geometric estimate');
            add(article, 'p', '', 'star-horizon');
        }
        if (entry.source)
            source(article, entry.source);
        for (const target of relatedIds(entry)) {
            const link = add(related, 'button', (zh ? '继续寻星  ·  ' : 'Explore  ·  ') + name(target) + '  →');
            link.onclick = () => go(target);
        }
        sheet.hidden = false;
        summaryScroll = 0;
        resize(1);
    }
    function drawGuide(ctx, points) {
        if (!active)
            return;
        const nodes = active.ids.map(id => points.get(id));
        if (!nodes.every(p => p !== undefined)) {
            hint.hidden = false;
            return;
        }
        hint.hidden = true;
        ctx.save();
        ctx.strokeStyle = entries[current].accent ?? '#aee8ff';
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 6;
        ctx.lineWidth = 1.5;
        ctx.setLineDash(active.closed ? [5, 5] : []);
        ctx.beginPath();
        for (const p of nodes)
            ctx.lineTo(p.x, p.y);
        if (active.closed)
            ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
        const gap = Math.hypot(nodes[1].x - nodes[0].x, nodes[1].y - nodes[0].y);
        const radius = Math.max(3, Math.min(active.closed ? 10 : 9, gap * .38));
        for (const p of nodes) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.restore();
    }
    const guides = Object.entries(entries).flatMap(([id, { guide }]) => options.showGuide !== false && guide?.searchable ? [{ id, label: guide[lang], names: [guide.zh, guide.en] }] : []);
    const bearings = zh ? ['北方', '东北', '东方', '东南', '南方', '西南', '西方', '西北'] : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    let lastObservation;
    function updateHorizon() {
        if (!cards || !lastObservation)
            return;
        const line = article.querySelector('.star-horizon');
        if (!line)
            return;
        const { located, ms } = lastObservation;
        const value = located ? cards.horizon(current, ms) : (zh ? '设置观测地点后可查看升落时间' : 'Set a location to see rise and set times');
        if (line.textContent !== value)
            line.textContent = value;
    }
    return { show, drawGuide, guides, has, get guiding() { return !!active; }, get current() { return current; },
        read, findGuides, highlightGuide,
        storyIds: Object.keys(entries).filter(id => entries[id][lang].stories?.length),
        get inset() { return !sheet.hidden && level === 1 ? sheet.offsetHeight : 0; },
        update(d, located, ms) {
            observed = ms;
            updateJourney(ms);
            if (observation.hidden)
                return;
            lastObservation = { ms, located };
            if (level === 2 && chapter === 'sky')
                updateHorizon();
            observation.textContent = !located ? (zh ? '设置观测地点后可查看方位' : 'Set location for local coordinates') :
                (d.alt < 0 ? (zh ? '地平线下' : 'Below horizon') : bearings[Math.round(d.az / 45) % 8]) +
                    (zh ? '   ·   高度 ' : '   ·   Alt ') + d.alt.toFixed(1) + '°' + (zh ? '   方位 ' : '   Az ') + d.az.toFixed(1) + '°';
        } };
}
