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
uniform sampler2D relief, sandColor, sandNormal, sandRange;
uniform vec2 moon;
vec3 source(vec2 angles){
    float a=radians(angles.y);
    return vec3(sin(angles.x)*cos(a),cos(angles.x)*cos(a),sin(a));
}
float terrainShadow(vec2 pos,vec3 light){
    if(light.z>.76||light.z<.001||length(pos)>155.)return 1.;
    vec2 uv=.5+pos/512.;
    // Adjacent rays can hit different dunes. Do not average the relief
    // across their depth discontinuity when testing a shadow ray.
    float origin=texture2D(relief,uv,-12.).r;
    float visible=1.,dist=1.4;
    for(int i=0;i<8;i++){
        float hill=texture2D(relief,uv+light.xy*dist/512.,-12.).r;
        float clearance=light.z+((origin-hill)*42.5+.14)/dist;
        visible=min(visible,smoothstep(-.04,.055,clearance));
        dist*=1.76;
    }
    return mix(visible,1.,smoothstep(112.,155.,length(pos)));
}
vec3 duneColor(vec3 data,vec2 compass,vec2 st){
    vec2 slope=(data.rg*255.-128.)*.01;
    float distanceM=exp2(data.b*255./26.)-1.;
    float range=dot(texture2D(sandRange,st).rg,vec2(256.,1.))*255./1024.;
    float discontinuity=smoothstep(.04,.13,abs(range-distanceM)/(distanceM+1.));
    distanceM=mix(range,distanceM,max(discontinuity,smoothstep(42.,59.,distanceM)));
    vec2 pos=compass*distanceM;
    vec3 solar=source(sun),lunar=source(moon);
    float phase=.5-.5*dot(solar,lunar);
    float moonlight=atmosphere?phase*smoothstep(0.,.25,lunar.z):0.;
    vec3 light=daylight>.01?solar:lunar;
    float shadow=daylight>.01||moonlight>.001?terrainShadow(pos,light):1.;

    // Map the photographed sand in world metres. Cross-fade two rotated
    // samples to break up repetition and keep both maps in register.
    float closeUp=1.-smoothstep(5.,36.,distanceM);
    vec2 uv=pos*vec2(.246,.492);
    mat2 turn=mat2(.6,.8,-.8,.6);
    vec2 other=turn*pos*vec2(.153,.306);
    float patch=smoothstep(.25,.73,noiseAt(pos*.38));
    vec3 sand=mix(texture2D(sandColor,uv).rgb,texture2D(sandColor,other).rgb,patch);
    vec2 micro=texture2D(sandNormal,uv).rg*2.-1.;
    vec2 fine=texture2D(sandNormal,other).rg*2.-1.;
    vec2 bump=mix(micro*vec2(1.,-1.),(fine*vec2(1.,-1.))*turn,patch);
    float albedo=dot(sand,vec3(.30,.54,.16));
    vec3 normal=normalize(vec3(slope+.45*closeUp*bump,1.));
    float direct=max(0.,dot(normal,solar));
    float bounce=clamp(.5+.70*dot(slope,vec2(-.78,-.62)),0.,1.);
    float skyView=clamp(.65+.32*normal.z-.17*length(slope),0.,1.);
    vec3 night=vec3(.038,.053,.099)+vec3(.19,.136,.093)*bounce;
    night+=vec3(.30,.32,.37)*moonlight*max(0.,dot(normal,lunar))*shadow;
    // Combine diffuse sky fill and sand bounce with direct light in linear space.
    vec3 fill=mix(vec3(.039,.026,.036),vec3(.15,.079,.046),bounce)*skyView;
    vec3 beam=mix(vec3(1.34,.48,.112),vec3(.97,.59,.285),smoothstep(.0,.78,solar.z));
    float grazing=pow(clamp(1.+dot(normal.xy,compass),0.,1.),3.);
    vec3 sunlit=beam*direct*shadow*smoothstep(-.04,.08,solar.z);
    vec3 day=sqrt(fill+sunlit*(1.+.16*grazing));
    vec3 color=mix(night,day,daylight);
    color+=vec3(.49,.216,.098)*twilight*max(0.,dot(normal,vec3(solar.xy,.28)));
    color*=1.+closeUp*clamp((albedo-.69)*.92,-.37,.26);
    // A little drifting dust only at exposed crests. Keep the foreground still.
    float crest=smoothstep(.38,.74,length(slope))*smoothstep(10.,30.,distanceM);
    float dust=noiseAt(compass*27.+slope*2.-vec2(.13,.04)*seconds);
    color+=vec3(.072,.045,.021)*crest*smoothstep(.44,.85,dust);
    float haze=1.-exp(-distanceM*.0055);
    if(atmosphere)color=mix(color,horizon+sunset*.21,haze*.76);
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
// Narrow veils move between the blue ridges, leaving the near bank clear.
vec3 gorge(vec3 color,vec3 base,vec2 compass,float h){
    if(!atmosphere||h<-.012||h>.23)return color;
    float farBank=smoothstep(.012,.099,base.b-base.r);
    vec2 uv=compass*1.3+vec2(.004*seconds,h*4.);
    float wisp=texture2D(relief,uv).g;
    float height=h-.032-.048*(wisp-.5);
    float veil=exp(-740.*height*height)*farBank*smoothstep(-.012,.014,h);
    vec3 mist=mix(vec3(.18,.26,.39),vec3(.77,.86,.93),daylight)+sunset*.65;
    return mix(color,mist*exposure,veil*(.09+.29*wisp));
}

// Reflect the opposite slope and the strip of open sky between the cliffs.
// The short waves are locked to the river plane and fade out at the far bank.
vec3 riverSurface(vec3 base,vec2 st,vec2 compass,float h){
    float depth=max(0.,-tan(h));
    vec2 p=compass/sqrt(.004+depth*depth);
    vec2 q=vec2(p.x*2.8,p.y*10.);
    float swell=noiseAt(q*.38+vec2(.09,-.46)*seconds)-.5;
    float chop=noiseAt(q+vec2(.27,-1.3)*seconds)-.5;
    float crossWave=noiseAt(q*1.89+vec2(.56,1.04)*seconds)-.5;
    float slope=(.53*swell+.68*chop+.43*crossWave)*smoothstep(.016,.105,depth);
    vec2 mirror=vec2(st.x+.003*slope,.25-(depth*.53+.068*slope));
    vec2 blur=vec2(.001,.008);
    vec4 cliff=.5*texture2D(terrain,mirror)+.25*(texture2D(terrain,mirror-blur)+texture2D(terrain,mirror+blur));
    vec3 sky=mix(horizon,zenith,clamp(depth*1.4+.15*slope,0.,1.))+sunset*.18;
    vec3 bank=cliff.rgb*mix(vec3(.16,.24,.40),vec3(.84,.95,1.),daylight)+sunset*.16;
    vec3 reflection=mix(sky,bank,cliff.a*.81);
    vec3 color=mix(base,reflection*exposure,.24+.16*slope);
    if(!atmosphere)return color;
    vec3 solar=source(sun),lunar=source(moon);
    float phase=.5-.5*dot(solar,lunar);
    float silver=phase*smoothstep(.01,.25,lunar.z)*(1.-daylight);
    vec3 light=daylight>.01?solar:lunar;
    float track=dot(compass,light.xy)/max(.001,length(light.xy));
    float alignment=exp(-max(0.,1.-track)*130.);
    float path=exp(-6.*abs(depth-max(0.,light.z)))*alignment;
    float glitter=smoothstep(.08,.49,slope);
    vec3 sunbeam=mix(vec3(1.,.90,.66),vec3(1.,.51,.21),twilight)*daylight;
    color+=(sunbeam+vec3(.75,.92,1.2)*silver)*path*(.13+.87*glitter)*exposure;
    return color+vec3(.62,.82,1.)*(.04+.09*daylight)*slope*exposure;
}

// Fixed wheelhouse lights and their broken trails behind the freighter.
vec3 shipLights(vec2 st){
    vec2 p=st*vec2(4096.,1024.)-vec2(1863.,250.);
    if(!atmosphere||abs(p.x)>42.||p.y< -14.||p.y>90.)return vec3(0.);
    float dx=min(abs(p.x),abs(abs(p.x)-6.));
    float lamp=exp(-.56*(dx*dx+p.y*p.y))+.13*exp(-.026*dot(p,p));
    float chop=noiseAt(vec2(p.x*.13,p.y*.52)+vec2(.13,-1.4)*seconds);
    float offset=p.x+(chop-.5)*(.32*p.y);
    float trail=smoothstep(14.,18.,p.y)*exp(-.058*max(0.,p.y-18.)-.015*offset*offset);
    return vec3(1.,.69,.34)*(lamp+.64*trail*smoothstep(.33,.83,chop))*(1.-daylight)*exposure;
}
// The town is painted on a cylinder with 1024 rows, with the quay at row 315.
// Falling petals use integer cell counts so they pass north without popping.
float blossoms(vec2 st,float count,float speed,float sizePx){
    float row=st.y*1024.;
    float travel=seconds*speed;
    vec2 grid=vec2(st.x*count-travel*.002,(row-travel)/108.);
    vec2 cell=floor(grid);
    float seed=noiseAt(vec2(mod(cell.x,count),mod(cell.y,256.)));
    float phase=seed*tau+seconds*1.12;
    vec2 center=vec2(.27+.46*seed+.13*sin(phase),.22+.56*fract(37.*seed));
    vec2 offset=(fract(grid)-center)*vec2(4096./count,108.);
    float angle=.7*sin(phase)+.48*cos(phase*1.4);
    vec2 local=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*offset/sizePx;
    local.y/=.36+.32*abs(sin(phase*1.7));
    float shape=length(local)+.23*smoothstep(.46,.96,local.x)*(1.-smoothstep(0.,.38,abs(local.y)));
    return (1.-smoothstep(.62,1.13,shape))*smoothstep(.19,.48,seed);
}
float petalMask(vec2 st){
    float row=st.y*1024.;
    if(row<82.||row>720.)return 0.;
    float petals=max(blossoms(st,39.,10.,2.35),blossoms(st,22.,17.,4.3));
    float nearPetals=blossoms(st,16.,31.,6.2)*smoothstep(190.,290.,row);
    return max(petals,nearPetals)*smoothstep(82.,148.,row)*(1.-smoothstep(315.,685.,row));
}
float lantern(vec3 base){
    return smoothstep(.16,.35,base.r-base.b)*smoothstep(.46,.76,base.g);
}
vec3 townLight(vec3 base,vec3 color){
    vec3 night=base*vec3(.60,.49,.75)+vec3(.015,.008,.045);
    night*=.74+.26*smoothstep(.35,.93,base.r);
    float petals=smoothstep(.62,.98,base.r)*smoothstep(.52,.79,base.b);
    night+=vec3(.29,.14,.12)*petals;
    color=mix(night*exposure,color,max(daylight,twilight*.76));
    return mix(color,base*vec3(1.12,1.04,.91),lantern(base)*(1.-daylight));
}
// A horizontal plane in metres keeps waves and floating petals continuous
// across north and at the nadir, where all bearings meet.
vec3 closeLake(vec2 p,vec3 lake){
    vec2 drift=vec2(.045,-.027)*seconds;
    vec2 q=p*vec2(3.,7.)-drift*5.;
    float swell=noiseAt(q*.52)-.5;
    float chop=noiseAt(q+vec2(swell,seconds*.61))-.5;
    float crest=noiseAt(q*2.7+vec2(.6*seconds,chop))-.5;
    float slope=.65*swell+.48*chop+.19*crest;
    // Short capillary waves break the broad reflection into glints.
    vec2 fine=q*vec2(3.2,6.8)+vec2(chop*3.,swell*5.+seconds*1.15);
    float facet=noiseAt(fine)-.5;
    float glint=smoothstep(.28,.42,slope+.29*facet);
    vec3 water=lake+exposure*(vec3(.13,.125,.24)*slope+
        vec3(.22,.14,.29)*smoothstep(.17,.45,slope)+vec3(.48,.32,.39)*glint+
        vec3(.041,.035,.067)*facet);
    vec2 grid=(p-drift)*1.45;
    vec2 cell=floor(grid);
    float seed=noiseAt(cell);
    vec2 center=.24+.52*vec2(fract(17.*seed),fract(37.*seed));
    vec2 delta=fract(grid)-center;
    float age=fract(seconds*.31+seed*7.);
    float ring=length(delta)-age*.23;
    float ripple=(1.-smoothstep(.002,.013,abs(ring)))*(1.-age);
    water+=vec3(.27,.19,.28)*ripple*smoothstep(.69,.86,seed)*exposure;
    float angle=tau*seed+.37*sin(seconds*1.3+seed*30.);
    vec2 leaf=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*delta;
    leaf.y+=chop*.022;
    leaf/=vec2(.052,.029)*(.64+.6*seed);
    float shape=length(leaf)+.32*smoothstep(.45,.91,leaf.x)*(1.-smoothstep(0.,.32,abs(leaf.y)));
    float mask=(1.-smoothstep(.78,1.12,shape))*smoothstep(.22,.38,seed);
    vec3 pink=mix(vec3(.86,.32,.54),vec3(1.,.79,.87),smoothstep(-.6,.8,leaf.x));
    return mix(water,pink*exposure,mask*(.77+.21*daylight));
}
vec3 lanternLake(vec2 st,vec2 compass){
    float d=st.y*1024.-315.;
    float nearWater=smoothstep(0.,162.,d);
    float fade=1.-smoothstep(280.,703.,d);
    vec2 p=compass*vec2(23.,26.)+vec2(.019,.173)*d;
    float wave=noiseAt(p+vec2(-.08,.38)*seconds)-.5;
    float chop=noiseAt(p*2.31-vec2(.21,.62)*seconds)-.5;
    float slope=(wave+.39*chop)*smoothstep(0.,18.,d);
    // Sample the actual bridge, lamps and crowns above the quay.
    vec2 mirror=vec2(st.x+slope*(.00155+.0055*nearWater),
        (314.-d*.79+slope*(5.+15.*nearWater))/1024.);
    // Integrate a small footprint across the ripples. Pinpoint window
    // reflections otherwise switch on and off as the normal changes.
    vec2 spread=vec2(.00036,.0011)*smoothstep(1.,45.,d)*(1.+2.*nearWater);
    vec4 shore=.4*texture2D(terrain,mirror)
        +.2*(texture2D(terrain,mirror-spread)+texture2D(terrain,mirror+spread))
        +.1*(texture2D(terrain,mirror-2.*spread)+texture2D(terrain,mirror+2.*spread));
    vec3 reflection=townLight(shore.rgb,shore.rgb*exposure);
    vec3 lake=mix(vec3(.11,.068,.226),vec3(.29,.46,.64),daylight);
    vec3 sky=mix(horizon,zenith,.34+.52*nearWater)+sunset*.34;
    if(usePalette)sky=mix(sky,mix(tint_band,tint_zenith,.5),1.-daylight);
    lake=mix(lake,sky,atmosphere?.31:.0)*exposure;
    vec3 water=mix(lake,reflection,shore.a*(1.-smoothstep(19.,253.,d))*.71);
    water+=vec3(1.,.58,.28)*lantern(shore.rgb)*(1.-daylight)*(.19+.31*slope)*(1.-smoothstep(52.,226.,d));
    water+=vec3(.27,.17,.30)*fade*(.23*slope+.34*smoothstep(.31,.71,slope))*exposure;
    if(d>115.){
        float depression=(st.y-.25)*tau/3.;
        vec2 plane=compass*(1.65*cos(depression)/sin(depression));
        water=mix(water,closeLake(plane,lake),smoothstep(115.,285.,d));
    }
    return water;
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
