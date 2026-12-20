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

// The distant bank is at row 528 in the packed texture. The nearer ferry
// has its own waterline, including the slope of the bow and stern.
float waterAt(vec2 st){
    vec2 p=st*vec2(8192.,2048.)-vec2(3630.,528.);
    float bow=217.-max(0.,p.y-15.)*.96;
    float hull=smoothstep(.5,3.,p.x-.18*max(0.,p.y-22.))*(1.-smoothstep(bow-2.,bow,p.x));
    return smoothstep(-.5,1.5,p.y)*(1.-hull*(1.-smoothstep(28.,30.,p.y)));
}
float windows(vec3 base,vec2 pos){
    bool ferry=abs(pos.x-3740.)<111.&&pos.y>507.;
    bool village=abs(pos.x-6220.)<690.&&pos.y>275.;
    bool jetty=abs(pos.x-545.)<273.&&pos.y>396.;
    if(!ferry&&!village&&!jetty)return 0.;
    return smoothstep(.22,.50,base.r-base.b)*smoothstep(.26,.51,base.g)*smoothstep(.59,.84,base.r);
}
vec3 gorge(vec3 color,vec3 base,vec2 compass,float h){
    float light=windows(base,vec2(fract(atan(compass.x,compass.y)/tau)*8192.,512.-h*(h>0.?4.:3.)*2048./tau));
    vec3 night=base*vec3(.30,.41,.58)+vec3(.002,.009,.022);
    color=mix(night*exposure,color,max(daylight,twilight));
    color=mix(color,base*vec3(1.43,1.07,.76),light*(1.-daylight));
    if(!atmosphere||h<-.012)return color;
    // Low mist in the valley only; the upper cliffs remain rock steady.
    if(h<.115){
        float farBank=smoothstep(.06,.21,base.b-base.r);
        float wisp=noiseAt(compass*13.+vec2(.056*seconds,h*35.));
        float height=h-.023-.03*(wisp-.5);
        float veil=exp(-1100.*height*height)*farBank*smoothstep(-.012,.014,h);
        vec3 mist=mix(vec3(.18,.26,.39),vec3(.77,.86,.93),daylight)+sunset*.65;
        color=mix(color,mist*exposure,veil*(.08+.28*wisp));
    }
    // The autumn waterfall faces east-southeast. Break the highlights into
    // descending streaks while leaving the cliff faces in shadow.
    if(compass.x>.90&&compass.y<-.20&&compass.y>-.39){
        float foam=smoothstep(.52,.82,base.g)*smoothstep(.045,.11,base.b-base.r);
        float spray=noiseAt(vec2(275.*compass.y,82.*h+seconds*4.));
        color+=vec3(.22,.26,.30)*foam*(spray-.5)*exposure;
    }
    return color;
}

