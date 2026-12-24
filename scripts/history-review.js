import {lightJourney} from './details.js'
import {annualEvents,eraStories,yearLabel} from './earth-history.js'

const $=id=>document.getElementById(id)
function add(parent,tag,text,cls){
    const el=document.createElement(tag)
    if(cls)el.className=cls
    if(text)el.textContent=text
    parent.append(el)
    return el
}
const today=new Date()
const initial={byStar:true,star:'HIP 32349',month:today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0'),query:'',category:'',filter:''}
const settings={...initial,...JSON.parse(localStorage.getItem('review.view')||'{}')}
let data,rows,stars,queue,current,scene,dirty=false,lang='zh',saving=false
const year=y=>yearLabel(y,true).replaceAll(' ','')
const name=s=>s.names[0]||s.id
const starLabel=s=>[...s.names.slice(0,2),s.id].join(' · ')
const state=r=>localStorage.getItem(r.key)||'待审'
function notify(text,error=false){
    $('notice').textContent=text
    $('notice').className=error?'error':''
}
async function load(request){
    const response=await fetch(request?'/save':'/data',request?{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)
    }:{})
    const result=await response.json()
    if(!response.ok)throw Error(result.error)
    data=result
    stars=new Map(data.stars.map(s=>[s.id,s]))
    rows=[]
    function include(group,items,category){
        items.forEach((item,i)=>{
            const id=group+'/'+i
            const type=item.world&&group!=='periods'?'世界史':category
            const label=item.date?name(stars.get(group))+' · '+item.date:
                item.from!=null?year(item.from)+'–'+year(item.to):year(group)+' · '+type
            const search=[label,type,group,item.date&&starLabel(stars.get(group)),...item.zh,...item.en,item.credit,item.source].join(' ').toLowerCase()
            rows.push({group,i,id,item,type,label,search,key:'review.'+id+JSON.stringify(item)})
        })
    }
    for(const {id} of stars.values())if(data.monthly[id])include(id,data.monthly[id],'恒星专属')
    for(const y of Object.keys(data.history.events).map(Number).sort((a,b)=>b-a))include(y,data.history.events[y],'中国史')
    include('periods',data.history.periods,'时代背景')
}

// Use the application's calendar arithmetic, event windows and period ranking.
function journey(star,month){
    if(!star.months)return {items:[],when:'暂无距离数据',scope:'星图中不显示「那年」'}
    const {departure,nearby}=lightJourney(+new Date(month+'-15T12:00:00'),star.months,data.monthly[star.id]||[])
    const y=departure.getFullYear()
    const annual=annualEvents(data.history,y,true)
    const context=annual.length<3?eraStories(data.history,y,true):[]
    const items=nearby.length?nearby:[...annual,...context].map(text=>rows.find(r=>r.item.zh===text).item)
    return {items,when:'约 '+year(y)+(nearby.length?(departure.getMonth()+1)+'月':''),
        scope:nearby.length?'出发月及前后各一个月':items.length?'同年记录'+(context.length?'与时代背景':''):'这一年暂无记录',
        context:name(star)+'  ·  星光走了约 '+Number((star.months/12).toFixed(1))+' 年'}
}
function currentScene(){
    if(settings.byStar)return journey(stars.get(settings.star),settings.month)
    if(!current)return {items:[],when:'暂无匹配条目'}
    const {item,group}=current
    if(item.date){
        const star=stars.get(group)
        const date=new Date(item.date.slice(0,7)+'-15T12:00:00')
        date.setMonth(date.getMonth()+star.months)
        const month=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')
        return {...journey(star,month),scope:'示例观测于 '+month+'  ·  前后各一个月'}
    }
    if(group==='periods')return {items:[item],context:'时代背景',when:year(item.from)+'–'+year(item.to),scope:'跨年背景，单独展示'}
    const items=data.history.events[group].slice(0,5)
    if(items.length<3)for(const text of eraStories(data.history,group,true))items.push(data.history.periods.find(e=>e.zh===text))
    return {items,context:'共享年表  ·  星光出发时',when:year(group),scope:'同一年出发的星光共用这些记录'}
}

