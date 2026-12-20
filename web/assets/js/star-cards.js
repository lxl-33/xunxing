import { stellarParameters } from './star-physics.js';
import { starColor } from './star-style.js';
import { starHorizon } from './observation-plan.js';
function tone(bv, zh) {
    if (bv == null)
        return '—';
    const i = bv < 0 ? 0 : bv < .2 ? 1 : bv < .52 ? 2 : bv < .8 ? 3 : bv < 1.3 ? 4 : bv < 1.7 ? 5 : 6;
    return (zh ? ['蓝白', '冷白', '白', '黄白', '浅黄', '橙黄', '橙红'] :
        ['Blue-white', 'Cool white', 'White', 'Warm white', 'Yellow', 'Orange', 'Red-orange'])[i];
}
export function starCards(targets, region, site, zh, file) {
    const parameters = stellarParameters(file);
    const has = (id) => /^(HIP|Gaia|FS) \d+$/.test(id) && targets.has(id);
    function entry(id) {
        const s = targets.get(id);
        const [, ra, dec, mag, cn, en, bv, aliases] = s;
        const constellation = region(s);
        function copy(chinese) {
            const names = [chinese ? en : cn, ...aliases ?? []].filter(Boolean);
            const colour = tone(bv, chinese);
            const facts = [
                [chinese ? '视星等' : 'Magnitude', mag.toFixed(2)],
                [chinese ? '星色' : 'Colour', colour],
                ['B−V', bv == null ? '—' : bv.toFixed(2)]
            ];
            const subtitle = [constellation, (chinese ? cn : en) ? id : ''].filter(Boolean).join('  ·  ');
            const intro = chinese ?
                (bv == null ? '这颗星缺少可靠的色指数，星图以白色显示。' :
                    '这颗星的星光偏' + colour + '色。' + (mag > 6 ? '适合用双筒望远镜观察，放大星图可辨认周围的暗星。' :
                        '可与附近亮度相近的星比较颜色，暗处肉眼看到的色彩通常更淡。')) :
                (bv == null ? 'A reliable colour index is unavailable. This star is shown in white.' :
                    'Its light appears ' + colour.toLowerCase() + '. ' + (mag > 6 ? 'Try binoculars and zoom in to match the surrounding pattern.' :
                        'Compare nearby stars of similar brightness. Colours often look subtler to the eye.'));
            const sections = [
                [chinese ? '星表坐标' : 'Equatorial coordinates',
                    (chinese ? '赤经 ' : 'RA ') + ra.toFixed(4) + '°  ·  ' + (chinese ? '赤纬 ' : 'Dec ') + dec.toFixed(4) + '°'],
                [chinese ? '星色与亮度' : 'Colour and brightness', chinese ?
                        '视星等越小，星星看起来越亮。B−V 是蓝光和可见光两个波段的星等差，数值越大通常越偏红。' :
                        'Lower magnitudes mean brighter stars. B−V compares the blue and visual bands. Higher values generally indicate redder light.']
            ];
            if (names.length)
                sections.unshift([chinese ? '其他名称' : 'Other names', names.join(' · ')]);
            return { subtitle, intro, facts, sections };
        }
        return { zh: copy(true), en: copy(false), related: '', source: 'Stellarium · Hipparcos / Gaia DR3',
            accent: 'rgb(' + starColor(bv, 1) + ')' };
    }
    const format = new Intl.DateTimeFormat(zh ? 'zh-CN' : 'en-GB', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    let last = '', minute = NaN, text = '';
    let events;
    function horizon(id, ms) {
        const observer = site();
        if (!observer || !has(id))
            return '';
        const key = [id, observer.lat, observer.lon].join('/');
        const next = Math.floor(ms / 60000);
        if (!events || key !== last) {
            events = starHorizon(targets.get(id), observer);
            last = key;
        }
        else if (next === minute)
            return text;
        minute = next;
        const plan = events(minute * 60000);
        const time = (dates) => dates.map(d => format.format(new Date(d))).join(' / ') || '—';
        const above = plan.horizon === 'always_above';
        text = plan.horizon === 'crosses' ?
            (zh ? '升起 ' : 'Rise ') + time(plan.rises) + '  ·  ' + (zh ? '落下 ' : 'Set ') + time(plan.sets) :
            above ? (zh ? '全天在地平线上方' : 'Always above the horizon') : (zh ? '全天在地平线下方' : 'Always below the horizon');
        return text;
    }
    async function measurements(id, curated) {
        const data = await parameters(id);
        const rows = [];
        const star = targets.get(id);
        if (curated && star) {
            rows.push([zh ? '星表编号' : 'Identifier', id]);
            if (star[6] != null)
                rows.push(['B−V', star[6].toFixed(2)]);
            rows.push([zh ? '赤经 · 赤纬' : 'RA · Dec', star[1].toFixed(4) + '° · ' + star[2].toFixed(4) + '°']);
        }
        if (data?.spectrum)
            rows.push([zh ? '光谱型' : 'Spectrum', data.spectrum]);
        if (data?.temperature)
            rows.push([zh ? '有效温度' : 'Effective temperature', '≈ ' + Math.round(data.temperature / 10) * 10 + ' K']);
        if (data?.lightYears && !curated)
            rows.push([zh ? '距离' : 'Distance', '≈ ' + data.lightYears + (zh ? ' 光年' : ' ly')]);
        const gaia = data?.temperature || data?.model;
        const origin = gaia ? 'Gaia DR3 · GSP-Phot' : '';
        const distance = data?.lightYears && !curated && !data.model ? (zh ? '星表视差估算' : 'Parallax estimate') : '';
        return { rows, lightYears: curated ? null : data?.lightYears, note: [origin, distance].filter(Boolean).join('  ·  ') };
    }
    return { has, entry, horizon, measurements };
}
