export const rad = Math.PI / 180;
export const wrap = (x) => ((x % 360) + 360) % 360;
export const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
export function validSite(s) {
    return !!s && Number.isFinite(s.lat) && Number.isFinite(s.lon) && Math.abs(s.lat) <= 90 && Math.abs(s.lon) <= 180;
}
const normalize = (s) => s.toLowerCase().replace(/\s/g, '');
const queryText = (s) => normalize(s).replace(/在(?:哪里|那里|哪儿|哪|何处)[呢呀啊]?[？?。]*$/, '');
export function searchTargets(targets, query, find) {
    const number = queryText(query).match(/^(?:gaia(?:dr3)?)?([1-9]\d{12,18})$/)?.[1];
    if (!number)
        return search(targets.values(), query);
    const id = 'Gaia ' + number, known = targets.get(id);
    if (known)
        return [known];
    if (!find)
        return [];
    return find(BigInt(number)).then(star => {
        if (!star || star[0] !== id)
            return [];
        targets.set(id, star);
        return [star];
    });
}
const groups = new Map([
    ['星系', 'galaxy'], ['galaxy', 'galaxy'], ['galaxies', 'galaxy'],
    ['星云', 'nebula'], ['nebula', 'nebula'], ['nebulae', 'nebula'],
    ['星团', 'cluster'], ['cluster', 'cluster'], ['clusters', 'cluster'],
    ['深空天体', 'all'], ['deepsky', 'all']
]);
// Cache names per object, not per iterable. The catalogue can gain targets
// while open, and a name extension can edit an existing star's aliases in place.
const nameCache = new WeakMap();
function searchNames(star) {
    const cached = nameCache.get(star), aliases = star[7];
    if (cached) {
        const { source } = cached;
        if (source[0] === star[0] && source[1] === star[4] && source[2] === star[5] &&
            source.length === 3 + (aliases?.length ?? 0) && !aliases?.some((name, i) => name !== source[i + 3]))
            return cached.terms;
    }
    const source = [star[0], star[4], star[5], ...aliases ?? []];
    const terms = source.map(normalize);
    nameCache.set(star, { source, terms });
    return terms;
}
export function search(stars, query) {
    const q = queryText(query);
    if (!q)
        return [];
    const group = groups.get(q);
    if (group) {
        const results = [];
        for (const s of stars)
            if (s.deepSky && (group === 'all' || group === s.deepSky.kind))
                results.push(s);
        return results;
    }
    const exact = [], partial = [];
    const contains = (name) => name.includes(q);
    for (const star of stars) {
        const names = searchNames(star);
        if (names.includes(q))
            exact.push(star);
        else if (partial.length < 12 && names.some(contains))
            partial.push(star);
    }
    return [...exact, ...partial].slice(0, 12);
}
// Precess equatorial J2000 directions to the mean equator of date (IAU 1976).
export function localFrame(site, utc) {
    const days = utc / 86400000 - 10957.5, t = days / 36525;
    const sidereal = wrap(280.46061837 + 360.98564736629 * days + 0.000387933 * t * t + site.lon) * rad;
    const zeta = (2306.2181 * t + .30188 * t * t + .017998 * t ** 3) * rad / 3600;
    const z = (2306.2181 * t + 1.09468 * t * t + .018203 * t ** 3) * rad / 3600;
    const theta = (2004.3109 * t - .42665 * t * t - .041833 * t ** 3) * rad / 3600;
    const phi = site.lat * rad;
    // These rotations are shared by every star in the same observation frame.
    const cosTheta = Math.cos(theta), sinTheta = Math.sin(theta);
    const cosHour = Math.cos(sidereal - z), sinHour = Math.sin(sidereal - z);
    const cosPhi = Math.cos(phi), sinPhi = Math.sin(phi);
    return (ra, dec) => {
        const a = ra * rad + zeta, d = dec * rad;
        const cosA = Math.cos(a), cosD = Math.cos(d), sinD = Math.sin(d);
        const x = cosTheta * cosD * cosA - sinTheta * sinD;
        const y = cosD * Math.sin(a);
        const pole = sinTheta * cosD * cosA + cosTheta * sinD;
        const meridian = x * cosHour + y * sinHour;
        const east = y * cosHour - x * sinHour;
        const north = pole * cosPhi - meridian * sinPhi;
        const up = pole * sinPhi + meridian * cosPhi;
        return { az: wrap(Math.atan2(east, north) / rad), alt: Math.asin(clamp(up, -1, 1)) / rad };
    };
}
// The configured field spans the short side. Stereographic radius is
// 2 tan(angle / 2) in focal lengths, perspective radius is tan(angle).
export function focalLength(fov, w, h, fixed) {
    const divisor = fixed ? 4 : 2;
    return Math.min(w, h) / (divisor * Math.tan(fov * rad / divisor));
}
export function rayAngle(radius, fixed) {
    return fixed ? 2 * Math.atan(radius / 2) : Math.atan(radius);
}
export function screenProject(view, roll, fov, w, h, stereographic = true) {
    const tilt = view.alt * rad, r = roll * rad;
    const cosTilt = Math.cos(tilt), sinTilt = Math.sin(tilt), cosRoll = Math.cos(r), sinRoll = Math.sin(r);
    const scale = focalLength(fov, w, h, stereographic);
    function pixel(x, y, depth) {
        if (stereographic) {
            // Preserve local angles as a star group moves off axis. The
            // antipode projects to infinity and must never land at centre.
            const denominator = 1 + depth;
            const factor = 2 * scale / Math.max(1e-7, denominator);
            return { x: w / 2 + factor * x, y: h / 2 + factor * y, dx: x, dy: y, depth: denominator > 1e-7 ? 1 : -1 };
        }
        return { x: w / 2 + scale * x / Math.max(.001, depth), y: h / 2 + scale * y / Math.max(.001, depth), depth, dx: x, dy: y };
    }
    function rotate(p, project) {
        const delta = (p.az - view.az) * rad, alt = p.alt * rad;
        const cosAlt = Math.cos(alt), sinAlt = Math.sin(alt);
        const right = Math.sin(delta) * cosAlt;
        const forward = Math.cos(delta) * cosAlt;
        const up = sinAlt * cosTilt - forward * sinTilt;
        const depth = sinAlt * sinTilt + forward * cosTilt;
        const x = right * cosRoll + up * sinRoll, y = right * sinRoll - up * cosRoll;
        return project ? pixel(x, y, depth) : { x, y, depth, dx: x, dy: y };
    }
    const project = (p) => rotate(p, true);
    // A fixed sky mesh needs only three rotations per frame. Apply that basis
    // directly to its unit vectors, avoiding a round trip through az/alt.
    project.fromAxes = ([a, b, c]) => {
        const u = rotate(a, false), v = rotate(b, false), z = rotate(c, false);
        const depth = (x, y, h) => x * u.depth + y * v.depth + h * z.depth;
        const point = (x, y, h) => pixel(x * u.x + y * v.x + h * z.x, x * u.y + y * v.y + h * z.y, depth(x, y, h));
        // A cone through the padded corners encloses the whole viewport.
        // Reject directions outside it with a dot product before projecting.
        point.inField = (margin, extraDegrees = 0) => {
            const edge = Math.hypot(w / 2 + margin, h / 2 + margin) / scale;
            const angle = rayAngle(edge, stereographic) + extraDegrees * rad;
            // Packed faint-star vectors have Float32 rounding error.
            const minimum = Math.cos(Math.min(Math.PI, angle)) - 1e-7;
            return (x, y, h) => depth(x, y, h) >= minimum;
        };
        return point;
    };
    return project;
}
