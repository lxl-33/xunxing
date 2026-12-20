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

// World coordinates are east, north, up in metres. The same moving
// density field is sampled along view rays and projected onto the dunes.
uniform sampler2D relief;
uniform vec2 moon;
vec3 source(vec2 angles){
    float a=radians(angles.y);
    return vec3(sin(angles.x)*cos(a),cos(angles.x)*cos(a),sin(a));
}
vec2 cloudUV(vec2 xy){
    return (mat2(.0018,.0012,-.0012,.0018)*xy-seconds*vec2(.012,.003)+vec2(7.,3.))/8.;
}
float cloudMass(vec2 uv){
    vec2 layer=texture2D(relief,uv).gb;
    return layer.x+.32*(layer.y-.5);
}
vec3 cloudBank(vec3 sky,vec2 compass,float h,float solar){
    // Sample a column of billows. The fine erosion stays anchored to the
    // wind field at every step, including when the observer turns or zooms.
    vec2 ray=compass*cos(h)/sqrt(.024+sin(h)*sin(h));
    vec2 uv=cloudUV(ray*735.);
    vec2 shear=ray*(.002+.011*smoothstep(.03,.55,h));
    vec3 light=source(sun);
    vec2 towardsSun=mat2(.0018,.0012,-.0012,.0018)*light.xy*13.;
    vec3 shade=mix(vec3(.115,.155,.245),vec3(.39,.49,.65),daylight);
    vec3 bright=mix(vec3(.45,.50,.67),vec3(1.,.996,.97),daylight);
    bright=mix(bright,vec3(1.,.59,.32),twilight*.85)+sunset*.45;
    float forwardGlow=pow(max(0.,solar),12.)*max(daylight,twilight);
    float trans=1.;
    vec3 scatter=vec3(0.);
    float erosion=texture2D(relief,uv*2.83).b-.5;
    for(int i=0;i<7;i++){
        float t=(float(i)+.5)/7.;
        vec2 p=uv+shear*(t-.5);
        float mass=cloudMass(p)+.16*erosion;
        float density=smoothstep(.492,.593,mass-.76*(t-.37)*(t-.37));
        float occlusion=cloudMass(p+towardsSun);
        float lit=clamp(.58+.64*t+2.3*(mass-occlusion)-.39*density,0.,1.);
        float edge=(1.-smoothstep(.51,.67,mass))*(1.-occlusion);
        vec3 lightColor=mix(shade,bright,lit)+vec3(1.,.80,.56)*edge*(.25+.92*forwardGlow);
        // Roll off the silver lining before it clips to a flat white.
        vec3 excess=max(lightColor-.84,vec3(0.));
        lightColor+=excess/(1.+5.*excess)-excess;
        float opacity=density*.54;
        scatter+=trans*opacity*lightColor;
        trans*=1.-opacity;
    }
    float fade=smoothstep(.012,.18,h)*(1.-smoothstep(.67,1.24,h));
    return mix(sky,sky*trans+scatter,fade*(.33+.64*max(daylight,twilight)));
}
float terrainShadow(vec2 pos,vec3 light){
    if(light.z>.76||light.z<.001||length(pos)>155.)return 1.;
    vec2 uv=.5+pos/512.;
    float origin=texture2D(relief,uv).r;
    float visible=1.,dist=1.4;
    for(int i=0;i<8;i++){
        float hill=texture2D(relief,uv+light.xy*dist/512.).r;
        float clearance=light.z+((origin-hill)*42.5+.14)/dist;
        visible=min(visible,smoothstep(-.04,.055,clearance));
        dist*=1.76;
    }
    return mix(visible,1.,smoothstep(112.,155.,length(pos)));
}
vec3 duneColor(vec3 data,vec2 compass,float h){
    vec2 slope=(data.rg*255.-128.)*.01;
    float distanceM=exp2(data.b*255./26.)-1.;
    vec2 pos=compass*distanceM;
    vec3 solar=source(sun),lunar=source(moon);
    float phase=.5-.5*dot(solar,lunar);
    float moonlight=atmosphere?phase*smoothstep(0.,.25,lunar.z):0.;
    vec3 light=daylight>.01?solar:lunar;
    float shadow=daylight>.01||moonlight>.001?terrainShadow(pos,light):1.;
    vec2 projected=pos+light.xy*(735./sqrt(.024+light.z*light.z));
    float cloud=daylight>.01||moonlight>.001?smoothstep(.45,.70,cloudMass(cloudUV(projected))):0.;
    shadow*=1.-cloud*.38;

    // Use a continuous angular surface for the fine material. Quantised
    // range is only used for broad atmospheric and lighting gradients.
    float closeUp=1.-smoothstep(5.,42.,distanceM);
    vec2 surface=compass*cos(h)/(1.-min(h,0.)*.35);
    vec2 uv=mat2(.89,.46,-.46,.89)*surface;
    float patches=texture2D(relief,uv*.91).g-.5;
    vec2 grit=texture2D(relief,uv*3.2).gb-.5;
    float grains=noiseAt(uv*315.)-.5;
    float mineral=texture2D(relief,uv*1.56+grit*.019).g-.5;
    vec3 normal=normalize(vec3(slope+closeUp*(grit*.092+patches*.041),1.));
    float direct=max(0.,dot(normal,solar));
    float bounce=clamp(.55+.72*dot(slope,vec2(-.78,-.62)),0.,1.);
    vec3 night=vec3(.051,.067,.123)+vec3(.23,.145,.082)*bounce;
    night+=vec3(.27,.29,.33)*moonlight*max(0.,dot(normal,lunar))*shadow;
    vec3 ambient=mix(vec3(.19,.12,.17),vec3(.41,.225,.155),bounce);
    vec3 beam=mix(vec3(1.,.42,.135),vec3(.66,.49,.31),smoothstep(0.,.8,solar.z));
    vec3 day=ambient+beam*sqrt(direct)*shadow*smoothstep(-.07,.08,solar.z);
    vec3 color=mix(night,day,daylight);
    color+=vec3(.56,.225,.087)*twilight*max(0.,dot(normal,vec3(solar.xy,.27)));
    // Small variations in mineral colour, with sparse quartz highlights.
    float glint=smoothstep(.33,.49,grains)*max(0.,grit.y)*direct*shadow*daylight;
    color*=1.+closeUp*(.112*grains+.11*grit.y+.102*patches);
    color*=1.+(.052+.15*closeUp)*mineral;
    color+=closeUp*(vec3(.065,.018,-.046)*patches+vec3(.32,.28,.21)*glint);
    // A little drifting dust only at exposed crests. Keep the foreground still.
    float crest=smoothstep(.38,.74,length(slope))*smoothstep(10.,30.,distanceM);
    float dust=noiseAt(uv*27.-vec2(.13,.04)*seconds);
    color+=vec3(.072,.045,.021)*crest*smoothstep(.44,.85,dust);
    float haze=1.-exp(-distanceM*.0055);
    if(atmosphere)color=mix(color,horizon+sunset*.21,haze*.86);
    return color*exposure;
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
        if(desert)return cloudBank(sky,compass,h,solar);
        // Intersect the view ray with a shallow atmospheric shell. Several
        // scales of wind shear move thin cloud banks at different rates.
        vec2 p=compass*cos(h)*2.1/sqrt(.018+sin(h)*sin(h));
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
