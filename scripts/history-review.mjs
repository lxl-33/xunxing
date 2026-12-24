// Local-only editor for the same catalogs that ship in the app.
import {createServer} from 'node:http'
import {readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash,randomUUID} from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'
import {original,compileHistory} from './earth-history.mjs'
import {suggestions,suggest,replyToSuggestion} from './history-suggestions.mjs'
import {physicsIndex} from '../web/assets/js/star-physics.js'

const assets='web/assets/',catalog=assets+'encyclopedia/index.json',years=assets+'encyclopedia/years.json'
const editsFile='scripts/history-edits.json'
const sources=['scripts/world-history.mjs','scripts/china-history.mjs','scripts/dynasty-history.tsv','scripts/earth-history.mjs']
const read=path=>readFileSync(path,'utf8')
const baseline=sources.map(read)
const json=JSON.stringify

function starsForReview(){
    const {stars}=JSON.parse(read(assets+'catalog.json'))
    const {bright,faint}=JSON.parse(read(assets+'sky/chinese.json'))
    const buffer=readFileSync(assets+'sky/physics.bin')
    const lookup=physicsIndex(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength))
    const entries=JSON.parse(read(catalog))
    return [...stars,...faint].map(([id,,,mag,cn,en,,aliases=[]])=>{
        const entry=entries[id]
        const months=entry?entry.lightMonths??Math.round(12*(entry.lightYears||0)):Math.round(12*(lookup(id)?.lightYears||0))
        const names=[...new Set([cn,en,...bright[id]??[],...aliases].filter(Boolean))]
        return {id,names,months}
    })
}

function snapshot(root){
    const [index,annual,changes]=[catalog,years,editsFile].map(f=>read(join(root,f)))
    const entries=JSON.parse(index),edits=JSON.parse(changes)
    const history=compileHistory(edits)
    if(!isDeepStrictEqual(history,JSON.parse(annual)))throw Error('年表与源文件不一致，请核对 years.json 后重建年表。')
    if(sources.some((f,i)=>read(f)!==baseline[i]))throw Error('年表源文件已变，请重启审校工具。')
    const version=createHash('sha256').update(index).update(annual).update(changes).digest('hex')
    return {index,entries,edits,history,version}
}

function check(ok,message){
    if(!ok)throw Error(message)
}
function validate(row,edit){
    const monthly=!!row.date
    const filled=s=>typeof s==='string'&&s.length<=2000&&s.trim()===s&&s.length>0&&!/[\r\n\t]/.test(s)
    const link=s=>filled(s)&&URL.canParse(s)&&new URL(s).protocol==='https:'
    for(const lang of ['zh','en']){
        const text=edit[lang]
        check(Array.isArray(text)&&text.length===(monthly?2:3)&&text.every(filled),'请填写完整的中英文日期、标题和短讯。')
        check(/\p{Script=Han}/u.test(text.join(''))===(lang==='zh'),'请检查中英文是否填反，英文栏不能包含汉字。')
    }
    check(link(edit.source),'请填写有效的 HTTPS 出处链接。')
    const next={...row,zh:edit.zh,en:edit.en,source:edit.source}
    if(monthly){
        check(/^\d{4}-\d{2}-\d{2}$/.test(edit.date)&&Number.isFinite(Date.parse(edit.date))&&
            new Date(edit.date).toISOString().slice(0,10)===edit.date,'日期无效。')
        check(filled(edit.credit),'请填写出处署名。')
        check(Array.isArray(edit.references)&&edit.references.every(link),'补充链接须为 HTTPS，每行一个。')
        next.date=edit.date
        next.credit=edit.credit
        if(edit.references.length)next.references=edit.references
        else delete next.references
    }
    return next
}

// Replace just the matching event line. Refuse unfamiliar formatting or any
// resulting difference elsewhere in the user's possibly uncommitted article.
function reviseIndex(state,id,i,next){
    const list=state.entries[id].events,old=list[i]
    const lines=state.index.split('\n')
    const matches=lines.flatMap((line,n)=>{
        const s=line.trim().replace(/,$/,'')
        return s.startsWith('{"date"')&&isDeepStrictEqual(JSON.parse(s),old)?[n]:[]
    })
    check(matches.length===1,'无法唯一定位事件，请检查百科文件中的事件格式。')
    const n=matches[0]
    lines[n]=lines[n].replace(/\{.*\}/,()=>json(next))
    list[i]=next
    check(list.every((e,j)=>!j||list[j-1].date<=e.date),'日期须按先后排列，请检查前后两条。')
    const changed=lines.join('\n')
    check(isDeepStrictEqual(JSON.parse(changed),state.entries),'百科文件核对失败，已取消保存。')
    return changed
}

