const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const fs=require('node:fs')
const {conversation}=require('./sky-model.cjs')

async function test(){
    const prompts=JSON.parse(fs.readFileSync('web/assets/chat-prompts.json','utf8'))
    const opening=prompts.zh.dongpo
    assert.equal(opening,'东坡，今夜的月亮像哪一夜？')
    const browser=await chromium.launch({channel:'chrome'})
    try{
        const config=fs.readFileSync('web/assets/fieldsky.config.toml','utf8')
            .replace('version = 2','version = 2\nobserver = {lat=30,lon=0}')
        const custom=config
            .replace('mist = "fomalhaut"','mist = "dongpo"').replace('prince = "fomalhaut"','prince = "fox"')
        for(const mode of ['default','default-en','legacy','english','disabled','unsupported']){
            const page=await browser.newPage({viewport:{width:mode==='english'?320:360,height:740},hasTouch:mode==='english',timezoneId:'Asia/Shanghai'})
            page.setDefaultTimeout(10000)
            const errors=[]
            page.on('pageerror',error=>errors.push(error.message))
            let navigation
            await page.exposeFunction('navigateStep',async body=>{
                if(body.prompt)navigation=conversation(body.prompt,{request:assert.fail},body.history,body.persona)
                const step=await navigation.next(body.result)
                return step.done?{text:step.value}:{...step.value,cursor:'navigate'}
            })
            await page.addInitScript(mode=>{
                window.calls=[]
                window.FieldSky={
                    configure(){},readState(){return ''},writeConfig(){},follow(){},setObserver(){},languages(){return mode==='english'||mode==='default-en'?'en-US':'zh-CN'},
                    supportsChat(){return mode!=='unsupported'},
                    async chatStep(id,json){
                        const body=JSON.parse(json)
                        window.calls.push(body)
                        if(window.failure){
                            queueMicrotask(()=>window.dispatchEvent(new CustomEvent('skyChatReply',{detail:{id,...window.failure}})))
                            return
                        }
                        const markdown='## 冬夜的天狼星\n\n**天狼星** 位于大犬座，是夜空中最亮的恒星。\n\n- 视星等约 **−1.46**\n- 距离约 *8.6 光年*\n\n> 顺着猎户座腰带的三星向东南延伸。'
                        const response=window.echoPrompt?{status:200,step:{text:body.prompt}}:body.prompt==='怎么找到天狼星？'?{status:200,step:{text:markdown}}:
                            body.prompt==='long'?{status:200,step:{text:markdown+'\n\n'+('1. 观测位置 `HIP 32349`\n').repeat(30)+'\n|名称|星等|\n|---|---|\n|天狼星|−1.46|\n\n![图](https://invalid.example/test)<img src=x>'}}:
                            body.prompt==='offline'?{status:0}:body.prompt==='setup'?{status:503}:
                            body.prompt==='小犬座在哪里？'||body.cursor==='navigate'?{status:200,step:await window.navigateStep(body)}:
                            body.prompt==='只告诉我天狼星的方位，不要转动星图'?{status:200,step:{name:'sky_search',args:{query:'天狼星'},cursor:'find'}}:
                            body.cursor==='find'?{status:200,step:{name:'sky_position',args:{id:body.result.matches[0].id},cursor:'position'}}:
                            body.cursor==='position'?{status:200,step:{text:body.result.zh+' 高度 '+body.result.altitude+'°'}}:
                            {status:200,step:body.prompt?{name:'sky_search',args:{query:body.prompt},cursor:'1'}:
                            body.cursor==='1'?{name:'sky_center',args:{id:body.result.matches[0].id},cursor:'2'}:
                            {text:'<b>'+body.result.state.selected+'</b>'}}
                        queueMicrotask(()=>window.dispatchEvent(new CustomEvent('skyChatReply',{detail:{id,...response}})))
                    }
                }
            },mode)
            await page.route('**/*',route=>{
                const url=new URL(route.request().url())
                if(url.origin!=='http://localhost')return route.abort()
                if(url.pathname==='/fieldsky.config.toml'){
                    const body=mode==='legacy'?custom
                        .replace(/^aiChat = .*$/m,'').replace(/\[features.aiChat\][^[]+/,'').replace(/\[layout.icons.aiChat\][^[]+/,''):
                        mode==='english'?custom:
                        mode==='disabled'?config.replace('[features.aiChat]\nenabled = true','[features.aiChat]\nenabled = false'):config
                    return route.fulfill({body})
                }
                return route.fulfill({path:'web/assets'+url.pathname})
            })
            await page.goto('http://localhost/index.html')
            await page.waitForFunction(()=>typeof window.fieldSkyTool==='function')

            if(mode.startsWith('default')){
                const en=mode==='default-en'
                const list=prompts[en?'en':'zh']
                assert.equal(await page.textContent('#ai-chat'),en?'Fomalhaut':'北落师门')
                await page.evaluate(()=>{window.echoPrompt=true;document.querySelector('#ai-chat').click()})
                await page.setViewportSize({width:320,height:740})
                const hint=()=>page.locator('#chat-hint').evaluate(node=>{
                    const input=document.querySelector('#chat-input')
                    const box=input.getBoundingClientRect()
                    const range=document.createRange()
                    range.selectNodeContents(node)
                    const text=range.getBoundingClientRect()
                    if(!text.height||text.left<box.left||text.right>box.right||text.top<box.top||text.bottom>box.bottom||
                        getComputedStyle(node).visibility!=='visible'||node.textContent!==input.placeholder)
                        throw Error('Clipped or hidden suggestion: '+input.placeholder)
                    return node.textContent
                })
                const answer=()=>page.locator('#chat-log article:last-child .answer').innerText()
                const at=localTime=>page.evaluate(localTime=>window.fieldSkyTool('sky_time',{localTime}),localTime)
                const state=()=>page.evaluate(()=>window.fieldSkyTool('sky_state',{}).state)
                const send=async()=>{
                    const start=await page.evaluate(()=>window.calls.length)
                    await page.evaluate(()=>document.querySelector('#chat-form').requestSubmit())
                    await page.waitForFunction(()=>!document.querySelector('#chat-form button').disabled)
                    return page.evaluate(i=>window.calls[i]?.prompt,start)
                }
                await page.evaluate(()=>window.fieldSkyTool('sky_speed',{rate:0}))
                await at('2026-01-01T00:01') // Still December 2025 in UTC.
                const before=await state()
                assert.equal(await hint(),list.chat)
                assert.equal(await send(),undefined)
                const reply=await answer()
                assert.match(reply,en?/25 light-years.*2001.*Genesis.*solar wind.*25 years/:/25 光年.*2001 年.*创世纪号.*太阳风.*25 年/)
                assert.deepEqual(await state(),before)
                for(const question of list.chatQuestions){
                    assert.equal(await hint(),question)
                    assert.equal(await send(),question)
                    assert.equal(await page.evaluate(()=>window.calls.at(-1).persona),undefined)
                }
                assert.deepEqual(await page.evaluate(()=>window.calls[0].history),[{question:list.chat,answer:reply}])
                assert.equal(await hint(),list.chat)
                await at('2025-12-31T23:59')
                assert.equal(await send(),undefined)
                assert.match(await answer(),en?/2025.*2000[\s\S]*crew members/:/2025 年.*2000 年.*国际空间站/)
                await page.click('#chat-reset')
                assert.equal(await hint(),list.chat)
                await at('2024-12-31T23:59') // No event in the timeline for 1999. Defer to AI.
                assert.equal(await send(),list.chat)
                assert.equal(await page.evaluate(()=>window.calls.at(-1).history),undefined)
                await at('2026-01-01T00:01')
                for(const [style,opening,first] of [['kitty',list.cat,list.questions[0]],['prince',list.chat,list.chatQuestions[0]]]){
                    await page.locator('#interface-style input[value="'+style+'"]').evaluate(node=>node.click())
                    assert.equal(await hint(),opening)
                    assert.equal(await send(),style==='kitty'?opening:undefined)
                    assert.equal(await hint(),first)
                    if(style==='kitty'){
                        await page.fill('#chat-input',list.chat)
                        assert.equal(await page.isVisible('#chat-hint'),false)
                        assert.equal(await send(),list.chat)
                        assert.equal(await page.evaluate(()=>window.calls.at(-1).persona),'cat')
                    }else assert.equal(await answer(),reply)
                }
            }else if(mode==='english'){
                const ai=page.locator('#slot-top > #ai-chat')
                assert.equal(await ai.textContent(),'Su Dongpo')
                assert.equal(await ai.isVisible(),false)
                assert.equal(await page.locator('#ai-chat.shortcut').count(),0)
                const state=()=>page.evaluate(()=>window.fieldSkyTool('sky_state',{}).state)
                // Sky gestures preserve the current playback speed. Start this check paused.
                await page.evaluate(()=>window.fieldSkyTool('sky_speed',{rate:0}))
                await page.mouse.click(160,80)
                const paused=await state()
                assert.equal(paused.rate,0)
                assert.equal(await page.isVisible('#chat-editor'),false)
                await page.waitForTimeout(350)
                assert.equal((await state()).time,paused.time)
                await page.mouse.dblclick(160,80)
                const editor=page.locator('#chat-editor[open]')
                await editor.waitFor()
                assert.equal(await page.evaluate(()=>document.activeElement.id),'chat-close')
                const dialog=await editor.boundingBox()
                assert.ok(dialog.y>=150&&dialog.y+dialog.height/2<740/2)
                const input=page.locator('#chat-input')
                const initialInput=await input.boundingBox()
                await page.locator('#chat-input').focus()
                await page.evaluate(()=>window.dispatchEvent(new CustomEvent('keyboardTop',{detail:420*devicePixelRatio})))
                const aboveKeyboard=await editor.boundingBox()
                assert.equal(aboveKeyboard.y,dialog.y)
                assert.equal((await input.boundingBox()).y,initialInput.y)
                assert.ok(aboveKeyboard.y+aboveKeyboard.height<=420-12)
                await page.setViewportSize({width:320,height:420})
                assert.equal((await editor.boundingBox()).y,dialog.y)
                assert.doesNotMatch(await editor.innerText(),/DeepSeek/)
                assert.equal(await input.getAttribute('aria-describedby'),null)
                await page.setViewportSize({width:320,height:740})
                await page.evaluate(()=>window.dispatchEvent(new CustomEvent('keyboardTop',{detail:0})))
                assert.equal((await editor.boundingBox()).y,dialog.y)
                assert.equal(await page.locator('#chat-title').innerText(),'Su Dongpo')
                assert.match(await page.locator('#chat-intro').innerText(),/East flows the river/)
                const text=await page.locator('#chat-title').boundingBox()
                const x=text.x+30,y=text.y+text.height/2
                const beforeDrag=await state()
                await page.mouse.move(x,y)
                await page.mouse.down()
                await page.mouse.move(x+56,y+30,{steps:4})
                await page.mouse.up()
                const afterDrag=await state()
                assert.notEqual(afterDrag.azimuth,beforeDrag.azimuth)
                assert.notEqual(afterDrag.altitude,beforeDrag.altitude)
                assert.equal(await page.isVisible('#chat-editor'),true)
                const session=await page.context().newCDPSession(page)
                const pinch=(type,...points)=>session.send('Input.dispatchTouchEvent',{
                    type,touchPoints:points.map((position,id)=>({x:position,y,id}))
                })
                await pinch('touchStart',x+20,x+60)
                await pinch('touchMove',x+5,x+85)
                await pinch('touchEnd')
                await page.waitForFunction(fov=>window.fieldSkyTool('sky_state',{}).state.fov<fov,afterDrag.fov)
                assert.equal(await page.evaluate(()=>window.calls.length),0)
                await input.fill('long')
                await input.press('Enter')
                await page.locator('#chat-log table').waitFor()
                const log=page.locator('#chat-log')
                const box=await log.boundingBox()
                const beforeScroll=await state()
                const swipe=async(from,to)=>{
                    const touch=(type,offset)=>session.send('Input.dispatchTouchEvent',{
                        type,touchPoints:offset===undefined?[]:[{x:box.x+box.width/2,y:box.y+offset}]
                    })
                    await touch('touchStart',from)
                    for(let i=1;i<=6;i++)await touch('touchMove',from+(to-from)*i/6)
                    await touch('touchEnd')
                }
                const atEnd=()=>log.evaluate(el=>el.scrollHeight-el.scrollTop-el.clientHeight<=1)
                assert.equal(await atEnd(),false)
                for(let i=0;i<12&&!await atEnd();i++)await swipe(box.height-20,20)
                assert.ok(await atEnd(),'A finger swipe should reach the end of the reply')
                await swipe(20,box.height-20)
                assert.equal(await atEnd(),false)
                const afterScroll=await state()
                assert.equal(afterScroll.azimuth,beforeScroll.azimuth)
                assert.equal(afterScroll.altitude,beforeScroll.altitude)
                await pinch('touchStart',x+20,x+60)
                await pinch('touchMove',x+5,x+85)
                await pinch('touchEnd')
                await page.waitForFunction(fov=>window.fieldSkyTool('sky_state',{}).state.fov<fov,afterScroll.fov)
                await page.click('#chat-reset')
                assert.equal(await log.evaluate(el=>getComputedStyle(el).touchAction),'none')
            }else if(mode==='legacy'){
                const ai=page.locator('#slot-top > #ai-chat')
                assert.equal(await ai.textContent(),'苏东坡')
                const fonts=await page.evaluate(async()=>{
                    const regular=await document.fonts.load('400 15px "Noto Sans SC"','苏东坡 12:34')
                    const title=await document.fonts.load('500 23px "Noto Serif SC"','大江东去')
                    return [...regular,...title].map(face=>[face.family,face.status])
                })
                assert.deepEqual(fonts,[['Noto Sans SC','loaded'],['Noto Serif SC','loaded']])
                assert.match(await ai.evaluate(node=>getComputedStyle(node).fontFamily),/Noto Sans SC/)
                const openAI=async()=>{
                    await page.click('#tools-menu summary')
                    await ai.click()
                    assert.equal(await page.locator('#tools-menu').evaluate(menu=>menu.open),false)
                }
                await openAI()
                assert.equal(await page.locator('#chat-title').innerText(),'苏东坡')
                assert.equal(await page.locator('#chat-intro p').innerText(),'大江东去，浪淘尽，\n千古风流人物。')
                assert.equal(await page.locator('#chat-intro small').count(),0)
                assert.equal(await page.locator('#chat-input').getAttribute('placeholder'),opening)
                assert.equal(await page.evaluate(()=>window.calls.length),0)
                if(process.env.CHAT_PREVIEW)await page.screenshot({path:'build/dongpo-intro.png'})
                await page.click('#chat-close')
                if(process.env.CHAT_PREVIEW)await page.screenshot({path:'build/dongpo-dock.png'})
                await openAI()
                assert.equal(await page.locator('#chat-intro').isVisible(),true)
                assert.doesNotMatch(await page.locator('#chat-editor').innerText(),/DeepSeek/)
                for(const [query,result] of [['offline','检查网络'],['setup','模型和密钥'],['天狼星','<b>HIP 32349</b>']]){
                    await page.fill('#chat-input',query)
                    await page.press('#chat-input','Enter')
                    await page.waitForFunction(text=>document.querySelector('#chat-log article:last-child .answer')?.textContent.includes(text),result)
                }
                assert.equal(await page.locator('#chat-log b').count(),0)
                assert.equal(await page.locator('#chat-intro').isVisible(),false)
                assert.equal(await page.evaluate(()=>window.calls.length),5)
                const submit=async text=>{
                    await page.fill('#chat-input',text)
                    await page.press('#chat-input','Enter')
                    await page.waitForFunction(()=>!document.querySelector('#chat-form button').disabled)
                }
                await page.evaluate(()=>window.dispatchEvent(new CustomEvent('keyboardTop',{detail:410})))
                assert.ok((await page.locator('#chat-form').boundingBox()).y+44<=410)
                await page.evaluate(()=>window.dispatchEvent(new CustomEvent('keyboardTop',{detail:0})))
                await page.click('#chat-close')
                assert.equal(await page.locator('#tools-menu #ai-chat').count(),1)
                await openAI()
                await submit('怎么找到天狼星？')
                const history=await page.evaluate(()=>window.calls.at(-1).history)
                assert.equal(history.length,1)
                assert.equal(history[0].question,'天狼星')
                assert.match(history[0].answer,/sky_center/)
                assert.match(history[0].answer,/HIP 32349/)
                assert.equal(await page.locator('#chat-log article h2').textContent(),'冬夜的天狼星')
                assert.equal(await page.locator('#chat-log li').count(),2)
                assert.equal(await page.locator('#chat-log strong').first().textContent(),'天狼星')
                assert.equal(await page.locator('#chat-log em').textContent(),'8.6 光年')
                const surfaces=await page.evaluate(()=>{
                    const root=document.documentElement,initial=root.dataset.ui
                    return ['mist','kitty','prince'].map(theme=>{
                        root.dataset.ui=theme
                        const style=selector=>getComputedStyle(document.querySelector(selector))
                        const panel=style('#chat-editor').backgroundColor
                        const text=['#chat-editor','#chat-log .question','#chat-log .answer','#chat-input','#chat-reset']
                        if(text.some(selector=>style(selector).textShadow!=='none'))throw Error('Text shadow in '+theme)
                        if(style('#chat-log .answer').color!==style('#chat-editor').color)throw Error('Wrong text color in '+theme)
                        root.dataset.ui=initial
                        return panel
                    })
                })
                assert.equal(new Set(surfaces).size,3)
                for(const selector of ['#chat-log .question','#chat-input']){
                    assert.equal(await page.locator(selector).first().evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)')
                }
                assert.ok(await page.locator('#chat-log').evaluate(log=>log.lastElementChild.getBoundingClientRect().top<=log.getBoundingClientRect().top+1))
                if(process.env.CHAT_PREVIEW)await page.screenshot({path:'build/chat-preview.png'})
                await submit('long')
                assert.equal(await page.locator('#chat-log code').count(),30)
                assert.equal(await page.locator('#chat-log td').count(),2)
                assert.equal(await page.locator('#chat-log img').count(),0)
                const log=await page.locator('#chat-log').boundingBox()
                const heading=await page.locator('#chat-log h2').last().boundingBox()
                assert.ok(heading.y>=log.y&&heading.y<log.y+log.height)
                await page.click('#chat-reset')
                assert.equal(await page.locator('#chat-log article').count(),0)
                assert.doesNotMatch(await page.locator('#chat-editor').innerText(),/DeepSeek/)
                assert.equal(await page.locator('#chat-intro').isVisible(),true)
                assert.equal(await page.locator('#chat-input').getAttribute('placeholder'),opening)
                await submit('怎么找到天狼星？')
                assert.equal(await page.evaluate(()=>window.calls.at(-1).history),undefined)
                await page.click('#chat-close')
                assert.match(await page.locator('#target-name').textContent(),/天狼星/)
                await openAI()
                await submit('北落师门')
                assert.match(await page.locator('#chat-log article:last-child .answer').textContent(),/HIP 113368/)
                await page.evaluate(()=>window.fieldSkyTool('sky_speed',{rate:0}))
                await submit('小犬座在哪里？')
                assert.match(await page.locator('#chat-log article:last-child .answer').textContent(),/小犬座就在画面中央/)
                assert.match(await page.locator('#target-name').textContent(),/小犬座/)
                const state=()=>page.evaluate(()=>window.fieldSkyTool('sky_state',{}).state)
                const centered=await state()
                const position=await page.evaluate(()=>window.fieldSkyTool('sky_position',{id:'CMi'}))
                assert.equal(centered.selected,'CMi')
                assert.equal(Math.round(centered.azimuth*100)/100%360,position.azimuth)
                assert.equal(Math.round(centered.altitude*100)/100,position.altitude)
                for(const [width,height] of [[360,740],[740,360]]){
                    await page.setViewportSize({width,height})
                    const dialog=await page.locator('#chat-editor').boundingBox()
                    assert.ok(dialog.y>=0&&dialog.y+dialog.height<=height-12)
                }
                await submit('只告诉我天狼星的方位，不要转动星图')
                assert.match(await page.locator('#chat-log article:last-child .answer').textContent(),/天狼星 高度 -?[\d.]+°/)
                assert.deepEqual(await state(),centered)
                assert.equal(await page.locator('#chat-log.show-target').count(),0)
                await page.evaluate(()=>window.echoPrompt=true)
                await page.click('#chat-reset')
                for(const value of ['', '   ']){
                    const hint=await page.getAttribute('#chat-input','placeholder')
                    await page.fill('#chat-input',value)
                    const start=await page.evaluate(()=>window.calls.length)
                    await page.click('#chat-form button:first-of-type')
                    await page.waitForFunction(()=>!document.querySelector('#chat-form button').disabled)
                    assert.equal(await page.evaluate(i=>window.calls[i]?.prompt,start),hint)
                    assert.notEqual(await page.getAttribute('#chat-input','placeholder'),hint)
                }
                assert.deepEqual(await page.evaluate(()=>window.calls.slice(-2).map(({prompt,persona})=>[prompt,persona])),
                    [[opening,'dongpo'],[prompts.zh.dongpoQuestions[0],'dongpo']])
                await page.evaluate(()=>window.echoPrompt=false)
            }else assert.equal(await page.locator('#ai-chat').isVisible(),false)
            if(mode==='legacy'||mode==='english'){
                const english=mode==='english'
                for(const [style,persona,name] of [['prince','fox',english?'Reynard':'列那狐'],['kitty','cat',english?'Dorami':'哆啦美'],['mist','dongpo',english?'Su Dongpo':'苏东坡']]){
                    await page.locator('#interface-style input[value="'+style+'"]').evaluate(node=>node.click())
                    assert.equal(await page.textContent('#ai-chat'),name)
                    assert.equal(await page.textContent('#chat-title'),name)
                    assert.ok((await page.getAttribute('#chat-input','aria-label')).includes(name))
                    if(style!=='kitty')assert.equal(await page.getAttribute('#chat-input','placeholder'),prompts[english?'en':'zh'][persona])
                    {
                        const image=await page.locator('#chat-title').evaluate(node=>getComputedStyle(node,'::before').backgroundImage)
                        assert.ok(image.includes(persona==='cat'?'dorami.png':persona+'.svg'))
                    }
                    await page.evaluate(()=>{
                        document.querySelector('#chat-input').value='怎么找到天狼星？'
                        document.querySelector('#chat-form').requestSubmit()
                    })
                    await page.waitForFunction(()=>!document.querySelector('#chat-form button').disabled)
                    assert.equal(await page.evaluate(()=>window.calls.at(-1).persona),persona)
                    if(style==='kitty')assert.ok(await page.evaluate(()=>window.calls.at(-1).history.length))
                }
                for(const [failure,zh,en] of [
                    [{status:429,error:'daily_limit',retryAfter:903},/北京时间次日零点/,/midnight Beijing time/],
                    [{status:429,error:'rate_limit',retryAfter:17},/频繁.*17秒/,/Too many requests.*17 seconds/],
                    [{status:429,error:'service_limit',retryAfter:61},/使用上限.*2分钟/,/usage limit.*2 minutes/],
                    [{status:429,error:'busy'},/正忙.*稍后/,/busy.*later/],
                    [{status:401,error:'clock_skew'},/自动设置日期和时间/,/automatic date and time/],
                    [{status:401,error:'unauthorized'},/设备验证失败/,/verify this device/],
                    [{status:0},/检查网络/,/internet connection/]
                ]){
                    await page.evaluate(failure=>{
                        window.failure=failure
                        document.querySelector('#chat-input').value='test'
                        document.querySelector('#chat-form').requestSubmit()
                    },failure)
                    await page.waitForFunction(()=>!document.querySelector('#chat-form button').disabled)
                    const answer=await page.locator('#chat-log article:last-child .answer').textContent()
                    assert.match(answer,english?en:zh)
                    assert.doesNotMatch(answer,/USB|电脑|computer/)
                }
            }
            assert.deepEqual(errors,[])
            await page.close()
        }
        console.log('Default Fomalhaut, localization, custom personas and Android chat migration, tool loop, errors and disabled states passed')
    }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
