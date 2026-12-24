import type {language} from './i18n.js'

const events={chatStep:'skyChatReply',saveCustomAi:'customAiSaved',customAiRequest:'customAiReply'}
export type PhoneAiBridge={
    supportsChat?():boolean
    customAiStatus?():string
    setReading?(active:boolean):void
}&Partial<Record<keyof typeof events,(id:number,body:string)=>void>>
type Status={enabled:boolean,url:string,model:string,error?:string}
type Response={status:number,error?:string,reply?:unknown}
let sequence=Math.floor(Math.random()*1e9)

// Calls from an earlier page may complete after a reload. Match both event and ID.
export function phoneCall<T>(method:keyof typeof events,body:unknown):Promise<T>{
    const id=++sequence,event=events[method]
    return new Promise((resolve,reject)=>{
        const timer=setTimeout(failed,method==='saveCustomAi'?15000:115000)
        function clean(){
            clearTimeout(timer)
            window.removeEventListener(event,receive)
        }
        function failed(){clean();reject(Error('network'))}
        function receive(e:Event){
            const reply=(e as CustomEvent).detail
            if(reply?.id!==id)return
            clean()
            resolve(reply)
        }
        window.addEventListener(event,receive)
        try{window.FieldSky![method]!(id,JSON.stringify(body))}
        catch{failed()}
    })
}

export async function customRequest(body:unknown){
    const {status,reply,error}=await phoneCall<Response>('customAiRequest',body)
    if(error||status!==200)throw Error(error||String(status))
    return reply
}