// World-space river plane. The water laps over a gently sloping shingle
// bar at the observer's feet. World positions converge at the nadir.
vec3 riverSurface(vec3 base,vec2 st,vec2 compass,float h){
    float d=st.y*2048.-528.;
    vec2 p=compass*(1.5*cos(h)/max(.01,-sin(h)));
    float distanceM=length(p);
    float shore=2.82+.52*compass.y+.24*compass.x+.45*(noiseAt(p*.96)-.5);
    vec2 q=mat2(.94,.34,-.34,.94)*p;
    float swell=noiseAt(q*vec2(1.52,3.5)+vec2(.31,.58)*seconds)-.5;
    float chop=noiseAt(q*vec2(4.1,10.7)+vec2(.51*seconds,swell-.96*seconds))-.5;
    float facet=noiseAt(q*vec2(14.,26.)+vec2(.38*seconds,chop+1.54*seconds))-.5;
    float ripple=sin(q.y*64.+swell*7.+chop*4.+facet*2.+seconds*2.8);
    ripple+=.42*sin(dot(q,vec2(53.,102.))+3.*chop+facet*2.-4.*seconds);
    float slope=(.66*swell+.48*chop+.14*ripple*smoothstep(90.,314.,d))*smoothstep(1.,68.,d);
    float wet=distanceM-shore+.14*sin(seconds*1.8+q.x)+.13*slope;
    vec3 gravel=vec3(0.);
    if(wet<1.45){
        // Mirror at tile boundaries so stones never split across a seam.
        vec2 uv=abs(fract(q*.147+vec2(.24,.74))*2.-1.);
        vec3 rock=texture2D(relief,uv).rgb;
        wet+=.43*(.44-rock.g);
        gravel=rock*(mix(vec3(.20,.29,.47),vec3(1.08,1.05,.99),daylight)+sunset*.45)*exposure;
        gravel*=1.-.38*smoothstep(-.20,.0,wet);
        if(wet<-.04)return gravel;
    }
    float far=1.-smoothstep(75.,455.,d);
    vec3 sky=mix(zenith,horizon,.24+.76*far)+sunset*.40;
    vec3 water=mix(vec3(.036,.086,.142),vec3(.115,.35,.36),daylight);
    water=mix(water,sky,atmosphere?.15+.24*far:.06)*exposure;
    if(d<455.){
        float boat=(1.-smoothstep(102.,116.,abs(st.x*8192.-3740.)))*smoothstep(26.,33.,d)*(1.-smoothstep(54.,105.,d));
        float y=527.-d*1.12+boat*63.+slope*(8.+.21*d);
        vec2 uv=vec2(st.x+slope*(.00076+.000015*d),y/1024.);
        vec2 blur=vec2(.00019,.0018)*(1.+d*.027);
        vec4 cliff=.5*texture2D(terrain,uv)+.25*(texture2D(terrain,uv-blur)+texture2D(terrain,uv+blur));
        vec3 bank=cliff.rgb*(mix(vec3(.25,.38,.54),vec3(.88,.98,1.),daylight)+sunset*.47);
        bank+=windows(cliff.rgb,uv*vec2(8192.,1024.))*vec3(1.25,.64,.17)*(1.-daylight);
        water=mix(water,bank*exposure,cliff.a*far*.74);
        water=mix(base,water,smoothstep(0.,3.,d));
    }
    float crest=smoothstep(.22,.55,slope);
    water+=vec3(.16,.22,.26)*exposure*(.68*slope+.61*crest);
    float glints=smoothstep(.39,.68,slope+.24*facet);
    water+=smoothstep(62.,225.,d)*exposure*vec3(.39,.49,.58)*(.55*glints+.08*facet);
    if(atmosphere){
        vec3 solar=source(sun),lunar=source(moon);
        float silver=.5*(1.-dot(solar,lunar))*smoothstep(.01,.25,lunar.z)*(1.-daylight);
        vec3 light=daylight>.01?solar:lunar;
        vec3 ray=vec3(compass*cos(h),-sin(h));
        float alignment=exp(-max(0.,1.-dot(ray,light))*90.);
        vec3 sunbeam=mix(vec3(1.,.92,.71),vec3(1.,.53,.26),twilight)*daylight;
        water+=(sunbeam+vec3(.76,.91,1.15)*silver)*alignment*(.13+1.23*crest)*exposure;
    }
    if(wet<1.45){
        water=mix(gravel,water,smoothstep(-.02,1.45,wet));
        float swash=(1.-smoothstep(.005,.052,abs(wet)))*smoothstep(-.35,.36,chop+.2*ripple);
        water+=vec3(.28,.35,.39)*swash*exposure*(.34+.66*daylight);
    }
    return water;
}

