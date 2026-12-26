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
        const original=reader.locator('.verse-original .verse-like')
        const cards=reader.locator('nav .verse-card')
        const mira=cards.filter({hasText:'Mira'})
        const like=mira.locator('.verse-like')
        const article=reader.locator('article')
        const detailLike=article.locator('.verse-like')
        const back=reader.locator('footer button')
        const likes=page.locator('#verse-likes')
        const items=likes.locator('button')
        const pressed=async(button,on)=>assert.equal(await button.getAttribute('aria-pressed'),String(on))
        async function open(){
            await page.reload()
            await page.waitForFunction(()=>typeof window.xunxingTool==='function')
            await page.locator('#star-verse button').click()
            await reader.waitFor()
        }
        async function picker(){
            await back.click()
            await page.locator('#tools-menu > summary').click()
            await page.locator('#verse-control').click()
            await page.locator('#verse-picker').waitFor()
        }
        async function saved(count){
            await page.waitForFunction(async n=>{
                const {parse}=await import('./js/vendor/smol-toml/index.js')
                const value=localStorage.getItem('xunxing.config.toml')
                return value&&(parse(value).state.verseLikes??[]).length===n
            },count,{polling:100})
            return parse(await page.evaluate(()=>localStorage.getItem('xunxing.config.toml')))
        }

        await open()
        await pressed(original,false)
        await original.click()
        await pressed(original,true)
        await pressed(like,false)
        await like.click()
        await pressed(like,true)
        assert.ok(await article.isHidden())
        await mira.locator('.verse-open').click()
        await pressed(detailLike,true)
        await detailLike.click()
        await pressed(detailLike,false)
        await back.click()
        await pressed(like,false)
        await pressed(original,true)
        await like.click()
        const first=await saved(2)
        assert.equal(new Set(first.state.verseLikes).size,2)
        assert.ok(first.state.verseLikes.every(key=>typeof key==='string'))

        // Keep the bundled TOML unchanged so this reload reads real browser preferences.
        work.reviews.reverse()
        await open()
        await pressed(original,true)
        await pressed(like,true)
        await pressed(cards.filter({hasText:'Arun'}).locator('.verse-like'),false)
        const prefs=await saved(2)
        prefs.language='en'
        await page.evaluate(value=>localStorage.setItem('xunxing.config.toml',value),stringify(prefs))
        await open()
        assert.match(await mira.innerText(),/Critical views/)
        await pressed(like,true)
        await picker()
        await likes.locator('summary').click()
        await items.first().waitFor()
        assert.equal(await items.count(),2)
        await items.filter({hasText:/Mira|Over the bridge/}).click()
        assert.ok(await article.isVisible())
        assert.match(await article.innerText(),/Over the bridge/)
        await pressed(detailLike,true)
        await detailLike.click()
        await back.click()
        await pressed(like,false)
        await pressed(original,true)
        await back.click()
        await likes.waitFor()
        assert.equal(await items.count(),1)
        await items.click()
        assert.ok(await article.isHidden())
        await original.click()
        await pressed(original,false)
        await back.click()
        await likes.waitFor()
        assert.equal(await items.count(),0)
        await saved(0)
        await open()
        await pressed(original,false)
        await pressed(like,false)

        cfg.rememberPreferences=false
        await open()
        await like.click()
        await pressed(like,true)
        await open()
        await pressed(like,false)

        cfg.features.starVerse.likes=false
        await open()
        assert.equal(await reader.locator('.verse-like:visible').count(),0)
        await mira.locator('.verse-open').click()
        assert.ok(await article.isVisible())
        assert.equal(await article.locator('.verse-like:visible').count(),0)
        await back.click()
        await picker()
        assert.ok(await likes.isHidden())
    }finally{await close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
