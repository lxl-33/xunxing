// Run from the project root with playwright-core and Chrome available.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')

async function test(browser){
    const page=await browser.newPage({viewport:{width:390,height:820},hasTouch:true,isMobile:true,locale:'zh-CN',timezoneId:'UTC'})
    page.setDefaultTimeout(8000)
    // sky_time converts through a wall-clock offset. Keep paused reference
    // instants exact while performance.now() still drives playback and easing.
    await page.clock.setFixedTime(new Date('2026-12-19T00:00Z'))
    const errors=[]
    page.on('pageerror',error=>errors.push(error))
    await page.addInitScript(()=>{
        window.calls=[]
        window.Xunxing={configure(){},setObserver(){},follow:on=>window.calls.push(on),writeConfig:value=>window.saved=value}
    })
    let config=fs.readFileSync('web/assets/xunxing.config.toml','utf8')
        .replace('version = 2','version = 2\nobserver = {lat=30,lon=0}')
        .replace('defaultRate = 1','defaultRate = 0')
    await page.route('**/*',route=>{
        const url=new URL(route.request().url())
        if(url.origin!=='http://localhost')return route.abort()
        if(url.pathname==='/xunxing.config.toml')return route.fulfill({body:config})
        return route.fulfill({path:'web/assets'+(url.pathname==='/'?'/index.html':url.pathname)})
    })
    async function ready(){
        await page.waitForFunction(()=>typeof window.xunxingTool==='function')
        await page.keyboard.press('Escape') // Dismiss the startup verse.
    }
    const run=(name,args={})=>page.evaluate(([name,args])=>window.xunxingTool(name,args),[name,args])
    const star=page.locator('#target-name')
    async function staticLabel(name){
        assert.equal(await page.locator('button#target-name').count(),0)
        assert.ok(await star.isVisible())
        assert.match(await star.textContent(),name)
        assert.deepEqual(await star.evaluate(label=>[label.tagName,label.tabIndex,label.getAttribute('aria-pressed'),
            getComputedStyle(label).pointerEvents,getComputedStyle(label,'::before').content]),['SPAN',-1,null,'none','none'])
        await star.evaluate(label=>label.click())
        assert.equal((await run('sky_state')).state.trackingTarget,false)
    }
    async function check(on,following=false){
        const {state}=await run('sky_state')
        assert.equal(state.trackingTarget,on)
        assert.equal(state.following,following)
        assert.equal(await star.getAttribute('aria-pressed'),String(on))
        assert.match(await star.getAttribute('aria-label'),on?/停止跟踪/:/居中并跟踪/)
    }
    async function tap(on=true){
        await star.tap()
        await check(on)
    }
    async function drag(){
        await page.mouse.move(180,350)
        await page.mouse.down()
        await page.mouse.move(180,450,{steps:4})
        await page.mouse.up()
    }
    const centered=expected=>page.waitForFunction(({azimuth,altitude})=>{
        const {state}=window.xunxingTool('sky_state',{})
        return Math.abs(state.azimuth-azimuth)<1e-6&&Math.abs(state.altitude-altitude)<1e-6
    },expected)
    await page.goto('http://localhost/')
    await ready()
    assert.equal(await star.textContent(),'')
    assert.equal(await star.isVisible(),false)

    // Use ordinary centering at two paused instants as independent reference views.
    const at=localTime=>run('sky_time',{localTime})
    const sirius=()=>run('sky_center',{id:'HIP 32349'})
    await at('2026-12-22T00:00')
    const view=(await sirius()).state
    await staticLabel(/天狼星/)
    await at('2026-12-22T12:00')
    const dayBeforeFollow=(await run('sky_state')).state
    assert.equal(dayBeforeFollow.fov,80)
    await page.tap('#follow')
    const nightAfterFollow=(await run('sky_state')).state
    assert.equal(nightAfterFollow.following,true)
    assert.equal(nightAfterFollow.fov,48)
    assert.ok(Date.parse(nightAfterFollow.time)>Date.parse(dayBeforeFollow.time))
    const sunAltitude=await page.evaluate(async time=>{
        const {solarDirections}=await import('/js/solar.js')
        return solarDirections({lat:30,lon:0},Date.parse(time),'Sun').get('Sun').alt
    },nightAfterFollow.time)
    assert.ok(sunAltitude<=-12)
    await page.tap('#follow')
    await at('2026-12-22T03:00')
    await centered(view)
    await page.tap('#follow')
    assert.equal((await run('sky_state')).state.following,true)
    // Between two sensor packets the display should keep converging, using
    // the short path across north. Sub-deadband jitter must not move the view.
    const poses=await page.evaluate(async()=>{
        const pose=(az,alt)=>window.dispatchEvent(new CustomEvent('pose',{detail:{az,alt,roll:0}}))
        const tick=()=>new Promise(requestAnimationFrame)
        const az=()=>window.xunxingTool('sky_state',{}).state.azimuth
        pose(358,30)
        await tick()
        pose(358.1,30.1)
        await tick()
        const still=az()
        pose(4,30)
        const samples=[]
        for(let i=0;i<5;i++){
            await tick()
            samples.push((az()+2)%360)
        }
        return {still,samples}
    })
    assert.equal(poses.still,358)
    assert.ok(poses.samples.every((v,i,a)=>v>=0&&v<=6&&(!i||v>=a[i-1])))
    assert.ok(poses.samples.at(-1)>poses.samples[0])
    await page.tap('#follow')
    // The explicit opt-in remains available for custom configurations.
    config=config.replace('trackOnTap = false','trackOnTap = true')
    await page.reload()
    await ready()
    await at('2026-12-22T03:00')
    const later=(await sirius()).state
    await at('2026-12-22T00:00')
    const start=(await sirius()).state
    assert.ok(Math.abs(start.azimuth-later.azimuth)>10)
    assert.match(await star.textContent(),/天狼星/)
    await check(false)
    await drag()
    const away=(await run('sky_state')).state.altitude
    assert.ok(away>start.altitude+5)
    await tap()
    await page.waitForFunction(([from,to])=>{
        const {altitude}=window.xunxingTool('sky_state',{}).state
        return altitude<from-.1&&altitude>to+.1
    },[away,start.altitude])
    await centered(start)
    await at('2026-12-22T03:00')
    await centered(later)

    const session=await page.context().newCDPSession(page)
    const touch=(type,...xs)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:xs.map((x,id)=>({x,y:400,id}))})
    await touch('touchStart',100,200)
    for(const x of [220,250,280,295,300])await touch('touchMove',100,x)
    await touch('touchEnd')
    assert.ok((await run('sky_state')).state.fov<later.fov)
    await centered(later)
    await check(true)

    await run('sky_speed',{rate:1000})
    await page.waitForFunction(az=>{
        const {state}=window.xunxingTool('sky_state',{})
        const [a,h]=document.getElementById('coordinates').textContent.match(/-?\d+\.\d+/g).map(Number)
        return Math.abs(state.azimuth-az)>3&&Math.abs(state.azimuth-a)<.051&&Math.abs(state.altitude-h)<.051
    },later.azimuth)
    await run('sky_speed',{rate:0})
    await at('2026-12-22T03:00')
    await centered(later)

    await tap(false)
    await tap()
    await drag()
    await check(false)
    await tap()
    const moon=(await run('sky_center',{id:'Moon'})).state
    assert.match(await star.textContent(),/月球/)
    await check(false)
    await tap()
    await run('sky_view',{azimuth:150,altitude:25,fov:48})
    await check(false)
    await tap()
    await page.tap('#follow')
    await check(false,true)
    await tap()
    assert.deepEqual(await page.evaluate(()=>window.calls.slice(-2)),[true,false])
    await page.evaluate(()=>window.dispatchEvent(new Event('unavailable')))
    await check(true)
    await centered(moon)

    // Old Android installations saved trackOnTap=true before the static label.
    config=await page.evaluate(()=>{
        document.dispatchEvent(new Event('visibilitychange'))
        return window.saved
    })
    config=config.replace(/^targetLabel = .*$/m,'')
    assert.match(config,/^trackOnTap = true$/m)
    await page.reload()
    await ready()
    await staticLabel(/月球/)
    config=await page.evaluate(()=>window.saved)
    assert.match(config,/^trackOnTap = false$/m)
    config=config.replace(/^trackOnTap = false$/m,'')
    await page.reload()
    await ready()
    await staticLabel(/月球/)
    assert.deepEqual(errors,[])
    console.log('Static target names, Android upgrade, optional tracking, centering and sensor follow passed')
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{await test(browser)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
