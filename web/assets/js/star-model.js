import { clamp } from './sky.js';
import { prominences, stellarSurface } from './star-surface.js';
import { starColor } from './star-style.js';
// Observe the actual drawing passes, including faint stars at the screen
// edges. Never infer uniqueness from a selection or a centre hit test.
export function starLens() {
    const points = [];
    let width = 0, height = 0, maxRadius = 0, gain = 1.35;
    let only, aim, pinned;
    let since = 0, last = 0, target = 0, amount = 0, r = 0;
    let atMax = false, yaw = 0, pitch = 0;
    let surface;
    const delay = 180;
    function begin(w, h, fraction, growthGain = 1.35) {
        points.length = 0;
        width = w;
        height = h;
        maxRadius = Math.min(w, h) * fraction / 2;
        gain = growthGain;
    }
    function add(star, x, y, core = 1) {
        if (x < -core || x > width + core || y < -core || y > height + core)
            return;
        points.push({ star, x, y, core });
    }
    function pointAt(x, y) {
        if (aim && Math.hypot(x - aim.x, y - aim.y) < 24)
            return;
        aim = { x, y };
        pinned = undefined;
    }
    // A pinch guides the camera only. It cannot select a star or exclude
    // any neighbour from the full-screen count.
    function focus() {
        if (!aim || !points.length)
            return;
        let closest, best = Infinity;
        for (const p of points) {
            if (p.star[0] === pinned)
                return p;
            const distance = (p.x - aim.x) ** 2 + (p.y - aim.y) ** 2;
            if (distance < best) {
                best = distance;
                closest = p;
            }
        }
        pinned = closest?.star[0];
        return closest;
    }
    function clearDisc() {
        only = undefined;
        atMax = false;
        target = amount = r = yaw = pitch = 0;
    }
    function reset() {
        clearDisc();
        points.length = 0;
        aim = pinned = undefined;
    }
    const limit = () => only ? Math.max(0, Math.log(maxRadius / only.core)) : 0;
    function maximize() {
        // The stop belongs to the screen, even if the constellation's
        // emphasis fades and changes the underlying point radius.
        atMax = true;
        amount = target = limit();
        r = maxRadius;
    }
    function tap(x, y) {
        // Only a direct hit on the sole visible star can skip the pinch delay.
        if (!only || Math.hypot(x - only.x, y - only.y) > Math.max(15, r))
            return;
        since = -Infinity;
        maximize();
        return only.star;
    }
    function finish(now, complete, reduced = false) {
        if (!complete || points.length !== 1) {
            clearDisc();
            return;
        }
        const first = points[0];
        if (first.star[0] !== only?.star[0]) {
            clearDisc();
            since = last = now;
        }
        only = first;
        const dt = clamp(now - last, 0, 50);
        last = now;
        if (atMax) {
            maximize();
            return;
        }
        target = Math.min(target, limit());
        // Smooth log radius, including on slow frames. Never interpolate
        // from zero to a screen-sized disc in pixel space.
        const delta = target - amount;
        amount += reduced || Math.abs(delta) < .001 ? delta : clamp(delta * (1 - Math.exp(-dt / 72)), -.0036 * dt, .0036 * dt);
        if (amount > 0 && amount === target && target === limit())
            maximize();
        else
            r = amount > 0 ? Math.min(maxRadius, only.core * Math.exp(amount)) : 0;
    }
    function adjust(factor, now) {
        if (!only || now - since < delay || factor >= 1 && target === 0 && amount === 0)
            return false;
        if (atMax && factor <= 1)
            return true;
        atMax = false;
        // Cap the distance left to travel after a fast swipe. Reversing
        // direction brakes any outstanding growth immediately.
        if (factor > 1 && target > amount)
            target = amount;
        if (factor < 1 && target < amount)
            target = amount;
        target = clamp(target - Math.log(factor) * gain, Math.max(0, amount - .7), Math.min(limit(), amount + .7));
        return true;
    }
    function rotate(dx, dy, gain = 1) {
        if (!only || r <= 5)
            return false;
        const scale = gain / Math.max(48, r);
        yaw = (yaw + dx * scale) % (2 * Math.PI);
        pitch = (pitch + dy * scale) % (2 * Math.PI);
        return true;
    }
    function draw(ctx, intensity) {
        if (!only || !r)
            return;
        const { star, x, y } = only;
        const rgb = starColor(star[6], 0, 0, intensity);
        ctx.save();
        ctx.globalAlpha = clamp(amount / .65, 0, 1);
        const light = ctx.createRadialGradient(x, y, 0, x, y, r * 1.6);
        const channels = rgb.split(',').map(Number);
        const tint = (k) => 'rgb(' + channels.map(v => Math.round(v * k)).join(',') + ')';
        light.addColorStop(0, tint(1.12));
        light.addColorStop(.32, tint(1));
        light.addColorStop(.53, tint(.9));
        light.addColorStop(.605, tint(.74));
        light.addColorStop(.625, tint(.59));
        light.addColorStop(.63, 'rgba(' + rgb + ',.26)');
        light.addColorStop(.75, 'rgba(' + rgb + ',.09)');
        light.addColorStop(1, 'rgba(' + rgb + ',0)');
        ctx.fillStyle = light;
        ctx.fillRect(x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2);
        if (r > 5) {
            const render = surface ?? (surface = stellarSurface());
            const resolution = clamp(Math.ceil(maxRadius * devicePixelRatio * 2.4 / 16) * 16, 224, 512);
            ctx.globalAlpha *= clamp((r - 5) / 12, 0, 1);
            ctx.translate(x, y);
            if (r > 22)
                prominences(ctx, r, rgb, yaw, pitch, star[0]);
            ctx.drawImage(render(star[0], rgb, yaw, pitch, resolution, star[6]), -r, -r, r * 2, r * 2);
        }
        ctx.restore();
    }
    function status(zh, now) {
        const count = points.length;
        if (!only)
            return zh ? '视野内 ' + count + ' 颗恒星' : count + (count === 1 ? ' star' : ' stars') + ' in view';
        if (now - since < delay)
            return zh ? '正在确认星点' : 'Checking star';
        if (atMax)
            return zh ? '仅 1 颗 · 已达上限 · 滑动旋转' : 'One star · Maximum zoom · Drag to rotate';
        if (r > 5)
            return zh ? '可继续放大 · 滑动旋转' : 'Zoom in · Drag to rotate';
        return zh ? '仅 1 颗 · 可继续放大' : 'One star · Zoom in to enlarge';
    }
    const hit = (x, y) => only && r >= 6 && Math.hypot(x - only.x, y - only.y) <= r ? only.star : undefined;
    return { begin, add, finish, draw, hit, tap, adjust, rotate, status, reset, pointAt, focus,
        get enlarged() { return amount > 0 || target > 0; },
        get nearEdge() { return only && !r && Math.min(only.x, width - only.x, only.y, height - only.y) < maxRadius + 8; },
        get guide() { return only ?? (pinned ? points.find(p => p.star[0] === pinned) : undefined); },
        radius: (id) => only?.star[0] === id ? r : 0,
        get single() { return !!only; }, animating: (now) => !!only && (now - since < delay || amount !== target) };
}
