import { clamp, rad } from './sky.js';
// NASA SVS 4851, Galactic coordinates, north up. The outer quarters of
// this map are black. Decode only the ±45° strip needed for the texture.
export async function loadGalaxy() {
    const response = await fetch('sky/milky-way.webp');
    if (!response.ok)
        throw Error('Milky Way ' + response.status);
    return createImageBitmap(await response.blob(), 0, 512, 4096, 1024);
}
export const galacticLight = `
uniform sampler2D starClouds;
uniform mat3 galactic;
uniform float milkyWay;
vec3 milkyLight(vec2 compass,float altitude) {
    vec3 ray=vec3(compass*cos(altitude),sin(altitude));
    vec3 g=ray*galactic;
    if(abs(g.z)>.50)return vec3(0.);
    // Texture longitude increases to the left. The 180° seam repeats.
    vec2 uv=vec2(.5-atan(g.y,g.x)/tau,.5-4.*asin(g.z)/tau);
    float transmission=atmosphere?mix(.23,1.,smoothstep(.0,.42,altitude)):1.;
    vec3 light=texture2D(starClouds,uv).rgb;
    if(usePalette){
        float l=dot(light,vec3(.25,.5,.25));
        light=mix(tint_cloud,tint_core,smoothstep(.06,.48,l))*(3.4*l/(1.+3.*l));
    }
    return light*(milkyWay*transmission);
}
`;
function vector({ az, alt }) {
    return [Math.sin(az * rad) * Math.cos(alt * rad), Math.cos(az * rad) * Math.cos(alt * rad), Math.sin(alt * rad)];
}
export function galacticAxes(frame) {
    // J2000 directions of the galactic centre, l=90°, and north galactic pole.
    return [frame(266.405, -28.9362), frame(318.0044, 48.3296), frame(192.85948, 27.12825)].map(vector);
}
// Canvas fallback for devices without WebGL. Read the star map once, never
// read back the visible canvas. Match the orientation of the GPU sampler.
export function galaxyLayer(image) {
    const width = 2048, height = 512;
    const wrapDelta = (d) => d - width * Math.round(d / width);
    const src = document.createElement('canvas');
    src.width = width;
    src.height = height;
    const context = src.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0, width, height);
    const map = context.getImageData(0, 0, width, height).data;
    src.width = src.height = 1;
    const buffer = document.createElement('canvas');
    const paint = buffer.getContext('2d');
    // Build the colour ramp once per style change, outside the pixel loop.
    let ramp, last;
    let pixels;
    return (ctx, frame, ray, w, h, opacity, palette) => {
        if (!opacity || !w || !h)
            return;
        if (last !== palette) {
            last = palette;
            ramp = undefined;
            if (palette) {
                ramp = new Uint8ClampedArray(256 * 3);
                for (let i = 0; i < 256; i++) {
                    const l = i / 255, t = clamp((l - .06) / .42, 0, 1), blend = t * t * (3 - 2 * t);
                    for (let c = 0; c < 3; c++)
                        ramp[3 * i + c] = (palette.cloud[c] * (1 - blend) + palette.core[c] * blend) * 3.4 * l / (1 + 3 * l);
                }
            }
        }
        const step = Math.max(1.5, Math.sqrt(w * h / 140000));
        const cols = Math.ceil(w / step), rows = Math.ceil(h / step);
        if (!pixels || cols !== buffer.width || rows !== buffer.height) {
            buffer.width = cols;
            buffer.height = rows;
            pixels = paint.createImageData(cols, rows);
        }
        // Interpolate a small grid in texture space. Only the grid vertices
        // need spherical projection, including when the view crosses l=0.
        const axes = galacticAxes(frame);
        const data = pixels.data, colors = ramp ?? map;
        const stride = Math.max(1, Math.min(8, Math.floor(Math.min(cols, rows) / 40)));
        const count = Math.ceil(cols / stride) + 1;
        let top = new Float64Array(count * 2), bottom = new Float64Array(count * 2);
        function scan(row, y) {
            for (let i = 0; i < count; i++) {
                const [a, b, c] = vector(ray((i * stride + .5) * w / cols, (y + .5) * h / rows));
                const dot = (axis) => a * axis[0] + b * axis[1] + c * axis[2];
                row[2 * i] = width / 2 - Math.atan2(dot(axes[1]), dot(axes[0])) * width / (2 * Math.PI);
                row[2 * i + 1] = height / 2 - Math.asin(clamp(dot(axes[2]), -1, 1)) * width / (2 * Math.PI);
            }
        }
        scan(top, 0);
        data.fill(0);
        for (let y = 0; y < rows; y++) {
            if (y % stride === 0) {
                if (y) {
                    const swap = top;
                    top = bottom;
                    bottom = swap;
                }
                scan(bottom, y + stride);
            }
            const t = (y % stride) / stride;
            let u = top[0] + wrapDelta(bottom[0] - top[0]) * t;
            let v = top[1] + (bottom[1] - top[1]) * t;
            for (let x = 0, j = 2; x < cols; x += stride, j += 2) {
                const nextU = top[j] + wrapDelta(bottom[j] - top[j]) * t;
                const nextV = top[j + 1] + (bottom[j + 1] - top[j + 1]) * t;
                if (Math.max(v, nextV) >= 0 && Math.min(v, nextV) < height) {
                    const du = wrapDelta(nextU - u) / stride, dv = (nextV - v) / stride;
                    const end = Math.min(stride, cols - x);
                    for (let n = 0; n < end; n++) {
                        const row = Math.round(v + n * dv);
                        if (row < 0 || row >= height)
                            continue;
                        const k = 4 * (row * width + (Math.round(u + n * du) & (width - 1)));
                        const i = 4 * (y * cols + x + n);
                        const source = ramp ? 3 * Math.round((map[k] + 2 * map[k + 1] + map[k + 2]) / 4) : k;
                        data[i] = colors[source];
                        data[i + 1] = colors[source + 1];
                        data[i + 2] = colors[source + 2];
                        data[i + 3] = 255;
                    }
                }
                u = nextU;
                v = nextV;
            }
        }
        paint.putImageData(pixels, 0, 0);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = opacity;
        ctx.drawImage(buffer, 0, 0, w, h);
        ctx.restore();
    };
}
