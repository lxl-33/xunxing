import type {Star} from './sky.js'
import {findTours,itinerary,builtinRoute,type Itinerary,type SavedTour as Saved} from './tour-routes.js'
import {validTour} from './sky-tools.js'

type Summary={id:string,title:string,count:number}
type Store=(previous?:string,next?:string)=>Promise<string>
const key='xunxing.tours.v1'
const normalize=(s:string)=>s.toLowerCase().replace(/\s/g,'')
const summary=({id,title,stops}:Saved):Summary=>({id,title,count:stops.length})
const validId=(id:string)=>/^[a-z][a-z0-9-]{0,39}$/.test(id)
const unavailable={error:'tour_storage_unavailable'}

export async function tourLibrary(objects:Star[],zh:boolean,changed:()=>void){
    // The desktop controller uses a temporary Chrome profile. WebView keeps its own storage.
    const desktop=(window as Window&{xunxingTours?:Store}).xunxingTours
    let snapshot:string|undefined
    let plans=new Map<string,Saved>()
    const byTitle=(title:string)=>Array.from(plans.values()).find(p=>normalize(p.title)===title)?.id
    try{
        if(!desktop&&localStorage.getItem(key)===null){
            const legacy=localStorage.getItem('fieldsky.tours.v1')
            if(legacy!==null)localStorage.setItem(key,legacy)
        }
        const raw=desktop?await desktop():localStorage.getItem(key)??'[]'
        const data:unknown=JSON.parse(raw)
        if(!Array.isArray(data))throw Error('Invalid tour library')
        for(const plan of data){
            if(!validTour(plan)||!validId(plan.id)||builtinRoute(plan.id)||plans.has(plan.id)||
                builtinRoute(plan.title)||byTitle(normalize(plan.title)))throw Error('Invalid tour')
            plans.set(plan.id,plan)
        }
        snapshot=raw
    }catch{
        // Keep built-ins usable. Never replace unreadable user data with an empty library.
        plans.clear()
    }

    // Index the same drawable objects as the player, once per session. An alias
    // shared by distinct stars is ambiguous, even when one comes first in the catalog.
    const names=new Map<string,Star|null>()
    function resolve(plan:Itinerary){
        if(!names.size)for(const star of objects){
            for(const n of [star[0],star[4],star[5],...star[7]??[]]){
                const k=normalize(n)
                if(k)names.set(k,names.has(k)&&names.get(k)!==star?null:star)
            }
        }
        const stops:{star:Star,intro:string}[]=[]
        for(const {target,intro} of plan.stops){
            const star=names.get(normalize(target))
            const stop=stops.length+1
            if(!star)return {error:star===null?'ambiguous_target':'unknown_target',stop,target}
            if(stops.some(s=>s.star===star))return {error:'duplicate_target',stop,target}
            stops.push({star,intro:intro.trim()})
        }
        return {stops}
    }
    function get(id:string){
        const builtin=builtinRoute(id)
        return builtin?itinerary(builtin,zh):plans.get(id)
    }
    function find(query:string){
        const q=normalize(query)
        const all=!q||q==='星际游览'||q==='skytour'
        const found:{route:string,title:string,count:number}[]=findTours(query||'sky tour',zh)
        for(const {id,title,stops} of plans.values()){
            if(all||normalize(title).includes(q)||id.includes(q))found.push({route:id,title,count:stops.length})
        }
        return found
    }
    function list(){
        const tours=find('').map(({route:id,title,count})=>({id,title,count}))
        return snapshot===undefined?{...unavailable,tours}:{tours}
    }
    function read(id:string){
        const plan=get(id)
        if(!plan)return snapshot===undefined?unavailable:{error:'unknown_route'}
        return {itinerary:{id,title:plan.title,stops:plan.stops.map(s=>({...s}))}}
    }
    async function batch(tours:Saved[]){
        if(snapshot===undefined)return unavailable
        const updated=new Map(plans),ids=new Set<string>()
        const titles=new Set(Array.from(plans.values(),p=>normalize(p.title)))
        const saved:Summary[]=[],unchanged:Summary[]=[]
        for(const plan of tours){
            const {id}=plan,title=plan.title.trim()
            if(!validId(id))return {error:'invalid_route_id',route:id}
            if(ids.has(id)||builtinRoute(id))return {error:'duplicate_route',route:id}
            ids.add(id)
            const result=resolve(plan)
            if(!result.stops)return {...result,route:id}
            const stops=result.stops.map(({star,intro})=>({target:star[0],intro}))
            const item={id,title,stops},old=plans.get(id)
            if(old){
                if(old.title!==title||old.stops.length!==stops.length||stops.some((s,i)=>
                    s.target!==old.stops[i].target||s.intro!==old.stops[i].intro))return {error:'route_conflict',route:id}
                unchanged.push(summary(item))
                continue
            }
            if(builtinRoute(title)||titles.has(normalize(title)))return {error:'duplicate_title',route:id}
            titles.add(normalize(title))
            updated.set(id,item)
            saved.push(summary(item))
        }
        if(!saved.length)return {saved,unchanged}
        // Keep the full list of summaries within the phone chat gateway's reply limit.
        if(updated.size>128)return {error:'tour_library_full',limit:128}
        const next=JSON.stringify(Array.from(updated.values()))
        try{
            if(desktop){
                if(await desktop(snapshot,next)!=='saved')return {error:'tour_library_changed'}
            }else{
                if((localStorage.getItem(key)??'[]')!==snapshot)return {error:'tour_library_changed'}
                localStorage.setItem(key,next)
            }
        }catch{return unavailable}
        plans=updated
        snapshot=next
        changed()
        return {saved,unchanged}
    }
    return {resolve,get,find,list,read,batch,byTitle}
}
