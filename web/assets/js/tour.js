import { clamp, rad } from './sky.js';
import { tourLibrary } from './tour-library.js';
import { tourVoice } from './tour-voice.js';
const node = (id) => document.getElementById('tour' + id);
const button = (id) => node(id);
// Center on the stars' mean unit vector, independent of sky rotation.
function center(stops) {
    let x = 0, y = 0, z = 0;
    for (const { star: [, ra, dec] } of stops) {
        x += Math.cos(ra * rad) * Math.cos(dec * rad);
        y += Math.sin(ra * rad) * Math.cos(dec * rad);
        z += Math.sin(dec * rad);
    }
    return [Math.atan2(y, x) / rad, Math.atan2(z, Math.hypot(x, y)) / rad];
}
export async function skyTour({ objects, name, zh, allowBatch, winterFov, changed, focus, leave }) {
    const overviewFov = Number.isFinite(winterFov) ? clamp(winterFov, 80, 110) : 92;
    const library = await tourLibrary(objects, zh, changed);
    const panel = node(''), heading = node('-name'), intro = node('-intro'), position = node('-position');
    const next = button('-next'), previous = button('-previous'), recenter = button('-recenter'), close = button('-close');
    const voice = tourVoice(button('-voice'), zh);
    const bridge = window.FieldSky;
    let active, index = 0, overview;
    const highlights = new Set();
    const status = () => {
        if (!active)
            return null;
        const { title, stops } = active, star = stops[index].star;
        return { title, index: index + 1, count: stops.length, id: star[0], name: name(star), overview: !!overview };
    };
    function exit() {
        if (!active)
            return;
        voice.stop();
        active = overview = undefined;
        highlights.clear();
        panel.hidden = true;
        bridge?.setReading?.(false);
        leave();
    }
    function show(i, review = false) {
        const { title, stops, overview: summary } = active;
        index = i;
        // Introduce the first corner in context. Only the closing overview is an extra step.
        const wide = review || !!summary && i === 0;
        overview = wide ? center(stops) : undefined;
        const { star, intro: copy } = stops[index];
        const upcoming = stops[index + 1];
        highlights.clear();
        if (summary)
            for (const stop of stops)
                highlights.add(stop.star[0]);
        else
            highlights.add(star[0]);
        panel.hidden = false;
        node('-title').textContent = title;
        node('-count').textContent = wide ? (zh ? '全景' : 'Overview') : (index + 1) + ' / ' + stops.length;
        node('-progress').style.setProperty('--completed', (index + 1) / stops.length * 100 + '%');
        heading.textContent = wide ? (zh ? '六星连成一圈' : 'The full hexagon') : name(star);
        node('-alias').textContent = zh && !wide && star[5] !== name(star) ? star[5] : '';
        position.textContent = '';
        intro.textContent = review ? summary : copy;
        intro.scrollTop = 0;
        voice.set(heading.textContent + (zh ? '。' : '. ') + intro.textContent);
        previous.disabled = index === 0;
        node('-advance').textContent = upcoming ? (zh ? '下一站' : 'Next') :
            summary && !wide ? (zh ? '看全景' : 'Overview') : (zh ? '结束游览' : 'Finish');
        node('-upcoming').textContent = upcoming ? name(upcoming.star) : '';
        focus(star, wide ? overviewFov : summary ? undefined : 34);
        bridge?.setReading?.(true);
    }
    function step(action) {
        if (!active)
            return { error: 'no_tour' };
        if (action === 'exit')
            exit();
        else if (action === 'previous') {
            if (!index)
                return { error: 'first_stop' };
            show(overview ? index : index - 1);
        }
        else if (action === 'recenter')
            show(index, !!overview && index > 0);
        else if (index + 1 < active.stops.length)
            show(index + 1);
        else if (active.overview && !overview)
            show(index, true);
        else
            exit();
        return { tour: status() };
    }
    // Validate the whole route before replacing a running tour or moving the sky.
    function start(plan) {
        const result = library.resolve(plan);
        if (!result.stops)
            return { ...result, tour: undefined };
        active = { title: plan.title.trim(), overview: plan.overview, stops: result.stops };
        for (const dialog of Array.from(document.querySelectorAll('dialog[open]')))
            dialog.close();
        for (const menu of Array.from(document.querySelectorAll('details.corner[open]')))
            menu.open = false;
        show(0);
        next.focus({ preventScroll: true });
        return { tour: status() };
    }
    function launch(route) {
        const plan = library.get(route);
        return plan ? start(plan) : { error: 'unknown_route', tour: undefined };
    }
    function run(tool, args) {
        if (tool === 'sky_tour_step') {
            const result = step(String(args.action));
            if (result.tour)
                document.querySelector('#chat-editor[open]')?.close();
            return result;
        }
        if (tool === 'sky_tour')
            return launch(String(args.route));
        if (tool === 'sky_tour_list')
            return library.list();
        if (tool === 'sky_tour_read')
            return library.read(String(args.route));
        if (tool === 'sky_tour_batch')
            return allowBatch ? library.batch(args.tours)
                : { error: 'feature_disabled', feature: 'tour.allowBatch' };
        if (tool === 'sky_tour_custom')
            return start({ title: String(args.title), stops: args.stops });
        return { error: 'unknown_tool' };
    }
    close.title = zh ? '退出游览' : 'Exit tour';
    recenter.title = zh ? '重新居中' : 'Recenter';
    for (const b of [close, recenter])
        b.setAttribute('aria-label', b.title);
    previous.textContent = zh ? '上一站' : 'Previous';
    close.onclick = exit;
    next.onclick = () => step('next');
    previous.onclick = () => step('previous');
    recenter.onclick = () => step('recenter');
    function back() {
        if (!active)
            return;
        const dialog = document.querySelector('dialog[open]');
        if (dialog)
            dialog.close();
        else if (overview && index > 0)
            show(index);
        else
            exit();
    }
    window.addEventListener('fieldSkyDetailsBack', back);
    document.addEventListener('keydown', e => {
        if (!active || document.querySelector('dialog[open]'))
            return;
        if (e.key === 'Escape')
            back();
        if (e.key === 'ArrowRight')
            step('next');
        if (e.key === 'ArrowLeft')
            step('previous');
    });
    function update(alt, day) {
        const text = overview || alt == null ? (zh ? '模拟星空' : 'Simulated sky') :
            (alt < 0 ? (zh ? '地平线下' : 'Below horizon') : day ? (zh ? '白昼' : 'Daylight') : (zh ? '高度' : 'Altitude')) + ' ' + alt.toFixed(1) + '°';
        if (position.textContent !== text)
            position.textContent = text;
    }
    function draw(ctx, project, w, h) {
        if (!active?.overview)
            return;
        const points = active.stops.map(s => project(s.star));
        ctx.save();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = '#f4cf88';
        ctx.shadowColor = '#dc992a88';
        ctx.shadowBlur = 5;
        // Keep the outline continuous while brightening the edges already travelled.
        for (let k = 0; k < points.length; k++) {
            const p = points[k], q = points[(k + 1) % points.length];
            const length = Math.hypot(q.x - p.x, q.y - p.y);
            if (p.depth <= 0 || q.depth <= 0 || length < 24 || length > Math.min(w, h) * 1.6)
                continue;
            const visited = overview || k < index;
            ctx.globalAlpha = visited ? .9 : .55;
            const dx = (q.x - p.x) / length, dy = (q.y - p.y) / length;
            const a = !overview && k === index ? 16 : 8, b = !overview && (k + 1) % points.length === index ? 16 : 8;
            ctx.beginPath();
            ctx.moveTo(p.x + dx * a, p.y + dy * a);
            ctx.lineTo(q.x - dx * b, q.y - dy * b);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.font = '500 13px "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowColor = '#000';
        ctx.textBaseline = 'middle';
        for (const [k, p] of points.entries()) {
            if (p.depth <= 0 || p.x < 0 || p.y < 0 || p.x > w || p.y > h)
                continue;
            if (overview || k !== index) {
                ctx.beginPath();
                ctx.arc(p.x, p.y, 6, 0, 2 * Math.PI);
                ctx.stroke();
            }
            const label = name(active.stops[k].star);
            const pad = ctx.measureText(label).width / 2 + 5;
            // Put names on the outside of the outline, away from the two edges.
            const before = points[(k + points.length - 1) % points.length], after = points[(k + 1) % points.length];
            const angle = Math.atan2(p.y * 2 - before.y - after.y, p.x * 2 - before.x - after.x);
            const dx = Math.cos(angle), dy = Math.sin(angle);
            const gap = !overview && k === index ? 24 : 18;
            const x = clamp(p.x + (gap + pad - 6) * dx, pad, w - pad);
            let y = clamp(p.y + gap * dy, 12, h - 12);
            if (Math.abs(x - p.x) < pad && Math.abs(y - p.y) < gap - 4)
                y = p.y > h / 2 ? p.y - gap : p.y + gap;
            ctx.save();
            ctx.strokeStyle = '#050b12d9';
            ctx.lineWidth = 3;
            ctx.strokeText(label, x, y);
            ctx.fillStyle = '#fff1d4';
            ctx.fillText(label, x, y);
            ctx.restore();
        }
        ctx.restore();
    }
    return { run, launch, find: library.find, byTitle: library.byTitle, status, exit, draw, update, highlights,
        get active() { return !!active; }, get outline() { return !!active?.overview; }, get overview() { return overview; } };
}
