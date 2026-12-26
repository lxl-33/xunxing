import {clamp,localFrame,rad,screenProject,type Direction,type Site,type Star} from './sky.js'
import {solarDirections} from './solar.js'
import {observationPlan} from './observation-plan.js'
import type {constellationMap} from './boundaries.js'

export type ObservationScene={
    site:Site|null, ms:number, sunBelow:number, firstYear:number, lastYear:number
    view:Direction, fov:number, width:number, height:number, stereographic:boolean
    stars:Star[], planets:Star[], visible:(star:Star)=>boolean
    regions:Awaited<ReturnType<typeof constellationMap>>
}

const round=(degrees:number)=>Math.round(degrees*100)/100
function separation(a:Direction,b:Direction){
    const h=Math.sin((a.alt-b.alt)*rad/2)**2+
        Math.cos(a.alt*rad)*Math.cos(b.alt*rad)*Math.sin((a.az-b.az)*rad/2)**2
    return 2*Math.asin(Math.sqrt(clamp(h,0,1)))/rad
}

// Query a single instant, even during fast playback. Do not advance, render or
// change the observer to obtain positions for a different time.
export function observe(name:string,args:Record<string,unknown>,targets:Map<string,Star>,scene:ObservationScene){
    const {site,ms,regions,width,height}=scene
    if(!site)return {error:'location_required'}
    const id=args.id as string, target=targets.get(id)
    if(name!=='sky_visible'&&!target)return {error:'unknown_target'}
    const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone
    if(name==='sky_plan'){
        if(new Date(ms).getFullYear()<Math.max(1800,scene.firstYear)||
            new Date(ms+86400000).getFullYear()>Math.min(2050,scene.lastYear))return {error:'time_out_of_range'}
        return {...observationPlan(target!,site,ms,clamp(scene.sunBelow,0,18)),timezone}
    }
    const frame=localFrame(site,ms), solar=solarDirections(site,ms)
    const direction=(s:Star)=>solar.get(s[0])??frame(s[1],s[2])
    const time=new Date(ms).toISOString()
    if(name==='sky_separation'){
        const other=targets.get(args.otherId as string)
        if(!other)return {error:'unknown_target'}
        return {time,timezone,id,otherId:other[0],degrees:round(separation(direction(target!),direction(other)))}
    }
    const project=screenProject(scene.view,0,scene.fov,width,height,scene.stereographic)
    function inView(d:Direction){
        const p=project(d)
        return p.depth>0&&p.x>=0&&p.x<width&&p.y>=0&&p.y<height
    }
    function position(s:Star,d:Direction){
        const [id,,,magnitude,zh,en]=s
        const type=s.deepSky?.kind??(!Number.isFinite(magnitude)?'marker':solar.has(id)?'solarSystem':regions.labels.some(l=>l.id===id)?'constellationLabel':'star')
        const constellation=regions.at(d,frame)
        return {id,zh,en,type,magnitude:type==='star'?magnitude:s.deepSky?.magnitude??null,
            constellation,constellationName:regions.labels.find(l=>l.id===constellation)?.name,
            azimuth:round(d.az)%360,altitude:round(d.alt),aboveHorizon:d.alt>0,inView:inView(d)}
    }
    const context={time,timezone,sunAltitude:round(solar.get('Sun')!.alt)}
    if(name==='sky_position')return {...context,...position(target!,direction(target!))}
    const scope=args.scope as string
    function above(objects:Star[]){
        const rows=[]
        for(const s of objects){
            if(scope==='view'&&!scene.visible(s))continue
            const d=direction(s)
            if(d.alt>0&&(scope==='sky'||inView(d)))rows.push({s,d})
        }
        return rows
    }
    const ranked=above(scene.stars).sort((a,b)=>a.s[3]-b.s[3])
    return {...context,scope,stars:ranked.slice(0,args.limit as number).map(({s,d})=>position(s,d)),
        solarSystem:above(scene.planets).map(({s,d})=>position(s,d))}
}
