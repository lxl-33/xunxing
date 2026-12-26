const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {desktop,connect}=require('./xunxing-gpt.cjs')

async function test(){
    const {page,close}=await desktop(true)
    try{
        const errors=[]
        page.on('pageerror',e=>errors.push(String(e)))
        page.setDefaultTimeout(12000)
        const config=readFileSync('web/assets/xunxing.config.toml','utf8').replace('language = "auto"','language = "zh"')
        await page.route('**/xunxing.config.toml',r=>r.fulfill({body:config}))
        await page.setViewportSize({width:390,height:844})
        await page.reload()
        const run=await connect(page)
        await run('sky_city',{city:'成都'})
        await run('sky_speed',{rate:0})
        const sheet=page.locator('#object-details')
        for(const [id,name,time,myth] of [['Sun','太阳','13:00','夸父'],['Moon','月球','20:00','嫦娥']]){
            await run('sky_time',{localTime:'2026-12-19T'+time})
            const {azimuth,altitude}=await run('sky_position',{id})
            assert.ok(altitude>10,JSON.stringify({id,altitude}))
            await run('sky_view',{azimuth,altitude,fov:64})
            await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
            await page.mouse.click(195,422)
            await sheet.waitFor()
            assert.equal(await sheet.locator('h2').textContent(),name)
            await page.waitForFunction(()=>window.xunxingTool('sky_state',{}).state.fov<3)
            const before=(await run('sky_state',{})).state.fov
            await page.mouse.move(195,(await sheet.boundingBox()).y/2)
            await page.mouse.wheel(0,-500)
            await page.waitForFunction(f=>window.xunxingTool('sky_state',{}).state.fov<f*.9,before)
            await page.screenshot({path:'build/preview/'+id+'-detail.png'})
            await sheet.locator('footer button').last().click()
            await sheet.locator('.chapters button').nth(1).click()
            assert.ok((await sheet.locator('.story-panel').innerText()).includes(myth))
            await sheet.locator('footer button').last().click()
            await sheet.locator('footer button').last().click()
            await sheet.locator('.dismiss').click()
            console.log(id,'tap, zoom and myth passed')
        }
        assert.deepEqual(errors,[])
    }finally{await close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
