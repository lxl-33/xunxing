import {Catalog,Direction,Site,rad,wrap,Star} from './sky.js'
interface SkyObject {getInfo(k:string):number[]; update():void}
interface Engine {
    core:{observer:{latitude:number;longitude:number;utc:number;yaw:number;pitch:number;roll:number};
        fov:number;projection:number;selection:SkyObject|null;atmosphere:{visible:boolean}}
    createLayer(options:object):{visible:boolean;add(object:SkyObject):void}
    createObj(type:string, options:object):SkyObject
    getObj(id:string):SkyObject|null
    convertFrame(obs:object,from:string,to:string,v:number[]):number[]
    c2s(v:number[]):number[]
}
declare const StelWebEngine:(options:object)=>void
export const solarNames=[['Sun','太阳'],['Moon','月球'],['Mercury','水星'],['Venus','金星'],['Mars','火星'],['Jupiter','木星'],['Saturn','土星'],['Uranus','天王星'],['Neptune','海王星']]
export async function loadEngine(canvas:HTMLCanvasElement,catalog:Catalog,constellationStars:ReadonlySet<string>,atmosphere:boolean) {
    const script=document.createElement('script')
    script.src='engine/stellarium-web-engine.js'
    await new Promise<void>((ok,fail)=>{script.onload=()=>ok();script.onerror=fail;document.head.append(script)})
    const engine=await new Promise<Engine>((resolve,reject)=>StelWebEngine({
        wasmFile:'engine/stellarium-web-engine.wasm',canvas,onReady:resolve,onAbort:reject
    }))
    const objects=new Map<string,SkyObject>()
    const magnitudeLayers=(prefix:string)=>Array.from({length:51},(_,i)=>
        engine.createLayer({id:prefix+(10+i),z:7,visible:true}))
    const background=magnitudeLayers('fieldstars')
    const constellation=magnitudeLayers('constellationstars')
    for(const [id,ra,de,Vmag] of catalog.stars) {
        const star=engine.createObj('star',{id,names:[id],model_data:{ra,de,Vmag,epoch:2016}})
        star.update()
        const layers=constellationStars.has(id)?constellation:background
        layers[Math.max(0,Math.ceil(Vmag*10)-10)].add(star)
        objects.set(id,star)
    }
    const planets:Star[]=[]
    for(const [id,name] of solarNames){
        const planet=engine.getObj('NAME '+id) || engine.getObj(id)
        if(planet){objects.set(id,planet);planets.push([id,0,0,0,name,id])}
    }
    engine.core.atmosphere.visible=atmosphere
    engine.core.projection=1 // perspective
    const observer=engine.core.observer
    return {
        planets,
        limitMagnitude(limit:number){
            background.forEach((layer,i)=>{layer.visible=(10+i)/10<=limit})
            constellation.forEach((layer,i)=>{layer.visible=(10+i)/10<=limit})
        },
        time(site:Site,ms:number){observer.latitude=site.lat*rad; observer.longitude=site.lon*rad;observer.utc=40587+ms/86400000},
        view(p:Direction,roll:number,fov:number){observer.yaw=p.az*rad;observer.pitch=p.alt*rad;observer.roll=roll*rad;engine.core.fov=fov*rad},
        select(id:string){engine.core.selection=objects.get(id)||null},
        direction(id:string):Direction {
            const vector=objects.get(id)!.getInfo('radec')
            const [az,alt]=engine.c2s(engine.convertFrame(observer,'ICRF','OBSERVED',vector))
            return {az:wrap(az/rad),alt:alt/rad}
        }
    }
}
