const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const page=await browser.newPage({viewport:{width:360,height:800},locale:'zh-CN',hasTouch:true})
        page.setDefaultTimeout(5000)
        const errors=[]
        page.on('pageerror',e=>errors.push(e))
        let config=fs.readFileSync('web/assets/fieldsky.config.toml','utf8')
            .replace('version = 2','version = 2\nobserver = {lat=30,lon=0}')
        await page.route('**/*',route=>{
            const url=new URL(route.request().url())
            if(url.origin!=='http://localhost')return route.abort()
            if(url.pathname==='/fieldsky.config.toml')return route.fulfill({body:config})
            return route.fulfill({path:'web/assets'+(url.pathname==='/'?'/index.html':url.pathname)})
        })
        await page.goto('http://localhost/')
        const rate=async n=>page.waitForSelector('#speed[data-rate="'+n+'×"]',{state:'attached'})
        await rate(300)
        for(const button of ['#speed','#graphics-menu summary','#tools-menu summary']){
            await page.tap(button)
            await page.tap(button)
            assert.equal(await page.locator('#speed-editor[open],.corner[open]').count(),0)
        }
        await page.tap('#speed')
        await page.tap('#graphics-menu summary')
        assert.equal(await page.isVisible('#speed-editor'),false)
        assert.ok(await page.isVisible('#slot-bottom'))
        await page.tap('#speed')
        assert.equal(await page.isVisible('#slot-bottom'),false)
        assert.equal(await page.isVisible('#speed-editor .editor-head button'),false)
        await page.tap('[data-speed="300"]')
        await rate(300)
        await page.tap('#speed')
        assert.equal(await page.locator('#time-toggle').evaluate(node=>node.hidden),true)
        assert.equal(await page.innerText('#speed-title'),'观测时间')
        assert.equal(await page.isVisible('#speed-editor #date'),true)
        assert.deepEqual(await page.locator('[data-hours]').allTextContents(),['−1 小时','+1 小时'])
        assert.equal(await page.locator('[data-text="live"]:visible').count(),1)
        assert.equal(await page.locator('.time-scale [data-text="present"]').textContent(),'')
        const wheels=page.locator('.speed-wheel')
        const digits=()=>wheels.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-valuenow')).join(''))
        assert.equal(await digits(),'0300')
        assert.equal(await page.isVisible('#speed-wheels'),false)
        if(process.env.SPEED_PREVIEW)await page.screenshot({path:'build/time-compact.png'})
        await page.tap('#speed-custom')
        const session=await page.context().newCDPSession(page)
        const box=await wheels.nth(0).boundingBox()
        for(const [type,y] of [['touchStart',100],['touchMove',56],['touchEnd',0]])
            await session.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:box.x+15,y:box.y+y}]:[]})
        assert.equal(await digits(),'1300')
        await wheels.nth(1).hover()
        await page.mouse.wheel(0,-100)
        await page.waitForFunction(()=>document.querySelector('#speed-value').textContent==='1200×')
        await rate(300)
        assert.equal(await page.locator('#speed-presets [aria-pressed=true]').count(),0)
        if(process.env.SPEED_PREVIEW)await page.screenshot({path:'build/speed.png'})
        await page.click('#speed-apply')
        await rate(1200)
        await page.mouse.move(180,400)
        await page.mouse.down()
        await page.mouse.move(250,340,{steps:5})
        await rate(1200)
        await page.mouse.up()
        await page.mouse.wheel(0,-100)
        await rate(1200)
        await page.click('#speed')
        const simTime=()=>page.evaluate(()=>Date.parse(window.fieldSkyTool('sky_state',{}).state.time))
        const track=page.locator('#timeline')
        const ruler=await track.boundingBox()
        const x=ruler.x+ruler.width/2,y=ruler.y+ruler.height/2
        const touch=(type,...xs)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:xs.map(x=>({x,y}))})
        await touch('touchStart',x)
        const held=await simTime()
        await page.waitForTimeout(100)
        assert.equal(await simTime(),held)
        await touch('touchMove',x-(ruler.width-16)/4)
        const preview=await simTime()
        assert.ok(Math.abs(preview-held-30*60000)<1000,'quarter-track touch should advance 30 minutes')
        await page.waitForTimeout(100)
        assert.equal(await simTime(),preview)
        await touch('touchEnd')
        await rate(0)
        await page.waitForTimeout(100)
        assert.equal(await simTime(),preview)
        await page.click('#speed-pause')
        await rate(0)
        await page.click('#speed')
        assert.equal(await digits(),'0000')
        await page.fill('#date','2030-05-10T21:30')
        await page.dispatchEvent('#date','change')
        assert.match(await page.innerText('#clock-value'),/2030/)
        await page.click('#hour-next')
        assert.equal(await page.inputValue('#date'),'2030-05-10T22:30')
        await page.click('#hour-back')
        assert.equal(await page.inputValue('#date'),'2030-05-10T21:30')
        await page.locator('#timeline').press('Home')
        assert.equal(await page.inputValue('#timeline'),'0')
        assert.equal(await page.inputValue('#date'),'2030-05-10T20:30')
        const start=await simTime()
        await page.mouse.move(x,y)
        await page.mouse.down()
        await page.mouse.move(x-1,y)
        const fine=await simTime()-start
        assert.ok(fine>0&&fine<60000)
        await page.mouse.up()
        assert.equal(await simTime(),start)
        const swipe=async direction=>{
            await page.mouse.move(x+direction*(ruler.width-16)/2,y)
            await page.mouse.down()
            await page.mouse.move(x-direction*(ruler.width-16)/2,y,{steps:4})
            await page.mouse.up()
        }
        for(let i=0;i<3;i++)await swipe(1)
        assert.equal(await page.inputValue('#date'),'2030-05-11T02:30')
        await swipe(-1)
        assert.equal(await page.inputValue('#date'),'2030-05-11T00:30')
        await touch('touchStart',x)
        await touch('touchMove',x+80)
        await touch('touchCancel')
        assert.equal(await simTime(),start+4*3600000)
        await rate(0)
        await page.click('#speed-custom')
        for(let i=1;i<4;i++)await wheels.nth(i).press('ArrowDown')
        await wheels.first().press('1')
        assert.equal(await digits(),'1999')
        await wheels.first().press('ArrowUp')
        assert.equal(await digits(),'2003')
        await wheels.last().press('ArrowUp')
        assert.equal(await digits(),'2000')
        await wheels.last().press('ArrowDown')
        assert.equal(await digits(),'2003')
        await wheels.first().press('ArrowUp')
        assert.equal(await digits(),'0003')
        await wheels.first().press('ArrowDown')
        assert.equal(await digits(),'2003')
        await wheels.last().press('ArrowDown')
        assert.equal(await digits(),'2002')
        await wheels.last().press('3')
        await page.click('#speed-apply')
        await rate(2003)
        await page.click('#speed')
        await page.click('[data-speed="60"]')
        await rate(60)
        await page.click('#speed')
        await page.click('#speed-normal')
        await rate(1)
        await page.click('#speed')
        await page.click('#speed-live')
        await rate(1)
        await page.click('#speed')
        const fastSwipe=async dx=>{
            const stamp=Date.now()/1000-.1
            for(const [type,offset,ms] of [['touchStart',0,0],['touchMove',dx/2,16],['touchMove',dx,32],['touchEnd',dx,40]])
                await session.send('Input.dispatchTouchEvent',{type,timestamp:stamp+ms/1000,
                    touchPoints:type==='touchEnd'?[]:[{x:x+offset,y}]})
        }
        await fastSwipe(120)
        await rate(-1101)
        assert.equal(await page.innerText('#speed-value'),'-1101×')
        assert.equal(await digits(),'1101')
        await page.click('#speed-custom')
        assert.equal(await page.getAttribute('#speed-reverse','aria-pressed'),'true')
        assert.deepEqual(await wheels.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-valuemax'))),['1','1','0','1'])
        if(process.env.SPEED_PREVIEW)await page.screenshot({path:'build/speed-reverse.png'})
        await wheels.last().press('ArrowUp')
        assert.equal(await digits(),'1100')
        await wheels.nth(1).press('ArrowDown')
        await wheels.nth(2).press('9')
        assert.equal(await digits(),'1090')
        await page.click('#speed-apply')
        await rate(-1090)
        const beforePan=await simTime()
        for(const [type,xs] of [['touchStart',[140]],['touchMove',[180]],['touchStart',[180,230]],
            ['touchMove',[150,260]],['touchEnd',[]]]){
            await session.send('Input.dispatchTouchEvent',{type,touchPoints:xs.map((x,id)=>({x,y:400,id}))})
        }
        await rate(-1090)
        assert.ok(await simTime()<beforePan,'reverse playback continues through pan and pinch')
        await page.click('#speed')
        await fastSwipe(-120)
        await rate(2003)
        assert.equal(await page.innerText('#speed-value'),'2003×')
        await page.click('#speed-custom')
        await page.click('#speed-reverse')
        assert.equal(await digits(),'1101')
        await page.click('#speed-forward')
        assert.equal(await page.innerText('#speed-value'),'1101×')
        await page.click('#speed-pause')
        await rate(0)
        config=config.replace('defaultRate = 300','defaultRate = -1101').replace(/^speedSwipe = .*$/m,'')
            .replace('glideMs = 850','glideMs = 220').replace(/^swipePxPerMs = .*$/m,'')
        await page.reload()
        await rate(-1101)
        const upgraded=await page.evaluate(async()=>{
            const {loadConfig}=await import('/js/config.js')
            const c=await loadConfig()
            return [c.time.glideMs,c.features.speed.swipePxPerMs]
        })
        assert.deepEqual(upgraded,[850,1.1])
        config=config.replace(/^timeline = .*$/m,'').replace(/^glideMs = .*$/m,'').replace('hoursEachSide = 1','hoursEachSide = 20')
            .replace(/^speed = .*$/m,'').replace(/\[features.speed\][^[]+/,'').replace(/\[layout.icons.speed\][^[]+/,'')
        await page.reload()
        await rate(300)
        assert.equal(await track.getAttribute('max'),'60')
        await page.click('#tools-menu summary')
        await page.click('#dock-toggle')
        await page.click('#dock-free')
        const trigger=await page.locator('#speed').boundingBox()
        await page.mouse.move(trigger.x+22,trigger.y+22)
        await page.mouse.down()
        await page.mouse.move(280,260,{steps:6})
        await page.mouse.up()
        assert.equal(await page.isVisible('#speed-editor'),false)
        await page.reload()
        await rate(300)
        assert.ok(Math.abs((await page.locator('#speed').boundingBox()).x-258)<1)
        config=config.replace('hoursEachSide = 20','hoursEachSide = 3')+'\n[features.speed]\nenabled = false\n'
        await page.reload()
        await page.waitForSelector('#follow.shortcut')
        assert.equal(await page.isVisible('#speed'),false)
        await page.click('#tools-menu summary')
        await page.click('#time-toggle')
        assert.equal(await track.getAttribute('max'),'180')
        assert.equal(await page.isVisible('#tools-menu #date'),true)
        assert.equal(await page.isVisible('#tools-menu #live'),true)
        const times=await page.evaluate(async()=>{
            const {observationClock}=await import('/js/clock.js')
            let t=0
            const start=new Date(2026,0,1).getTime()
            const original=Date.now
            performance.now=()=>t
            Date.now=()=>start+t
            try{
                const clock=observationClock('zh-CN',{hoursEachSide:1,glideMs:850,stepMinutes:1,firstYear:1800,lastYear:2050},()=>{},1.1)
                clock.setRate(300)
                clock.setRate(2004)
                t=1000
                const advanced=clock.now()-start
                const strip=document.getElementById('timeline')
                const width=strip.clientWidth-16
                const pointer=(id,x,type='mouse')=>({pointerId:id,clientX:x,clientY:20,pointerType:type,timeStamp:t,button:0,preventDefault(){}})
                strip.setPointerCapture=()=>{}
                const originalOffset=clock.offset()
                strip.onpointerdown(pointer(1,width))
                const before=strip.parentElement.style.getPropertyValue('--offset')
                for(let i=1;i<=40;i++)strip.onpointermove(pointer(1,width*(1-i/80)))
                strip.onpointercancel(pointer(2,0))
                const deferred=strip.parentElement.style.getPropertyValue('--offset')===before&&clock.offset()===originalOffset
                t+=1000
                const scrubbed=clock.now()-start
                clock.refresh()
                const moved=strip.parentElement.style.getPropertyValue('--offset')!==before
                strip.onpointerup(pointer(1,0))
                t+=1000
                const released=clock.now()-start
                strip.onpointerdown(pointer(1,0))
                strip.onpointermove(pointer(1,width))
                strip.onlostpointercapture(pointer(1,width))
                const cancelled=clock.frameDue(1000)&&clock.now()-start===released
                clock.setRate(0)
                t=6000
                const paused=clock.now()-start
                clock.setRate(1)
                t=7000
                const resumed=clock.now()-start
                clock.setRate(0)
                function flick(){
                    strip.onpointerdown(pointer(1,width,'touch'))
                    t+=150
                    strip.onpointermove(pointer(1,width*.75,'touch'))
                    strip.onpointerup(pointer(1,width*.75,'touch'))
                }
                flick()
                const from=clock.now()
                t+=425
                const halfway=clock.now()
                t+=425
                const to=clock.now()
                const eased=from<halfway&&halfway<to&&halfway-from>to-halfway&&to-from<=20*60000&&clock.rate()===0
                flick()
                t+=60
                strip.onpointerdown(pointer(1,0,'touch'))
                const stop=clock.now()
                t+=300
                strip.onpointerup(pointer(1,0,'touch'))
                const stopped=clock.now()===stop
                const fast=(dx,hold=0)=>{
                    strip.onpointerdown(pointer(1,0,'touch'))
                    t+=25
                    strip.onpointermove(pointer(1,dx,'touch'))
                    const selected=clock.now()
                    t+=hold
                    if(hold)strip.onpointermove(pointer(1,dx+1,'touch'))
                    strip.onpointerup(pointer(1,dx,'touch'))
                    return selected
                }
                const selected=fast(100)
                const reverse=selected<stop&&clock.now()===selected&&clock.rate()===-1101&&clock.frameDue(34)
                t+=16
                const firstFrame=clock.now()
                if(firstFrame>=selected-16*1101)throw Error('Missing release momentum')
                t+=164
                const settled=clock.now()
                if(settled>=firstFrame-164*1101)throw Error('Playback stalled during handoff')
                t+=820
                const back=clock.now()===settled-820*1101
                const next=fast(-100)
                const forward=clock.rate()===2003&&clock.now()===next
                const landed=fast(100,120)
                t+=500
                const held=landed<next&&clock.rate()===0&&clock.now()===landed
                strip.onpointerdown(pointer(1,0,'touch'))
                t+=200
                strip.onpointermove(pointer(1,-20,'touch'))
                t+=40
                strip.onpointermove(pointer(1,-80,'touch'))
                strip.onpointerup(pointer(1,-80,'touch'))
                if(!(clock.rate()>300&&clock.rate()<2003))throw Error('Expected speed from fast finish')
                t+=16
                const interrupted=clock.now()
                strip.onpointerdown(pointer(1,0,'touch'))
                if(clock.now()!==interrupted)throw Error('Re-grab jumped')
                t+=16
                strip.onpointermove(pointer(1,-70,'touch'))
                t+=16
                strip.onpointermove(pointer(1,10,'touch'))
                strip.onpointerup(pointer(1,10,'touch'))
                if(clock.rate()!==-1101)throw Error('Fast reversal missed')
                clock.setRate(2003)
                t+=1e9
                const end=clock.now()===new Date(2051,0,1).getTime()-1&&clock.rate()===0
                clock.setRate(-1101)
                t+=1e10
                const beginning=clock.now()===new Date(1800,0,1).getTime()&&clock.rate()===0
                clock.setRate(1)
                t+=1000
                const depart=clock.now()===new Date(1800,0,1).getTime()+1000
                clock.live()
                return {advanced,deferred,scrubbed,moved,released,cancelled,paused,resumed,eased,stopped,reverse,back,forward,held,end,beginning,depart,live:clock.now()===Date.now()}
            }finally{delete performance.now;Date.now=original}
        })
        assert.deepEqual(times,{advanced:300000,deferred:true,scrubbed:3900000,moved:true,released:7800000,
            cancelled:true,paused:7800000,resumed:7801000,eased:true,stopped:true,reverse:true,back:true,forward:true,held:true,
            end:true,beginning:true,depart:true,live:true})
        assert.deepEqual(errors,[])
        console.log('Time scrubbing, momentum, bidirectional flicks, signed wheels, date bounds and configuration migration passed')
    }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
