import { rad } from './sky.js';
import { eclipticTilt } from './solar.js';
// The two in-plane axes are the March equinox and the June solstice.
// Sample around the nearest longitude, even at sub-degree fields of view.
export function drawEcliptic(ctx, frame, project, view, ms, radius, shortSide, fov) {
    const tilt = eclipticTilt(ms);
    const a = frame(0, 0), b = frame(90, tilt), pole = frame(270, 90 - tilt);
    const c = Math.cos(view.alt * rad), s = Math.sin(view.alt * rad);
    const dot = (d) => c * Math.cos(d.alt * rad) * Math.cos((d.az - view.az) * rad) + s * Math.sin(d.alt * rad);
    if (radius < 90 && Math.abs(dot(pole)) > Math.sin(radius * rad))
        return;
    const mid = Math.atan2(dot(b), dot(a));
    const span = (radius >= 90 ? 180 : radius) * rad;
    const count = Math.max(24, Math.ceil(span / rad));
    const point = project.fromAxes([a, b, pole]);
    const inField = point.inField(4, span / count / rad);
    const maxStep = shortSide * 45 / fov;
    let previous;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,199,106,.68)';
    ctx.lineWidth = 1.15;
    ctx.setLineDash([9, 6]);
    ctx.beginPath();
    for (let i = -count; i <= count; i++) {
        const angle = mid + span * i / count;
        const x = Math.cos(angle), y = Math.sin(angle);
        if (!inField(x, y, 0)) {
            previous = undefined;
            continue;
        }
        const p = point(x, y, 0);
        if (p.depth <= 0) {
            previous = undefined;
            continue;
        }
        // Never join opposite sides of the projection singularity.
        if (previous && Math.hypot(p.x - previous.x, p.y - previous.y) < maxStep)
            ctx.lineTo(p.x, p.y);
        else
            ctx.moveTo(p.x, p.y);
        previous = p;
    }
    ctx.stroke();
    ctx.restore();
}
