// Orthographic view of the near hemisphere. Rows run from lunar north to
// south. The Sun vector is already projected into the observer's screen.
import { clamp } from './sky.js';
import { skyBytes } from './packed-data.js';
const terrain = `
uniform sampler2D heights;
const float pi=3.14159265;
float elevation(vec2 uv){
    return (textureLod(heights,uv,0.).r*255.-128.)*(.05/1737.4);
}
`;
const vertex = `#version 300 es
precision highp float;
${terrain}
uniform int cells;
out vec2 uv;
out vec3 radial;
void main(){
    // Connect successive latitude strips with degenerate triangles.
    int stride=2*cells+4;
    int id=clamp(gl_VertexID%stride-1,0,2*cells+1);
    uv=vec2(id/2,gl_VertexID/stride+id%2)/float(cells);
    vec2 a=(uv-.5)*pi;
    radial=vec3(sin(a.x)*cos(a.y),-sin(a.y),cos(a.x)*cos(a.y));
    vec3 point=radial*(1.+elevation(uv));
    gl_Position=vec4(point.xy/1.01,-point.z*.9,1.);
}`;
const fragment = `#version 300 es
precision highp float;
${terrain}
uniform sampler2D albedo;
uniform vec3 sun;
uniform float daylight;
uniform float detail;
in vec2 uv;
in vec3 radial;
out vec4 pixel;
void main(){
    vec3 n=normalize(radial);
    float width=max(.035,length(n.xz));
    vec3 east=vec3(n.z,0.,-n.x)/width;
    vec3 north=cross(n,east);
    // Correct longitude spacing at high latitudes. Match the normal
    // footprint to the pixel so small craters merge at chart scale.
    vec2 stepUV=vec2(1./max(.3,width),1.)*detail/1440.;
    vec2 dx=vec2(stepUV.x,0.),dy=vec2(0.,stepUV.y);
    vec2 slope=vec2(elevation(uv+dx)-elevation(uv-dx),
                    elevation(uv-dy)-elevation(uv+dy))/(2.*pi*stepUV*vec2(width,1.));
    vec3 normal=normalize(n-1.65*(east*slope.x+north*slope.y));
    float incidence=dot(n,sun);
    float mu=max(0.,dot(normal,sun));
    float visible=smoothstep(-.025,.024,incidence);
    // Trace toward the Sun in the local tangent plane. The quadratic
    // term accounts for the ground falling away on a sphere.
    if(incidence>-.025&&incidence<.55&&detail<5.){
        vec2 along=vec2(dot(east,sun)/width,-dot(north,sun))/pi;
        float initial=elevation(uv),distanceR=.0018;
        for(int i=0;i<8;i++){
            float rise=elevation(uv+along*distanceR)-initial;
            float clearance=incidence+.5*distanceR+(.000045-rise)/distanceR;
            visible=min(visible,smoothstep(-.05,.025,clearance));
            distanceR*=1.65;
        }
    }
    vec3 raw=texture(albedo,vec2(.25+.5*uv.x,uv.y)).rgb;
    vec3 rock=clamp((raw-.55)*1.32+.59,.08,.975);
    float diffuse=sqrt(2.*mu/(mu+max(.03,dot(n,normal)*n.z)+.08));
    float lit=visible*min(1.04,.13+.89*diffuse);
    vec3 earthshine=vec3(.024,.043,.077)+rock*vec3(.073,.086,.11);
    vec3 color=mix(earthshine,rock*vec3(1.025,1.01,.986),lit);
    // Daytime haze veils the unlit side. Keep conjunctions opaque.
    float air=daylight*smoothstep(-1.,-.97,sun.z);
    float opacity=mix(1.,clamp(lit*.86,0.,1.),air);
    pixel=vec4(color,opacity);
}`;
export async function lunarModel() {
    const image = new Image();
    image.src = 'sky/lroc_color_2k.jpg';
    const [grid] = await Promise.all([fetch('sky/lunar-relief.bin').then(r => r.arrayBuffer()).then(skyBytes), image.decode()]);
    if (grid.byteLength !== 1440 * 1440)
        throw Error('Invalid lunar relief');
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl)
        throw Error('WebGL 2 unavailable');
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(kind);
        gl.shaderSource(shader, source);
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
    for (const [i, name] of ['heights', 'albedo'].entries()) {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, i ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
        if (i) {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
            gl.generateMipmap(gl.TEXTURE_2D);
        }
        else
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1440, 1440, 0, gl.RED, gl.UNSIGNED_BYTE, grid);
        gl.uniform1i(uniform(name), i);
    }
    if (gl.getError() !== gl.NO_ERROR)
        throw Error('Moon texture upload failed');
    gl.enable(gl.DEPTH_TEST);
    let last = '';
    return (size, angle, cosine, day) => {
        if (gl.isContextLost())
            return null;
        const key = [size, Math.round(angle * size), Math.round(Math.acos(cosine) * size), Math.round(day * 100)].join('/');
        if (key === last)
            return canvas;
        if (canvas.width !== size)
            canvas.width = canvas.height = size;
        gl.viewport(0, 0, size, size);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const cells = Math.min(512, size);
        const sin = Math.sqrt(Math.max(0, 1 - cosine * cosine));
        gl.uniform1i(uniform('cells'), cells);
        gl.uniform3f(uniform('sun'), sin * Math.cos(angle), -sin * Math.sin(angle), -cosine);
        gl.uniform1f(uniform('daylight'), day);
        gl.uniform1f(uniform('detail'), clamp(940 / size, 1, 12));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, cells * (2 * cells + 4));
        last = key;
        return canvas;
    };
}
