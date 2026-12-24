// Run from the project root with playwright-core and Chrome available.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')

;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const page=await browser.newPage({viewport:{width:400,height:820},hasTouch:true})
        const errors=[]
        page.on('pageerror',error=>errors.push(error))
        const config=fs.readFileSync('web/assets/fieldsky.config.toml','utf8')
            .replace(/^pinchGain = 0\.5$/m,'pinchGain = 1')
            .replace('altitude = 14','altitude = 85')
            .replace('version = 2','version = 2\nobserver = {lat=30,lon=0}')
        await page.route('**/*',route=>{
            const url=new URL(route.request().url())
            if(url.origin!=='http://localhost')return route.abort()
            if(url.pathname==='/fieldsky.config.toml')return route.fulfill({body:config})
            return route.fulfill({path:'web/assets'+(url.pathname==='/'?'/index.html':url.pathname)})
        })
        await page.addInitScript(()=>{
            window.FieldSky={configure(){},readState(){return ''},writeConfig(){},follow(){},setObserver(){},languages(){return 'zh-CN'},supportsChat(){return true}}
            const raf=requestAnimationFrame.bind(window)
            window.requestAnimationFrame=callback=>raf(t=>callback(window.testTime??t))
            const gl=WebGLRenderingContext.prototype,viewport=gl.viewport
            gl.viewport=function(x,y,w,h){
                if(y===0)window.groundWidth=w-2
                return viewport.call(this,x,y,w,h)
            }
        })
        await page.goto('http://localhost/')
        await page.waitForFunction(()=>document.querySelector('#coordinates').textContent.includes('85.0°'))
        // Dismiss the random verse before dragging through the middle of the sky.
        await page.keyboard.press('Escape')
        async function check(az,alt='85.0'){
            const angles=await page.evaluate(async()=>{
                await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
                return document.querySelector('#coordinates').textContent.match(/-?\d+\.\d+/g)
            })
            assert.deepEqual(angles,[az,alt])
        }
        await page.mouse.move(100,400)
        await page.mouse.down()
        await page.mouse.move(108,400,{steps:8})
        await check('180.0')
        await page.mouse.move(109,400)
        await check('179.7')
        await page.mouse.move(158,400)
        await check('164.0') // 50 px at 0.16 degrees/px, capped at 2x near zenith.
        await page.mouse.move(156,401)
        await check('164.0')
        await page.mouse.move(145,400)
        await page.mouse.up()
        await check('167.2')

        const session=await page.context().newCDPSession(page)
        const touch=(type,...xs)=>session.send('Input.dispatchTouchEvent',{
            type,touchPoints:xs.map((x,id)=>({x,y:150,id}))
        })
        await touch('touchStart',100,200)
        await touch('touchMove',100,300)
        await page.waitForTimeout(600)
        await touch('touchEnd')
        await check('167.2')
        await touch('touchStart',100)
        await touch('touchMove',158)
        await touch('touchEnd')
        await check('159.2') // Pinching doubled the scale.
        for(const [button,id,az] of [['speed','speed-editor','151.2'],['ai-chat','chat-editor','143.2']]){
            if(button==='ai-chat')await page.click('#tools-menu summary')
            await page.click('#'+button)
            await page.waitForSelector('#'+id+'[open]',{timeout:5000})
            await touch('touchStart',100)
            await touch('touchMove',125)
            await touch('touchMove',158)
            await touch('touchEnd')
            await check(az)
            assert.ok(await page.isVisible('#'+id))
            await page.touchscreen.tap(100,100)
            await page.waitForSelector('#'+id,{state:'hidden'})
        }
        // Simulate missed refreshes during a captured pan. Only WebGL may
        // change resolution, and a paused sky must recover without new input.
        const sizes=await page.evaluate(async()=>{
            const sky=document.querySelector('#sky'),overlay=document.querySelector('#overlay')
            window.fieldSkyTool('sky_speed',{rate:0})
            window.fieldSkyTool('sky_view',{azimuth:180,altitude:14,fov:64})
            window.testTime=performance.now()
            const next=async dt=>{
                window.testTime+=dt
                await new Promise(requestAnimationFrame)
                return [window.groundWidth,sky.width,overlay.width]
            }
            const result=[await next(16)]
            const move=(type,x)=>sky.dispatchEvent(new PointerEvent(type,{pointerId:42,clientX:x,clientY:350,buttons:1}))
            sky.setPointerCapture=()=>{}
            move('pointerdown',100)
            for(const x of [125,150,175,200]){
                move('pointermove',x)
                result.push(await next(40))
            }
            move('lostpointercapture',200)
            result.push(await next(180))
            return result
        })
        assert.deepEqual(sizes.map(s=>s[0]),[400,400,400,260,260,400])
        assert.ok(sizes.every(([,sky,stars])=>sky===400&&stars===400))
        assert.deepEqual(errors,[])
        console.log('Pan threshold, jitter, yaw cap and pinch passed')
    }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
