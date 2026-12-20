// Shared by the low-resolution sky and the full-resolution foreground. All
// bearings and elevations are in radians, except the solar elevation in degrees.
export const terrainLight = `
uniform sampler2D noiseMap;
uniform vec2 sun;
uniform float seconds;
uniform float exposure;
uniform bool atmosphere;
uniform bool river;
uniform bool usePalette;
uniform vec3 tint_zenith, tint_band, tint_horizon, tint_cloud, tint_core;
const float tau=6.28318531;

float noiseAt(vec2 p){
    vec2 i=floor(p), f=fract(p);
    return texture2D(noiseMap,(i+f*f*(3.-2.*f)+.5)/256.).r;
}
float daylight, twilight, facing;
vec3 horizon, zenith, sunset;
void illumination(float az){
    daylight=atmosphere?smoothstep(-8.,12.,sun.y):0.;
    twilight=atmosphere?smoothstep(-15.,-3.,sun.y)*(1.-smoothstep(0.,14.,sun.y)):0.;
    facing=.5+.5*cos(az-sun.x);
    float warmth=twilight*(.32+.68*pow(facing,3.));
    vec3 blue=mix(vec3(.12,.17,.26),vec3(.79,.875,.94),daylight);
    horizon=mix(blue,vec3(1.04,.675,.41),warmth);
    zenith=mix(vec3(.012,.024,.066),vec3(.085,.31,.59),daylight);
    sunset=warmth*vec3(.64,.28,.116);
    if(usePalette && atmosphere && !skyPass){
        float tint=1.-smoothstep(-10.,4.,sun.y);
        horizon=mix(horizon,mix(tint_horizon,tint_band,.48),tint);
        zenith=mix(zenith,tint_zenith,tint);
    }
}

// Rotate the bearing before sampling so streaks cross north continuously.
vec2 drift(vec2 bearing,float angle){
    float c=cos(angle),s=sin(angle);
    return mat2(c,s,-s,c)*bearing;
}

// Short, bright streamers on windward sand. Broad gusts reveal finer
// ripples in succession, leaving the painted dune silhouettes stationary.
vec3 sandWind(vec3 color,vec3 base,vec2 compass,float h){
    float depth=max(0.,-h);
    float sand=smoothstep(.37,.90,base.r)*(1.-smoothstep(.7,1.42,depth));
    if(sand<.001)return color;
    vec2 wind=drift(compass,.049*seconds);
    float gust=noiseAt(wind*6.+vec2(2.,13.)*h);
    float slope=noiseAt(compass*4.+h*3.);
    float row=h*85.+3.5*slope+1.3*gust;
    vec2 flow=drift(compass,.082*seconds)*15.+vec2(row,-row);
    float veil=noiseAt(flow);
    float thread=noiseAt(flow*2.7+vec2(.35*seconds,0.));
    float stream=smoothstep(.32,.82,gust)*(.55*smoothstep(.4,.9,veil)+.45*smoothstep(.64,.94,thread));
    vec3 light=mix(vec3(.99,.63,.29),vec3(1.,.84,.53),daylight);
    return color+light*exposure*sand*(.38*stream+.08*(gust-.5));
}

vec3 skyColor(vec2 compass,float h) {
    float height=max(0.,h);
    float haze=exp(-3.6*height);
    vec3 sky=mix(zenith,horizon,haze);
    if(usePalette){
        float tint=1.-smoothstep(-10.,4.,sun.y);
        vec3 wash=mix(tint_horizon,tint_band,smoothstep(-.04,.34,height));
        wash=mix(wash,tint_zenith,smoothstep(.28,1.35,height));
        sky=mix(sky,wash,tint);
    }
    // A cool band above the last low rays, brightest toward the setting sun.
    sky+=twilight*vec3(.13,.123,.19)*exp(-3.*height);
    sky+=sunset*exp(-11.*height)*.38;
    float solar=dot(vec2(cos(h),sin(h)),vec2((2.*facing-1.)*cos(radians(sun.y)),sin(radians(sun.y))));
    sky+=vec3(1.,.87,.69)*daylight*(.10*pow(max(0.,solar),6.)+.22*pow(max(0.,solar),120.));
    if(h>.012&&h<1.25){
        // Intersect the view ray with a shallow atmospheric shell. Several
        // scales of wind shear move thin cloud banks at different rates.
        vec2 p=compass*cos(h)*2.1/sqrt(.018+sin(h)*sin(h));
        if(desert){
            // Stretch the low clouds along the horizon, with faster wisps below.
            p=drift(compass,.018*seconds)*4.6+vec2(1.,-1.)*height*9.;
        }
        p.x+=.023*seconds;
        p.y+=.009*seconds;
        mat2 turn=mat2(1.72,1.11,-1.11,1.72);
        float layer=noiseAt(p);
        p=turn*p;
        float vapor=.51*layer+.26*noiseAt(p+vec2(0.,.013*seconds));
        p=turn*p;
        vapor+=.135*noiseAt(p)+.068*noiseAt(turn*p)+.027*noiseAt(turn*turn*p);
        float fog=smoothstep(.46,.74,vapor)*smoothstep(.012,.135,h)*(1.-smoothstep(.48,1.25,h));
        vec3 litCloud=mix(vec3(.14,.17,.234),vec3(.95,.97,.986),daylight)+sunset;
        litCloud=mix(litCloud,sky*.74,smoothstep(.55,.83,vapor)*.72);
        if(desert){
            float edge=smoothstep(.43,.56,vapor)*(1.-smoothstep(.56,.68,vapor));
            vec3 pearl=mix(vec3(.52,.59,.83),vec3(1.,.97,.87),daylight);
            vec3 rim=mix(vec3(1.,.68,.46),vec3(1.,.91,.72),daylight);
            litCloud=mix(pearl,sky*.76,smoothstep(.54,.82,vapor))+.46*sunset;
            litCloud=mix(litCloud,rim,edge*exp(-2.8*height)*.85);
            fog=smoothstep(.43,.71,vapor)*smoothstep(.012,.10,h)*(1.-smoothstep(.31,.86,h));
            sky=mix(sky,litCloud,fog*(.39+.30*daylight+.24*twilight));
            return sky;
        }
        sky=mix(sky,litCloud,fog*(.16+.37*daylight+.34*twilight));
    }
    return sky;
}

// Angular limits of the open water. The shoreline, boat and cliffs remain fixed.
float waterAt(vec2 uv) {
    vec2 p=uv*vec2(2048.,512.);
    float shore=195.+24.*smoothstep(623.,730.,p.x)-14.*smoothstep(1210.,1450.,p.x)-30.*smoothstep(1500.,1820.,p.x);
    float bank=130.+30.*smoothstep(1470.,1860.,p.x);
    float boat=(1.-smoothstep(31.,36.,abs(p.x-911.)))*(1.-smoothstep(134.,138.,p.y));
    return smoothstep(455.,505.,p.x)*(1.-smoothstep(1740.,1870.,p.x))*
        smoothstep(bank,bank+5.,p.y)*(1.-smoothstep(shore-8.,shore,p.y))*(1.-boat);
}
vec3 ripples(vec3 base,vec2 compass,float h) {
    // Two travelling wave trains on the horizontal plane, plus short wind chop.
    float depth=max(0.,-tan(h));
    vec2 p=compass/sqrt(.0016+depth*depth);
    vec2 q=vec2(p.x*3.,p.y*14.);
    float longWave=sin(dot(p,vec2(3.3,14.))-seconds*2.7+noiseAt(q*.1)*4.);
    float chop=noiseAt(q+vec2(.32,-2.2)*seconds)-.5;
    float crossWave=noiseAt(q*1.82+vec2(.86,1.5)*seconds)-.5;
    // Fine waves merge in the distance. Attenuate their specular highlights
    // before they become a row of flickering points at the waterline.
    float slope=(.19*longWave+.82*chop+.61*crossWave)*smoothstep(.02,.14,depth);
    float sparkle=smoothstep(.36,.79,slope);
    float glint=pow(facing,16.)*twilight;
    vec3 reflected=mix(horizon,zenith,.16+.24*clamp(-h*2.+slope,0.,1.));
    vec3 reflectedLight=reflected*exposure;
    return mix(base,reflectedLight,.19+.14*slope)
        +(.18+.5*daylight+.28*twilight)*vec3(.72,.87,1.)*(slope*.095+sparkle*.21)
        +sunset*glint*sparkle*.46;
}
vec3 meadow(vec3 base,vec3 albedo,vec2 compass,float h) {
    // Grass bends in gusts, changing how much sky the blade tips reflect.
    float green=smoothstep(.008,.049,albedo.g-albedo.r);
    float grass=green*smoothstep(.115,.237,-h)*(1.-smoothstep(.94,1.5,-h));
    vec2 p=compass/max(.115,-tan(h));
    float gust=noiseAt(p*2.1-vec2(.69,.19)*seconds)-.5;
    float blades=noiseAt(p*vec2(25.,12.)-vec2(1.65,.6)*seconds);
    float lean=sin(dot(p,vec2(12.,5.))-seconds*2.8+5.*gust);
    return base+grass*(.29+.71*daylight)*vec3(.91,1.,.78)*
        (gust*.107+lean*.017+(.43-blades)*.041);
}
`;
