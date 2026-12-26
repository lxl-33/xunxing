const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {desktop,connect}=require('./xunxing-gpt.cjs')

async function test(){
    const {page,close}=await desktop(true)
    try{
        const config=readFileSync('web/assets/xunxing.config.toml','utf8')
        const errors=[]
        page.on('pageerror',e=>errors.push(e))
        await page.setViewportSize({width:390,height:844})
        let fixture=config
        await page.route('**/xunxing.config.toml',r=>r.fulfill({body:fixture}))
        await page.reload()
        const run=await connect(page)
        const state=async()=>(await run('sky_state',{})).state
        assert.equal((await state()).minFov,.001)
        await run('sky_city',{city:'成都'})
        await run('sky_speed',{rate:0})
        await run('sky_time',{localTime:'2026-12-19T00:15'})
        const pos=await run('sky_position',{id:'HIP 24436'})
        await run('sky_view',{azimuth:pos.azimuth,altitude:pos.altitude,fov:64})
        const session=await page.context().newCDPSession(page)
        const touch=(type,...xs)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:xs.map((x,id)=>({x,y:422,id}))})
        const pinch=async sign=>{
            const span=[50,60,75,90,100]
            if(sign<0)span.reverse()
            const d=span.shift()
            await touch('touchStart',195-d,195+d)
            for(const dx of span)await touch('touchMove',195-dx,195+dx)
            await touch('touchEnd')
        }
        const settle=expected=>page.waitForFunction(f=>Math.abs(window.xunxingTool('sky_state',{}).state.fov-f)<.0001,expected,{timeout:6000})
        for(let i=1;i<=8;i++){
            await pinch(1)
            const expected=64/Math.sqrt(2)**i
            await settle(expected)
            const now=await state()
            assert.ok(!now.selected)
            assert.ok(await page.locator('#object-details').isHidden())
            if([2,4,6,7,8].includes(i))await page.screenshot({path:'build/zoom-level-'+i+'.png'})
        }
        assert.equal((await run('sky_zoom',{fov:.0009})).error,'invalid_fov')
        await pinch(-1)
        await settle(4*Math.sqrt(2))
        await page.mouse.move(195,400)
        await page.mouse.wheel(0,100)
        await settle(4*Math.sqrt(2)*Math.exp(.08))
        await page.mouse.wheel(0,-4000)
        await settle(4*Math.sqrt(2)*Math.exp(-.08))
        const before=await state()
        await page.mouse.down()
        await page.mouse.move(80,400,{steps:4})
        await page.mouse.up()
        assert.ok(Math.abs((await state()).azimuth-before.azimuth)>1)
        // The two sliders change real gestures independently without a reload.
        await page.mouse.click(196,130,{clickCount:7})
        await page.click('#developer-gestures')
        await page.locator('#pinch-gain').press('End')
        await page.locator('#drag-gain').press('End')
        await page.click('#custom-ai-close')
        await page.click('#custom-ai-close')
        // A settings tap may land on a star. Start the pan measurement at zero altitude.
        await run('sky_view',{azimuth:180,altitude:0,fov:64})
        await pinch(1)
        await settle(32)
        const origin=await state()
        await page.mouse.move(100,400)
        await page.mouse.down()
        await page.mouse.move(158,400)
        await page.mouse.up()
        const moved=await state()
        assert.ok(Math.abs(origin.azimuth-moved.azimuth-100*32/390)<.02)
        for(const [legacy,limit,expected] of [[true,.25,.001],[true,8,.001],[true,4,.001],[true,3,3],[false,8,8]]){
            fixture=config.replace('minFov = 0.001','minFov = '+limit)
            if(legacy)fixture=fixture.replace(/^(boundedZoom|singleStar) = .*$/gm,'')
            await page.reload()
            await connect(page)
            assert.equal((await state()).minFov,expected)
        }
        assert.deepEqual(errors,[])
        console.log('No selection: 1.41× per pinch, sky limit, reverse pinch, wheel limit, pan and upgrades passed')
    }finally{await close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
