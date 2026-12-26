const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {desktop}=require('./xunxing-gpt.cjs')

async function test(){
    const {parse,stringify}=await import('../web/assets/js/vendor/smol-toml/index.js')
    const cfg=parse(readFileSync('web/assets/xunxing.config.toml','utf8'))
    cfg.language='zh'
    cfg.observer={lat:30,lon:120}
    cfg.rememberPreferences=true
    cfg.features.starVerse.styles=['chinese']
    for(const key of ['music','ground','milkyWay'])cfg.features[key].enabled=false
    const work={id:'bridge',style:'chinese',work:'Night sky',author:'Yun',text:'Two stars.',reviews:[
        {credit:'Mira',quote:'Over the bridge.',translation:'在桥的另一边。'},
        {credit:'Arun',note:'Below the water.'}
    ]}
    const {page,close}=await desktop(true)
    try{
        page.setDefaultTimeout(12000)
        await page.setViewportSize({width:360,height:740})
        await page.emulateMedia({reducedMotion:'reduce'})
        await page.route('**/xunxing.config.toml',r=>r.fulfill({body:stringify(cfg)}))
        await page.route('**/verses.json',r=>r.fulfill({json:[work]}))
        await page.route('**/verse-selection.json',r=>r.fulfill({json:[work.id]}))
        const reader=page.locator('#verse-reader')
        const cards=reader.locator('nav .verse-card')
        const mira=cards.filter({hasText:'Mira'})
        const article=reader.locator('article')
        const back=reader.locator('footer button')
        const pressed=async(button,on)=>assert.equal(await button.getAttribute('aria-pressed'),String(on))
        const open=async()=>{
            await page.reload()
            await page.waitForFunction(()=>typeof window.xunxingTool==='function')
            await page.locator('#star-verse button').click()
            await reader.waitFor()
        }
        const saved=async()=>{
            await page.waitForFunction(async()=>{
                const {parse}=await import('./js/vendor/smol-toml/index.js')
                const value=localStorage.getItem('xunxing.config.toml')
                return Boolean(value&&parse(value).state?.verseLikes)
            })
            return parse(await page.evaluate(()=>localStorage.getItem('xunxing.config.toml')))
        }

        await open()
        assert.equal(await reader.locator('.verse-original .verse-like:visible').count(),0)
        assert.equal(await reader.locator('.verse-original .verse-dislike:visible').count(),0)
        assert.equal(await reader.locator('nav .verse-reactions').count(),0)
        await mira.locator('.verse-open').click()
        assert.ok(await reader.locator('nav').isHidden())
        assert.ok(await article.isVisible())
        const detailLike=article.locator('.verse-like')
        const detailDislike=article.locator('.verse-dislike')
        await detailLike.click()
        await pressed(detailLike,true)
        await detailDislike.click()
        await pressed(detailLike,false)
        await pressed(detailDislike,true)
        await page.waitForFunction(async()=>{
            const {parse}=await import('./js/vendor/smol-toml/index.js')
            const value=localStorage.getItem('xunxing.config.toml')
            return Boolean(value&&((parse(value).state?.verseDislikes??[]).length===1))
        })
        await detailDislike.click()
        await pressed(detailDislike,false)
        await detailLike.click()
        await pressed(detailLike,true)
        await back.click()
        assert.ok(await reader.locator('nav').isVisible())
        const state=await saved()
        assert.equal(state.state.verseLikes.length,1)
        assert.equal(state.state.verseDislikes?.length??0,0)

        cfg.features.starVerse.likes=false
        await open()
        assert.equal(await reader.locator('.verse-like:visible').count(),0)
        assert.equal(await reader.locator('.verse-dislike:visible').count(),0)
        await mira.locator('.verse-open').click()
        assert.equal(await article.locator('.verse-like:visible').count(),0)
        assert.equal(await article.locator('.verse-dislike:visible').count(),0)
        console.log('Single-article verse reactions passed')
    }finally{await close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
