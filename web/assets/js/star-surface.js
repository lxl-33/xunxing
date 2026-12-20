import { clamp } from './sky.js';
// A seamless field of convection cells. Build it once, then sample it on
// three perpendicular planes in the star's local frame, without polar seams.
const size = 512, mask = size - 1;
function* granules() {
    let state = 7427;
    const random = () => (state = state * 16807 % 2147483647) / 2147483647;
    const noise = Float32Array.from({ length: 256 * 256 }, random);
    function field(x, y, step) {
        const period = size / step - 1;
        const u = x / step, v = y / step, i = Math.floor(u), j = Math.floor(v);
        let a = u - i, b = v - j;
        a *= a * (3 - 2 * a);
        b *= b * (3 - 2 * b);
        const l = i & period, r = (i + 1) & period, t = (j & period) * 256, d = ((j + 1) & period) * 256;
        return (1 - b) * (noise[t + l] * (1 - a) + noise[t + r] * a) + b * (noise[d + l] * (1 - a) + noise[d + r] * a);
    }
    const map = new Float32Array(size * size);
    for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
            const u = x + 24 * field(x, y, 64) + 7 * field(x + 82, y, 16) + 2 * field(x, y, 4);
            const v = y + 24 * field(x + 287, y, 64) + 7 * field(x, y + 163, 16) + 2 * field(x + 59, y, 4);
            const cloud = .46 * field(u, v, 64) + .29 * field(u, v, 32) + .16 * field(u, v, 16) + .09 * field(u, v, 8);
            const ridge = Math.abs(field(u + 142, v, 16) * .7 + field(u, v + 44, 8) * .3 - .5);
            // Closest and second-closest centres delimit the cooler cell lanes.
            const a = (x + 2 * field(x, y, 8)) / 4, b = (y + 2 * field(x + 219, y, 8)) / 4;
            const i = Math.floor(a), j = Math.floor(b);
            let first = 10, second = 10;
            for (let t = j - 1; t <= j + 1; t++)
                for (let s = i - 1; s <= i + 1; s++) {
                    const n = (t & 127) * 256 + (s & 127);
                    const dx = s + noise[n] - a, dy = t + noise[n + 128] - b;
                    const d = dx * dx + dy * dy;
                    if (d < first) {
                        second = first;
                        first = d;
                    }
                    else if (d < second)
                        second = d;
                }
            const cell = clamp((second - first) * 4, 0, 1);
            const active = clamp((cloud - .55) * 5, 0, 1);
            const spot = clamp((.225 - cloud + .09 * (field(u, v, 4) - .5)) * 10, 0, 1);
            map[y * size + x] = .56 + .66 * (cloud - .5) + .18 * (field(u, v, 4) - .5) + .12 * (field(u, v, 2) - .5)
                + .20 * (cell - .62) + .36 * active * clamp(1 - ridge * 8, 0, 1) - .36 * spot;
            if (x === mask && y % 8 === 7)
                yield;
        }
    return map;
}
let material;
const rows = granules();
function prepare(duration) {
    const end = performance.now() + duration;
    while (!material) {
        const part = rows.next();
        if (part.done)
            material = part.value;
        if (performance.now() >= end)
            break;
    }
    return material;
}
// Keep the one-time preparation out of the first tap and the chart's startup frame.
export function warmStarSurface() {
    if (!prepare(3))
        setTimeout(warmStarSurface, 16);
}
function sample(map, u, v) {
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const x = i & mask, y = (j & mask) * size, x1 = (i + 1) & mask, y1 = ((j + 1) & mask) * size;
    return (1 - b) * (map[y + x] * (1 - a) + map[y + x1] * a) + b * (map[y1 + x] * (1 - a) + map[y1 + x1] * a);
}
// Orthographic ray / unit-sphere intersection. The optical depth stays
// relative to the observer while the photosphere follows the user's drag.
export function stellarSurface() {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    let pixels, last = '';
    function render(id, rgb, yaw, pitch, resolution, bv) {
        const key = [id, rgb, yaw, pitch, resolution, bv].join('/');
        if (last === key)
            return canvas;
        const map = material ?? prepare(Infinity);
        if (!pixels || pixels.width !== resolution) {
            canvas.width = canvas.height = resolution;
            pixels = ctx.createImageData(resolution, resolution);
        }
        const data = pixels.data;
        let seed = 2166136261;
        for (const ch of id)
            seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
        const ox = seed & mask, oy = (seed >>> 9) & mask, oz = (seed >>> 18) & mask;
        const [red, green, blue] = rgb.split(',').map(c => Number(c) / 255);
        const shadeTable = new Float32Array(3 * 512);
        for (let i = 0; i < 512; i++) {
            const power = 1 + i / 256;
            shadeTable[i * 3] = red ** power;
            shadeTable[i * 3 + 1] = green ** power;
            shadeTable[i * 3 + 2] = blue ** power;
        }
        const sin = Math.sin(yaw), cos = Math.cos(yaw), tilt = Math.sin(pitch), up = Math.cos(pitch);
        // B-V is a visual proxy, not a measurement of convection or activity.
        // Broad warm upwellings and fine cells share the rotating 3D frame.
        const cool = clamp(((bv ?? .65) + .2) / 1.95, 0, 1);
        const scale = 260 - 118 * cool;
        const darkening = .40 + .27 * cool;
        const phase = (seed & 65535) * Math.PI / 32768;
        const ax = Math.cos(phase) * .91, ay = .4146, az = Math.sin(phase) * .91;
        const radius = resolution / 2;
        for (let j = 0, k = 0; j < resolution; j++)
            for (let i = 0; i < resolution; i++, k += 4) {
                const x = (i + .5 - radius) / radius, y = (j + .5 - radius) / radius;
                const depth = 1 - x * x - y * y;
                if (depth < 0) {
                    data[k + 3] = 0;
                    continue;
                }
                const mu = Math.sqrt(depth), v = y * up - mu * tilt, z = mu * up + y * tilt;
                const u = x * cos - z * sin, w = x * sin + z * cos;
                const a = u * scale + ox, b = v * scale + oy, c = w * scale + oz;
                const wa = u * u * u * u, wb = v * v * v * v, wc = w * w * w * w;
                const granulation = (wa * sample(map, b, c) + wb * sample(map, c, a) + wc * sample(map, a, b)) / (wa + wb + wc);
                const plume = sample(map, (u + .48 * w) * 51 + oz, (v - .63 * w) * 51 + ox) - .55;
                const region = u * ax + v * ay + w * az + .016 * plume;
                const umbra = clamp((region - .989) * 128, 0, 1);
                const rim = clamp(1 - Math.abs(region - .985) * 140, 0, 1);
                const heat = .55 + (granulation - .55) * (.76 + .34 * cool) + plume * (.17 + .56 * cool)
                    + (rim * .19 - umbra * .46) * (.35 + .65 * cool);
                // A star is self-luminous. Limb darkening replaces a planet's
                // day/night terminator. The hottest cells approach white.
                const light = (.60 + heat * .83) * (1 - darkening * (1 - mu));
                const white = clamp((heat - .52) * 1.65, 0, .86);
                const shade = Math.min(511, Math.floor(256 * (.80 * (1 - mu) + Math.max(0, .55 - heat) * 1.6))) * 3;
                data[k] = 255 * light * (white + (1 - white) * shadeTable[shade]);
                data[k + 1] = 255 * light * (white + (1 - white) * shadeTable[shade + 1]);
                data[k + 2] = 255 * light * (white + (1 - white) * shadeTable[shade + 2]);
                data[k + 3] = 255 * clamp(depth * radius * .5 + .5, 0, 1);
            }
        ctx.putImageData(pixels, 0, 0);
        last = key;
        return canvas;
    }
    return render;
}
// Small arcs in planes tangent to the star. Project the arches before the
// opaque disc so their footpoints disappear naturally behind the limb.
export function prominences(ctx, r, rgb, yaw, pitch, id) {
    const tilt = Math.sin(pitch), up = Math.cos(pitch);
    const opacity = ctx.globalAlpha * clamp((r - 22) / 36, 0, 1);
    let seed = 31;
    for (const ch of id)
        seed = (seed * 37 + ch.charCodeAt(0)) % 65521;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgb(' + rgb + ')';
    for (let i = 0; i < 26; i++) {
        const az = i * 2.39996 + seed + yaw, height = (i + .5) / 13 - 1, side = Math.sqrt(1 - height * height);
        const x = Math.sin(az) * side, y = height, z = Math.cos(az) * side;
        if (Math.abs(z * up - y * tilt) > .52)
            continue;
        const angle = seed + i * 13.47, s = Math.sin(angle), c = Math.cos(angle);
        const dx = Math.cos(az) * c - Math.sin(az) * height * s, dy = side * s, dz = -Math.sin(az) * c - Math.cos(az) * height * s;
        const arc = .033 + .092 * (.5 + .5 * Math.cos(i * 4.31 + seed)) ** 3;
        for (let line = 0; line < 4; line++) {
            ctx.beginPath();
            for (let j = 0; j <= 20; j++) {
                const t = Math.PI * j / 20;
                const a = .993 + arc * Math.sin(t) * (1 - .12 * line + .058 * Math.sin(8 * t + angle + line));
                const b = arc * (.71 * Math.cos(t) + .35 * Math.sin(t + line * .4));
                ctx.lineTo(r * (a * x + b * dx), r * ((a * y + b * dy) * up + (a * z + b * dz) * tilt));
            }
            ctx.lineWidth = r * (line === 0 ? .045 : .009);
            ctx.globalAlpha = opacity * (line === 0 ? .075 : .23 - line * .045);
            ctx.stroke();
        }
    }
    ctx.restore();
}
