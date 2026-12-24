const assert=require('node:assert/strict')
const {desktop,connect}=require('./fieldsky-gpt.cjs')
const {readFileSync}=require('node:fs')

;(async()=>{
    const {page,close}=await desktop(true)
    try{
        const {parse,stringify}=await import('../web/assets/js/vendor/smol-toml/index.js')
        const config=parse(readFileSync('web/assets/fieldsky.config.toml','utf8'))
        const run=await connect(page)
        const opening=()=>page.evaluate(()=>{
            const {fov,rate,time}=window.fieldSkyTool('sky_state',{}).state
            return {fov,rate,live:Math.abs(Date.parse(time)-Date.now())<1000}
        })
        const reload=async()=>{await page.reload();await connect(page)}
        const change=async()=>{
            await run('sky_speed',{rate:0})
            await run('sky_shift',{minutes:-1440})
            await run('sky_zoom',{fov:2})
            assert.deepEqual(await opening(),{fov:2,rate:0,live:false})
        }
        const defaults={fov:64,rate:1,live:true}
        // Simulate an old Android TOML, where view.fov held the last gesture.
        const old=parse(stringify(config))
        delete old.guide.reopen
        old.observer={lat:31,lon:120}
        old.view.fov=2
        old.view.azimuth=123
        old.features.speed.defaultRate=300
        old.state.offsetMinutes=-1440
        await page.evaluate(value=>localStorage.setItem('fieldsky.config.toml',value),stringify(old))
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
        await page.evaluate(()=>window.dispatchEvent(new CustomEvent('fieldSkyReopen')))
        assert.deepEqual(await opening(),defaults)
        // Custom defaults still work without preference writes.
        config.rememberPreferences=false
        config.view.fov=48
        config.features.speed.enabled=false
        config.state.offsetMinutes=720
        await page.route('**/fieldsky.config.toml',route=>route.fulfill({body:stringify(config)}))
        await reload()
        assert.deepEqual(await opening(),{...defaults,fov:48})
        assert.equal(await page.evaluate(()=>localStorage.getItem('fieldsky.config.toml')),null)
    }finally{await close()}
})().catch(error=>{console.error(error);process.exitCode=1})
