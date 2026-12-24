import { rad, wrap } from './sky.js';
// Invert the J2000 to B1875 precession used by localFrame for the Roman table.
const t = -1.25;
const zeta = (2306.2181 * t + .30188 * t * t + .017998 * t * t * t) * rad / 3600;
const z = (2306.2181 * t + 1.09468 * t * t + .018203 * t * t * t) * rad / 3600;
const theta = (2004.3109 * t - .42665 * t * t - .041833 * t * t * t) * rad / 3600;
function j2000(ra, dec) {
    const a = ra * rad - z, d = dec * rad;
    const x = Math.cos(a) * Math.cos(d), y = Math.sin(a) * Math.cos(d);
    const u = x * Math.cos(theta) + Math.sin(d) * Math.sin(theta);
    const v = Math.sin(d) * Math.cos(theta) - x * Math.sin(theta);
    return [(Math.atan2(y, u) - zeta) / rad, Math.atan2(v, Math.hypot(u, y)) / rad];
}
const axes = [j2000(0, 0), j2000(90, 0), j2000(0, 90)];
function boundaryPaths(edges, region) {
    // A straight edge can pass several T-junctions. Split it wherever another
    // edge ends, then look up the two neighbors in the original B1875 frame.
    const junctions = new Map();
    const meridians = new Map();
    for (const [a, b, c, d] of edges) {
        const cuts = a === c ? junctions : meridians;
        for (const [x, y] of [[a, b], [c, d]]) {
            const key = a === c ? y : wrap(x);
            if (!cuts.has(key))
                cuts.set(key, new Set());
            cuts.get(key).add(a === c ? x : y);
        }
    }
    return edges.flatMap(([a, b, c, d]) => {
        const horizontal = b === d;
        const cuts = horizontal ? junctions.get(b) : meridians.get(wrap(a));
        const lo = horizontal ? a : b, hi = horizontal ? c : d;
        const stops = [lo, ...[...cuts ?? []].filter(v => lo < v && v < hi).sort((x, y) => x - y), hi];
        return stops.slice(1).map((end, i) => {
            const start = stops[i], mid = (start + end) / 2, n = Math.ceil(end - start);
            const side = (delta) => horizontal ? region(mid, b + delta) : region(wrap(a + delta), mid);
            const points = new Float64Array(3 * (n + 1));
            for (let j = 0; j <= n; j++) {
                const v = start + (end - start) * j / n;
                const ra = (horizontal ? v : a) * rad, dec = (horizontal ? b : v) * rad;
                const r = Math.cos(dec);
                points[3 * j] = r * Math.cos(ra);
                points[3 * j + 1] = r * Math.sin(ra);
                points[3 * j + 2] = Math.sin(dec);
            }
            return { points, left: side(-1e-6), right: side(1e-6) };
        });
    });
}
// Sweep a caption-sized strip through the silhouette. Using offsets from
// the star pattern keeps candidate positions attached to the sky while panning.
const centerSlots = [[0, 0], [0, -22], [0, 22], [-30, 0], [30, 0], [0, -44], [0, 44]];
function outlineSlots(box, x, y, width) {
    const slots = centerSlots.slice();
    const half = width / 2 + 5;
    for (const delta of [0, -16, 16, -32, 32, -48, 48, -64, 64]) {
        let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
        for (const part of box.parts ?? [box]) {
            if (x + delta + half > part.left && x + delta - half < part.right) {
                top = Math.min(top, part.top);
                bottom = Math.max(bottom, part.bottom);
            }
            if (y + delta + 12 > part.top && y + delta - 12 < part.bottom) {
                left = Math.min(left, part.left);
                right = Math.max(right, part.right);
            }
        }
        slots.push([delta, top - y - 13], [delta, bottom - y + 13], [left - x - half - 1, delta], [right - x + half + 1, delta]);
    }
    return slots;
}
function coversArt(art, x, y, width) {
    const half = width / 2 + 5;
    for (const box of art.values()) {
        if (x + half <= box.left || x - half >= box.right || y + 12 <= box.top || y - 12 >= box.bottom)
            continue;
        if (!box.parts)
            return true;
        for (const part of box.parts) {
            if (x + half > part.left && x - half < part.right && y + 12 > part.top && y - 12 < part.bottom)
                return true;
        }
    }
    return false;
}
export async function constellationMap(locale, fontFamily = 'system-ui,sans-serif', color = '#c6e2e1') {
    // Label positions are interior points near the star pattern, in B1875 degrees.
    const [names, data] = await Promise.all([
        fetch('constellation-labels.json').then(r => r.json()),
        fetch('boundaries.json').then(r => r.json())
    ]);
    const labels = Object.entries(names).map(([id, [cn, en, ra, dec]]) => ({
        id, cn, en,
        name: locale.startsWith('zh') ? cn : en, point: j2000(ra, dec)
    }));
    const widths = new Map();
    const offsets = new Map();
    const boxes = new Map();
    function drawNames(ctx, frame, project, w, h, occupied, enabled, opacity, centers, art) {
        boxes.clear();
        if (!enabled && !centers?.size && !offsets.size)
            return;
        const visible = labels.filter(l => enabled || centers?.has(l.id) || offsets.has(l.id)).map(({ id, name, point }) => {
            const p = project(frame(...point));
            return { id, name, ...p, distance: Math.hypot(p.x - w / 2, p.y - h / 2) };
        });
        visible.sort((a, b) => a.distance - b.distance);
        ctx.save();
        ctx.font = '400 16px ' + fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        ctx.strokeStyle = 'rgba(4,17,33,.42)';
        ctx.shadowColor = 'rgba(0,10,25,.85)';
        ctx.shadowBlur = 3;
        ctx.lineJoin = 'round';
        ctx.lineWidth = 1.5;
        for (const p of visible) {
            const previous = offsets.get(p.id);
            let width = widths.get(p.id);
            if (width === undefined) {
                width = ctx.measureText(p.name).width;
                widths.set(p.id, width);
            }
            const figure = art?.get(p.id);
            const wanted = enabled || !!centers?.has(p.id);
            const inside = p.depth > 0 && p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h;
            let chosen;
            if (wanted && inside) {
                const slots = figure ? outlineSlots(figure, p.x, p.y, width) : centerSlots;
                const last = previous?.illustrated === !!figure ? previous.slot : -1;
                let best = Infinity;
                for (let i = last >= 0 ? -1 : 0; i < slots.length; i++) {
                    if (i === last)
                        continue;
                    const slot = i < 0 ? last : i;
                    const [dx, dy] = slots[slot];
                    const x = p.x + dx, y = p.y + dy;
                    if (x < width / 2 + 6 || x > w - width / 2 - 6 || y < 12 || y > h - 12)
                        continue;
                    // Prefer a nearby opening. Keep the previous slot when the
                    // improvement would be too small to justify a visible jump.
                    const score = Math.hypot(dx, dy) - (slot === last ? 10 : 0);
                    if (score >= best)
                        continue;
                    if (art && coversArt(art, x, y, width))
                        continue;
                    if (occupied.some(b => Math.abs(b.y - y) < 10 + (b.height ?? 20) / 2 && Math.abs(b.x - x) < (width + b.width) / 2 + 5))
                        continue;
                    chosen = { slot, dx, dy, illustrated: !!figure };
                    best = score;
                    if (!figure || score <= 0)
                        break;
                }
                if (chosen)
                    occupied.push({ x: p.x + chosen.dx, y: p.y + chosen.dy, width });
            }
            const alpha = opacity('label:' + p.id, !!chosen);
            if (chosen)
                offsets.set(p.id, chosen);
            else if (!alpha)
                offsets.delete(p.id);
            // Only fade an intentionally switched-off name at its old position.
            // A slot blocked by a star must stop drawing and accepting taps now.
            const offset = chosen ?? (!wanted ? previous : undefined);
            if (offset && alpha && inside && (!centers || centers.has(p.id))) {
                const x = p.x + offset.dx, y = p.y + offset.dy;
                if (chosen)
                    boxes.set(p.id, { x, y, width });
                ctx.globalAlpha = alpha;
                ctx.strokeText(p.name, x, y);
                ctx.fillText(p.name, x, y);
            }
        }
        ctx.restore();
    }
    function region(ra, dec) {
        // Roman's rows are ordered by decreasing declination. Start at the
        // first possible match and keep the table's priority for overlaps.
        const rows = data.rows;
        let lo = 0, hi = rows.length;
        while (lo < hi) {
            const mid = (lo + hi) >>> 1;
            if (rows[mid][2] > dec)
                lo = mid + 1;
            else
                hi = mid;
        }
        for (let i = lo; i < rows.length; i++) {
            const row = rows[i];
            if (ra >= row[0] && ra < row[1])
                return row[3];
        }
    }
    // Labels and hit tests need the Roman table, but no mesh. Build it only
    // on the first visible stroke, including when enabled via the layer menu.
    let paths;
    const weights = new Map();
    let fading = false;
    function at(view, frame) {
        const basis = axes.map(axis => frame(...axis));
        const [x, y, z] = basis.map(p => {
            return Math.cos((view.az - p.az) * rad) * Math.cos(view.alt * rad) * Math.cos(p.alt * rad) + Math.sin(view.alt * rad) * Math.sin(p.alt * rad);
        });
        const ra = wrap(Math.atan2(y, x) / rad), dec = Math.atan2(z, Math.hypot(x, y)) / rad;
        return region(ra, dec);
    }
    function draw(ctx, frame, project, maxStep, opacity, all, centers) {
        if (!all && !centers?.size && !fading)
            return;
        weights.clear();
        fading = all || !!centers?.size;
        for (const { id } of labels) {
            const alpha = opacity('boundary:' + id, all || !!centers?.has(id));
            if (alpha)
                fading = true;
            if (alpha && (all || !centers || centers.has(id)))
                weights.set(id, alpha);
        }
        if (!weights.size)
            return;
        paths ?? (paths = boundaryPaths(data.edges, region));
        const batches = new Map();
        for (const { points, left, right } of paths) {
            // Shared borders belong to both regions, but are stroked only once.
            const alpha = Math.max(weights.get(left) ?? 0, weights.get(right) ?? 0);
            if (!alpha)
                continue;
            if (!batches.has(alpha))
                batches.set(alpha, []);
            batches.get(alpha).push(points);
        }
        // Scalar projectors still accept ordinary J2000 directions.
        const point = project.fromAxes?.(axes.map(axis => frame(...axis))) ??
            ((x, y, z) => project(frame(...j2000(Math.atan2(y, x) / rad, Math.atan2(z, Math.hypot(x, y)) / rad))));
        const stepSquared = maxStep * maxStep;
        ctx.save();
        ctx.strokeStyle = 'rgba(189,164,121,.65)';
        ctx.setLineDash([4, 4]);
        for (const [alpha, batch] of batches) {
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            for (const path of batch) {
                let previous;
                for (let j = 0; j < path.length; j += 3) {
                    const p = point(path[j], path[j + 1], path[j + 2]);
                    if (previous && previous.depth > 0 && p.depth > 0 && (p.x - previous.x) ** 2 + (p.y - previous.y) ** 2 < stepSquared)
                        ctx.lineTo(p.x, p.y);
                    else
                        ctx.moveTo(p.x, p.y);
                    previous = p;
                }
            }
            ctx.stroke();
        }
        ctx.restore();
    }
    return { at, draw, drawNames, labels, boxes };
}
