import { clamp } from './sky.js';
// Pivot at third magnitude. Bound both ends so Sirius stays compact and faint stars retain a core.
export function starPointRadius(magnitude) {
    const delta = 6 - magnitude;
    const radius = .8 + delta * (delta > 0 ? .02 + .009 * delta : .08);
    const scale = clamp(1 + .17 * (3 - magnitude), .62, 1.5);
    return radius * (1 - .06 * clamp(magnitude - 1.5, 0, 3)) * scale;
}
// Keep the magnitude ordering as the constellation fades in.
export function starStyle(magnitude, contrast, boost = 0, soft = true) {
    const intensity = 10 ** (-.1 * contrast * magnitude);
    const base = clamp(intensity, .21, 1) * (soft ? .82 : 1);
    const disc = clamp(.55 + 1.85 * intensity, .65, 4);
    // The contrast control changes brightness, not the angular footprint of a point.
    const radius = soft ? starPointRadius(magnitude) : disc;
    // Keep a faint halo around the whole visible catalogue. Without a floor,
    // most 4–5 mag stars collapse to isolated solid dots in a wide view.
    const glow = soft ? clamp((4.5 - magnitude) / 4.5, .16, 1) : clamp((1.6 - magnitude) / 3, 0, 1);
    return {
        radius,
        // Keep the halo footprint independent of the wider spread in core sizes.
        haloScale: soft ? .57 + .38 * 10 ** (-.085 * magnitude) : disc,
        alpha: base + (1 - base) * boost * .78,
        glow,
        // Zoom and constellation emphasis must never turn faint stars into crosses.
        spikes: soft ? clamp((1.5 - magnitude) / 2.4, 0, 1) : 0
    };
}
// A single white highlight over the coloured halo. A soft shoulder around
// each fine ray keeps it visible between physical pixels while panning.
export function starSpikes() {
    const sprite = document.createElement('canvas');
    sprite.width = 128;
    sprite.height = 80;
    const ctx = sprite.getContext('2d');
    function ray(rx, ry, alpha) {
        ctx.setTransform(rx, 0, 0, ry, 64, 40);
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        gradient.addColorStop(0, 'rgba(255,255,255,' + alpha + ')');
        gradient.addColorStop(.38, 'rgba(255,255,255,' + alpha * .55 + ')');
        gradient.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(-1, -1, 2, 2);
    }
    ray(36, 6, .44);
    ray(5, 26, .38);
    ray(64, 1.8, 1);
    ray(1.6, 40, .85);
    return sprite;
}
// Display approximation for Johnson B−V. Preserve the original measurements
// for the information sheet. Quantise only the display to bound halo caching.
const neutral = [240, 247, 255];
const stops = [
    [-.5, 130, 176, 255], [-.25, 151, 195, 255], [0, 205, 226, 255], [.35, 250, 249, 255],
    [.65, 255, 239, 209], [1, 255, 211, 156], [1.5, 255, 166, 111], [2, 255, 130, 88], [3.5, 255, 104, 77]
];
const palette = Array.from({ length: 65 }, (_, i) => {
    const bv = i / 16 - .5;
    let j = 1;
    while (stops[j][0] < bv)
        j++;
    const a = stops[j - 1], b = stops[j], t = (bv - a[0]) / (b[0] - a[0]);
    return Array.from({ length: 17 }, (_, level) => neutral.map((white, k) => Math.round(white + (a[k + 1] + (b[k + 1] - a[k + 1]) * t - white) * level / 16)).join(','));
});
export function starColor(bv, mag = 0, fov = 64, intensity = .9) {
    if (bv == null || !Number.isFinite(bv) || bv < -.5 || bv > 3.5 || !intensity)
        return '240,247,255';
    const zoom = clamp((64 - fov) / 56, 0, 1);
    const strength = clamp(intensity * (1 - clamp((mag - 1) / 8, 0, 1) * (.8 - .35 * zoom)), 0, 1);
    return palette[Math.round((bv + .5) * 16)][Math.round(strength * 16)];
}
export function starVisibility(daylight, brightness, enhance) {
    const light = daylight * brightness;
    return enhance ? 1 - .12 * light : (1 - light) ** 2;
}
