import { clamp, rad } from './sky.js';
const mix = (a, b, t) => Math.round(a + (b - a) * t);
const rgb = (a, b, t) => 'rgb(' + a.map((c, i) => mix(c, b[i], t)).join(',') + ')';
export function landscape(view, fov, w, h, equidistant) {
    const focal = equidistant ? Math.min(w, h) / (fov * rad) : Math.min(w, h) / (2 * Math.tan(fov * rad / 2));
    const pitch = view.alt * rad, sin = Math.sin(pitch), cos = Math.cos(pitch);
    const horizon = h / 2 + focal * (equidistant ? pitch : Math.tan(pitch));
    function ray(x, y) {
        const right = (x - w / 2) / focal, up = (h / 2 - y) / focal;
        if (equidistant) {
            const angle = Math.hypot(right, up);
            const factor = angle > 0 ? Math.sin(angle) / angle : 1;
            const depth = Math.cos(angle);
            const forward = depth * cos - up * factor * sin;
            return { az: view.az + Math.atan2(right * factor, forward) / rad,
                alt: Math.asin(clamp(depth * sin + up * factor * cos, -1, 1)) / rad };
        }
        const forward = cos - up * sin;
        return { az: view.az + Math.atan2(right, forward) / rad, alt: Math.atan2(sin + up * cos, Math.hypot(right, forward)) / rad };
    }
    return {
        ray,
        atmosphere(ctx, sun, palette) {
            const day = clamp((sun.alt + 15) / 25, 0, 1);
            const dusk = clamp(1 - Math.abs(sun.alt + 3) / 13, 0, 1);
            const grad = ctx.createLinearGradient(0, clamp(horizon - 1.5 * focal, -2 * h, 0), 0, clamp(horizon, 1, h * 3));
            grad.addColorStop(0, rgb([6, 10, 34], [20, 81, 169], day));
            grad.addColorStop(1, rgb([32, 29, 64], [111, 185, 237], day));
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);
            if (palette && sun.alt < 4) {
                const t = clamp((4 - sun.alt) / 14, 0, 1);
                const wash = ctx.createLinearGradient(0, horizon - 1.35 * focal, 0, horizon);
                wash.addColorStop(0, 'rgb(' + palette.zenith + ')');
                wash.addColorStop(.75, 'rgb(' + palette.band + ')');
                wash.addColorStop(1, 'rgb(' + palette.horizon + ')');
                ctx.save();
                ctx.globalAlpha = t * t * (3 - 2 * t);
                ctx.fillStyle = wash;
                ctx.fillRect(0, 0, w, h);
                ctx.restore();
            }
            if (dusk > 0) {
                const y = clamp(horizon, -h, 2 * h);
                const glow = ctx.createLinearGradient(0, 0, w, 0);
                for (let i = 0; i <= 12; i++) {
                    const bearing = ray(w * i / 12, y).az;
                    const weight = Math.max(0, Math.cos((bearing - sun.az) * rad)) ** 3;
                    glow.addColorStop(i / 12, 'rgba(223,126,73,' + dusk * weight * .64 + ')');
                }
                ctx.save();
                // A soft vertically decaying band along the sunward horizon.
                for (let i = 0; i < 40; i++) {
                    ctx.globalAlpha = (1 - i / 40) ** 2;
                    ctx.fillStyle = glow;
                    ctx.fillRect(0, y - (i + 1) * focal / 40, w, focal / 40 + .5);
                }
                ctx.restore();
            }
        }
    };
}
