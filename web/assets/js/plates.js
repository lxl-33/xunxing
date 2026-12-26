import { plateOutline } from './plate-outline.js';
import { registration, includePoint } from './art.js';
import { focalLength, rad, screenProject } from './sky.js';
const side = 512;
export function triangleMatrix([a, b, c], [p, q, r]) {
    const bx = b.x - a.x, by = b.y - a.y, cx = c.x - a.x, cy = c.y - a.y;
    const det = bx * cy - by * cx;
    function row(start, u, v) {
        const x = ((u - start) * cy - (v - start) * by) / det;
        const y = ((v - start) * bx - (u - start) * cx) / det;
        return [x, y, start - x * a.x - y * a.y];
    }
    const x = row(p.x, q.x, r.x), y = row(p.y, q.y, r.y);
    return [x[0], y[0], x[1], y[1], x[2], y[2]];
}
export async function loadPlates(layer, catalog, manifest, redraw) {
    const base = manifest?.slice(0, manifest.lastIndexOf('/') + 1) ?? '';
    const plates = manifest ? (await (await fetch(manifest)).json()).plates : [];
    const stars = new Map(catalog.stars.map(star => [star[0], star]));
    // The source order remains the stacking order, even when images are
    // created on demand or a previously evicted plate comes back into view.
    let order = 0;
    function makeImage(url) {
        return { image: undefined, url, order: ++order, clip: '', opacity: 0, transform: '', seen: 0 };
    }
    const visible = new Set();
    const idle = new Map();
    let generation = 0;
    function show(tile, opacity, transform) {
        let image = tile.image;
        if (!image) {
            image = tile.image = document.createElement('img');
            image.alt = '';
            image.style.zIndex = String(tile.order);
            if (tile.clip)
                image.style.clipPath = tile.clip;
            if (redraw && !tile.clip)
                image.onload = redraw;
            image.src = tile.url;
            layer.append(image);
        }
        if (!tile.seen) {
            const group = idle.get(tile.url);
            if (group?.delete(tile) && !group.size)
                idle.delete(tile.url);
            image.hidden = false;
            visible.add(tile);
        }
        if (tile.opacity !== opacity) {
            image.style.opacity = String(opacity);
            tile.opacity = opacity;
        }
        if (tile.transform !== transform) {
            image.style.transform = transform;
            tile.transform = transform;
        }
        tile.seen = generation;
    }
    function retire(limit) {
        for (const tile of visible)
            if (tile.seen !== generation) {
                tile.image.hidden = true;
                tile.seen = 0;
                visible.delete(tile);
                const group = idle.get(tile.url) ?? new Set();
                idle.delete(tile.url);
                idle.set(tile.url, group.add(tile));
            }
        // Keep a few recent pictures for pan reversals. A hidden image still
        // holds its resource, including every frame of an animated plate.
        while (idle.size > limit) {
            const [url, group] = idle.entries().next().value;
            idle.delete(url);
            for (const tile of group) {
                tile.image.remove();
                tile.image.removeAttribute('src');
                tile.image = undefined;
                tile.opacity = 0;
                tile.transform = '';
            }
        }
    }
    const pictures = plates.map(plate => {
        // A fitted frame projects the transparent padding independently of the measured joints.
        const { ray } = registration((plate.frame ?? plate.anchors.filter(([hip]) => hip)).map(([hip, x, y]) => {
            const star = stars.get('HIP ' + hip);
            return [hip, x, y, star[1], star[2]];
        }));
        function coordinate(uv) {
            const v = ray(uv);
            return { length: Math.hypot(...v), ra: Math.atan2(v[1], v[0]) / rad, dec: Math.atan2(v[2], Math.hypot(v[0], v[1])) / rad };
        }
        const center = coordinate([.5, .5]);
        const corners = [coordinate([0, 0]), coordinate([1, 0]), coordinate([0, 1])];
        const mesh = plate.triangles?.map(indices => {
            const source = indices.map(i => {
                const [, x, y] = plate.anchors[i];
                return { x: x * side, y: y * side };
            });
            const tile = makeImage(base + plate.image);
            tile.clip = 'polygon(' + source.map(p => p.x + 'px ' + p.y + 'px').join(',') + ')';
            return { tile, indices, source };
        });
        const nodes = plate.triangles ? plate.anchors.map(([hip, x, y]) => {
            if (!hip)
                return coordinate([x, y]);
            const [, ra, dec] = stars.get('HIP ' + hip);
            return { ra, dec };
        }) : [];
        const image = mesh ? null : makeImage(base + plate.image);
        return { id: plate.id, mesh, nodes, center, corners, image };
    });
    return {
        ids: new Set(plates.map(p => p.id)),
        draw(weights, frame, project, view, w, h, fov, stereographic, keepRecent = false, bounds) {
            const hidden = weights.size === 0;
            if (layer.hidden !== hidden)
                layer.hidden = hidden;
            generation++;
            // A new centered plate starts at zero opacity. A single empty
            // frame during the crossfade must not flush the whole cache.
            if (hidden) {
                retire(keepRecent ? 3 : 0);
                return;
            }
            const scale = focalLength(fov, w, h, stereographic);
            for (const { mesh, nodes, id, center, corners, image } of pictures) {
                const weight = weights.get(id);
                if (!weight)
                    continue;
                const origin = frame(center.ra, center.dec);
                const anchor = project(origin);
                if (anchor.depth <= 0)
                    continue;
                // A tiled picture has no single image quad. Reflect the fitted
                // corners about its centre to include the opposite edges.
                if (bounds && !image)
                    for (const c of corners) {
                        const p = project(frame(c.ra, c.dec));
                        if (p.depth <= 0)
                            continue;
                        includePoint(bounds, id, p.x, p.y);
                        includePoint(bounds, id, 2 * anchor.x - p.x, 2 * anchor.y - p.y);
                    }
                if (mesh) {
                    if (anchor.x <= -w || anchor.x >= 2 * w || anchor.y <= -h || anchor.y >= 2 * h)
                        continue;
                    const points = nodes.map(n => project(frame(n.ra, n.dec)));
                    for (const { tile, indices, source } of mesh) {
                        const dest = indices.map(i => points[i]);
                        if (dest.some(p => p.depth <= 0) || dest.every(p => p.x < 0) || dest.every(p => p.x > w)
                            || dest.every(p => p.y < 0) || dest.every(p => p.y > h))
                            continue;
                        show(tile, weight, 'matrix(' + triangleMatrix(source, dest).join(',') + ')');
                    }
                    continue;
                }
                // Project each plate in its own tangent frame. Its corners can straddle
                // the antipode of the camera, where screen coordinates wrap abruptly.
                const local = screenProject(origin, 0, fov, w, h, true);
                const back = local(view);
                const rotation = Math.hypot(back.dx, back.dy) < 1e-9 ? 0 :
                    Math.atan2(-anchor.dy, -anchor.dx) - Math.atan2(back.dy, back.dx);
                // A single image follows the local isotropic magnification at
                // its centre. Limit offscreen centres to the corner scale so
                // a plate near the antipode cannot expand across the viewport.
                const r2 = Math.min((anchor.x - w / 2) ** 2 + (anchor.y - h / 2) ** 2, (w * w + h * h) / 4);
                const magnification = 1 + r2 / (4 * scale * scale);
                const cos = Math.cos(rotation) * magnification, sin = Math.sin(rotation) * magnification;
                // Keep ray lengths so homogeneous coordinates vary linearly across the plate.
                const [o, u, v] = corners.map(c => {
                    const direction = frame(c.ra, c.dec);
                    if (stereographic) {
                        const point = local(direction);
                        const x = point.x - w / 2, y = point.y - h / 2;
                        return [anchor.x + cos * x - sin * y, anchor.y + sin * x + cos * y, 1];
                    }
                    const p = project(direction);
                    const depth = p.depth * c.length;
                    return [w / 2 * depth + scale * p.dx * c.length, h / 2 * depth + scale * p.dy * c.length, depth];
                });
                const quad = [o, u, v, u.map((n, i) => n + v[i] - o[i])];
                if (quad.some(p => p[2] <= 0) || quad.every(p => p[0] < 0) || quad.every(p => p[1] < 0)
                    || quad.every(p => p[0] > w * p[2]) || quad.every(p => p[1] > h * p[2]))
                    continue;
                if (bounds) {
                    for (const [x, y, z] of quad)
                        includePoint(bounds, id, x / z, y / z);
                    plateOutline(bounds.get(id), image.image, quad);
                }
                const column = (p) => [(p[0] - o[0]) / side, (p[1] - o[1]) / side, 0, (p[2] - o[2]) / side];
                show(image, weight, 'matrix3d(' + [...column(u), ...column(v), 0, 0, 1, 0, o[0], o[1], 0, o[2]].join(',') + ')');
            }
            retire(3);
        }
    };
}
