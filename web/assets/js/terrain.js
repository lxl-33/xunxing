import { decodeTexture, releaseTexture } from './texture-image.js';
import { focalLength, rad, rayAngle } from './sky.js';
import { galacticAxes, galacticLight } from './galaxy.js';
import { terrainLight } from './terrain-light.js';
export function isTerrain(name) {
    return name === 'yangtze' || name === 'cabin' || name === 'sahara' || name === 'sakura';
}
// Only consecutive slow frames during camera motion justify a smaller buffer.
// Hold that size until the camera settles so a faster frame cannot cause flicker.
export function motionResolution(scale) {
    let lastFrame = -1, lastMove = -Infinity, slow = 0, reduced = false;
    return (now, moving) => {
        if (moving) {
            slow = lastMove === lastFrame && now - lastFrame > 25 ? slow + 1 : 0;
            if (slow >= 2)
                reduced = true;
            lastMove = now;
        }
        else if (now - lastMove >= 160) {
            reduced = false;
            slow = 0;
        }
        lastFrame = now;
        return reduced ? scale : 1;
    };
}
// The foreground shader discards everything above .393 radians. Find a
// conservative strip of sky across the full width, including overscan.
export function groundRows(alt, focal, w, h, width, height, fixed) {
    const limit = .394, zenith = Math.PI / 2 - alt * rad;
    const x = w * (.5 + 1 / width) / focal, y = h * (.5 + 1 / height) / focal;
    // In (x, central vertical angle) coordinates the inverse stereographic
    // map contracts both orthogonal axes. A disc around the zenith therefore
    // bounds a safe sky strip, also covering the level river band.
    // For perspective, sin(altitude) = cos(atan(y)-zenith)/sqrt(1+x²/(1+y²)).
    const span = fixed ? Math.sqrt((Math.PI / 2 - limit) ** 2 - x * x) : Math.acos(Math.sin(limit) * Math.hypot(1, x));
    const top = rayAngle(y, fixed), lower = zenith - span;
    // A wide view may extend past the zenith and show terrain again.
    if (!(lower < top && top <= zenith + span))
        return height + 2;
    if (lower <= -top)
        return 0;
    return Math.min(height + 2, 2 + Math.ceil(height * (.5 + (fixed ? 2 * Math.tan(lower / 2) : Math.tan(lower)) * focal / h)));
}
export async function loadTerrain(name, galaxyReady) {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl)
        throw Error('WebGL unavailable');
    const hdSupported = gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 8192;
    const program = gl.createProgram();
    function shader(type, source) {
        const part = gl.createShader(type);
        gl.shaderSource(part, source);
        gl.compileShader(part);
        gl.attachShader(program, part);
        gl.deleteShader(part);
    }
    shader(gl.VERTEX_SHADER, `
        attribute vec2 point;
        varying vec2 plane;
        void main(){plane=point; gl_Position=vec4(point,0.,1.);}`);
    shader(gl.FRAGMENT_SHADER, `
        precision highp float;
        varying vec2 plane;
        uniform sampler2D terrain;
        uniform vec2 size;
        uniform vec2 view;
        uniform float focal;
        uniform vec2 riverBand;
        uniform bool stereographic;
        uniform bool skyPass;
        uniform bool desert;
        uniform bool village;
        ${terrainLight}
        ${galacticLight}
        uniform float contour;
        vec4 groundColor(vec3 color,float alpha,float altitude){
            if(contour<=0.)return vec4(color,alpha);
            // Preserve the relief in cool shadow. Use the ray elevation so
            // the same slope keeps its shading as it moves across the screen.
            float value=dot(max(color,vec3(0.)),vec3(.26,.61,.13));
            float detail=value/(.17+value);
            float depth=clamp(-altitude/1.57079633,0.,1.);
            vec3 dim=vec3(.024,.044,.078)+vec3(.12,.16,.205)*detail;
            dim*=.26+.74*(1.-depth)*(1.-depth);
            return vec4(mix(color,dim,contour),alpha);
        }
        void main(){
            vec2 uv=plane*size*.5/focal;
            float depth=stereographic?1.-.25*dot(uv,uv):1.;
            float forward=depth*cos(view.y)-uv.y*sin(view.y);
            float up=depth*sin(view.y)+uv.y*cos(view.y);
            float altitude=atan(up,length(vec2(forward,uv.x)));
            float azimuth=view.x+atan(uv.x,forward);
            float elevation=altitude;
            if(river&&stereographic&&!skyPass){
                // A narrow cylindrical band keeps the river level when panning
                // down. Return to spherical rays before reaching the nadir or
                // the back of a very wide view. The sky keeps its chart projection.
                // Translate the bank as a whole by the projected horizon
                // offset. Sampling a different scale per row stretches sails.
                float offset=2.*atan(.5*uv.x);
                float pitch=(gl_FragCoord.y-riverBand.y)*riverBand.x;
                float band=(1.-smoothstep(.18,1.19,abs(pitch)))
                    *(1.-smoothstep(1.05,1.54,abs(view.y)))
                    *(1.-smoothstep(.8,1.55,abs(offset)));
                altitude=mix(altitude,pitch,band);
                azimuth=mix(azimuth,view.x+offset,band);
            }
            if(!skyPass&&altitude>.393)discard;
            vec2 compass=vec2(sin(azimuth),cos(azimuth));
            illumination(azimuth);
            if(skyPass){
                vec3 sky=atmosphere?skyColor(compass,altitude)*exposure:vec3(2.,5.,8.)/255.*pow(exposure,1./.6);
                if(milkyWay>0.)sky+=milkyLight(compass,altitude);
                gl_FragColor=vec4(sky,1.);
                return;
            }
            // The upper quarter spans 22.5° of skyline. The rest reaches the nadir.
            vec2 st=vec2(fract(azimuth/tau),.25-altitude*(altitude>0.?4.:3.)/tau);
            // Near surfaces are procedural. Only the desert stores a full elevation map.
            float row=river?min(527.5/1024.,2.*st.y):2.*st.y;
            vec4 pixel=texture2D(terrain,desert?st:vec2(st.x,row));
            float petals=village?petalMask(st):0.;
            vec3 pink=mix(vec3(1.,.55,.71),vec3(1.,.87,.91),daylight)*exposure;
            if(pixel.a<.002){
                if(petals<.002)discard;
                gl_FragColor=groundColor(pink,petals,elevation);
                return;
            }

            if(desert){
                gl_FragColor=groundColor(duneColor(pixel.rgb,compass,st),pixel.a,elevation);
                return;
            }
            if(river){
                float bank=st.y*2048.-528.;
                vec3 ink=inkWash(pixel.rgb);
                if(bank>0.)ink=mix(ink,riverSurface(st,compass,altitude),smoothstep(0.,1.5,bank));
                gl_FragColor=groundColor(ink,pixel.a,elevation);
                return;
            }
            // Far blue ridges share the air colour of the adjacent sky. Keep
            // close grasses, rock, rooflines and windows distinct in silhouette.
            vec3 base=pixel.rgb;
            float blue=smoothstep(.018,.13,base.b-base.r);
            float air=.065+blue*.34;
            air*=smoothstep(-.04,.105,altitude);
            vec3 ambient=mix(vec3(.148,.203,.29),vec3(1.02,1.04,1.04),daylight);
            ambient+=twilight*vec3(.18,.14,.185)+sunset*.18;
            ambient*=1.-.23*smoothstep(.32,1.15,-altitude);
            vec3 color=base*ambient*(.23+.92*exposure);
            if(atmosphere){
                vec3 mist=mix(zenith,horizon,exp(-2.5*max(altitude,0.)))+sunset*.13;
                color=mix(color,mist*exposure,air);
            }
            if(village){
                color=cascade(st,base,townLight(base,color));
                float row=st.y*1024.;
                if(row>315.)color=mix(color,lanternLake(st,compass),smoothstep(315.,319.,row));
                color=mix(color,pink,petals);
                pixel.a+=petals*(1.-pixel.a);
            }else{
                color=meadow(color,base,compass,altitude,st);
            }
            gl_FragColor=groundColor(color,pixel.a,elevation);
        }`);
    gl.linkProgram(program);
    const locations = new Map();
    function uniform(key) {
        if (!locations.has(key))
            locations.set(key, gl.getUniformLocation(program, key));
        return locations.get(key);
    }
    function texture(unit, wrapY) {
        const handle = gl.createTexture();
        if (!handle)
            throw Error('WebGL texture allocation failed');
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, handle);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapY);
        return handle;
    }
    let lastGround = '', lastSky = '', lastFrame;
    let panorama = null;
    let materials = [];
    const samplers = ['relief', 'sandColor', 'sandNormal', 'sandRange'];
    const decode = (file) => decodeTexture('terrain/' + file, true);
    let initialized = false;
    // Keep the previous panorama until all replacement textures are ready.
    async function changeTerrain(next, hd = hdSupported) {
        const files = next === 'sahara' ? ['dunes.webp', 'sand-color.jpg', 'sand-normal.jpg', 'sand-range.webp'] : next === 'yangtze' ? ['current.webp'] : next === 'cabin' ? ['meadow.webp'] : [];
        const images = [];
        try {
            // Wait for siblings even on failure so none can outlive cleanup.
            const results = await Promise.allSettled(next ? [next + '.webp', ...files].map(async (file, i) => {
                images[i] = hd && i === 0 ? await decode(next + '-8k.webp').catch(() => decode(file)) : await decode(file);
            }) : []);
            for (const result of results)
                if (result.status === 'rejected')
                    throw result.reason;
            if (!initialized) {
                // Let shader compilation run in parallel with the initial decode.
                setupProgram();
                initialized = true;
            }
            try {
                return await upload(next, images);
            }
            catch (error) {
                if (images[0]?.width !== 8192 || gl.isContextLost())
                    throw error;
            }
        }
        finally {
            images.forEach(releaseTexture);
        }
        // Free the rejected HD decode before allocating its replacement.
        return changeTerrain(next, false);
    }
    function setupProgram() {
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            const logs = gl.getAttachedShaders(program)?.map(shader => gl.getShaderInfoLog(shader)).join('\n');
            throw Error([gl.getProgramInfoLog(program), logs].join('\n'));
        }
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const point = gl.getAttribLocation(program, 'point');
        gl.enableVertexAttribArray(point);
        gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);
    }
    async function uploadBands(target, image) {
        // A full 8192 x 2048 RGBA transfer can need another 64 MiB of staging
        // space. Limit each upload to 4 MiB without resampling the panorama.
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, image.width, image.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        for (let y = 0; y < image.height; y += 128) {
            // The old scene may draw while a crop is being decoded.
            gl.bindTexture(gl.TEXTURE_2D, panorama);
            const rows = Math.min(128, image.height - y);
            const band = await createImageBitmap(image, 0, y, image.width, rows, { premultiplyAlpha: 'none' }).catch(() => null);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, target);
            if (!band) {
                // Some WebViews only implement the Blob overload.
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
                return;
            }
            try {
                gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, band);
            }
            finally {
                band.close();
            }
        }
    }
    async function upload(next, [image, ...maps]) {
        const uploaded = [];
        const replacement = texture(0, gl.CLAMP_TO_EDGE);
        try {
            if (image?.width === 8192 && image instanceof ImageBitmap)
                await uploadBands(replacement, image);
            else if (image)
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
            else
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            for (const map of maps) {
                const isRange = samplers[uploaded.length] === 'sandRange';
                uploaded.push(texture(3 + uploaded.length, isRange ? gl.CLAMP_TO_EDGE : gl.REPEAT));
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, map);
                if (isRange)
                    continue;
                gl.generateMipmap(gl.TEXTURE_2D);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            }
            if (gl.getError() !== gl.NO_ERROR || gl.isContextLost())
                throw Error('Terrain upload failed');
        }
        catch (error) {
            for (const map of uploaded)
                gl.deleteTexture(map);
            materials.forEach((map, i) => {
                gl.activeTexture(gl.TEXTURE3 + i);
                gl.bindTexture(gl.TEXTURE_2D, map);
            });
            gl.activeTexture(gl.TEXTURE0);
            gl.deleteTexture(replacement);
            gl.bindTexture(gl.TEXTURE_2D, panorama);
            throw error;
        }
        gl.deleteTexture(panorama);
        panorama = replacement;
        for (const map of materials)
            gl.deleteTexture(map);
        materials = uploaded;
        samplers.forEach((key, i) => gl.uniform1i(uniform(key), materials[i] ? 3 + i : 0));
        gl.uniform1i(uniform('river'), Number(next === 'yangtze'));
        gl.uniform1i(uniform('desert'), Number(next === 'sahara'));
        gl.uniform1i(uniform('village'), Number(next === 'sakura'));
        lastGround = lastSky = '';
    }
    await changeTerrain(name);
    // A repeatable noise field makes the same wind patterns visible on return.
    let seed = 431;
    const noise = Uint8Array.from({ length: 256 * 256 }, () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 24));
    texture(1, gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 256, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, noise);
    gl.uniform1i(uniform('noiseMap'), 1);
    const galaxy = await galaxyReady;
    let clouds = null;
    function changeGalaxy(map) {
        const next = texture(2, gl.CLAMP_TO_EDGE);
        try {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, map);
            if (gl.getError() !== gl.NO_ERROR)
                throw Error('Milky Way texture upload failed');
        }
        catch (error) {
            gl.deleteTexture(next);
            gl.bindTexture(gl.TEXTURE_2D, clouds);
            throw error;
        }
        gl.deleteTexture(clouds);
        clouds = next;
        gl.uniform1i(uniform('starClouds'), 2);
        lastSky = '';
    }
    if (galaxy)
        changeGalaxy(galaxy);
    // Use one context and one buffer for both passes. The lower-resolution sky
    // goes behind the stars. The opaque terrain is composited in front of them.
    const axes = new Float32Array(9);
    let previousSun, groundSun, groundMoon;
    function moved(current, previous) {
        return !previous || Math.abs(current.alt - previous.alt) > .08 ||
            Math.abs((current.az - previous.az) * Math.cos(current.alt * rad)) > .08;
    }
    function draw(view, fov, w, h, dpr, stereographic, light) {
        const { sun, brightness, atmosphere, seconds, showGround = true, showSky = true, contour = 0, frame, palette } = light;
        const intensity = clouds && frame ? light.milkyWay ?? 0 : 0;
        const scale = Math.min(dpr, 1920 / Math.max(w, h)) * (light.resolution ?? 1);
        const width = Math.max(1, Math.round(w * scale)), height = Math.max(1, Math.round(h * scale));
        const focal = focalLength(fov, w, h, stereographic);
        const rows = showGround ? groundRows(view.alt, focal, w, h, width, height, stereographic) : 0;
        // Keep sky gradients at display resolution up to a mobile pixel budget.
        const skyScale = materials.length ? Math.min(1, 1440 / Math.max(width, height)) : .5;
        const sw = Math.ceil(width * skyScale), sh = Math.ceil(height * skyScale);
        // Cache sky and ground independently. Desert slopes also track the Moon.
        const camera = [view.az, view.alt, fov, w, h, scale, stereographic, brightness, atmosphere, palette?.id].join('/');
        const lit = atmosphere && sun.alt > -15;
        const lighting = lit ? camera + '/' + sun.az + '/' + sun.alt : camera;
        const day = lit && sun.alt >= 14;
        const moon = light.moon ?? { az: 0, alt: -90 };
        const skyLight = day ? camera + '/day' : lighting;
        // During playback reuse the terrain between wind ticks for small light
        // changes. A pan, time jump or pause still gets an immediate update.
        const windClock = light.playing && seconds > 0 && atmosphere;
        const groundKey = contour + '/' + (windClock ? camera + '/wind/' + seconds :
            materials.length && atmosphere ? [camera, seconds, sun.az, sun.alt, moon.az, moon.alt].join('/') : skyLight + '/' + seconds);
        // A broad daytime glow can reuse the sky pass between ground updates.
        // Keep the solar disc exact, and never quantize twilight or the camera.
        const sunMoved = day && moved(sun, previousSun);
        const skyKey = skyLight + '/' + intensity;
        const updateGround = rows > 0 && (groundKey !== lastGround || windClock && (moved(sun, groundSun) || moved(moon, groundMoon)));
        const updateSky = showSky && (atmosphere || intensity > 0) && (lastSky !== skyKey || sunMoved || intensity > 0 && frame !== lastFrame);
        if (updateGround || updateSky) {
            // Overscan each pass by one texel so bilinear filtering at the
            // viewport edges never samples the other pass or transparent space.
            if (canvas.width !== width + 2 || canvas.height !== height + sh + 4) {
                canvas.width = width + 2;
                canvas.height = height + sh + 4;
                lastGround = lastSky = '';
            }
            gl.uniform2f(uniform('view'), view.az * rad, view.alt * rad);
            if (stereographic && updateGround) {
                // gl_FragCoord starts at the bottom, including one overscan row.
                const pixel = h / (height * focal);
                gl.uniform2f(uniform('riverBand'), pixel, 1 + height / 2 - 2 * Math.tan(view.alt * rad / 2) / pixel);
            }
            gl.uniform1i(uniform('stereographic'), Number(stereographic));
            gl.uniform1f(uniform('focal'), focal);
            gl.uniform2f(uniform('sun'), sun.az * rad, sun.alt);
            gl.uniform2f(uniform('moon'), moon.az * rad, moon.alt);
            gl.uniform1f(uniform('exposure'), Math.pow(brightness, .6));
            gl.uniform1i(uniform('atmosphere'), Number(atmosphere));
            gl.uniform1f(uniform('seconds'), seconds);
            gl.uniform1i(uniform('usePalette'), Number(!!palette));
            if (palette) {
                for (const key of ['zenith', 'band', 'horizon', 'cloud', 'core']) {
                    const [r, g, b] = palette[key];
                    gl.uniform3f(uniform('tint_' + key), r / 255, g / 255, b / 255);
                }
            }
            const pass = (y, pw, ph, sky) => {
                gl.viewport(0, y, pw + 2, ph + 2);
                gl.uniform2f(uniform('size'), w * (pw + 2) / pw, h * (ph + 2) / ph);
                gl.uniform1i(uniform('skyPass'), Number(sky));
                gl.drawArrays(gl.TRIANGLES, 0, 3);
            };
            if (updateGround) {
                gl.uniform1f(uniform('contour'), contour);
                gl.enable(gl.SCISSOR_TEST);
                gl.scissor(0, 0, width + 2, height + 2);
                gl.clear(gl.COLOR_BUFFER_BIT);
                gl.scissor(0, 0, width + 2, rows);
                pass(0, width, height, false);
                gl.disable(gl.SCISSOR_TEST);
                lastGround = groundKey;
                groundSun = sun;
                groundMoon = moon;
            }
            if (updateSky) {
                gl.uniform1f(uniform('milkyWay'), intensity);
                if (intensity && frame && frame !== lastFrame) {
                    galacticAxes(frame).forEach((v, i) => axes.set(v, 3 * i));
                    gl.uniformMatrix3fv(uniform('galactic'), false, axes);
                    lastFrame = frame;
                }
                pass(height + 2, sw, sh, true);
                lastSky = skyKey;
                previousSun = sun;
            }
        }
        return {
            updateSky, updateGround,
            groundVisible: rows > 0,
            sky: (ctx) => ctx.drawImage(canvas, 1, 1, sw, sh, 0, 0, w, h),
            ground: (ctx) => {
                if (rows)
                    ctx.drawImage(canvas, 1, sh + 3, width, height, 0, 0, w, h);
            }
        };
    }
    // A reload can start decoding another panorama before the discarded
    // document gets collected. A back/forward cache entry must remain usable.
    window.addEventListener('pagehide', event => {
        if (!event.persisted)
            gl.getExtension('WEBGL_lose_context')?.loseContext();
    });
    return Object.assign(draw, { changeTerrain, changeGalaxy });
}