function syncControls(){
    $('all').classList.toggle('active',!settings.byStar)
    $('bystar').classList.toggle('active',settings.byStar)
    $('browse').hidden=settings.byStar
    $('observe').hidden=!settings.byStar
    for(const key of ['query','category','filter','month'])$(key).value=settings[key]
    $('star').value=name(stars.get(settings.star))
    $('star').title=starLabel(stars.get(settings.star))
    const n=data.stars.findIndex(s=>s.id===settings.star)
    $('prevStar').disabled=n<=0
    $('nextStar').disabled=n===data.stars.length-1
}
function refresh(id,position=0){
    syncControls()
    const reviewed=rows.filter(r=>state(r)==='已审').length
    $('count').textContent='已审 '+reviewed+' / '+rows.length
    $('meter').max=rows.length
    $('meter').value=reviewed
    const q=settings.query.toLowerCase().trim()
    const base=settings.byStar?currentScene().items.map(item=>rows.find(r=>r.item===item)):
        rows.filter(r=>(!settings.category||settings.category===r.type)&&r.search.includes(q))
    queue=base.filter(r=>!settings.filter||state(r)===settings.filter)
    $('total').textContent=(settings.byStar?'本次显示 ':'共 ')+queue.length+' 条'
    const list=$('list')
    list.replaceChildren()
    for(const row of queue){
        const btn=add(list,'button')
        const top=add(btn,'div','','row')
        add(top,'span',row.label)
        add(top,'span',state(row)).dataset.status=state(row)
        add(btn,'b',row.item.zh.at(-2))
        btn.onclick=()=>{if(canLeave())select(row)}
    }
    if(!queue.length)add(list,'p',base.length?'没有符合该状态的条目':'暂无匹配记录','group')
    select(queue.find(r=>r.id===id)??queue[Math.min(position,queue.length-1)])
}
function select(row){
    current=row
    dirty=false
    settings.id=row?.id
    localStorage.setItem('review.view',JSON.stringify(settings))
    const n=queue.indexOf(row)
    $('pos').textContent=(n+1)+' / '+queue.length
    $('prev').disabled=n<=0
    $('next').disabled=n<0||n===queue.length-1
    $('list').querySelector('.active')?.classList.remove('active')
    const btn=$('list').children[n]
    btn?.classList.add('active')
    if(btn){
        const list=$('list')
        if(btn.offsetTop<list.scrollTop||btn.offsetTop+btn.offsetHeight>list.scrollTop+list.clientHeight)
            list.scrollTop=btn.offsetTop-list.clientHeight/2+btn.offsetHeight/2
    }
    $('actions').hidden=$('form').hidden=!row
    $('status').textContent=row?state(row):''
    $('status').dataset.status=row?state(row):''
    $('hint').textContent=!row?'请切换筛选条件或观测月份。':row.item.date?'仅修改'+name(stars.get(row.group))+'的专属事件。':
        row.group==='periods'?'共享背景，修改会影响整个时段内引用它的恒星。':'共享年表，修改会影响所有引用该年记录的恒星。'
    if(row){
        const e=row.item
        for(const id of ['date','credit','zd','ed']){
            const show=['date','credit'].includes(id)===!!e.date
            $(id).parentElement.hidden=!show
            $(id).disabled=!show
        }
        $('refsLabel').hidden=!e.date
        for(const [key,value] of Object.entries({date:e.date,credit:e.credit,source:e.source,refs:e.references?.join('\n'),
            zd:e.zh[0],zt:e.zh.at(-2),zb:e.zh.at(-1),ed:e.en[0],et:e.en.at(-2),eb:e.en.at(-1)}))$(key).value=value||''
    }
    scene=currentScene()
    showIdeas()
    notify('')
    render()
    document.querySelector('.editor').scrollTop=0
    const article=document.querySelector('article'),preview=$('preview')
    article.scrollTop=preview.scrollTop=0
    const active=preview.querySelector('.active')
    if(active){
        if(preview.scrollHeight>preview.clientHeight)preview.scrollTop=active.offsetTop
        else article.scrollTop=Math.max(0,active.getBoundingClientRect().bottom-article.getBoundingClientRect().bottom+24)
    }
}
function draft(){
    const get=id=>$(id).value.trim()
    const parts=l=>[...(current.item.date?[]:[get(l+'d')]),get(l+'t'),get(l+'b')]
    return {zh:parts('z'),en:parts('e'),source:get('source'),date:get('date'),credit:get('credit'),
        references:get('refs').split('\n').map(s=>s.trim()).filter(Boolean)}
}
function link(a,url){
    if(URL.canParse(url)&&new URL(url).protocol==='https:')a.href=url
    else a.removeAttribute('href')
    a.target='_blank'
    a.rel='noreferrer'
}
function render(){
    const edit=current&&draft()
    $('context').textContent=scene.context||'那年'
    $('when').textContent=scene.when
    $('scope').textContent=scene.scope||''
    $('zh').classList.toggle('active',lang==='zh')
    $('en').classList.toggle('active',lang==='en')
    const preview=$('preview')
    preview.replaceChildren()
    let last=''
    for(const item of scene.items){
        const selected=current?.item===item
        const group=item.from!=null||item.background?(lang==='zh'?'时代背景':'Historical context'):''
        if(group&&group!==last)add(preview,'div',group,'group')
        last=group
        const e=selected?edit:item
        const row=queue.find(r=>r.item===item)
        const el=add(preview,row?'button':'div','',selected?'event active':'event')
        if(row)el.onclick=()=>{if(!selected&&canLeave())select(row)}
        add(el,'span',item.date?e.date:e[lang][0])
        add(el,'b',e[lang].at(-2))
        add(el,'p',e[lang].at(-1))
    }
    if(edit){
        $('nz').textContent=edit.zh.at(-1).length+' 字'
        $('ne').textContent=edit.en.at(-1).length+' 字符'
        link($('link'),edit.source)
        $('links').replaceChildren()
        edit.references.forEach((url,i)=>link(add($('links'),'a',(i+1)+' ↗'),url))
    }
    $('save').disabled=$('reset').disabled=!dirty||saving
    $('done').disabled=!current||saving
    $('flag').disabled=!current||saving
    $('undo').hidden=!current||state(current)==='待审'
    $('done').textContent=dirty?'保存并通过 →':'通过并下一条 →'
    $('flag').textContent=dirty?'保存并待核':'待核'
}
function canLeave(){
    return !submitting&&!saving&&(!dirty||confirm('还有未保存的修改，确定放弃并切换吗？'))
}
function change(patch){
    if(!canLeave())return syncControls()
    Object.assign(settings,patch)
    refresh()
}
function step(delta){
    const row=queue[queue.indexOf(current)+delta]
    if(row&&canLeave())select(row)
}
async function finish(status){
    if(!current||saving||submitting)return
    const n=queue.indexOf(current),id=current.id,advance=status&&status!=='待审'
    const next=advance?queue[n+1]?.id:id
    const modified=dirty
    if(dirty){
        if(!$('form').reportValidity())return
        saving=true
        $('form').inert=true
        notify('正在保存…')
        try{
            await load({version:data.version,group:current.group,i:current.i,edit:draft()})
        }catch(error){
            notify(error.message,true)
            return
        }finally{saving=false;$('form').inert=false}
    }
    const saved=rows.find(r=>r.id===id)
    if(status)localStorage.setItem(saved.key,status)
    refresh(next,n)
    notify((modified?'已写入项目。':'')+(status?'已标为'+status+'。':'')+(advance&&!next?'已到本组末尾。':''))
}

