import { moonLight } from './discs.js';
import { clamp } from './sky.js';
import { phaseCosine } from './solar.js';
// Approximate J2000 pole, spin in degrees/day and polar/equatorial radius.
// The texture longitude is illustrative, not an ephemeris of surface features.
const bodies = {
    Mercury: [281.0103, 61.4155, 6.13851, 1],
    Venus: [272.76, 67.16, -1.48137, 1],
    Mars: [317.2692, 54.4325, 350.89198, .994],
    Jupiter: [268.0566, 64.4953, 870.536, .935],
    Saturn: [40.589, 83.537, 810.7939, .902],
    Uranus: [257.311, -15.175, -501.1601, .977],
    Neptune: [299.36, 43.46, 541.1398, .983]
};
export function planetRadius(id, fov, shortSide, angularRadius) {
    if (!Object.hasOwn(bodies, id))
        return 0;
    // Project the apparent semidiameter in degrees. Until the disc spans
    // three CSS pixels the magnitude-based point is the more useful image.
    const radius = angularRadius * shortSide / fov;
    if (radius < 1.5)
        return 0;
    const span = id === 'Saturn' ? 2.36 : 1;
    return Math.min(.41 * shortSide / span, radius);
}
// Orthographic rays intersect an oblate spheroid and a tilted annulus.
// All positions and shadow tests use equatorial radii as world units.
const fragment = `#version 300 es
precision highp float;
in vec2 plane;
out vec4 pixel;
uniform sampler2D surfaceMap,ringMap;
uniform vec3 axis,sun;
uniform float polar,rotation,air;
uniform bool saturn;
const float pi=3.14159265;
vec4 rings(float r){
    if(r<1.12||r>2.32)return vec4(0.);
    return texture(ringMap,vec2((r-1.12)/1.20,.5));
}
void main(){
    vec2 xy=plane*(saturn?2.36:1.015);
    float flatten=1./(polar*polar)-1.;
    float a=1.+flatten*axis.z*axis.z;
    float b=flatten*axis.z*dot(xy,axis.xy);
    float c=dot(xy,xy)+flatten*pow(abs(dot(xy,axis.xy)),2.)-1.;
    float disc=b*b-a*c;
    float z=-10.;
    vec4 color=vec4(0.);
    if(disc>=0.){
        z=(sqrt(disc)-b)/a;
        vec3 hit=vec3(xy,z);
        vec3 normal=normalize(hit+axis*flatten*dot(hit,axis));
        vec3 east=normalize(vec3(axis.y,-axis.x,0.));
        vec3 front=cross(east,axis);
        float lon=atan(dot(hit,east),dot(hit,front));
        float lat=asin(clamp(dot(hit,axis)/polar,-1.,1.));
        vec2 uv=vec2(.5+lon/(2.*pi)+rotation,.5-lat/pi);
        // Keep the longitude seam from selecting a low-resolution mip level.
        vec2 dx=dFdx(uv),dy=dFdy(uv);
        dx.x-=round(dx.x);dy.x-=round(dy.x);
        vec3 paint=textureGrad(surfaceMap,uv,dx,dy).rgb;
        float mu=dot(normal,sun);
        float shadow=1.;
        float incidence=dot(axis,sun);
        if(saturn&&abs(incidence)>.001){
            float t=-dot(hit,axis)/incidence;
            if(t>0.)shadow-=.78*rings(length(hit+t*sun)).a;
        }
        float diffuse=sqrt(max(mu,0.))*shadow;
        float rim=air*pow(1.-clamp(normal.z,0.,1.),2.)*smoothstep(-.1,.37,mu);
        color=vec4(paint*(.083+1.12*diffuse)+rim*vec3(.56,.72,.94),1.);
    }
    if(saturn&&abs(axis.z)>.0001){
        vec3 hit=vec3(xy,-dot(axis.xy,xy)/axis.z);
        if(hit.z>z){
            vec4 ring=rings(length(hit));
            float t=max(0.,-dot(hit,sun));
            float shadow=smoothstep(.88,1.02,length(hit+sun*t));
            float alpha=ring.a+color.a*(1.-ring.a);
            vec3 dust=ring.rgb*(.26+1.13*shadow);
            color=vec4(mix(color.rgb*color.a,dust,ring.a)/max(.001,alpha),alpha);
        }
    }
    pixel=color;
}`;
function renderer() {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: false, depth: false, preserveDrawingBuffer: true });
    if (!gl)
        throw Error('No WebGL 2 for planets');
    const program = gl.createProgram();
    const vertex = `#version 300 es
    out vec2 plane;
    void main(){
        plane=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
        gl_Position=vec4(plane,0.,1.);
    }`;
    for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, code);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
            throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const uniform = (key) => gl.getUniformLocation(program, key);
    const maps = new Map();
    const texture = (id, redraw) => {
        if (maps.has(id))
            return maps.get(id);
        maps.set(id, null);
        const image = new Image();
        const file = id === 'Venus' ? 'venus_atmosphere.jpg' : id === 'ring' ? 'saturn_ring_alpha.png' : id.toLowerCase() + '.jpg';
        image.src = 'sky/planets/2k_' + file;
        image.decode().then(async () => {
            const source = await createImageBitmap(image, { resizeWidth: id === 'ring' ? 2048 : 1024, resizeHeight: id === 'ring' ? 125 : 512, premultiplyAlpha: 'none' });
            const map = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, map);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
            source.close();
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.generateMipmap(gl.TEXTURE_2D);
            if (gl.getError() !== gl.NO_ERROR) {
                gl.deleteTexture(map);
                return;
            }
            maps.set(id, map);
            redraw();
        }).catch(error => console.warn(error));
    };
    let last = '';
    return (id, size, axis, sun, spin, redraw) => {
        const map = texture(id, redraw), rings = id === 'Saturn' ? texture('ring', redraw) : map;
        if (!map || !rings || gl.isContextLost())
            return null;
        const key = [id, size, ...[...axis, ...sun, spin].map(v => Math.round(v * size * 3))].join('/');
        if (last === key)
            return canvas;
        if (canvas.width !== size)
            canvas.width = canvas.height = size;
        gl.viewport(0, 0, size, size);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, map);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, rings);
        gl.uniform1i(uniform('ringMap'), 1);
        gl.uniform1i(uniform('saturn'), Number(id === 'Saturn'));
        gl.uniform1f(uniform('rotation'), spin);
        gl.uniform1f(uniform('polar'), bodies[id][3]);
        gl.uniform1f(uniform('air'), id === 'Mercury' ? 0 : id === 'Venus' ? .54 : .19);
        gl.uniform3fv(uniform('axis'), axis);
        gl.uniform3fv(uniform('sun'), sun);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        last = key;
        return canvas;
    };
}
let render;
export function drawPlanet(ctx, id, x, y, r, direction, sun, ms, frame, project, redraw) {
    if (render === undefined) {
        try {
            render = renderer();
        }
        catch (error) {
            console.warn(error);
            render = null;
        }
    }
    if (!render)
        return false;
    const [ra, dec, rate] = bodies[id];
    const pole = moonLight(direction, frame(ra, dec), project);
    const light = moonLight(direction, sun, project);
    const vector = (angle, z) => {
        const d = Math.sqrt(Math.max(0, 1 - z * z));
        return [d * Math.cos(angle), -d * Math.sin(angle), z];
    };
    const radius = r * (id === 'Saturn' ? 2.36 : 1.015);
    const size = clamp(Math.ceil(radius * devicePixelRatio * 2.3 / 64) * 64, 128, 896);
    const spin = ((ms / 86400000 - 10957.5) * rate % 360) / 360;
    const model = render(id, size, vector(pole.angle, -pole.cosine), vector(light.angle, phaseCosine(id, ms)), spin, redraw);
    if (!model)
        return false;
    ctx.drawImage(model, x - radius, y - radius, 2 * radius, 2 * radius);
    return true;
}