export function customSettings(msg:ReturnType<typeof language>['messages'],allow=false,clear?:()=>void,busy:()=>boolean=()=>false){
    const bridge=window.FieldSky
    const withAi=!!clear&&!!bridge?.customAiStatus
    const menu=document.getElementById('developer-menu')!
    const showAi=document.getElementById('developer-ai')!
    const sections=Array.from(menu.querySelectorAll<HTMLButtonElement>('button[aria-controls]'))
        .filter(button=>button!==showAi)
        .map(button=>({button,panel:document.getElementById(button.getAttribute('aria-controls')!)!}))
    const hasSections=()=>sections.some(({button})=>!button.hidden)
    allow=allow&&withAi
    const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById('custom-ai-'+id) as T
    const page=el('editor'),form=el<HTMLFormElement>('form')
    const sky=document.querySelector('main')!,chat=document.querySelector<HTMLDialogElement>('#chat-editor')!
    const url=el<HTMLInputElement>('url'),model=el<HTMLInputElement>('model'),key=el<HTMLInputElement>('key')
    const save=el<HTMLButtonElement>('save'),reset=el<HTMLButtonElement>('reset'),close=el<HTMLButtonElement>('close')
    const error=el('error'),status=el<HTMLButtonElement>('status'),notice=el('notice')
    let confirming=false,saving=false,hideTimer=0,fromChat=false
    function read():Status{
        try{
            const data=JSON.parse(bridge!.customAiStatus!())
            if(typeof data.enabled==='boolean'&&typeof data.model==='string'&&typeof data.url==='string')return data
        }catch{/* A failed status check cannot authorize the default service. */}
        return {enabled:true,url:'',model:'',error:'storage'}
    }
    let saved:Status=withAi?read():{enabled:false,url:'',model:''}
    model.placeholder=msg.customModelHint
    close.setAttribute('aria-label',msg.back)
    function badge(){
        status.hidden=!saved.enabled
        status.textContent=msg.customAi+(saved.model?' · '+saved.model:'')
    }
    function notify(text:string){
        notice.textContent=text
        notice.hidden=false
        clearTimeout(hideTimer)
        hideTimer=window.setTimeout(()=>notice.hidden=true,2600)
    }
    function edit(){
        confirming=false
        reset.textContent=msg.customReset
        key.placeholder=saved.enabled&&url.value.trim()===saved.url&&!saved.error?msg.customReuse:msg.customKey
        error.textContent=''
    }
    function navigate(target:HTMLElement){
        menu.hidden=target!==menu
        for(const {panel} of sections)panel.hidden=target!==panel
        form.hidden=target!==form
        key.value=''
        url.value=saved.url
        model.value=saved.model
        if(target===form){
            for(const input of [url,model,key])input.disabled=!allow
            save.hidden=!allow
            reset.hidden=!saved.enabled
            edit()
            if(saved.error)error.textContent=msg.customStorage
            else if(!allow)error.textContent=msg.customDisabled
        }
        menu.parentElement!.scrollTop=0
        close.focus({preventScroll:true})
    }
    for(const {button,panel} of sections)button.onclick=()=>navigate(panel)
    showAi.onclick=()=>navigate(form)
    function open(){
        if(busy()){notify(msg.customWait);return}
        showAi.hidden=!allow&&!saved.enabled
        if(saving||!page.hidden||showAi.hidden&&!hasSections())return
        fromChat=chat.open
        if(fromChat)chat.close()
        sky.inert=true
        page.hidden=false
        navigate(fromChat?form:menu)
        bridge?.setReading?.(true)
    }
    function leave(){
        key.value=''
        page.hidden=true
        for(const {panel} of sections)panel.hidden=true
        form.hidden=true
        sky.inert=false
        // Tours and full-page star details also own Android's Back button.
        bridge?.setReading?.(!!sky.querySelector('#tour:not([hidden]),#object-details[data-level="2"]:not([hidden])'))
        if(fromChat){
            chat.showModal()
            if(!status.hidden)status.focus({preventScroll:true})
        }
    }
    function back(event:Event){
        if(page.hidden)return
        event.stopImmediatePropagation()
        event.preventDefault()
        if(saving)return
        if(!fromChat&&menu.hidden)navigate(menu)
        else leave()
    }
    function report(code:string){
        const [input,message]=code==='url'?[url,msg.customInvalidUrl]:code==='model'?[model,msg.customInvalidModel]:
            code==='key'?[key,msg.customInvalidKey]:[null,msg.customStorage]
        error.textContent=message
        input?.focus()
        error.scrollIntoView({block:'nearest'})
    }
    async function persist(remove:boolean){
        if(page.hidden||form.hidden||saving||busy()||!allow&&!remove)return
        const address=url.value.trim(),name=model.value.trim(),token=key.value.trim()
        if(!remove){
            let parsed:URL
            try{parsed=new URL(address)}catch{return report('url')}
            if(parsed.protocol!=='https:'||!/^https:\/\/[^/]/i.test(address)||/[\s?#\\]/.test(address)||
                parsed.username||parsed.password||parsed.port==='0')return report('url')
            if(!name)return report('model')
            if(token?!/^[!-~]+$/.test(token):!saved.enabled||saved.error||address!==saved.url)return report('key')
        }
        saving=save.disabled=reset.disabled=close.disabled=true
        key.value=''
        error.textContent=''
        try{
            const info=await phoneCall<Status>('saveCustomAi',remove?{reset:true}:{url:address,model:name,key:token})
            if(info.error||info.enabled===remove||typeof info.enabled!=='boolean')return report(info.error||'storage')
            saved=info
            badge()
            clear?.()
            leave()
            notify(remove?msg.customRestored:msg.customSaved)
        }catch{
            saved=read()
            badge()
            clear?.()
            report('storage')
        }finally{saving=save.disabled=reset.disabled=close.disabled=false}
    }
    form.oninput=edit
    form.onsubmit=event=>{event.preventDefault();void persist(false)}
    reset.onclick=()=>{
        if(confirming){void persist(true);return}
        confirming=true
        reset.textContent=msg.customConfirm
        error.textContent=msg.customRemove
        reset.scrollIntoView({block:'nearest'})
    }
    close.onclick=back
    window.addEventListener('fieldSkyDetailsBack',back,true)
    window.addEventListener('keydown',event=>{
        if(page.hidden)return
        if(event.key==='Escape')back(event)
        else if(event.key==='ArrowLeft'||event.key==='ArrowRight')event.stopPropagation()
    },true)
    status.onclick=open
    badge()
    return {
        get enabled(){return saved.enabled},
        get available(){return allow||saved.enabled||hasSections()},
        open
    }
}
