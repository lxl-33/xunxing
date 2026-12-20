import { lunarModel } from './lunar-model.js';
import { stellarSurface } from './star-surface.js';
import { clamp, rad } from './sky.js';
export function discRadius(id, fov, scale = 1) {
    if (id !== 'Sun' && id !== 'Moon')
        return 0;
    const size = Number.isFinite(scale) ? clamp(scale, .5, 2) : 1;
    return (id === 'Sun' ? 21 : 19) * clamp(Math.sqrt(64 / fov), .85, 16) * size;
}
// Project a short step toward the Sun so the bright limb follows the local
// orientation of the sky even when the Sun itself is behind the camera.
export function moonLight(moon, sun, project) {
    const a = moon.alt * rad, b = sun.alt * rad, d = (sun.az - moon.az) * rad;
    const east = Math.cos(b) * Math.sin(d);
    const up = Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d);
    const dot = Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(d);
    const forward = Math.cos(a) - .001 * up * Math.sin(a);
    const next = project({ az: moon.az + Math.atan2(.001 * east, forward) / rad,
        alt: Math.atan2(Math.sin(a) + .001 * up * Math.cos(a), Math.hypot(forward, .001 * east)) / rad });
    const p = project(moon);
    return { angle: Math.atan2(next.y - p.y, next.x - p.x), cosine: clamp(dot, -1, 1) };
}
const surfaces = new Map();
function surface(solar) {
    const saved = surfaces.get(solar);
    if (saved)
        return saved;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    let seed = 317;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    // Layer small, smoothly interpolated fields for mottled highlands and granulation.
    const noise = new Float32Array(256 * 256);
    for (const step of [32, 16, 8, 4, 2, 1]) {
        const stride = 256 / step + 1;
        const field = Float32Array.from({ length: stride * stride }, () => random() - .5);
        for (let y = 0; y < 256; y++)
            for (let x = 0; x < 256; x++) {
                const i = Math.floor(y / step) * stride + Math.floor(x / step);
                const u = x % step / step, v = y % step / step;
                noise[y * 256 + x] += (1 - v) * ((1 - u) * field[i] + u * field[i + 1]) + v * ((1 - u) * field[i + stride] + u * field[i + stride + 1]);
            }
    }
    const pixels = ctx.createImageData(256, 256);
    for (let i = 0; i < noise.length; i++) {
        const x = (i % 256 - 127.5) / 128, y = (Math.floor(i / 256) - 127.5) / 128;
        const r = x * x + y * y, n = noise[i], k = i * 4;
        const edge = Math.sqrt(Math.max(0, 1 - r));
        if (solar) {
            pixels.data[k] = 255;
            pixels.data[k + 1] = 154 + 99 * edge + 10 * n;
            pixels.data[k + 2] = 55 + 159 * edge * edge + 24 * n;
        }
        else {
            const u = x + .09 * n, v = y + .07 * noise[noise.length - 1 - i];
            const seas = Math.min(((u + .47) / .31) ** 2 + ((v + .11) / .51) ** 2, ((u + .22) / .31) ** 2 + ((v + .43) / .26) ** 2, ((u - .22) / .2) ** 2 + ((v + .32) / .21) ** 2, ((u - .42) / .23) ** 2 + ((v + .08) / .2) ** 2, ((u - .69) / .13) ** 2 + ((v + .27) / .12) ** 2, ((u - .53) / .16) ** 2 + ((v - .16) / .18) ** 2);
            const tone = 181 + 60 * edge + 26 * n - 58 * clamp((1.16 - seas) * 2, 0, 1);
            pixels.data[k] = tone - 5;
            pixels.data[k + 1] = tone + 2;
            pixels.data[k + 2] = tone + 13;
        }
        pixels.data[k + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    if (!solar)
        for (let i = 0; i < 430; i++) {
            const x = random() * 256, y = random() * 256, r = .6 + random() ** 5 * 5;
            ctx.fillStyle = '#ffffff55';
            ctx.beginPath();
            ctx.arc(x, y + r * .28, r, 0, 2 * Math.PI);
            ctx.fill();
            ctx.fillStyle = '#49546944';
            ctx.beginPath();
            ctx.arc(x, y, r, 0, 2 * Math.PI);
            ctx.fill();
        }
    surfaces.set(solar, canvas);
    return canvas;
}
let lunar;
let loading = false;
let photosphere;
export function drawDisc(ctx, x, y, r, light, conditions) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    const low = conditions ? clamp((16 - conditions.altitude) / 16, 0, 1) : 0;
    const day = conditions?.day ?? 0;
    const outer = light ? 2.8 : 4;
    const halo = ctx.createRadialGradient(0, 0, .985, 0, 0, outer);
    const rgb = light ? '181,209,255' : low > .5 ? '255,156,71' : '255,230,168';
    const intensity = light ? .21 * (1 - light.cosine) * (1 - day) : .84;
    for (const [stop, alpha] of [[0, .73], [.021, .44], [.085, .21], [.23, .09], [.52, .03], [1, 0]])
        halo.addColorStop(stop, 'rgba(' + rgb + ',' + alpha * intensity + ')');
    ctx.fillStyle = halo;
    ctx.fillRect(-outer, -outer, outer * 2, outer * 2);
    if (conditions?.models) {
        const diameter = r * 2 * devicePixelRatio;
        const size = diameter <= 128 ? 128 : diameter <= 256 ? 256 : diameter <= 512 ? 512 : 896;
        if (light) {
            if (!loading) {
                loading = true;
                lunarModel().then(render => { lunar = render; conditions.redraw(); }).catch(error => console.warn(error));
            }
            const model = lunar?.(size, light.angle, light.cosine, day);
            if (model) {
                ctx.drawImage(model, -1.01, -1.01, 2.02, 2.02);
                ctx.restore();
                return;
            }
        }
        else {
            const render = photosphere ?? (photosphere = stellarSurface());
            const brightness = ctx.globalAlpha;
            ctx.globalAlpha = 1;
            ctx.drawImage(render('Sun', '255,224,158', 0, 0, Math.min(size, 512)), -1, -1, 2, 2);
            // The setting Sun loses more blue light along the longer path.
            ctx.beginPath();
            ctx.arc(0, 0, 1, 0, Math.PI * 2);
            ctx.clip();
            const warmth = ctx.createLinearGradient(0, -1, 0, 1);
            warmth.addColorStop(0, 'rgba(255,164,48,' + (.45 * low) + ')');
            warmth.addColorStop(1, 'rgba(255,75,19,' + (.73 * low) + ')');
            ctx.fillStyle = warmth;
            ctx.fillRect(-1, -1, 2, 2);
            ctx.fillStyle = 'rgba(255,251,215,' + (.34 * (1 - low)) + ')';
            ctx.fillRect(-1, -1, 2, 2);
            if (brightness < 1) {
                ctx.fillStyle = 'rgba(48,19,0,' + (1 - brightness) * .55 + ')';
                ctx.fillRect(-1, -1, 2, 2);
            }
            ctx.restore();
            return;
        }
    }
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, 2 * Math.PI);
    ctx.clip();
    // Dimming must not make the sky visible through the solar surface.
    const brightness = ctx.globalAlpha;
    ctx.globalAlpha = 1;
    ctx.drawImage(surface(!light), -1, -1, 2, 2);
    if (brightness < 1) {
        ctx.fillStyle = 'rgba(48,19,0,' + (1 - brightness) * .55 + ')';
        ctx.fillRect(-1, -1, 2, 2);
    }
    if (light) {
        ctx.rotate(light.angle);
        ctx.beginPath();
        ctx.arc(0, 0, 1.01, Math.PI / 2, Math.PI * 1.5);
        // The projected terminator is half an ellipse, reversing at quarter phase.
        ctx.ellipse(0, 0, Math.abs(light.cosine), 1, 0, -Math.PI / 2, Math.PI / 2, light.cosine < 0);
        ctx.fillStyle = 'rgba(5,14,31,.88)';
        ctx.fill();
    }
    ctx.restore();
}
