// JPL approximate planetary positions, 1800–2050, Table 1. J2000 ecliptic.
import { rad, localFrame } from './sky.js';
const elements = {
    Mercury: [.38709927, .20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593, .00000037, .00001906, -.00594749, 149472.67411175, .16047689, -.12534081],
    Venus: [.72333566, .00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, .00000390, -.00004107, -.00078890, 58517.81538729, .00268329, -.27769418],
    Earth: [1.00000261, .01671123, -.00001531, 100.46457166, 102.93768193, 0, .00000562, -.00004392, -.01294668, 35999.37244981, .32327364, 0],
    Mars: [1.52371034, .09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891, .00001847, .00007882, -.00813131, 19140.30268499, .44441088, -.29257343],
    Jupiter: [5.202887, .04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -.00011607, -.00013253, -.00183714, 3034.74612775, .21252668, .20469106],
    Saturn: [9.53667594, .05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -.00125060, -.00050991, .00193609, 1222.49362201, -.41897216, -.28867794],
    Uranus: [19.18916464, .04725744, .77263783, 313.23810451, 170.95427630, 74.01692503, -.00196176, -.00004397, -.00242939, 428.48202785, .40805281, .04240589],
    Neptune: [30.06992276, .00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, .00026291, .00005105, .00035372, 218.45945325, -.32241464, -.00508664]
};
const sin = (d) => Math.sin(d * rad), cos = (d) => Math.cos(d * rad);
function orbit(name, t) {
    const row = elements[name];
    const [a, e, i, l, p, n] = row.slice(0, 6).map((v, k) => v + t * row[k + 6]);
    const mean = ((l - p) % 360) * rad;
    let eccentric = mean;
    for (let k = 0; k < 7; k++)
        eccentric -= (eccentric - e * Math.sin(eccentric) - mean) / (1 - e * Math.cos(eccentric));
    const x = a * (Math.cos(eccentric) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(eccentric);
    const u = x * cos(p - n) - y * sin(p - n), v = x * sin(p - n) + y * cos(p - n);
    return [u * cos(n) - v * sin(n) * cos(i), u * sin(n) + v * cos(n) * cos(i), v * sin(i)];
}
// Earth's node is zero in this model, so its inclination is a rotation
// about the same x-axis as the J2000 obliquity.
const obliquity = 23.43928;
export function eclipticTilt(ms) {
    const t = (ms / 86400000 - 10957.5) / 36525;
    return obliquity + elements.Earth[2] + t * elements.Earth[8];
}
const bodies = ['Sun', ...Object.keys(elements).filter(id => id !== 'Earth')];
// A visibility plan needs the Sun and at most one moving target at each sample.
// Omitting the target keeps the full set for the live chart.
export function solarDirections(site, ms, target) {
    const days = ms / 86400000 - 10957.5, t = days / 36525, earth = orbit('Earth', t);
    const frame = localFrame(site, ms);
    const positions = new Map();
    const equatorial = (x, y, z, tilt) => {
        const ey = y * cos(tilt) - z * sin(tilt), ez = y * sin(tilt) + z * cos(tilt);
        return [Math.atan2(ey, x) / rad, Math.atan2(ez, Math.hypot(x, ey)) / rad];
    };
    for (const id of bodies) {
        if (target !== undefined && id !== 'Sun' && id !== target)
            continue;
        const v = id === 'Sun' ? [0, 0, 0] : orbit(id, t);
        positions.set(id, frame(...equatorial(v[0] - earth[0], v[1] - earth[1], v[2] - earth[2], obliquity)));
    }
    if (target !== undefined && target !== 'Moon')
        return positions;
    // Leading periodic terms of lunar longitude, latitude and distance (of date).
    const l = 218.31645 + 13.17639648 * days, m = 134.9634 + 13.06499295 * days;
    const d = 297.8502 + 12.19074912 * days, f = 93.2721 + 13.22935024 * days, s = 357.5291 + .98560028 * days;
    const lon = l + 6.289 * sin(m) + 1.274 * sin(2 * d - m) + .658 * sin(2 * d) + .214 * sin(2 * m) - .186 * sin(s) - .114 * sin(2 * f);
    const lat = 5.128 * sin(f) + .280 * sin(m + f) + .277 * sin(m - f) + .173 * sin(2 * d - f);
    const distance = 385001 - 20905 * cos(m) - 3699 * cos(2 * d - m) - 2956 * cos(2 * d);
    const [ra, dec] = equatorial(cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat), 23.4393 - .013 * t);
    const hour = 280.46061837 + 360.98564736629 * days + site.lon - ra;
    const east = -cos(dec) * sin(hour), north = sin(dec) * cos(site.lat) - cos(dec) * cos(hour) * sin(site.lat);
    const up = sin(dec) * sin(site.lat) + cos(dec) * cos(hour) * cos(site.lat) - 6371 / distance;
    positions.set('Moon', { az: (Math.atan2(east, north) / rad + 360) % 360, alt: Math.atan2(up, Math.hypot(east, north)) / rad });
    return positions;
}
// Equatorial radii (km) and AU from JPL Solar System Dynamics:
// https://ssd.jpl.nasa.gov/planets/phys_par.html
const radiusKm = {
    Mercury: 2440.53, Venus: 6051.8, Mars: 3396.19, Jupiter: 71492, Saturn: 60268, Uranus: 25559, Neptune: 24764
};
function geometry(id, ms) {
    const t = (ms / 86400000 - 10957.5) / 36525;
    const body = orbit(id, t), earth = orbit('Earth', t);
    const sight = body.map((x, i) => x - earth[i]);
    const r = Math.hypot(...body), d = Math.hypot(...sight);
    const cosine = body.reduce((sum, x, i) => sum + x * sight[i], 0) / (r * d);
    return { r, d, cosine: Math.max(-1, Math.min(1, cosine)) };
}
export function phaseCosine(id, ms) {
    return geometry(id, ms).cosine;
}
// Approximate V magnitude at unit distances for the chart, using geocentric
// phase curves from Mallama & Hilton (2018), https://arxiv.org/abs/1808.01973.
// Omit ring tilt, rotational/seasonal corrections and long-term albedo changes.
function unitMagnitude(id, a) {
    switch (id) {
        case 'Mercury': return -.613 + a * (.06328 + a * (-.0016336 + a * (3.3644e-5 + a * (-3.4265e-7 + a * (1.6893e-9 - a * 3.0334e-12)))));
        case 'Venus': return a > 163.7 ? 236.05828 + a * (-2.81914 + a * .00839034)
            : -4.384 + a * (-.001044 + a * (.0003687 + a * (-2.814e-6 + a * 8.938e-9)));
        case 'Mars': return -1.601 + a * (.02267 - a * .0001302);
        case 'Jupiter': return -9.395 + a * (-.00037 + a * .000616);
        case 'Saturn': return -8.95 + a * (-.00037 + a * .000616);
        case 'Uranus': return -7.11;
        case 'Neptune': return -7;
        default: throw Error('Unknown planet ' + id);
    }
}
export function planetAppearance(id, ms) {
    const { r, d, cosine } = geometry(id, ms);
    return {
        magnitude: 5 * Math.log10(r * d) + unitMagnitude(id, Math.acos(cosine) / rad),
        angularRadius: Math.asin(radiusKm[id] / (149597870.7 * d)) / rad
    };
}