function write(path,text){
    const tmp=path+'.'+randomUUID()+'.tmp'
    try{
        writeFileSync(tmp,text,{flag:'wx'})
        renameSync(tmp,path)
    }catch(error){
        if(error.code!=='EEXIST')try{unlinkSync(tmp)}catch{}
        throw error
    }
}
function save(root,state,{group,i,edit}){
    const monthly=typeof group==='string'&&/^HIP \d+$/.test(group)
    const period=group==='periods'
    check(monthly||period||Number.isInteger(group),'未知年表。')
    const rows=monthly?state.entries[group]?.events:period?state.history.periods:state.history.events[group]
    check(Number.isInteger(i)&&rows?.[i],'未找到该条记录。')
    const next=validate(rows[i],edit)
    if(monthly){
        write(join(root,catalog),reviseIndex(state,group,i,next))
    }else{
        for(const lang of ['zh','en'])check(!rows.some((r,j)=>j!==i&&r[lang][1]===next[lang][1]),'同组已有相同标题。')
        const before=period?original.periods[i]:original.events[group][i]
        const edits=state.edits.filter(e=>e.group!==group||!isDeepStrictEqual(e.before,before))
        if(!isDeepStrictEqual(before,next))edits.push({group,before,after:{zh:next.zh,en:next.en,source:next.source}})
        const compiled=compileHistory(edits)
        rows[i]=next
        check(isDeepStrictEqual(compiled,state.history),'年表核对失败，已取消保存。')
        const path=join(root,editsFile),prev=read(path)
        write(path,json(edits,null,2)+'\n')
        try{write(join(root,years),json(compiled)+'\n')}
        catch(error){write(path,prev);throw error}
    }
}

const files=new Map([
    ['/', ['scripts/history-review.html','text/html']],
    ['/review.js',['scripts/history-review.js','text/javascript']],
    ['/review.css',['scripts/history-review.css','text/css']],
    ...['details','earth-history'].map(name=>['/'+name+'.js',[assets+'js/'+name+'.js','text/javascript']]),
    ...['noto-sans-sc','noto-serif-sc'].map(name=>['/'+name+'.woff2',[assets+'fonts/'+name+'.woff2','font/woff2']])
])
export function reviewServer(root=process.cwd()){
    const stars=starsForReview()
    const server=createServer(async(req,res)=>{
        const host='127.0.0.1:'+server.address().port
        res.setHeader('Cache-Control','no-store')
        res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        function reply(status,data,type='application/json'){
            res.writeHead(status,{'Content-Type':type+'; charset=utf-8'})
            res.end(type==='application/json'?json(data):data)
        }
        try{
            if(req.headers.host!==host)return reply(403,{error:'只允许本机访问。'})
            if(req.method==='GET'&&files.has(req.url)){
                const [file,type]=files.get(req.url)
                return reply(200,readFileSync(file),type)
            }
            if(req.method==='GET'&&req.url==='/suggestions')return reply(200,suggestions(root))
            if(req.method==='POST'&&['/save','/suggestions'].includes(req.url)){
                if(req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')
                    return reply(403,{error:'只允许本机页面保存。'})
                let body=''
                req.setEncoding('utf8')
                for await(const chunk of req){
                    body+=chunk
                    if(body.length>32768)return reply(413,{error:'内容过长。'})
                }
                const request=JSON.parse(body),state=snapshot(root)
                if(request.version!==state.version)return reply(409,{error:'文件已在别处更新。请复制未保存的文字，刷新后重试。'})
                if(req.url==='/suggestions'){
                    const item=suggest(root,request,state,stars)
                    return reply(200,{id:item.id,list:suggestions(root)})
                }
                save(root,state,request)
            }else if(req.method!=='GET'||req.url!=='/data')return reply(404,{error:'未知路径。'})
            const {entries,history,version}=snapshot(root)
            const monthly=Object.fromEntries(Object.entries(entries).filter(([,e])=>e.events).map(([id,e])=>[id,e.events]))
            reply(200,{version,monthly,history,stars,suggestions:suggestions(root)})
        }catch(error){reply(400,{error:error.message})}
    })
    return server
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
    const [command,id,revision]=process.argv.slice(2)
    if(['pending','accepted'].includes(command)){
        const kind=command==='pending'?'idea':'accepted'
        const list=suggestions(process.cwd()).filter(s=>s.messages.at(-1).kind===kind)
        console.log(json(list.map(s=>({...s,revision:s.messages.length})),null,2))
    }else if(command==='reply'){
        replyToSuggestion(process.cwd(),id,Number(revision),read(0))
        console.log('已保存扩写稿。')
    }else if(command)throw Error('用法：./dev review [pending | accepted | reply ID REVISION]')
    else reviewServer().listen(8767,'127.0.0.1',()=>console.log('那年 · 审校   http://127.0.0.1:8767/   Ctrl+C 退出'))
}
