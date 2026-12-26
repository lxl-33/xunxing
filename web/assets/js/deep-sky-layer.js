import { decodeTexture, releaseTexture } from './texture-image.js';
import { clamp, rad } from './sky.js';
import { frames } from './deep-sky-frames.js';
const ramp = (x, lo, hi) => {
    const t = clamp((x - lo) / (hi - lo), 0, 1);
    return t * t * (3 - 2 * t);
};
// Convert the dark sky in a photograph to transparency once, before scaling.
// Feather in image coordinates so the edge never becomes a rectangular tile.
function texture(image, pleiades, limit = pleiades ? 1280 : 1024) {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, limit / Math.max(image.width, image.height));
    const w = canvas.width = Math.round(image.width * scale);
    const h = canvas.height = Math.round(image.height * scale);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, w, h);
    const preview = limit < 100;
    const pixels = ctx.getImageData(0, 0, w, h), data = pixels.data;
    for (let y = 0, i = 0; y < h; y++)
        for (let x = 0; x < w; x++, i += 4) {
            const u = (2 * x + 1) / w - 1, v = (2 * y + 1) / h - 1;
            // The outer Pleiads lie near the corners of this tighter exposure.
            const edge = pleiades ? 1 - ramp((u * u + v * v + u ** 4 + v ** 4) * .5, .13, 1) : 1 - ramp(u * u + v * v, .23, 1);
            if (preview && !pleiades) {
                // Unresolved colour should blend with the sky, even for narrowband exposures.
                const grey = (data[i] + 2 * data[i + 1] + data[i + 2]) / 4;
                for (let k = i; k < i + 3; k++)
                    data[k] = grey + .55 * (data[k] - grey);
            }
            const peak = Math.max(data[i], data[i + 1], data[i + 2]);
            data[i + 3] = edge * Math.max(0, peak - 12) * 1.05;
            if (peak)
                for (let k = i; k < i + 3; k++)
                    data[k] *= 255 / peak;
        }
    ctx.putImageData(pixels, 0, 0);
    if (!preview)
        return canvas;
    // A diffuse surround, derived from this exposure, stays legible at phone scale.
    const soft = document.createElement('canvas');
    soft.width = w;
    soft.height = h;
    const brush = soft.getContext('2d');
    brush.filter = 'blur(4px)';
    brush.drawImage(canvas, 0, 0);
    brush.filter = 'none';
    brush.globalCompositeOperation = 'lighter';
    brush.globalAlpha = .65;
    brush.drawImage(canvas, 0, 0);
    return soft;
}
export function deepSkyLayer(targets, entries, stars, redraw, wideTint = true) {
    const plates = targets.flatMap(target => {
        const src = target[0] === 'M45' ? 'deep-sky/palomar-m45.jpg' : entries[target[0]].photo.src;
        const frame = frames[src.slice('deep-sky/'.length, -4)];
        if (!frame)
            return [];
        const span = Math.max(frame[4], frame[5]);
        // Frame the photographed region, including off-centre objects.
        target.deepSky.fitFov = Math.min(target.deepSky.fitFov, span * 1.32);
        return [{ target, src, frame, span }];
    }).sort((a, b) => b.span - a.span);
    const members = [...entries.M45.guide.ids, 'HIP 17847', 'HIP 17851'].map(id => stars.get(id)).filter((s) => !!s);
    const capacity = 6;
    const cache = new Map();
    // The compact Pleiades view can draw every member on every frame. Build
    // the two fixed gradients once, then scale them to each member's radius.
    // A 2x backing keeps the small CSS sprite smooth on high-density screens.
    const memberHaloSprite = document.createElement('canvas');
    const memberCoreSprite = document.createElement('canvas');
    for (const sprite of [memberHaloSprite, memberCoreSprite]) {
        sprite.width = sprite.height = 64;
    }
    const haloBrush = memberHaloSprite.getContext('2d');
    const coreBrush = memberCoreSprite.getContext('2d');
    haloBrush.scale(2, 2);
    coreBrush.scale(2, 2);
    const halo = haloBrush.createRadialGradient(16, 16, 0, 16, 16, 16);
    halo.addColorStop(0, 'rgba(230,243,255,.34)');
    halo.addColorStop(.22, 'rgba(190,220,255,.12)');
    halo.addColorStop(.48, 'rgba(132,174,230,.03)');
    halo.addColorStop(1, 'rgba(104,145,210,0)');
    haloBrush.fillStyle = halo;
    haloBrush.fillRect(0, 0, 32, 32);
    const core = coreBrush.createRadialGradient(16, 16, 0, 16, 16, 16);
    core.addColorStop(0, 'rgba(255,255,255,.68)');
    core.addColorStop(.5, 'rgba(235,248,255,.20)');
    core.addColorStop(1, 'rgba(181,222,255,0)');
    coreBrush.fillStyle = core;
    coreBrush.fillRect(0, 0, 32, 32);
    // Keep low-resolution colour even when more than six targets share a field.
    const previews = new Map();
    const pending = new Set(), failed = new Set();
    function load(src, pleiades, full) {
        const ready = cache.get(src);
        if (ready) {
            cache.delete(src);
            cache.set(src, ready);
            return ready;
        }
        if (!full && previews.has(src))
            return;
        if (pending.has(src) || failed.has(src) || pending.size >= 2)
            return;
        pending.add(src);
        decodeTexture(src).then(image => {
            try {
                if (wideTint && !previews.has(src))
                    previews.set(src, texture(image, pleiades, 64));
                if (full) {
                    const tile = texture(image, pleiades);
                    if (cache.size >= capacity) {
                        const oldest = cache.keys().next().value;
                        cache.get(oldest).width = 0;
                        cache.delete(oldest);
                    }
                    cache.set(src, tile);
                }
            }
            finally {
                releaseTexture(image);
            }
        }).catch(() => failed.add(src)).finally(() => {
            pending.delete(src);
            redraw();
        });
    }
    // The map contains only this frame's visible, selectable footprints.
    const radii = new Map();
    const grouped = new Set();
    function draw(ctx, frameAt, project, w, h, fov, opacity, opaqueGround, allowGrouping = true, night = 1) {
        radii.clear();
        grouped.clear();
        if (!opacity)
            return;
        const unit = Math.min(w, h) / fov;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        // Limit simultaneous textures even on wide desktop views, otherwise
        // a seventh visible plate could evict and reload the first every frame.
        let slots = capacity;
        for (const { target, src, frame, span } of plates) {
            const group = target.deepSky, pleiades = target[0] === 'M45';
            ctx.globalCompositeOperation = pleiades ? 'source-over' : 'lighter';
            const mag = group.magnitude ?? 10;
            const size = span * unit;
            if (!wideTint && size < 10 && mag > 5)
                continue;
            // At naked-eye scale only bright objects contribute a trace of
            // light. Fade the rest in as the field narrows, before loading detail.
            const brightness = 1 - ramp(mag, 3, 5.5);
            const zoom = 1 - ramp(fov, 8, 40);
            // The Pleiades are easy to overstate at phone scale. Keep the
            // cluster discoverable, while leaving room for the individual
            // blue-white halos below to carry the shape.
            const visibility = pleiades ? .72 * night : night * Math.max(brightness * .16, zoom * .52, ramp(size, 8, 60) * zoom);
            if (visibility < .01)
                continue;
            const direction = frameAt(target[1], target[2]);
            if (opaqueGround && direction.alt < 0)
                continue;
            const p = project(direction), margin = size + 18;
            if (p.depth <= 0 || p.x < -margin || p.y < -margin || p.x > w + margin || p.y > h + margin)
                continue;
            const [ra, dec, x, y, width, height, angle] = frame;
            const full = slots > 0 && size >= (wideTint ? 38 : 10);
            if (full)
                slots--;
            const tile = full || wideTint ? load(src, pleiades, full) : undefined;
            const preview = previews.get(src);
            const reveal = tile ? (preview ? ramp(size, 38, 72) : ramp(size, 10, 38)) : 0;
            const glow = preview || pleiades || wideTint && !failed.has(src) ? 0 : (1 - reveal) * clamp((6 - mag) / 5, .12, 1);
            if (glow) {
                const r = 8 + glow * 10;
                const light = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
                const color = group.kind === 'cluster' ? '150,196,255' : group.kind === 'nebula' ? '255,161,173' : '255,225,179';
                light.addColorStop(0, 'rgba(' + color + ',.9)');
                light.addColorStop(.32, 'rgba(' + color + ',.31)');
                light.addColorStop(1, 'rgba(' + color + ',0)');
                ctx.globalAlpha = opacity * glow * visibility;
                ctx.fillStyle = light;
                ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
            }
            // Only the Pleiades need room to distinguish individual members.
            const minimum = 26;
            const compact = allowGrouping && wideTint && pleiades && size < 2 * minimum;
            const diameter = compact ? minimum + size * size / (4 * minimum) :
                preview && !pleiades ? size + 6 * (1 - ramp(size, 0, 20)) : size;
            const scale = diameter / size;
            // Outside the compact group the regular catalogue draws these stars.
            if (compact) {
                for (const s of members) {
                    const q = project(frameAt(s[1], s[2]));
                    grouped.add(s);
                    q.x = p.x + (q.x - p.x) * scale;
                    q.y = p.y + (q.y - p.y) * scale;
                    const strength = clamp((6.5 - s[3]) / 3.63, 0, 1);
                    // A small soft core reads as starlight. A broad, faint
                    // shoulder keeps the members from looking like solid dots.
                    const r = .42 + .24 * strength;
                    const spread = r * 7;
                    ctx.globalAlpha = opacity * visibility * strength * .58;
                    ctx.drawImage(memberHaloSprite, q.x - spread, q.y - spread, spread * 2, spread * 2);
                    ctx.globalAlpha = opacity * visibility * (.16 + .18 * strength);
                    ctx.drawImage(memberCoreSprite, q.x - r, q.y - r, r * 2, r * 2);
                }
            }
            if (preview || tile && reveal) {
                // Project local west and south through the same camera as HIP/Gaia.
                const origin = project(frameAt(ra, dec));
                const west = project(frameAt(ra - .001 / Math.cos(dec * rad), dec));
                const south = project(frameAt(ra, dec - .001));
                ctx.save();
                ctx.transform((west.x - origin.x) * 1000, (west.y - origin.y) * 1000, (south.x - origin.x) * 1000, (south.y - origin.y) * 1000, origin.x, origin.y);
                ctx.rotate(angle * rad);
                ctx.scale(scale, scale);
                if (preview && reveal < 1) {
                    ctx.globalAlpha = opacity * (1 - reveal) * (pleiades ? .06 * night : visibility);
                    ctx.drawImage(preview, -x * width, -y * height, width, height);
                }
                if (tile && reveal) {
                    const oversample = size / Math.max(tile.width, tile.height);
                    ctx.globalAlpha = opacity * reveal * .56 * (pleiades ? .60 * night : visibility) * (1 - ramp(oversample, 2, 7));
                    ctx.drawImage(tile, -x * width, -y * height, width, height);
                }
                ctx.restore();
            }
            if (preview || pleiades || reveal > .45 || glow > .18 && !failed.has(src))
                radii.set(target, compact ? Math.max(15, diameter * .45) : Math.max(10, diameter * .36));
        }
        ctx.restore();
    }
    return { draw, radii, grouped, members };
}
