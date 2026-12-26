import { focalLength, rad, rayAngle } from './sky.js';
export const shadowColor = '#040913';
// A conservative bound for skipping the sky pass when the entire field is below zero.
export function fieldRadius(fov, w, h, fixed) {
    return rayAngle(Math.hypot(w, h) / (2 * focalLength(fov, w, h, fixed)), fixed) / rad;
}
// The geometric horizon is independent of compass heading. Cache the silhouette
// across horizontal pans, time changes and new Milky Way frames.
export function horizonShadow(fixed) {
    let previousAlt = NaN, previousFov = 0, width = 0, height = 0;
    let path;
    return (ctx, view, fov, w, h) => {
        if (view.alt !== previousAlt || previousFov !== fov || width !== w || height !== h) {
            path = new Path2D();
            const focal = focalLength(fov, w, h, fixed), pitch = view.alt * rad;
            const radius = 2 * focal / Math.abs(Math.sin(pitch));
            // With negligible curvature use the tangent line, avoiding huge
            // circle coordinates when level or looking through a narrow field.
            if (!fixed || radius > 4 * w * w) {
                const y = h / 2 + focal * (fixed ? 2 * Math.tan(pitch / 2) : Math.tan(pitch));
                path.rect(-4, y, w + 8, Math.max(0, h + 4 - y));
            }
            else {
                // In stereographic projection the horizon encloses the hemisphere
                // containing the view centre. Invert the fill when looking up.
                path.arc(w / 2, h / 2 - 2 * focal / Math.tan(pitch), radius, 0, 2 * Math.PI);
                path.closePath();
                if (view.alt > 0)
                    path.rect(-4, -4, w + 8, h + 8);
            }
            previousAlt = view.alt;
            previousFov = fov;
            width = w;
            height = h;
        }
        ctx.save();
        ctx.fillStyle = shadowColor;
        ctx.fill(path, 'evenodd');
        ctx.restore();
        return path;
    };
}
