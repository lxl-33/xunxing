const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {desktop}=require('./xunxing-gpt.cjs')

async function test(){
    const {parse,stringify}=await import('../web/assets/js/vendor/smol-toml/index.js')
    const cfg=parse(readFileSync('web/assets/xunxing.config.toml','utf8'))
    cfg.language='zh'
    cfg.observer={lat:30,lon:120}
    cfg.rememberPreferences=false
    cfg.features.starVerse.styles=['chinese']
    for(const key of ['music','ground','milkyWay'])cfg.features[key].enabled=false
    const {page,close}=await desktop(true)
    try{
        page.setDefaultTimeout(12000)
        await page.emulateMedia({reducedMotion:'reduce'})
        let pick='chinese19'
        await page.route('**/xunxing.config.toml',r=>r.fulfill({body:stringify(cfg)}))
        await page.route('**/verse-selection.json',r=>r.fulfill({json:[pick]}))
        const reader=page.locator('#verse-reader')
        const visible=reader.locator('article')
        const body=reader.locator('.reading')
        const back=reader.locator('footer button')
        const open=async()=>{
            await page.reload()
            await page.locator('#star-verse button').click()
            await reader.waitFor()
            await page.evaluate(()=>document.fonts.ready)
            assert.ok(await reader.evaluate(n=>n.offsetWidth===innerWidth&&n.offsetHeight===innerHeight),'full page')
            assert.ok(await visible.isHidden())
            assert.equal(await page.locator('dialog[open]').count(),0)
            assert.ok(await reader.locator('.verse-original').isVisible())
            assert.equal(await reader.locator('.verse-original p:not(.verse-translation)').count(),0)
        }
        const capture=async name=>{
            if(process.env.READING_PREVIEW)await page.screenshot({path:'build/verse-review/'+name+'.png'})
        }
        await page.setViewportSize({width:390,height:844})
        await open()
        await capture('poem')
        assert.equal(await reader.locator('nav button').count(),3)
        await reader.getByText('名家评说',{exact:true}).click()
        await capture('essay')
        assert.match(await visible.innerText(),/梁启超/)
        assert.match(await visible.innerText(),/王国维/)
        await visible.locator('summary').first().click()
        assert.match(await visible.locator('details[open]').innerText(),/https:\/\//)
        await back.click()
        await reader.getByText('书中鉴赏',{exact:true}).click()
        assert.match(await visible.locator('h3').innerText(),/谭克.*宋词鉴赏大全集.*235–236 页/)
        assert.match(await visible.innerText(),/改以花写雪为写灯/)
        assert.match(await visible.locator('p').last().innerText(),/令人拍案。$/)
        await back.click()
        await reader.getByText('作品背景',{exact:true}).click()
        assert.match(await visible.innerText(),/元夕/)
        await page.evaluate(()=>window.dispatchEvent(new Event('xunxingDetailsBack')))
        assert.ok(await reader.locator('nav').isVisible())
        await page.evaluate(()=>window.dispatchEvent(new Event('xunxingDetailsBack')))
        await reader.waitFor({state:'hidden'})
        await page.setViewportSize({width:740,height:340})
        cfg.language='en'
        pick='sky-river'
        await open()
        await reader.getByText('Critical views',{exact:true}).click()
        assert.match(await visible.innerText(),/傅思均.*Paraphrase/)
        await visible.locator('summary').click()
        assert.match(await visible.locator('details[open]').innerText(),/https:\/\/weread\.qq\.com\/web\/reader\//)
        await back.click()
        await reader.getByText('Book commentary',{exact:true}).click()
        assert.match(await visible.locator('h3').innerText(),/傅思均.*全文/)
        assert.match(await visible.locator('p').first().innerText(),/^公元765年/)
        assert.match(await visible.locator('p').last().innerText(),/互藏其宅的一个范例。$/)
        await back.click()
        await back.click()
        pick='sky-dreamboat'
        await open()
        await reader.getByText('Reading',{exact:true}).click()
        assert.ok(await body.evaluate(n=>n.scrollWidth<=n.clientWidth&&n.clientHeight>0))
        assert.match(await visible.innerText(),/银河/)
        await page.keyboard.press('Escape')
        assert.ok(await reader.locator('nav').isVisible())
        await page.keyboard.press('Escape')
        await reader.waitFor({state:'hidden'})
        cfg.features.starVerse.styles=['custom']
        cfg.features.starVerse.verses=[{text:'One line',work:'Title',author:'Poet',
            reviewCredit:'Reader, Book, p. 42',reviewText:'A long paragraph. '.repeat(12)+'\n\nSecond paragraph.\n\n'+'Text. '.repeat(600)}]
        await page.setViewportSize({width:320,height:568})
        await open()
        const book=reader.locator('nav button')
        await book.click()
        assert.equal(await visible.locator('p').count(),3)
        await body.evaluate(n=>n.scrollTop=560)
        const head=await reader.locator('header').boundingBox()
        await page.mouse.move(40,head.y+20)
        await page.mouse.down()
        await page.mouse.move(40,head.y+75)
        await page.mouse.up()
        assert.ok(await book.isVisible())
        await book.click()
        assert.equal(await body.evaluate(n=>n.scrollTop),560)
        await back.click()
        await back.click()
        cfg.features.starVerse.verses=['One line']
        await open()
        assert.equal(await reader.locator('nav button:visible').count(),0)
        assert.equal(await reader.locator('.verse-original blockquote').innerText(),'One line')
        await back.click()
        await reader.waitFor({state:'hidden'})
        cfg.features.starVerse.enabled=false
        await page.reload()
        await page.waitForFunction(()=>typeof window.xunxingTool==='function')
        assert.ok(await page.locator('#star-verse').isHidden())
    }finally{await close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
