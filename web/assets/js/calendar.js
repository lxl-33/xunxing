import { localFrame, rad } from './sky.js';
import { solarDirections } from './solar.js';
const minute = 60000, hour = 60 * minute;
// NASA GSFC, Fred Espenak. Polynomial Besselian elements, TT ±3 h.
// https://eclipse.gsfc.nasa.gov/SEbeselm/SEbeselm2001/SE2027Feb06Abeselm.html
// https://eclipse.gsfc.nasa.gov/SEbeselm/SEbeselm2001/SE2027Aug02Tbeselm.html
const eclipses = [
    { epoch: Date.UTC(2027, 1, 6, 16), dt: 71.6, tan: .0047426, tan2: .0047190, l2: [.025661, -.000065, -.0000100],
        x: [.111743, .4664823, -.0000325, -.0000032], y: [-.273277, .203184, .0001025, -.0000025],
        d: [-15.54794, .012383, .000004], l: [.571927, -.0000653, -.0000101], mu: [56.49306, 15.000512] },
    { epoch: Date.UTC(2027, 7, 2, 10), dt: 71.7, tan: .0046064, tan2: .0045834, l2: [-.015464, .0000137, -.0000128],
        x: [-.019645, .5447105, -.0000444, -.0000091], y: [.160063, -.2111569, -.0001217, .0000037],
        d: [17.76247, -.010181, -.000004], l: [.530596, .0000138, -.0000128], mu: [328.42249, 15.002093] }
];
function eclipseWindow(site, e) {
    const phi = site.lat * rad, u = Math.atan(.99664719 * Math.tan(phi));
    const a = Math.cos(u), b = .99664719 * Math.sin(u);
    let start = 0, end = 0, major = false;
    for (let i = -180; i <= 180; i++) {
        const poly = (p) => p.reduceRight((v, k) => v * (i / 60) + k, 0);
        const h = (poly(e.mu) + site.lon - e.dt / 240) * rad, d = poly(e.d) * rad;
        const x = a * Math.sin(h), y = b * Math.cos(d) - a * Math.cos(h) * Math.sin(d);
        const z = b * Math.sin(d) + a * Math.cos(h) * Math.cos(d);
        const distance = Math.hypot(poly(e.x) - x, poly(e.y) - y);
        if (z <= 0 || distance >= poly(e.l) - z * e.tan)
            continue;
        // Inside the local umbra or antumbra, not just the penumbra.
        if (distance < Math.abs(poly(e.l2) - z * e.tan2))
            major = true;
        end = e.epoch + i * minute - Math.round(e.dt / 60) * minute;
        start || (start = end);
    }
    return start < end ? { start, end, major } : null;
}
// IMO 2027 Meteor Shower Calendar, peak estimates and J2000 radiants.
// https://www.imo.net/files/data/calendar/cal2027.pdf
const showers = [
    { major: true, zh: '象限仪座流星雨', en: 'Quadrantids', peak: Date.UTC(2027, 0, 4, 3, 25), ra: 230, dec: 49 },
    { major: false, zh: '天琴座流星雨', en: 'April Lyrids', peak: Date.UTC(2027, 3, 23, 1, 40), ra: 271, dec: 34 },
    { major: true, zh: '英仙座流星雨', en: 'Perseids', peak: Date.UTC(2027, 7, 13, 9), ra: 48, dec: 58 },
    { major: true, zh: '双子座流星雨', en: 'Geminids', peak: Date.UTC(2027, 11, 14, 20), ra: 112, dec: 33 }
];
export function events(site, now, zh) {
    const list = [];
    for (const e of eclipses) {
        const window = eclipseWindow(site, e);
        if (window && window.end > now)
            list.push({ ...window, title: zh ? '日食' : 'Solar eclipse', solar: true });
    }
    for (const s of showers) {
        let best = -Infinity, start = 0;
        // Compare one-hour slots near maximum. An observing suggestion, not a rate prediction.
        for (let t = Math.floor(s.peak / hour) * hour - 14 * hour; t <= s.peak + 14 * hour; t += hour / 2) {
            const alt = (ms) => localFrame(site, ms)(s.ra, s.dec).alt;
            const dark = (ms) => solarDirections(site, ms, 'Sun').get('Sun').alt <= -12;
            if (!dark(t) || !dark(t + hour) || Math.min(alt(t), alt(t + hour)) < 15)
                continue;
            const mid = t + hour / 2, score = alt(mid) - 3 * Math.abs(mid - s.peak) / hour;
            if (score > best) {
                best = score;
                start = t;
            }
        }
        if (start && start + hour > now)
            list.push({ title: zh ? s.zh : s.en, start, end: start + hour, solar: false, major: s.major });
    }
    return list.sort((a, b) => a.start - b.start);
}
export function calendar(locale, getSite, dialog) {
    const bridge = window.Xunxing;
    const zh = locale.startsWith('zh');
    const content = document.getElementById('calendar-list');
    const toggle = document.querySelector('#calendar-notify');
    const status = document.getElementById('calendar-status');
    const format = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const safety = zh ? '全程使用合规日食眼镜，切勿直视太阳。' : 'Use certified eclipse glasses throughout. Never look directly at the Sun.';
    function sync(on, ask = false) {
        const site = getSite();
        bridge?.saveAlerts(on && site ? JSON.stringify(events(site, Date.now(), zh).map(e => ({ ...e, zh, safety }))) : '', ask);
    }
    function render() {
        const site = getSite(), now = Date.now();
        content.replaceChildren();
        const list = site ? events(site, now, zh) : [];
        const row = (tag, value) => {
            const node = document.createElement(tag);
            node.textContent = value;
            content.append(node);
        };
        if (!site)
            row('p', zh ? '请先在工具中设置观测地点。' : 'Set an observing site in Tools first.');
        else {
            row('small', zh ? '2027 精选 · 设备时间 · 未计天气和遮挡' : '2027 highlights · Device time · Weather and obstructions excluded');
            for (const e of list) {
                row('h3', e.title + (e.major ? (zh ? ' · 重点' : ' · Major') : ''));
                row('b', format.formatRange(e.start, e.end));
                if (e.solar)
                    row('p', safety);
            }
            if (!list.length)
                row('p', zh ? '该地点暂无后续推荐时段。' : 'No more suggested windows for this site.');
        }
        toggle.parentElement.hidden = !bridge?.alertsOn;
        toggle.checked = bridge?.alertsOn?.() ?? false;
        toggle.disabled = !toggle.checked && !list.some(e => e.start > now + 24 * hour);
        status.textContent = toggle.checked && !bridge?.alertsAllowed() ? (zh ? '系统通知已关闭，请在系统设置中允许通知。' : 'Enable notifications in system settings.') : '';
    }
    toggle.onchange = () => { sync(toggle.checked, true); render(); };
    window.addEventListener('xunxingReopen', () => { if (dialog.open)
        render(); });
    window.addEventListener('calendarPermission', () => { if (dialog.open)
        render(); });
    return { render, refresh: () => { if (bridge?.alertsOn?.())
            sync(true); } };
}
