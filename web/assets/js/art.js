import { clamp, rad } from './sky.js';
function unit(ra, dec) {
    return [Math.cos(dec * rad) * Math.cos(ra * rad), Math.cos(dec * rad) * Math.sin(ra * rad), Math.sin(dec * rad)];
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const midpoint = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
function curve(stroke) {
    const angular = stroke.startsWith('!');
    const points = stroke.replace(/^!/, '').split(' ').map(p => {
        const [x, y] = p.split(',').map(Number);
        return [x, y];
    });
    if (angular)
        return points;
    const result = [points[0]];
    for (let i = 1; i < points.length - 1; i++) {
        const start = result[result.length - 1], control = points[i], end = midpoint(control, points[i + 1]);
        for (const t of [.5, 1]) {
            const u = 1 - t;
            result.push([u * u * start[0] + 2 * u * t * control[0] + t * t * end[0], u * u * start[1] + 2 * u * t * control[1] + t * t * end[1]]);
        }
    }
    result.push(points[points.length - 1]);
    return result;
}
export function registration(anchors) {
    // Interpolate on a common tangent plane so wrapping RA and polar fields
    // use precisely the same registration as equatorial fields.
    const vectors = anchors.map(a => unit(a[3], a[4]));
    const sum = vectors.reduce((a, b) => a.map((v, k) => v + b[k]), [0, 0, 0]);
    const center = sum.map(v => v / Math.hypot(...sum));
    const tangent = vectors.map(v => v.map(k => k / dot(v, center)));
    const [a, b, c] = anchors;
    const bx = b[1] - a[1], by = b[2] - a[2], cx = c[1] - a[1], cy = c[2] - a[2];
    const det = bx * cy - by * cx;
    function ray([x, y]) {
        const u = ((x - a[1]) * cy - (y - a[2]) * cx) / det;
        const v = (bx * (y - a[2]) - by * (x - a[1])) / det;
        return tangent[0].map((p, n) => p + u * (tangent[1][n] - p) + v * (tangent[2][n] - p));
    }
    return { ray, center };
}
export function registerPanel({ anchors, strokes }) {
    const { ray, center } = registration(anchors);
    function register(p) {
        const [i, j, k] = ray(p);
        return [Math.atan2(j, i) / rad, Math.atan2(k, Math.hypot(i, j)) / rad];
    }
    const paths = strokes.map(s => curve(s).map(register));
    const radius = Math.max(...paths.flat().map(p => Math.acos(clamp(dot(center, unit(...p)), -1, 1))));
    return { paths, radius, register, center: [Math.atan2(center[1], center[0]) / rad, Math.asin(center[2]) / rad] };
}
export function includePoint(bounds, id, x, y) {
    const box = bounds.get(id);
    if (!box)
        bounds.set(id, { left: x, right: x, top: y, bottom: y });
    else {
        box.left = Math.min(box.left, x);
        box.right = Math.max(box.right, x);
        box.top = Math.min(box.top, y);
        box.bottom = Math.max(box.bottom, y);
    }
}
export function artLayer(figures) {
    const panels = figures.flatMap(f => f.panels.map(panel => ({ ...registerPanel(panel), id: f.id })));
    return (ctx, frame, project, view, fov, w, h, equidistant, weights, bounds) => {
        var _a;
        const viewRadius = equidistant ? Math.hypot(w, h) * fov * rad / (2 * Math.min(w, h)) : Math.atan(Math.hypot(w, h) / Math.min(w, h) * Math.tan(fov * rad / 2));
        const forward = unit(view.az, view.alt);
        ctx.save();
        ctx.strokeStyle = '#a5c1ca';
        const opacity = Number(document.documentElement.style.getPropertyValue('--art-opacity'));
        ctx.lineWidth = 1.25;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        for (const panel of panels) {
            const weight = weights.get(panel.id);
            if (!weight)
                continue;
            const d = frame(...panel.center);
            if (dot(forward, unit(d.az, d.alt)) < Math.cos(Math.min(Math.PI, viewRadius + panel.radius)))
                continue;
            ctx.globalAlpha = opacity * weight;
            ctx.beginPath();
            for (const path of panel.paths) {
                let previous;
                for (const star of path) {
                    const point = project(frame(...star));
                    if (point.depth < .02) {
                        previous = undefined;
                        continue;
                    }
                    if (bounds)
                        includePoint(bounds, panel.id, point.x, point.y);
                    if (previous && (!equidistant || Math.hypot(point.x - previous.x, point.y - previous.y) < Math.min(w, h) * 180 / fov)) {
                        ctx.lineTo(point.x, point.y);
                        if (bounds) {
                            const parts = (_a = bounds.get(panel.id)).parts ?? (_a.parts = []);
                            parts.push({ left: Math.min(previous.x, point.x), right: Math.max(previous.x, point.x),
                                top: Math.min(previous.y, point.y), bottom: Math.max(previous.y, point.y) });
                        }
                    }
                    else
                        ctx.moveTo(point.x, point.y);
                    previous = point;
                }
            }
            ctx.stroke();
        }
        ctx.restore();
    };
}
