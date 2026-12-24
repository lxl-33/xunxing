// Private editorial correspondence stays in this checkout, outside packaged assets.
import {mkdirSync,readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {lightJourney} from '../web/assets/js/details.js'

export function suggestions(root){
    try{return JSON.parse(readFileSync(join(root,'.history-review/suggestions.json'),'utf8'))}
    catch(error){if(error.code==='ENOENT')return [];throw error}
}

function requireValue(ok,message){
    if(!ok)throw Error(message)
}
function target({group,i,star,month},state,stars){
    const result={}
    if(star){
        const s=stars.find(s=>s.id===star)
        requireValue(s&&/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(month),'请检查恒星和观测月份。')
        result.star=star
        result.name=s.names[0]||star
        result.month=month
        if(s.months){
            const {departure}=lightJourney(+new Date(month+'-15T12:00:00'),s.months,[])
            result.year=departure.getFullYear()
            result.departureMonth=departure.getMonth()+1
        }
    }
    if(group!==undefined){
        const rows=group==='periods'?state.history.periods:
            Number.isInteger(group)?state.history.events[group]:
            typeof group==='string'&&/^HIP \d+$/.test(group)?state.entries[group]?.events:null
        requireValue(Number.isInteger(i)&&rows?.[i],'找不到原条目，请刷新核对。')
        Object.assign(result,{group,i,original:rows[i]})
        if(Number.isInteger(group))result.year??=group
    }
    requireValue(result.original||result.star,'请先选择恒星或条目。')
    return result
}

// A browser submission and a command-line reply can arrive at the same time.
function update(root,fn){
    const dir=join(root,'.history-review'),path=join(dir,'suggestions.json')
    mkdirSync(dir,{recursive:true})
    const temp=path+'.tmp'
    try{writeFileSync(temp,'',{flag:'wx',mode:0o600})}
    catch(e){if(e.code==='EEXIST')throw Error('建议正在保存，请稍后重试。');throw e}
    try{
        const list=suggestions(root)
        const item=fn(list)
        writeFileSync(temp,JSON.stringify(list,null,2)+'\n')
        renameSync(temp,path)
        return item
    }catch(error){unlinkSync(temp);throw error}
}

function existing(list,id,revision){
    const item=list.find(s=>s.id===id)
    requireValue(item&&item.messages.length===revision,'建议已有新进展，请刷新建议后再试。')
    return item
}

export function suggest(root,request,state,stars){
    return update(root,list=>{
        const {id,revision,event='',background='',feedback='',accept}=request
        const date=new Date().toISOString()
        if(accept){
            const item=existing(list,id,revision)
            requireValue(item.messages.at(-1).kind==='draft','只能认可最新一版扩写稿。')
            item.messages.push({kind:'accepted',date})
            return item
        }
        const fields=[event,background,feedback]
        requireValue(fields.every(s=>typeof s==='string'&&s.length<=4000)&&fields.some(s=>s.trim()),'请至少写一条建议，每栏不超过 4000 字。')
        const item=id?existing(list,id,revision):{
            id:randomUUID(),target:target(request.target,state,stars),messages:[]
        }
        item.messages.push({kind:'idea',date,event:event.trim(),background:background.trim(),feedback:feedback.trim()})
        if(!id){
            const keys=['group','star','month']
            const identity=t=>JSON.stringify([t.original?.date,t.original?.zh.at(-2)])
            requireValue(!list.some(s=>keys.every(key=>s.target[key]===item.target[key])&&identity(s.target)===identity(item.target)),'已有相同位置的建议，请刷新建议后追加。')
            list.push(item)
        }
        return item
    })
}

export function replyToSuggestion(root,id,revision,text){
    return update(root,list=>{
        const item=existing(list,id,revision)
        requireValue(item.messages.at(-1).kind==='idea'&&text.trim(),'需要待扩写建议和非空稿件。')
        item.messages.push({kind:'draft',date:new Date().toISOString(),text:text.trim()})
        return item
    })
}
