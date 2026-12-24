// Run from the project root with playwright-core and Chrome available.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')

async function test(browser,projection,mode){
    const page=await browser.newPage({viewport:{width:390,height:820}})
    page.setDefaultTimeout(9000)
    const errors=[]
    page.on('pageerror',error=>errors.push(error))
    await page.clock.setFixedTime(new Date('2026-12-22T12:00Z'))
    let config=fs.readFileSync('web/assets/fieldsky.config.toml','utf8')
        // Sample exact altitudes independently of the pan dead zone.
        .replace('startPx = 8','startPx = 0').replace('jitterPx = 1.5','jitterPx = 0')
        .replace('projection = "fixed"', 'projection = "'+projection+'"')
        // At local noon Sirius lies at azimuth 321.65°, altitude −73.62°.
        .replace('azimuth = 180','azimuth = 321.65')
        .replace('altitude = 14','altitude = 0')
        .replace('defaultRate = 300','defaultRate = 0')
        .replace('version = 2','version = 2\nobserver = {lat=30,lon=0}')
    const panorama=mode==='panorama'
    if(panorama||mode==='upgrade')config=config.replace('keepGroundOnPan = false','keepGroundOnPan = true')
    if(mode==='upgrade')config=config.replace(/keepGroundOnPan 默认关闭.*?(?=fadeDegrees 为)/,'keepGroundOnPan 默认开启，俯看时保留地景，定位地平线下的天体时自动淡出。设为 false 可恢复按俯角淡出，')
    if(mode==='legacy')config=config.replace('keepGroundOnPan = false','')
    if(mode==='disabled'||mode==='legacy')config=config.replace('blackBelowHorizon = true',mode==='legacy'?'':'blackBelowHorizon = false')
    await page.route('**/*',route=>{
        const url=new URL(route.request().url())
        if(url.origin!=='http://localhost')return route.abort()
        if(url.pathname==='/fieldsky.config.toml')return route.fulfill({body:config})
        return route.fulfill({path:'web/assets'+(url.pathname==='/'?'/index.html':url.pathname)})
    })
    await page.goto('http://localhost/')
    await page.waitForFunction(()=>document.querySelector('#coordinates').textContent.includes('0.0°'))
    await page.keyboard.press('Escape')
    async function black(){
        return page.evaluate(()=>{
            const sky=document.querySelector('#sky')
            const pixels=sky.getContext('2d').getImageData(0,0,sky.width,sky.height).data
            return new Uint32Array(pixels.buffer).every(pixel=>pixel===0xff000000)
        })
    }
    assert.equal(await black(),false)
    await page.mouse.move(190,610)
    await page.mouse.down()
    // Sample the same part of the lower sky while crossing the horizon.
    async function brightnessAt(y,altitude){
        await page.mouse.move(190,y)
        await page.waitForFunction(alt=>document.querySelector('#coordinates').textContent.includes(alt+'°'),altitude)
        return page.evaluate(()=>{
            const sky=document.querySelector('#sky')
            const pixels=sky.getContext('2d').getImageData(0,sky.height-1,sky.width,1).data
            return pixels.reduce((sum,v,i)=>sum+(i%4===2?v:0),0)/sky.width
        })
    }
    const edge=await brightnessAt(604,'-1.0')
    const middle=await brightnessAt(488,'-20.0')
    const deep=await brightnessAt(427,'-30.0')
    assert.ok(edge>90)
    if(panorama){
        // A full downward swipe must stay on opaque ground through the nadir.
        const opaque=()=>page.evaluate(()=>{
            const c=document.querySelector('#overlay')
            const data=c.getContext('2d').getImageData(c.width/2-40,c.height/2-40,80,80).data
            return data.every((value,i)=>i%4!==3||value===255)
        })
        assert.ok(await opaque())
        await brightnessAt(60,'-90.0')
        await page.mouse.up()
        assert.ok(await opaque())
        assert.equal(await black(),false)
        // At local noon Sirius is far below the horizon. Centering it should
        // still reveal the star field, then a fresh pan should restore the ground.
        const {state}=await page.evaluate(()=>window.fieldSkyTool('sky_center',{id:'HIP 32349'}))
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
        assert.equal(await black(),true)
        await page.mouse.move(180,400)
        await page.mouse.down()
        // Observe the transition during the gesture too, even on slow renderers.
        await Promise.all([waitForGround('fading'),page.mouse.move(210,400,{steps:3})])
        await page.mouse.up()
        await waitForGround(255)
        assert.ok(await opaque())
        assert.equal(await black(),false)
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
    assert.equal(await black(),mode!=='disabled')
    if(mode!=='disabled'){
        const coverage=await page.evaluate(()=>{
            const overlay=document.querySelector('#overlay')
            const pixels=overlay.getContext('2d').getImageData(0,0,overlay.width,overlay.height).data
            return new Uint32Array(pixels.buffer).filter(pixel=>pixel!==0).length/(overlay.width*overlay.height)
        })
        assert.ok(coverage>0&&coverage<.25)
        await brightnessAt(161,'-73.7')
        const sirius=await page.evaluate(()=>{
            const ctx=document.querySelector('#overlay').getContext('2d')
            const pixels=ctx.getImageData(191,406,8,8).data
            return pixels.some((v,i)=>i%4===2&&v>180&&pixels[i+1]>100)
        })
        assert.ok(sirius,'panning below the horizon should reveal Sirius without targeting it')
    }
    const returning=await brightnessAt(488,'-20.0')
    assert.ok(Math.abs(returning-middle)<2)
    await page.mouse.move(190,680,{steps:4})
    await page.mouse.up()
    await page.waitForFunction(()=>document.querySelector('#coordinates').textContent.includes('11.5°'))
    assert.equal(await black(),false)
    if(mode==='default'){
        // Fomalhaut is only 2° below the horizon. Targeting it should fully
        // clear the ground even though panning there would barely dim it.
        await page.evaluate(()=>window.fieldSkyTool('sky_center',{id:'HIP 113368'}))
        await page.waitForFunction(()=>{
            const {altitude}=window.fieldSkyTool('sky_state',{}).state
            const sky=document.querySelector('#sky')
            const pixel=sky.getContext('2d').getImageData(195,410,1,1).data
            return altitude<0&&altitude> -3&&pixel[2]===0
        })
        assert.equal(await black(),true)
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
