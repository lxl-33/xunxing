// Real sky UI, simulated Android bridge. All HTTP traffic is intercepted.
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {chromium}=require('playwright-core')

async function test(){
    const browser=await chromium.launch({channel:'chrome'})
    try{
        const page=await browser.newPage({viewport:{width:360,height:740},hasTouch:true})
        page.setDefaultTimeout(12000)
        const errors=[]
        page.on('pageerror',error=>errors.push(error.message))
        const key='mock-private-key-1234567890',url='https://model.example.org/v1',model='my-sky-model'
        let config=readFileSync('web/assets/fieldsky.config.toml','utf8')
            .replace('version = 2','version = 2\nobserver = {lat=30,lon=0}')
        await page.route('**/*',route=>{
            const {origin,pathname}=new URL(route.request().url())
            if(origin!=='http://localhost')return route.abort()
            return route.fulfill(pathname==='/fieldsky.config.toml'?{body:config}:{path:'web/assets'+pathname})
        })
        await page.addInitScript(key=>{
            const mock=window.mock={gateway:[],custom:[],writes:0,leaked:false}
            const emit=(name,detail)=>queueMicrotask(()=>window.dispatchEvent(new CustomEvent(name,{detail})))
            // Only the same non-secret metadata Android exposes survives a reload.
            const status=()=>JSON.parse(sessionStorage.getItem('mock-status'))??{enabled:false,url:'',model:''}
            window.FieldSky={
                configure(){},readState(){return ''},follow(){},setObserver(){},languages(){return 'zh-CN'},
                writeConfig(toml){mock.writes++;mock.leaked||=toml.includes(key)},
                supportsChat(){return true},
                customAiStatus(){return JSON.stringify(status())},
                saveCustomAi(id,json){
                    const data=JSON.parse(json)
                    const error=data.reset?null:!data.url?.startsWith('https://')?'url':
                        !data.model?.trim()?'model':data.key!==key?'key':mock.saveError
                    if(error)return emit('customAiSaved',{id,error})
                    if(data.reset)sessionStorage.removeItem('mock-status')
                    else sessionStorage.setItem('mock-status',JSON.stringify({enabled:true,url:data.url,model:data.model}))
                    emit('customAiSaved',{id,...status()})
                },
                chatStep(id,json){
                    mock.gateway.push(JSON.parse(json))
                    emit('skyChatReply',{id,status:200,step:{text:'默认回复'}})
                },
                customAiRequest(id,json){
                    const body=JSON.parse(json)
                    mock.custom.push(body)
                    if(mock.failure)return emit('customAiReply',{id,status:mock.failure})
                    const done=body.messages.at(-1).role==='tool'
                    const message=done?{role:'assistant',content:'自定义回复'}:
                        {role:'assistant',content:null,tool_calls:[{id:'c1',type:'function',
                            function:{name:'sky_search',arguments:'{"query":"天狼星"}'}}]}
                    emit('customAiReply',{id,status:200,reply:{choices:[{finish_reason:done?'stop':'tool_calls',message}]}})
                }
            }
        },key)
        const editor=page.locator('#custom-ai-editor'),chat=page.locator('#chat-editor')
        const secret=page.locator('#custom-ai-key'),log=page.locator('#chat-log article')
        const ready=()=>page.waitForFunction(()=>typeof window.fieldSkyTool==='function')
        const taps=(clickCount,x=180)=>page.mouse.click(x,80,{clickCount})
        async function ordinaryChat(){
            await taps(2)
            await chat.waitFor()
            assert.equal(await editor.isVisible(),false)
        }
        async function settings(){
            await taps(7)
            await editor.waitFor()
            assert.equal(await chat.isVisible(),false)
            assert.equal(await secret.inputValue(),'')
        }
        async function ask(prompt){
            const count=await log.count()
            await page.fill('#chat-input',prompt)
            await page.press('#chat-input','Enter')
            await page.waitForFunction(n=>document.querySelectorAll('#chat-log article').length>n&&
                !document.querySelector('#chat-form button').disabled,count)
            return log.last().locator('.answer').innerText()
        }
        async function noSettings(){
            await page.waitForTimeout(450) // Let the multi-tap window expire.
            assert.equal(await editor.isVisible(),false)
            if(await chat.isVisible())await page.click('#chat-close')
        }
        await page.goto('http://localhost/index.html')
        await ready()
        await taps(6)
        await noSettings()
        await taps(1)
        await noSettings()
        await taps(4,100)
        await taps(3,250)
        await noSettings()
        await ordinaryChat()
        assert.equal(await ask('原先的提问'),'默认回复')
        assert.equal(await page.evaluate(()=>mock.custom.length),0)
        await page.click('#chat-close')

        await settings()
        assert.equal(await secret.getAttribute('type'),'password')
        async function save(address,name,token){
            await page.fill('#custom-ai-url',address)
            await page.fill('#custom-ai-model',name)
            await secret.fill(token)
            const button=page.locator('#custom-ai-save')
            if(await button.isEnabled())await button.click()
        }
        for(const args of [['http://example.org/v1',model,key],[url,'',key],[url,model,'']]){
            await save(...args)
            assert.ok(await editor.isVisible())
            assert.equal(await page.evaluate(()=>JSON.parse(FieldSky.customAiStatus()).enabled),false)
        }
        await page.evaluate(()=>mock.saveError='storage')
        await save(url,model,key)
        assert.ok(await editor.isVisible())
        await page.evaluate(()=>mock.saveError=null)
        await save(url,model,key)
        await editor.waitFor({state:'hidden'})
        assert.equal(await secret.inputValue(),'')
        await ordinaryChat()
        assert.equal(await log.count(),0)
        assert.ok((await page.innerText('#custom-ai-status')).includes(model))
        assert.equal(await ask('查一下天狼星'),'自定义回复')
        const requests=await page.evaluate(()=>mock.custom)
        assert.equal(requests.length,2)
        assert.ok(requests[0].tools.some(tool=>tool.function.name==='sky_search'))
        assert.equal(requests[1].messages.at(-1).tool_call_id,'c1')
        assert.match(requests[1].messages.at(-1).content,/HIP 32349/)
        assert.doesNotMatch(JSON.stringify(requests),/原先的提问|默认回复|mock-private-key/)
        assert.ok(requests.every(body=>!('model' in body)&&!('key' in body)))
        assert.equal(await page.evaluate(()=>mock.gateway.length),1)
        await page.evaluate(()=>{mock.writes=0;window.fieldSkyTool('sky_night',{on:true})})
        await page.waitForFunction(()=>mock.writes>0)
        assert.equal(await page.evaluate(key=>mock.leaked||JSON.stringify([localStorage,sessionStorage]).includes(key),key),false)

        await page.reload()
        await ready()
        await ordinaryChat()
        assert.ok((await page.innerText('#custom-ai-status')).includes(model))
        assert.equal(await log.count(),0)
        assert.equal(await ask('重新打开后的问题'),'自定义回复')
        await page.evaluate(()=>mock.failure=401)
        assert.doesNotMatch(await ask('测试鉴权失败'),/默认回复|自定义回复/)
        assert.equal(await page.evaluate(()=>mock.custom.length),3)
        assert.equal(await page.evaluate(()=>mock.gateway.length),0)
        await page.click('#chat-close')
        await settings()
        assert.equal(await page.inputValue('#custom-ai-url'),url)
        assert.equal(await page.inputValue('#custom-ai-model'),model)
        await page.click('#custom-ai-close')
        await settings()
        await page.click('#custom-ai-reset')
        assert.ok(await editor.isVisible())
        assert.ok(await page.evaluate(()=>JSON.parse(FieldSky.customAiStatus()).enabled))
        await page.click('#custom-ai-reset')
        await editor.waitFor({state:'hidden'})
        await ordinaryChat()
        assert.equal(await log.count(),0)
        assert.equal(await ask('重置后的问题'),'默认回复')
        assert.equal(await page.evaluate(()=>mock.gateway[0].history),undefined)
        assert.equal(await page.evaluate(()=>mock.custom.length),3)

        config=config.replace(/^allowCustom\s*=.*$/m,'').replace('[features.aiChat]','[features.aiChat]\nallowCustom = false')
        await page.reload()
        await ready()
        await taps(7)
        await noSettings()
        await ordinaryChat()
        assert.equal(await ask('禁用自定义后'),'默认回复')
        assert.equal(await page.evaluate(()=>mock.custom.length),0)
        assert.deepEqual(errors,[])
        console.log('Custom AI gestures, validation, tool calls, route isolation, reload, reset and disabled mode passed')
    }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
