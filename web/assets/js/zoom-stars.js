import { starColor } from './star-style.js';
import { clamp, rad } from './sky.js';
export function zoomLimit(base, fov, start, rate = 1.55) {
    // Leave a short fade interval beyond magnitude 9 at maximum zoom.
    return Math.min(9.35, base + rate * Math.max(0, Math.log2(start / fov)));
}
export function starFade(mag, base, limit) {
    if (mag <= base)
        return 1;
    const t = clamp((limit - mag) / .35, 0, 1);
    return t * t * (3 - 2 * t);
}
function vector(ra, dec) {
    const c = Math.cos(dec * rad);
    return [c * Math.cos(ra * rad), c * Math.sin(ra * rad), Math.sin(dec * rad)];
}
// The 648 tile centres are cheap to project. Decode only tiles that enter
// the field, keeping the packed bytes for the rest of the sky.
export function faintLayer(buffer) {
    const data = new DataView(buffer);
    const version = data.getUint32(0);
    const stride = version === 0x46535a33 ? 14 : version === 0x46535a32 ? 6 : 5;
    if (stride === 5 && version !== 0x46535a31)
        throw Error('Invalid faint star catalogue');
    let offset = 4, total = 0;
    const tiles = Array.from({ length: 648 }, (_, index) => {
        const count = data.getUint16(offset, true), start = offset + 2, first = total;
        total += count;
        offset = start + count * stride;
        const ra = index % 36 * 10, dec = Math.floor(index / 36) * 10 - 90;
        return { first, index, center: vector(ra + 5, dec + 5), ra, dec, start, count, stars: null };
    });
    if (offset !== buffer.byteLength)
        throw Error('Incomplete faint star catalogue');
    function unpack(tile) {
        const stars = new Float32Array(tile.count * 4);
        for (let i = 0, p = tile.start; i < stars.length; i += 4, p += stride) {
            const ra = tile.ra + data.getUint16(p, true) * 10 / 65535;
            const dec = tile.dec + data.getUint16(p + 2, true) * 10 / 65535;
            stars.set(vector(ra, dec), i);
            stars[i + 3] = 6 + data.getUint8(p + 4) * 3 / 255;
        }
        return stars;
    }
    function record(tile, j) {
        const index = tile.first + j, p = tile.start + j * stride, code = stride > 5 ? data.getUint8(p + 5) : 255;
        const id = stride === 14 ? 'Gaia ' + data.getBigUint64(p + 6, true) : 'FS ' + (index + 1);
        return [id, tile.ra + data.getUint16(p, true) * 10 / 65535,
            tile.dec + data.getUint16(p + 2, true) * 10 / 65535, 6 + data.getUint8(p + 4) * 3 / 255,
            '', '', code === 255 ? null : code * 4 / 254 - .5, [], index];
    }
    function find(key) {
        if (stride !== 14 || key <= 0n || key > 0xffffffffffffffffn)
            return;
        // Tiles are sorted by magnitude. Compare packed words in place without
        // projecting the sky or allocating a second catalogue of JS objects.
        const lo = Number(key & 0xffffffffn), hi = Number(key >> 32n);
        for (const tile of tiles) {
            for (let j = 0, p = tile.start + 6; j < tile.count; j++, p += stride) {
                if (data.getUint32(p, true) === lo && data.getUint32(p + 4, true) === hi)
                    return record(tile, j);
            }
        }
    }
    // Retain only projected positions and record offsets. Decode a 64-bit
    // identifier and allocate a Star tuple only when the user taps nearby.
    let visible = new Float32Array(4096), used = 0;
    function pick(x, y, radius, allowed) {
        let best;
        for (let i = 0; i < used; i += 4) {
            const distance = Math.hypot(x - visible[i], y - visible[i + 1]);
            if (distance >= radius)
                continue;
            const star = record(tiles[visible[i + 2]], visible[i + 3]);
            if (allowed(star)) {
                best = star;
                radius = distance;
            }
        }
        return best;
    }
    const draw = (ctx, project, w, h, fov, fixed, limit, visibility, contrast, gain, colourGain = 0, selectable = false, countStar) => {
        used = 0;
        if (limit <= 6 || visibility <= 0)
            return;
        const side = Math.min(w, h), diagonal = (Math.hypot(w, h) + 4) / side;
        // The furthest corner of a 10° tile is at most sqrt(5²+5²)° away.
        const radius = diagonal / 2 + 7.08 / fov;
        const minDepth = Math.cos(Math.atan(diagonal * Math.tan(fov * rad / 2)) + 7.08 * rad);
        ctx.save();
        ctx.fillStyle = '#f0f7ff';
        const alpha = Math.min(1, clamp(10 ** (-.6 * contrast), .21, 1) * (1 + gain));
        for (const tile of tiles) {
            const center = project(...tile.center);
            if (fixed ? Math.hypot(center.x - w / 2, center.y - h / 2) > side * radius : center.depth < minDepth)
                continue;
            const stars = tile.stars ?? (tile.stars = unpack(tile));
            for (let i = 0; i < stars.length; i += 4) {
                const mag = stars[i + 3];
                if (mag >= limit)
                    break;
                const p = project(stars[i], stars[i + 1], stars[i + 2]);
                if (p.depth <= 0 || p.x < -1 || p.y < -1 || p.x > w + 1 || p.y > h + 1)
                    continue;
                if (colourGain && stride > 5) {
                    const code = data.getUint8(tile.start + i / 4 * stride + 5);
                    ctx.fillStyle = 'rgb(' + starColor(code === 255 ? null : code * 4 / 254 - .5, mag, fov, colourGain) + ')';
                }
                const core = .8 + .32 * gain - .08 * (mag - 6);
                ctx.globalAlpha = visibility * alpha * starFade(mag, 6, limit) * (1 - .12 * (mag - 6));
                if (countStar && ctx.globalAlpha > 0)
                    countStar(record(tile, i / 4), p.x, p.y, core);
                if (selectable && ctx.globalAlpha > 0) {
                    if (used === visible.length) {
                        const larger = new Float32Array(used * 2);
                        larger.set(visible);
                        visible = larger;
                    }
                    visible[used++] = p.x;
                    visible[used++] = p.y;
                    visible[used++] = tile.index;
                    visible[used++] = i / 4;
                }
                ctx.beginPath();
                ctx.arc(p.x, p.y, core, 0, 2 * Math.PI);
                ctx.fill();
            }
        }
        ctx.restore();
    };
    return Object.assign(draw, { pick, find });
}
export function zoomStars(file, redraw) {
    let layer, request;
    function load() {
        return request ?? (request = fetch(file).then(response => {
            if (!response.ok)
                throw Error(file);
            return response.arrayBuffer();
        }).then(buffer => {
            layer = faintLayer(buffer);
            redraw();
            return layer;
        }).catch(error => {
            console.warn('Faint stars unavailable', error);
            return undefined;
        }));
    }
    const draw = (...args) => {
        if (layer)
            layer(...args);
        else
            void load();
    };
    const pick = (...args) => layer?.pick(...args);
    const find = async (key) => (await load())?.find(key);
    return Object.assign(draw, { pick, find, ready: () => !!layer });
}
