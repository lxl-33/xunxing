const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {desktop,connect}=require('./fieldsky-gpt.cjs')

;(async()=>{
    const {page,close}=await desktop(true)
    try{
        page.setDefaultTimeout(15000)
        const {parse,stringify}=await import('../web/assets/js/vendor/smol-toml/index.js')
        const config=parse(readFileSync('web/assets/fieldsky.config.toml','utf8'))
        config.observer={lat:31,lon:120}
        config.features.starVerse.enabled=config.features.music.enabled=false
        config.features.ground.dynamic=false
        config.features.speed.defaultRate=0
        await page.setViewportSize({width:360,height:740})
        await page.route('**/fieldsky.config.toml',route=>route.fulfill({body:stringify(config)}))
        const errors=[]
        page.on('pageerror',e=>errors.push(e.message))
        const reload=async()=>{await page.reload();await connect(page)}
        await reload()
        const run=await connect(page)
        const open=async id=>{
            await page.mouse.click(180,104,{clickCount:7})
            await page.click('#developer-'+id)
            assert.equal(await page.locator('.developer-content > :visible').count(),1)
            assert.ok(await page.locator('.developer-content').evaluate(e=>e.scrollWidth<=e.clientWidth))
            if(process.env.DEVELOPER_PREVIEW)await page.screenshot({path:process.env.DEVELOPER_PREVIEW+'/'+id+'.png'})
        }
        const back=()=>page.click('#custom-ai-close')
        const leave=async()=>{await back();assert(await page.isVisible('#developer-menu'));await back()}
        const press=(id,key)=>page.locator('#'+id).press(key)
        const value=id=>page.innerText('#'+id+'-value')
        await run('sky_time',{localTime:'2026-12-19T02:00'})
        await run('sky_view',{azimuth:180,altitude:60,fov:28})
        await open('display')
        await page.waitForFunction(()=>Number(document.querySelector('#visible-star-count').textContent)>0)
        const count=Number(await page.innerText('#visible-star-count'))
        await press('star-size','End')
        assert.equal(await value('star-size'),'200%')
        await press('faint-rate','End')
        await page.waitForFunction(n=>Number(document.querySelector('#visible-star-count').textContent)>n,count)
        await press('galaxy-contrast','Home')
        await page.waitForSelector('#galaxy-update',{state:'hidden'})
        assert.equal(await value('galaxy-contrast'),'0%')
        await reload()
        await open('display')
        assert.equal(await value('faint-rate'),'3.00')
        assert.equal(await value('star-size'),'200%')
        assert.equal(await value('galaxy-contrast'),'0%')
        await page.route('**/sky/milky-way.webp',route=>route.abort())
        await press('galaxy-contrast','End')
        await page.waitForFunction(()=>document.querySelector('#galaxy-update').textContent.includes('失败'))
        await page.unroute('**/sky/milky-way.webp')
        await leave()
        assert.deepEqual(errors,[])
    }finally{await close()}
})().catch(error=>{console.error(error);process.exitCode=1})
