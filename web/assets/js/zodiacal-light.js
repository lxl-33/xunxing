import { clamp, rad } from './sky.js';
import { landscape } from './landscape.js';
function smooth(t) {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
}
// J2000 ecliptic pole, using the same obliquity as the planetary ephemeris.
// Directions are geometric. Width and brightness are a visual approximation.
export function zodiacalField(frame, sun, moon) {
    const pole = frame(270, 90 - 23.43928);
    function cosine(d) {
        const horizontal = Math.cos(d.alt * rad), up = Math.sin(d.alt * rad);
        return (az, c, s) => horizontal * c * Math.cos((az - d.az) * rad) + up * s;
    }
    const toSun = cosine(sun), toPole = cosine(pole);
    const moonlight = moon ? smooth(moon.alt / 20) * (1 - toSun(moon.az, Math.cos(moon.alt * rad), Math.sin(moon.alt * rad))) / 2 : 0;
    const night = smooth((-sun.alt - 8) / 9) * (1 - .82 * moonlight);
    return ({ az, alt }) => {
        if (!night || alt <= 0)
            return 0;
        const c = Math.cos(alt * rad), s = Math.sin(alt * rad);
        const elongation = Math.acos(clamp(toSun(az, c, s), -1, 1)) / rad;
        if (elongation >= 78)
            return 0;
        const latitude = toPole(az, c, s);
        const width = (4 + 11 * (1 - elongation / 78)) * rad;
        return night * smooth(alt / 7) * smooth((78 - elongation) / 64) ** 1.7 * Math.exp(-((latitude / width) ** 2));
    };
}
// The cone varies over degrees. Sample a small angular field and interpolate
// smoothly, using the same inverse projection on Canvas and WebGL devices.
export function zodiacalLight() {
    const buffer = document.createElement('canvas');
    const ctx = buffer.getContext('2d');
    const side = 112;
    buffer.width = buffer.height = side;
    const pixels = ctx.createImageData(side, side);
    let previous = '';
    return (pen, view, fov, w, h, fixed, frame, sun, moon, strength) => {
        if (!strength || sun.alt >= -8 || sun.alt <= -78)
            return;
        const pole = frame(270, 90 - 23.43928);
        const key = [view.az, view.alt, w, h, fov, fixed, pole.az, pole.alt, sun.az, sun.alt, moon?.az, moon?.alt].join('/');
        if (previous !== key) {
            const field = zodiacalField(frame, sun, moon);
            const { ray } = landscape(view, fov, w, h, fixed);
            const data = pixels.data;
            for (let y = 0, i = 0; y < side; y++)
                for (let x = 0; x < side; x++, i += 4) {
                    const light = field(ray((x + .5) * w / side, (y + .5) * h / side));
                    data[i] = 255;
                    data[i + 1] = 232;
                    data[i + 2] = 197;
                    data[i + 3] = light * 110;
                }
            ctx.putImageData(pixels, 0, 0);
            previous = key;
        }
        pen.save();
        pen.globalAlpha = strength;
        pen.drawImage(buffer, 0, 0, w, h);
        pen.restore();
    };
}
