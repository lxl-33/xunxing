const assert=require('node:assert/strict')
const {desktop,connect}=require('./xunxing-gpt.cjs')
const {readFileSync}=require('node:fs')

;(async()=>{
    const {page,close}=await desktop(true)
    try{
        const {parse,stringify}=await import('../web/assets/js/vendor/smol-toml/index.js')
        const config=parse(readFileSync('web/assets/xunxing.config.toml','utf8'))
        const run=await connect(page)
        const opening=()=>page.evaluate(()=>{
            const {fov,rate,time}=window.xunxingTool('sky_state',{}).state
            return {fov,rate,live:Math.abs(Date.parse(time)-Date.now())<1000}
        })
        const reload=async()=>{await page.reload();await connect(page)}
        const change=async()=>{
            await run('sky_speed',{rate:0})
            await run('sky_shift',{minutes:-1440})
            await run('sky_zoom',{fov:2})
            assert.deepEqual(await opening(),{fov:2,rate:0,live:false})
        }
        const defaults={fov:80,rate:1,live:true}
        // Simulate an old Android TOML, where view.fov held the last gesture.
        const old=parse(stringify(config))
        delete old.guide.reopen
        old.observer={lat:31,lon:120}
        old.view.fov=2
        old.view.azimuth=123
        old.features.speed.defaultRate=300
        old.state.offsetMinutes=-1440
        await page.evaluate(value=>localStorage.setItem('xunxing.config.toml',value),stringify(old))
        await reload()
        assert.deepEqual(await opening(),defaults)
        assert.equal((await run('sky_state',{})).state.azimuth,123)
        await change()
        await page.waitForTimeout(600)
        await reload()
        assert.deepEqual(await opening(),defaults)
        await change()
        await page.evaluate(()=>{
            for(const hidden of [true,false]){
                Object.defineProperty(document,'hidden',{value:hidden,configurable:true})
                document.dispatchEvent(new Event('visibilitychange'))
            }
            delete document.hidden
        })
        assert.deepEqual(await opening(),defaults)
        // Android may stop and restart the Activity without a visibilitychange.
        await change()
        await page.evaluate(()=>window.dispatchEvent(new CustomEvent('xunxingReopen')))
        assert.deepEqual(await opening(),defaults)
        // A normal zoom is temporary. Only the developer controls change the default.
        const settings=async()=>{
            await page.mouse.click(170,90,{clickCount:7})
            await page.click('#developer-display')
        }
        await run('sky_zoom',{fov:27.125})
        await settings()
        assert.equal(await page.innerText('#default-zoom-value'),'0.8× · 80°')
        await page.locator('#default-zoom').evaluate(input=>{
            input.value='-32'
            input.dispatchEvent(new Event('input'))
            input.dispatchEvent(new Event('change'))
        })
        assert.equal(await page.innerText('#default-zoom-value'),'2× · 32°')
        assert.equal((await opening()).fov,32)
        await page.click('#use-current-zoom')
        assert.equal((await opening()).fov,27.125)
        await reload()
        assert.equal((await opening()).fov,27.125)
        await change()
        await page.evaluate(()=>window.dispatchEvent(new CustomEvent('xunxingReopen')))
        assert.deepEqual(await opening(),{...defaults,fov:27.125})
        await settings()
        await page.click('#reset-zoom')
        await reload()
        assert.deepEqual(await opening(),{...defaults,fov:64})
        // Custom defaults still work without preference writes.
        config.rememberPreferences=false
        config.view.fov=48
        config.observer={lat:31,lon:120}
        config.view.maxFov=50
        config.features.speed.enabled=false
        config.state.offsetMinutes=720
        await page.route('**/xunxing.config.toml',route=>route.fulfill({body:stringify(config)}))
        await reload()
        assert.deepEqual(await opening(),{...defaults,fov:48})
        await settings()
        assert.equal(await page.isVisible('#reset-zoom'),false)
        await page.locator('#default-zoom').press('Home')
        assert.equal((await opening()).fov,50)
        assert.equal(await page.evaluate(()=>localStorage.getItem('xunxing.config.toml')),null)
        await reload()
        assert.equal((await opening()).fov,48)
    }finally{await close()}
})().catch(error=>{console.error(error);process.exitCode=1})
