import { rad, screenProject } from './sky.js';
// A conservative bound for skipping the sky pass when the entire field is below zero.
export function fieldRadius(fov, w, h, fixed) {
    const span = Math.hypot(w, h) / Math.min(w, h);
    return fixed ? span * fov / 2 : Math.atan(span * Math.tan(fov * rad / 2)) / rad;
}
// The geometric horizon is independent of compass heading. Cache the silhouette
// across horizontal pans, time changes and new Milky Way frames.
export function horizonShadow(fixed) {
    let previousAlt = NaN, previousFov = 0, width = 0, height = 0;
    let path;
    return (ctx, view, fov, w, h) => {
        if (view.alt !== previousAlt || previousFov !== fov || width !== w || height !== h) {
            path = new Path2D();
            if (!fixed || view.alt === 0) {
                const focal = Math.min(w, h) / (2 * Math.tan(fov * rad / 2));
                const y = h / 2 + focal * Math.tan(view.alt * rad);
                path.rect(-4, y, w + 8, Math.max(0, h + 4 - y));
            }
            else {
                // In the equidistant projection the horizon encloses the hemisphere
                // containing the view centre. Invert the fill when looking up.
                const project = screenProject(view, 0, fov, w, h, true);
                for (let offset = -180; offset < 180; offset += 2) {
                    const p = project({ az: view.az + offset, alt: 0 });
                    path.lineTo(p.x, p.y);
                }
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
        ctx.fillStyle = '#000';
        ctx.fill(path, 'evenodd');
        ctx.strokeStyle = 'rgba(166,200,225,.5)';
        ctx.lineWidth = 1;
        ctx.stroke(path);
        ctx.restore();
    };
}