vec3 shipLights(vec2 st){
    vec2 p=st*vec2(8192.,2048.)-vec2(3807.,517.);
    if(!atmosphere||abs(p.x)>210.||p.y< -10.||p.y>198.)return vec3(0.);
    float glow=exp(-.015*dot(p,p));
    float chop=noiseAt(vec2(p.x*.061,p.y*.28)+vec2(.22,-1.2)*seconds);
    float offset=p.x+(chop-.5)*(.25*p.y);
    float trail=smoothstep(40.,47.,p.y)*exp(-.024*max(0.,p.y-41.)-.004*offset*offset);
    return vec3(1.,.62,.21)*(.39*glow+.91*trail*smoothstep(.31,.83,chop))*(1.-daylight)*exposure;
}
// A tapered petal with two lobes at the outer edge. Distances are
// normalized to the long and short radii of a single blossom.
float petalDistance(vec2 p){
    p.y/=.83+.23*clamp(p.x,-1.,1.);
    return length(p)+.32*smoothstep(.45,.94,p.x)*(1.-smoothstep(0.,.39,abs(p.y)));
}
// Integer cell counts keep the wind continuous when crossing north.
float blossoms(vec2 st,float count,float speed,float radius){
    float travel=seconds*speed;
    vec2 grid=vec2(st.x*count-travel*.002,(st.y*1024.-travel)/108.);
    vec2 cell=floor(grid);
    float seed=noiseAt(vec2(mod(cell.x,count),mod(cell.y,256.)));
    vec2 offset=fract(grid)-vec2(.25+.50*seed,.18+.64*fract(37.*seed));
    if(abs(offset.y)>.16||abs(offset.x)>.24)return 0.;
    float phase=tau*seed+seconds*(.81+.58*fract(13.*seed));
    offset-=vec2(.13*sin(phase),.049*cos(1.53*phase));
    offset*=vec2(4096./count,108.)/(radius*(.76+.45*fract(29.*seed)));
    float angle=.92*sin(phase)+.43*cos(phase*1.4);
    vec2 petal=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*offset;
    float tilt=abs(sin(phase*1.7));
    petal.y/=.24+.44*tilt;
    float shade=(.62+.32*tilt)*smoothstep(.12,.43,seed);
    return shade*(1.-smoothstep(.69,1.14,petalDistance(petal)));
}
float petalMask(vec2 st){
    float row=st.y*1024.;
    if(row<82.||row>590.)return 0.;
    float petals=max(blossoms(st,43.,10.,2.18),blossoms(st,25.,17.,3.9));
    if(row>190.)petals=max(petals,blossoms(st,16.,28.,5.65)*smoothstep(190.,290.,row));
    return petals*smoothstep(82.,148.,row)*(1.-smoothstep(306.,590.,row));
}
float lantern(vec3 base){
    return smoothstep(.13,.33,base.r-base.b)*smoothstep(.37,.71,base.g);
}
vec3 townLight(vec3 base,vec3 color){
    vec3 night=base*vec3(.61,.565,.81)+vec3(.01,.012,.047);
    night*=.86+.14*smoothstep(.18,.90,base.r);
    float petals=smoothstep(.57,.94,base.r)*smoothstep(.49,.81,base.b);
    night+=vec3(.27,.146,.10)*petals;
    color=mix(night*exposure,color,max(daylight,twilight*.68));
    return mix(color,base*vec3(1.18,1.05,.88),lantern(base)*(1.-daylight));
}
// The waterfall occupies a small part of the western shore. Follow the
// cool highlights of the painted channels, keeping rocks and lanterns still.
vec3 cascade(vec2 st,vec3 base,vec3 color){
    vec2 p=st*vec2(8192.,2048.)-vec2(5950.,290.);
    if(p.x<130.||p.x>376.||p.y<92.||p.y>326.)return color;
    float foam=smoothstep(.38,.71,base.g)*smoothstep(.015,.12,base.b-base.r);
    if(foam<.001)return color;
    // Accelerate each fall from its lip. Vary the speed across strands.
    float drop=p.y-(p.y<163.?98.:p.y<209.?163.:p.y<278.?209.:278.);
    float time=sqrt(max(0.,drop)+4.)*.34-seconds*3.5;
    vec2 flow=vec2((p.x-.24*drop)*.19,time);
    float stream=noiseAt(flow)+.42*noiseAt(flow*vec2(2.7,1.7))-.71;
    float spray=noiseAt(.17*p+vec2(-.72,1.4)*seconds)-.5;
    float impact=1.-smoothstep(0.,12.,abs(drop));
    return color+vec3(.18,.23,.29)*exposure*foam*mix(stream,spray,impact);
}
// A drifting patch of lake surface. Falling, impact and flotation share
// one clock per petal. Only a fresh impact generates a pair of wave fronts.
vec3 lakePetals(vec3 water,vec2 p,float swell,float chop){
    vec2 grid=(p-vec2(.033,-.019)*seconds)*1.66;
    float seed=noiseAt(floor(grid));
    vec2 center=.24+.52*fract(seed*vec2(17.,37.));
    vec2 delta=fract(grid)-center;
    if(seed<.16||dot(delta,delta)>.075)return water;
    float cycle=9.+7.*fract(seed*41.);
    float age=fract(seconds/cycle+seed*13.)*cycle-1.6;
    float life=smoothstep(-1.6,-1.1,age)*(1.-smoothstep(cycle-3.5,cycle-1.6,age));
    float phase=tau*seed+seconds*.91;
    float fall=max(0.,-age);
    delta+=vec2(.089+.028*sin(3.*phase),.063*cos(2.*phase))*fall;
    if(age>0.&&age<1.8){
        float r=length(delta)+.012*chop;
        float front=r-.13*age;
        float crest=1.-smoothstep(.002,.012,abs(front));
        float wake=1.-smoothstep(.001,.009,abs(front+.043));
        float trough=1.-smoothstep(.003,.015,abs(front+.016));
        float decay=smoothstep(0.,.14,age)*(1.-smoothstep(.35,1.8,age));
        float sheen=.36+.64*smoothstep(-.4,.8,(delta.x+delta.y)/(r+.01)+chop);
        water+=vec3(.31,.31,.45)*exposure*decay*sheen*(crest+.51*wake-.4*trough);
    }
    if(dot(delta,delta)>.008)return water;
    float angle=tau*seed+.42*sin(phase)+fall*1.6;
    vec2 leaf=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*delta;
    leaf.y+=.014*chop;
    leaf/=vec2(.054,.035)*(.60+.64*fract(19.*seed))*(1.+.21*fall);
    float dist=petalDistance(leaf);
    float mask=1.-smoothstep(.77,1.10,dist);
    vec3 pink=mix(vec3(.86,.30,.51),vec3(1.,.84,.88),smoothstep(-.8,.87,leaf.x+.25*leaf.y));
    pink+=vec3(.09,.15,.11)*(1.-smoothstep(.01,.12,abs(leaf.y)));
    water*=1.-.31*life*(1.-smoothstep(.8,1.38,dist));
    return mix(water,pink*exposure,mask*life*(.89+.11*daylight+.12*swell));
}
vec3 lanternLake(vec2 st,vec2 compass){
    float d=st.y*1024.-315.;
    float nearWater=smoothstep(0.,220.,d);
    float depression=(st.y-.25)*tau/3.;
    // A plane at eye height 1.65 m below the viewer has a single origin
    // at the nadir. Short wind ripples fade at grazing incidence.
    vec2 p=compass*(1.65*cos(depression)/sin(depression));
    vec2 q=mat2(.94,-.34,.34,.94)*p;
    float swell=noiseAt(q*vec2(2.1,3.5)+vec2(.05,.36)*seconds)-.5;
    float chop=noiseAt(q*vec2(4.2,9.6)+vec2(.28*seconds,swell-.73*seconds))-.5;
    float detail=smoothstep(45.,240.,d);
    float facet=noiseAt(q*vec2(12.,32.)+vec2(chop-.39*seconds,1.54*seconds+swell))-.5;
    float phase=dot(q,vec2(5.,56.))+8.*swell+3.8*chop+1.2*facet+2.2*seconds;
    float crossWave=sin(dot(q,vec2(-43.,117.))+3.*chop+1.8*facet-3.9*seconds);
    float ridge=.76*sin(phase)+.32*crossWave;
    float slope=(.70*swell+.48*chop+.16*ridge*detail)*smoothstep(0.,20.,d);
    vec3 lake=mix(vec3(.084,.084,.212),vec3(.17,.36,.52),daylight);
    vec3 sky=mix(horizon,zenith,.36+.56*nearWater)+sunset*.34;
    if(usePalette)sky=mix(sky,mix(tint_band,tint_zenith,nearWater),1.-daylight);
    vec3 water=mix(lake,sky,atmosphere?.37-.20*nearWater:0.)*exposure;
    if(d<265.){
        // Integrate the reflected bank over the wave slope to keep small
        // lit windows from flickering between adjacent animation frames.
        vec2 mirror=vec2(st.x+slope*(.0015+.0036*nearWater),
            (314.-d*.79+slope*(6.+17.*nearWater))/512.);
        vec2 spread=vec2(.00031,.0024)*smoothstep(1.,45.,d)*(1.+1.72*nearWater);
        vec4 shore=.4*texture2D(terrain,mirror)
            +.2*(texture2D(terrain,mirror-spread)+texture2D(terrain,mirror+spread))
            +.1*(texture2D(terrain,mirror-2.*spread)+texture2D(terrain,mirror+2.*spread));
        vec3 reflected=townLight(shore.rgb,shore.rgb*exposure);
        float fade=1.-smoothstep(24.,265.,d);
        water=mix(water,reflected,.81*shore.a*fade);
        water+=vec3(1.,.59,.28)*lantern(shore.rgb)*(1.-daylight)*(.19+.31*slope)*fade;
    }
    // Only narrow, broken windward edges catch the brightest light.
    float crest=smoothstep(.39,.95,ridge+facet*.44)*smoothstep(-.15,.46,chop+.45*swell);
    float sparkle=smoothstep(.77,1.04,ridge+facet*.53)*smoothstep(.11,.50,chop+.36*facet);
    water+=exposure*(vec3(.11,.135,.215)*slope+
        detail*(vec3(.14,.15,.25)*crest+vec3(.36,.24,.28)*sparkle+vec3(.043,.052,.075)*facet));
    if(atmosphere){
        // A narrow glint path follows the same astronomical source as the sky.
        vec3 solar=source(sun),lunar=source(moon);
        bool day=sun.y>0.;
        vec3 light=day?solar:lunar;
        float intensity=day?daylight:.5*(1.-dot(solar,lunar))*(1.-daylight);
        vec3 ray=vec3(compass*cos(depression),sin(depression));
        float path=smoothstep(.971,.998,dot(ray,light)+.012*slope);
        vec3 shine=day?mix(vec3(1.,.91,.74),vec3(1.,.53,.28),twilight):vec3(.67,.78,1.);
        water+=shine*exposure*path*intensity*smoothstep(.0,.13,light.z)*(.055+.52*crest+.68*sparkle);
    }
    if(d>95.)water=mix(water,lakePetals(water,p,swell,chop),smoothstep(95.,183.,d));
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