$('form').oninput=()=>{dirty=true;notify('有未保存的修改');render()}
$('form').onsubmit=e=>{e.preventDefault();finish()}
$('reset').onclick=()=>select(current)
$('done').onclick=()=>finish('已审')
$('flag').onclick=()=>finish('待核')
$('undo').onclick=()=>finish('待审')
$('next').onclick=()=>step(1)
$('prev').onclick=()=>step(-1)
$('zh').onclick=()=>{lang='zh';render()}
$('en').onclick=()=>{lang='en';render()}
$('all').onclick=()=>change({byStar:false,filter:'',query:'',category:''})
$('bystar').onclick=()=>change({byStar:true,filter:''})
$('query').oninput=()=>change({query:$('query').value})
for(const id of ['category','filter'])$(id).onchange=()=>change({[id]:$(id).value})
$('today').onclick=()=>change({month:initial.month})
$('month').onchange=()=>{if($('month').value&&$('month').validity.valid)change({month:$('month').value})}
for(const [prefix,delta] of [['prev',-1],['next',1]]){
    $(prefix+'Year').onclick=()=>{
        const y=Number(settings.month.slice(0,4))+delta
        if(y>0&&y<10000)change({month:String(y).padStart(4,'0')+settings.month.slice(4)})
    }
    $(prefix+'Star').onclick=()=>{
        const i=data.stars.findIndex(s=>s.id===settings.star)
        change({star:data.stars[i+delta].id})
    }
}
$('star').onfocus=()=>$('star').select()
$('star').onchange=()=>{
    const q=$('star').value.trim().toLowerCase()
    const star=data.stars.find(s=>[s.id,...s.names,starLabel(s)].some(t=>t.toLowerCase()===q))
    if(star)change({star:star.id})
    else{syncControls();notify('请从列表中选择恒星，或输入完整星名、编号。',true)}
}
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=true}}
document.onkeydown=e=>{
    if(e.isComposing||$('ideas').open)return
    if(!direct&&(e.ctrlKey||e.metaKey)&&['Enter','s'].includes(e.key)){
        e.preventDefault()
        if(!$('ideaForm').hidden)sendIdea()
        return
    }
    if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();finish('已审')}
    if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();if(dirty)finish()}
    if(!e.target.matches('input,textarea,select')&&['ArrowLeft','ArrowRight'].includes(e.key))step(e.key==='ArrowLeft'?-1:1)
}
// Suggestions and replies are private project files. Unsent text stays in this browser.
let direct=localStorage.getItem('review.mode')==='edit',thread,ideaKey,submitting=false
const ideaFields=['eventIdea','backgroundIdea','feedback']
const latest=s=>s.messages.at(-1)
const stage=s=>({idea:'待扩写',draft:'待看稿',accepted:'已认可'})[latest(s).kind]
function ideaTarget(){
    const target={}
    if(settings.byStar)Object.assign(target,{star:settings.star,month:settings.month})
    if(current&&(!settings.byStar||!$('whole').checked))Object.assign(target,{group:current.group,i:current.i,original:current.item})
    return target
}
function targetKey(t){
    return JSON.stringify([t.group,t.star,t.month,t.original?.date,t.original?.zh.at(-2)])
}
function topic(t){
    const record=t.original
    const when=t.year!=null?year(t.year):record?.date||
        (record?.from!=null?year(record.from)+'–'+year(record.to):'日期未定')
    return [t.name,when,record?.zh.at(-2)].filter(Boolean).join(' · ')
}
function switchPanel(edit){
    if(!edit&&dirty){notify('请先保存或撤销对原文的修改。',true);return}
    direct=edit
    localStorage.setItem('review.mode',edit?'edit':'suggest')
    $('editMode').classList.toggle('active',edit)
    $('suggestMode').classList.toggle('active',!edit)
    $('directPanel').hidden=!edit
    $('suggestPanel').hidden=edit
    document.querySelector('.editor').scrollTop=0
}
function showMessages(){
    const box=$('messages')
    box.replaceChildren()
    $('ideaCount').textContent=data.suggestions.length||''
    $('ideaTitle').textContent=thread?stage(thread):'想让读者看到什么？'
    $('decision').hidden=!thread||latest(thread).kind!=='draft'
    $('submitIdea').textContent=thread?'追加建议':'保存建议'
    $('feedback').placeholder=thread?'这一版哪里不合适？想怎么改？':'哪些想保留？哪些想换掉？也可以贴参考链接。'
    let round=0
    const messages=thread?.messages??[]
    messages.forEach((msg,i)=>{
        const details=add(box,'details','',msg.kind)
        if(msg.kind==='draft')round++
        const title=msg.kind==='draft'?'第 '+round+' 版扩写稿':msg.kind==='idea'?'我的建议':'已认可第 '+round+' 版'
        add(details,'summary',title+' · '+new Date(msg.date).toLocaleString('zh-CN',{dateStyle:'short',timeStyle:'short'}))
        details.open=i===messages.length-1&&msg.kind!=='accepted'
        if(msg.kind==='draft'){
            const p=add(details,'p')
            for(const part of msg.text.split(/(https:\/\/[^\s<>]+)/g)){
                if(part.startsWith('https://'))link(add(p,'a',part),part)
                else p.append(part)
            }
        }
        for(const [key,label] of [['event','事件'],['background','时代背景'],['feedback','意见']])
            if(msg[key])add(details,'p',label+' · '+msg[key])
    })
}
function showIdeas(requested){
    $('wholeLabel').hidden=!settings.byStar||!current
    const t=requested?.target??ideaTarget()
    ideaKey='review.draft.'+targetKey(t)
    const saved=JSON.parse(localStorage.getItem(ideaKey)||'{}')
    for(const id of ideaFields)$(id).value=saved[id]||''
    $('draftState').textContent=Object.keys(saved).length?'草稿已保存在本机':'任选一栏，写几个关键词就行。'
    $('ideaNotice').textContent=''
    const subject=$('subject')
    subject.replaceChildren()
    const info=settings.byStar?[name(stars.get(settings.star)),settings.month+' 观测',scene.when]:[current?.label]
    add(subject,'small',info.join(' · '))
    thread=requested??data.suggestions.find(s=>targetKey(s.target)===targetKey(t))
    const changed=thread?.target.original&&JSON.stringify(current?.item)!==JSON.stringify(thread.target.original)
    add(subject,'b',changed?topic(thread.target)+' · 原条目已变化':t.group!=null?current.item.zh.at(-2):t.star?'为这个时段补充内容':'请先选择条目')
    $('ideaForm').hidden=t.group==null&&!t.star
    showMessages()
}
function rememberIdea(){
    const values=Object.fromEntries(ideaFields.map(id=>[id,$(id).value]))
    const hasText=Object.values(values).some(s=>s.trim())
    if(hasText)localStorage.setItem(ideaKey,JSON.stringify(values))
    else localStorage.removeItem(ideaKey)
    $('draftState').textContent=hasText?'草稿已保存在本机':'任选一栏，写几个关键词就行。'
}
function ideaNotice(text,error=false){
    $('ideaNotice').textContent=text
    $('ideaNotice').className=error?'error':''
}
async function sendIdea(accept=false){
    if(submitting||saving||!ideaKey)return
    const [event,background,feedback]=ideaFields.map(id=>$(id).value.trim())
    if(!accept&&!event&&!background&&!feedback)return ideaNotice('请至少写一条建议。',true)
    const request={version:data.version,target:ideaTarget(),id:thread?.id,revision:thread?.messages.length,
        event,background,feedback,accept}
    submitting=true
    $('whole').disabled=$('ideaForm').inert=true
    try{
        const response=await fetch('/suggestions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)})
        const result=await response.json()
        if(!response.ok)throw Error(result.error)
        data.suggestions=result.list
        if(!accept)localStorage.removeItem(ideaKey)
        showIdeas(result.list.find(s=>s.id===result.id))
        ideaNotice(accept?'已记录认可，正式年表保持原样。':'建议已保存。回到聊天说「扩写我的建议」即可。')
    }catch(error){ideaNotice(error.message,true)}
    finally{submitting=false;$('whole').disabled=$('ideaForm').inert=false}
}
async function refreshIdeas(inbox=false){
    if(submitting||saving)return
    try{
        const response=await fetch('/suggestions')
        const result=await response.json()
        if(!response.ok)throw Error(result.error)
        if(submitting||saving)return
        data.suggestions=result
        showIdeas(result.find(s=>s.id===thread?.id))
        if(!inbox){ideaNotice('已刷新建议。');return}
        const list=$('threads')
        list.replaceChildren()
        if(!result.length)add(list,'p','还没有建议。选一颗星，在「提建议」里写下你的想法。')
        for(const s of result.sort((a,b)=>latest(b).date.localeCompare(latest(a).date))){
            const btn=add(list,'button')
            const top=add(btn,'div','','row')
            add(top,'span',topic(s.target))
            add(top,'span',stage(s))
            const first=s.messages[0]
            add(btn,'p',(first.event||first.background||first.feedback).slice(0,90))
            btn.onclick=()=>{
                if(!canLeave())return
                $('ideas').close()
                const {star,month,group,i}=s.target
                Object.assign(settings,{byStar:!!star,star:star||settings.star,month:month||settings.month,query:'',category:'',filter:''})
                $('whole').checked=group===undefined
                const sameGroup=rows.filter(r=>r.group===group)
                const original=s.target.original
                const match=sameGroup.find(r=>r.item.date===original?.date&&r.item.zh.at(-2)===original?.zh.at(-2))
                const sameMonth=original?.date&&sameGroup.find(r=>r.item.date?.slice(0,7)===original.date.slice(0,7))
                refresh((match||sameMonth||sameGroup[i]||sameGroup[0])?.id)
                switchPanel(false)
                showIdeas(s)
                if(matchMedia('(max-width:1000px)').matches)$('modes').scrollIntoView()
            }
        }
        $('ideas').showModal()
    }catch(error){notify(error.message,true)}
}
$('whole').onchange=()=>showIdeas()
$('suggestMode').onclick=()=>switchPanel(false)
$('editMode').onclick=()=>switchPanel(true)
$('ideaForm').oninput=rememberIdea
$('ideaForm').onsubmit=e=>{e.preventDefault();sendIdea()}
$('accept').onclick=()=>sendIdea(true)
$('reloadIdeas').onclick=()=>refreshIdeas()
$('inbox').onclick=()=>refreshIdeas(true)
$('closeIdeas').onclick=()=>$('ideas').close()

try{
    await load()
    switchPanel(direct)
    if(!stars.has(settings.star))settings.star=initial.star
    for(const star of data.stars)add($('stars'),'option').value=starLabel(star)
    refresh(settings.id)
}catch(error){notify(error.message,true)}
