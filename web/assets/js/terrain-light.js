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

// World coordinates are east, north, up in metres. Each scene binds its
// own height field, meadow or shingle to the relief sampler.
uniform sampler2D relief, sandColor, sandNormal, sandRange;
uniform vec2 moon;
vec3 source(vec2 angles){
    float a=radians(angles.y);
    return vec3(sin(angles.x)*cos(a),cos(angles.x)*cos(a),sin(a));
}
float terrainShadow(vec2 pos,vec3 light){
    if(light.z>.76||light.z<.001||length(pos)>155.)return 1.;
    vec2 uv=.5+pos/512.;
    // Read the elevation at full resolution even at a depth discontinuity.
    vec2 metres=vec2(256.,1.)*(255./1024.);
    float origin=dot(texture2D(relief,uv,-12.).rb,metres);
    float visible=1.,dist=1.25;
    for(int i=0;i<10;i++){
        float hill=dot(texture2D(relief,uv+light.xy*dist/512.,-12.).rb,metres);
        float clearance=light.z+(origin-hill+.057)/dist;
        visible=min(visible,smoothstep(-.038,.057,clearance));
        dist*=1.59;
    }
    return mix(visible,1.,smoothstep(110.,155.,length(pos)));
}
vec3 duneColor(vec3 data,vec2 compass,vec2 st){
    // At high magnification, filter across the projected edges of the
    // cylindrical depth map. Do not mix sky into the silhouette.
    if(focal>940.){
        vec2 stepUV=vec2(.72/8192.,.72/2048.)*smoothstep(940.,2000.,focal);
        vec4 taps=texture2D(terrain,st+stepUV)+texture2D(terrain,st-stepUV)
            +texture2D(terrain,st+vec2(stepUV.x,-stepUV.y))
            +texture2D(terrain,st+vec2(-stepUV.x,stepUV.y));
        if(taps.a>3.99)data=(taps.rgb+3.*data)/7.;
    }
    vec2 slope=(data.rg*255.-128.)*.01;
    float distanceM=exp2(data.b*255./26.)-1.;
    vec3 detail=texture2D(sandRange,st).rgb;
    float code=dot(detail.rg,vec2(256.,1.))/257.;
    float range=32.*code/max(.001,1.-code);
    float discontinuity=smoothstep(.04,.13,abs(range-distanceM)/(distanceM+1.));
    distanceM=mix(range,distanceM,discontinuity);
    vec2 pos=compass*distanceM;
    float crest=smoothstep(.55,.86,detail.b);
    float hollow=1.-smoothstep(.22,.49,detail.b);
    vec3 solar=source(sun),lunar=source(moon);
    float phase=.5-.5*dot(solar,lunar);
    float moonlight=atmosphere?phase*smoothstep(0.,.25,lunar.z):0.;
    vec3 light=daylight>.01?solar:lunar;
    float shadow=daylight>.01||moonlight>.001?terrainShadow(pos,light):1.;

    shadow=mix(shadow,1.,discontinuity);

    // Two orientations of the same sand keep grains and normals registered.
    vec2 uv=pos*vec2(.31,.62);
    mat2 turn=mat2(.6,.8,-.8,.6);
    vec2 other=turn*pos*vec2(.187,.374);
    float patch=smoothstep(.25,.73,noiseAt(pos*.38));
    vec3 sand=mix(texture2D(sandColor,uv).rgb,texture2D(sandColor,other).rgb,patch);
    vec2 micro=texture2D(sandNormal,uv).rg*2.-1.;
    vec2 fine=texture2D(sandNormal,other).rg*2.-1.;
    vec2 bump=mix(micro*vec2(1.,-1.),(fine*vec2(1.,-1.))*turn,patch);
    float albedo=dot(sand,vec3(.30,.54,.16));
    float closeUp=1.-smoothstep(4.,29.,distanceM);
    // Wind ripples in metres. Fade before grazing rays lose the individual
    // crests, and keep detail for longer when looking through a narrow field.
    float pitchPixels=.235*focal*3.22/(10.4+distanceM*distanceM);
    float ripples=smoothstep(2.7,7.1,pitchPixels)*(1.-smoothstep(.44,.76,length(slope)));
    vec2 wind=vec2(.49,.872);
    float bend=noiseAt(pos*1.07)-.5;
    float wave=dot(pos,wind)*26.7+6.8*bend+1.7*noiseAt(pos*3.1)+2.2*patch;
    ripples*=.64+.36*sin(dot(pos,vec2(.55,1.9))+2.8*bend);
    float furrow=sin(wave)+.38*sin(2.*wave+.68);
    vec3 normal=normalize(vec3(slope+.31*closeUp*bump+.123*ripples*furrow*wind,1.));
    float bounce=clamp(.5+.84*dot(slope,vec2(-.78,-.62)),0.,1.);
    float skyView=clamp(.64+.36*normal.z-.18*length(slope)-.18*hollow,0.,1.);
    float facingSun=dot(normal,solar);
    float wrap=clamp(.40+.74*facingSun,0.,1.);
    // Cool skylight reaches the shadowed faces while sand on the opposite
    // slope returns a diffuse amber bounce. The facing slope takes the sun.
    vec3 night=mix(vec3(.026,.056,.154),vec3(.465,.28,.236),bounce)*skyView;
    night+=vec3(.30,.37,.54)*moonlight*max(0.,dot(normal,lunar))*shadow;
    vec3 fill=mix(vec3(.046,.032,.059),vec3(.184,.064,.032),wrap)*skyView;
    vec3 beam=mix(vec3(1.58,.414,.079),vec3(1.09,.59,.22),smoothstep(.05,.86,solar.z));
    float grazing=pow(clamp(1.+dot(normal.xy,compass),0.,1.),3.);
    vec3 sunlit=beam*max(0.,facingSun)*shadow*smoothstep(-.025,.072,solar.z);
    vec3 day=sqrt(fill+sunlit*(1.+.14*grazing));
    vec3 color=mix(night,day,daylight);
    color+=vec3(.66,.284,.109)*twilight*max(0.,dot(normal,vec3(solar.xy,.26)));
    color*=1.+closeUp*clamp((albedo-.69)*.85,-.3,.24)+.048*ripples*cos(wave);
    // Cross-bedded sand bands follow the slope into the middle distance.
    vec2 strata=vec2(dot(pos,vec2(.39,.92)),dot(pos,vec2(-.92,.39)));
    float streak=noiseAt(strata*vec2(.41,2.7)+.51*patch)-.5;
    color*=1.+streak*.095*smoothstep(2.,8.,distanceM)*(1.-smoothstep(22.,52.,distanceM));
    float grit=noiseAt(other*vec2(873.,441.));
    float grain=(grit-.5)*.087+smoothstep(.86,.99,grit)*.085;
    color+=grain*daylight*shadow*smoothstep(18.,58.,pitchPixels);
    // Crests catch a thin rim of light and a little leeward spindrift.
    float rim=crest*(.41+.59*grazing);
    color+=mix(vec3(.12,.114,.156),vec3(.29,.19,.085),daylight)*rim;
    float dust=noiseAt(compass*34.+slope*1.7-vec2(.23,.037)*seconds);
    float drift=crest*smoothstep(8.,25.,distanceM)*smoothstep(.38,.83,dust);
    color+=vec3(.065,.042,.025)*drift;
    float haze=1.-exp(-distanceM*.0044);
    if(atmosphere)color=mix(color,horizon+sunset*.24,haze*.82);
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

// Grassland, 8192 x 1024 reference coordinates. Only the cabin and camp
// contain lit windows; horses, larches and sunlit rocks must stay dark.
vec3 meadow(vec3 color,vec3 albedo,vec2 compass,float h,vec2 st){
    vec2 texel=st*vec2(8192.,2048.);
    float night=(1.-daylight)*(1.-.75*twilight);
    float lunar=atmosphere?smoothstep(-.02,.32,sin(radians(moon.y)))*.5*(1.-dot(source(sun),source(moon))):0.;
    vec3 fill=night*(vec3(.125,.165,.242)+vec3(.10,.12,.14)*lunar);
    color+=fill*albedo*exposure;
    bool cabin=abs(texel.x-4096.)<285.&&texel.y>425.&&texel.y<603.;
    bool camp=abs(texel.x-6144.)<958.&&texel.y>473.&&texel.y<739.;
    if(cabin||camp){
        float glass=smoothstep(.14,.48,albedo.r-albedo.b)*smoothstep(.43,.85,albedo.r);
        color*=1.-.33*daylight*glass;
        color=mix(color,albedo*vec3(1.24,1.04,.74),glass*(1.-.83*daylight));
        if(camp){
            vec2 d=texel-vec2(6136.,636.);
            float flame=noiseAt(vec2(5.,6.3*seconds))-.5;
            vec2 r=d/vec2(157.,69.);
            color+=vec3(1.,.41,.087)*exp(-dot(r,r))*(.21+.15*flame)*(1.-daylight)*exposure;
            if(abs(d.x)<44.&&abs(d.y)<70.){
                float spark=noiseAt(d*vec2(.12,.046)+vec2(.54,6.8)*seconds);
                float plume=1.-smoothstep(0.,1.,length((d+vec2((spark-.5)*17.,17.))/vec2(24.,48.)));
                color+=vec3(1.,.64,.21)*plume*(.26+.94*spark);
            }
        }
    }
    if(h>-.096)return color;
    // Project to a horizontal plane. The wind field travels across the
    // whole meadow, even when looking straight down or crossing north.
    vec2 p=compass*(1.6*cos(h)/-sin(h));
    vec2 wind=vec2(.78,.31)*seconds;
    float gust=noiseAt(p*1.07-wind)-.5;
    float tips=noiseAt(p*vec2(3.2,5.3)-wind*2.3)-.5;
    float lean=sin(p.x*5.6+p.y*2.7-2.3*seconds+4.*gust);
    float grass=smoothstep(.003,.07,albedo.g-albedo.r+.016);
    float bend=.76*gust+.37*tips+.19*lean;
    color+=grass*smoothstep(.096,.19,-h)*bend*vec3(.11,.13,.073)*(.35+.65*daylight)*exposure;
    if(h>-.162)return color;
    // Overlap the painted seed heads with the close blades before the
    // panorama runs out. The footpath curves around the observer to the west.
    vec2 warp=vec2(noiseAt(p*.63),noiseAt(p*.68+13.))-.5;
    vec2 uv=(p+.38*warp+vec2(.053,.021)*bend)/3.7;
    vec3 turf=texture2D(relief,uv).rgb;
    float patch=noiseAt(p*.74);
    turf*=vec3(1.08,.89,1.09)*(.82+.36*patch+.14*bend);
    float path=abs(p.x+1.02+.18*sin(p.y*1.75)-.146*min(7.2,-p.y));
    if(path<.68&&p.y<1.4){
        float grit=noiseAt(p*156.);
        float gravel=noiseAt(p*33.+1.3*warp);
        float edge=path+.14*(gravel-.5)+.17*(patch-.5)+.11*(turf.g-.4);
        float trail=(1.-smoothstep(.205,.43,edge))*(1.-smoothstep(-1.,1.4,p.y));
        vec3 soil=vec3(.49,.39,.31)*(.63+.33*gravel+.4*grit);
        soil+=vec3(.125,.115,.095)*smoothstep(.75,.93,gravel);
        turf=mix(turf,soil,trail);
    }
    vec3 light=mix(vec3(.15,.20,.31),vec3(.98,1.,1.02),daylight)+fill+twilight*vec3(.21,.16,.17)+sunset*.17;
    float fade=smoothstep(.163,.285,-h+.038*(patch-.5)+.016*tips);
    return mix(color,turf*light*exposure,max(fade,smoothstep(.251,.284,-h)));
}
`;
