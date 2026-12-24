// Cache one small silhouette per decoded image. It shares the image lifetime
// and uses the same homogeneous transform as the displayed plate.
const size = 48;
const masks = new WeakMap();
let sampler;
function alphaRuns(pixels) {
    const runs = [];
    for (let y = 0; y < size; y++) {
        let x = 0;
        while (x < size) {
            if (pixels[4 * (y * size + x) + 3] < 5) {
                x++;
                continue;
            }
            const start = x++;
            // Short spans stay close to the outline even when rotated 45°.
            while (x < size && x - start < 6 && pixels[4 * (y * size + x) + 3] >= 5)
                x++;
            runs.push({ left: start / size, right: x / size, top: y / size, bottom: (y + 1) / size });
        }
    }
    return runs;
}
function silhouette(image) {
    const cached = masks.get(image);
    if (cached)
        return cached;
    if (!image.complete || !image.naturalWidth)
        return;
    if (sampler === undefined) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        sampler = canvas.getContext('2d', { willReadFrequently: true });
        if (sampler)
            sampler.imageSmoothingQuality = 'high';
    }
    if (!sampler)
        return;
    try {
        sampler.clearRect(0, 0, size, size);
        sampler.drawImage(image, 0, 0, size, size);
        const runs = alphaRuns(sampler.getImageData(0, 0, size, size).data);
        masks.set(image, runs);
        return runs;
    }
    catch {
        // Unreadable textures retain the full projected bounds.
        masks.set(image, []);
        sampler = undefined;
    }
}
export function plateOutline(box, image, [o, u, v]) {
    const runs = image && silhouette(image);
    if (!runs?.length)
        return;
    const parts = box.parts ?? (box.parts = []);
    const ux = u[0] - o[0], uy = u[1] - o[1], uz = u[2] - o[2];
    const vx = v[0] - o[0], vy = v[1] - o[1], vz = v[2] - o[2];
    for (const r of runs) {
        let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
        for (let i = 0; i < 4; i++) {
            const a = i & 1 ? r.right : r.left, b = i & 2 ? r.bottom : r.top;
            const depth = o[2] + a * uz + b * vz;
            const x = (o[0] + a * ux + b * vx) / depth, y = (o[1] + a * uy + b * vy) / depth;
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
        }
        parts.push({ left, right, top, bottom });
    }
}
