// Run from the project root with playwright-core and Chrome available.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')

async function test(browser,projection,mode){
    const page=await browser.newPage({viewport:{width:390,height:820},locale:'zh-CN'})
    page.setDefaultTimeout(9000)
    const errors=[]
    page.on('pageerror',error=>errors.push(error))
    await page.clock.setFixedTime(new Date('2026-12-22T12:00Z'))
    let config=fs.readFileSync('web/assets/xunxing.config.toml','utf8')
        // The drag distances and pixel samples below are calibrated for a 64° field.
        .replace(/^fov = .*$/m,'fov = 64')
        // Sample exact altitudes independently of the pan dead zone.
        .replace('startPx = 8','startPx = 0').replace('jitterPx = 1.5','jitterPx = 0')
        .replace('projection = "fixed"', 'projection = "'+projection+'"')
        // At local noon Sirius lies at azimuth 321.65°, altitude −73.62°.
        .replace('azimuth = 180','azimuth = 321.65')
        .replace('altitude = 14','altitude = 0')
        .replace('defaultRate = 1','defaultRate = 0')
        .replace('version = 2','version = 2\nobserver = {lat=30,lon=0}')
    const panorama=mode==='panorama'
    if(panorama||mode==='upgrade')config=config.replace('keepGroundOnPan = false','keepGroundOnPan = true')
    if(mode==='upgrade')config=config.replace(/keepGroundOnPan 默认关闭.*?(?=fadeDegrees 为)/,'keepGroundOnPan 默认开启，俯看时保留地景，定位地平线下的天体时自动淡出。设为 false 可恢复按俯角淡出，')
    if(mode==='legacy')config=config.replace('keepGroundOnPan = false','')
    if(mode==='disabled'||mode==='legacy')config=config.replace('blackBelowHorizon = true',mode==='legacy'?'':'blackBelowHorizon = false')
    await page.route('**/*',route=>{
        const url=new URL(route.request().url())
        if(url.origin!=='http://localhost')return route.abort()
        if(url.pathname==='/xunxing.config.toml')return route.fulfill({body:config})
        return route.fulfill({path:'web/assets'+(url.pathname==='/'?'/index.html':url.pathname)})
    })
    await page.goto('http://localhost/')
    await page.waitForFunction(()=>document.querySelector('#coordinates').textContent.includes('0.0°'))
    await page.keyboard.press('Escape')
    async function centerDim(){
        return page.evaluate(()=>{
            const sky=document.querySelector('#sky')
            const pixels=sky.getContext('2d').getImageData(190,405,10,10).data
            return pixels.every((v,i)=>i%4===3||v>0&&v<95)
        })
    }
    assert.equal(await centerDim(),false)
    await page.mouse.move(190,610)
    await page.mouse.down()
    // Check the terrain opacity independently of the shaded sky underneath.
    async function opacityAt(y,altitude){
        await page.mouse.move(190,y)
        await page.waitForFunction(alt=>document.querySelector('#coordinates').textContent.includes(alt+'°'),altitude)
        return page.evaluate(()=>{
            const ctx=document.querySelector('#overlay').getContext('2d')
            const pixels=ctx.getImageData(0,600,390,10).data
            return Math.min(...pixels.filter((_,i)=>i%4===3))
        })
    }
    const edge=await opacityAt(604,'-1.0')
    const middle=await opacityAt(488,'-20.0')
    const deep=await opacityAt(427,'-30.0')
    assert.ok(edge>245)
    const hint=page.locator('#below-horizon')
    assert.match(await hint.textContent(),/地平线下 · −30.0°/)
    assert.ok(await hint.isVisible())
    if(mode!=='disabled'){
        // The upper strip is still above the horizon. Lower pixels are in
        // shadow even though the foreground is still partially visible.
        const samples=await page.evaluate(async fixed=>{
            const {landscape}=await import('/js/landscape.js')
            const {altitude:alt,azimuth:az,fov}=window.xunxingTool('sky_state',{}).state
            const pixels=document.querySelector('#sky').getContext('2d').getImageData(0,0,390,820).data
            const {ray}=landscape({alt,az},fov,390,820,fixed)
            let above=0,below=0,wrong=0
            for(let x=5;x<390;x+=19)for(let y=5;y<820;y+=9){
                const a=ray(x+.5,y+.5).alt
                const blue=pixels[4*(y*390+x)+2]
                if(a>16){above++;if(blue<50)wrong++}
                if(a< -1){below++;if(blue===0||blue>95)wrong++}
            }
            return {above,below,wrong}
        },projection==='fixed')
        assert.ok(samples.above>25&&samples.below>100&&samples.wrong===0,JSON.stringify(samples))
    }
    if(panorama){
        // A full downward swipe must stay on opaque ground through the nadir.
        const opaque=()=>page.evaluate(()=>{
            const c=document.querySelector('#overlay')
            const data=c.getContext('2d').getImageData(c.width/2-40,c.height/2-40,80,80).data
            return data.every((value,i)=>i%4!==3||value===255)
        })
        assert.ok(await opaque())
        await opacityAt(60,'-90.0')
        await page.mouse.up()
        assert.ok(await opaque())
        // At local noon Sirius is far below the horizon. Centering it should
        // still reveal the star field, then a fresh pan should restore the ground.
        const {state}=await page.evaluate(()=>window.xunxingTool('sky_center',{id:'HIP 32349'}))
        assert.ok(state.altitude < -40)
        const waitForGround=alpha=>page.waitForFunction(alpha=>{
            const c=document.querySelector('#overlay')
            const data=c.getContext('2d').getImageData(120,440,100,20).data
            const values=data.filter((_,i)=>i%4===3)
            const min=Math.min(...values)
            return alpha==='fading'?min>0&&min<255:min===alpha
        },alpha)
        await waitForGround('fading')
        await waitForGround(0)
        assert.equal(await centerDim(),true)
        await page.mouse.move(180,400)
        await page.mouse.down()
        // Observe the transition during the gesture too, even on slow renderers.
        await Promise.all([waitForGround('fading'),page.mouse.move(210,400,{steps:3})])
        await page.mouse.up()
        await waitForGround(255)
        assert.ok(await opaque())
        assert.deepEqual(errors,[])
        await page.close()
        console.log(projection,mode,'passed')
        return
    }
    if(mode!=='disabled'){
        assert.ok(middle>edge*.35&&middle<edge*.7)
        assert.ok(deep>0&&deep<middle*.5)
    }
    await page.mouse.move(190,310,{steps:4})
    await page.waitForFunction(()=>document.querySelector('#coordinates').textContent.includes('-49.2°'))
    assert.equal(await centerDim(),mode!=='disabled')
    if(mode!=='disabled'){
        const bands=await page.evaluate(()=>{
            const ctx=document.querySelector('#sky').getContext('2d')
            // At −49° these strips run from just below the horizon toward the nadir.
            return [190,375,545].map(y=>{
                const pixels=ctx.getImageData(80,y,230,24).data
                const blue=pixels.filter((_,i)=>i%4===2)
                return {mean:blue.reduce((a,b)=>a+b,0)/blue.length,range:Math.max(...blue)-Math.min(...blue)}
            })
        })
        assert.ok(bands[0].mean>bands[1].mean&&bands[1].mean>bands[2].mean&&bands[2].mean>0,JSON.stringify(bands))
        assert.ok(bands[0].range>2,'the landscape should retain texture')
        const coverage=await page.evaluate(()=>{
            const overlay=document.querySelector('#overlay')
            const pixels=overlay.getContext('2d').getImageData(0,0,overlay.width,overlay.height).data
            return new Uint32Array(pixels.buffer).filter(pixel=>pixel!==0).length/(overlay.width*overlay.height)
        })
        assert.ok(coverage>0&&coverage<.25)
        await opacityAt(161,'-73.7')
        const sirius=await page.evaluate(()=>{
            const ctx=document.querySelector('#overlay').getContext('2d')
            const pixels=ctx.getImageData(191,406,8,8).data
            return pixels.some((v,i)=>i%4===2&&v>180&&pixels[i+1]>100)
        })
        assert.ok(sirius,'panning below the horizon should reveal Sirius without targeting it')
        if(mode==='default'||mode==='upgrade'){
            // HIP 30122 (mag 2.99) is visible in the wide field.
            // Compare its actual star pixels with and without the background.
            const [on,off,restored]=await page.evaluate(async fixed=>{
                const ctx=document.querySelector('#overlay').getContext('2d')
                const sky=document.querySelector('#sky').getContext('2d')
                const [x,y]=fixed?[176,496]:[178,488]
                const readings=[]
                for(const on of [true,false,true]){
                    await window.xunxingTool('sky_switch',{feature:'ground',on})
                    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
                    const pixels=ctx.getImageData(x-2,y-2,5,5).data
                    readings.push({pixels:[...pixels],bg:[...sky.getImageData(x,y,1,1).data]})
                }
                return readings
            },projection==='fixed')
            assert.ok(on.pixels.some((v,i)=>i%4===3&&v>45),'expected a faint star core')
            assert.deepEqual(on.pixels,off.pixels)
            assert.notDeepEqual(on.bg,off.bg)
            assert.deepEqual(restored,on)
        }
    }
    const returning=await opacityAt(488,'-20.0')
    assert.ok(Math.abs(returning-middle)<2)
    await page.mouse.move(190,680,{steps:4})
    await page.mouse.up()
    await page.waitForFunction(()=>document.querySelector('#coordinates').textContent.includes('11.5°'))
    assert.equal(await centerDim(),false)
    assert.equal(await hint.textContent(),'')
    if(mode==='default'){
        // Fomalhaut is only 2° below the horizon. Targeting it should fully
        // clear the ground even though panning there would barely dim it.
        await page.evaluate(()=>window.xunxingTool('sky_center',{id:'HIP 113368'}))
        await page.waitForFunction(()=>{
            const {altitude}=window.xunxingTool('sky_state',{}).state
            const sky=document.querySelector('#sky')
            const pixel=sky.getContext('2d').getImageData(195,410,1,1).data
            const patch=document.querySelector('#overlay').getContext('2d').getImageData(160,445,60,8).data
            return altitude<0&&altitude> -3&&pixel[2]>0&&pixel[2]<95&&patch.some((v,i)=>i%4===3&&v===0)
        })
        assert.equal(await centerDim(),true)
    }
    assert.deepEqual(errors,[])
    await page.close()
    console.log(projection,mode,'passed')
}

;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        await test(browser,'fixed','default')
        await test(browser,'perspective','upgrade')
        await test(browser,'fixed','panorama')
        await test(browser,'perspective','legacy')
        await test(browser,'fixed','disabled')
    }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
