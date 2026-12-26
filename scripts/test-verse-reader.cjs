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
        await page.route('**/verse-selection.json',r=>pick?r.fulfill({json:[pick]}):r.fallback())
        const reader=page.locator('#verse-reader')
        const visible=reader.locator('article')
        const body=reader.locator('.reading')
        const size=selector=>reader.locator(selector).first().evaluate(n=>parseFloat(getComputedStyle(n).fontSize))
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
        pick=''
        await page.reload()
        await page.locator('#tools-menu > summary').click()
        await page.locator('#verse-control').click()
        const catalog=page.locator('#verse-catalog')
        await catalog.locator('summary').click()
        const picks=JSON.parse(readFileSync('web/assets/verse-selection.json','utf8'))
        await catalog.locator('button').first().waitFor()
        assert.equal(await catalog.locator('button').count(),picks?.length??JSON.parse(readFileSync('web/assets/verses.json','utf8')).length)
        assert.ok(await page.locator('#verse-choices').isHidden())
        await capture('catalog')
        for(const [work,section,excerpt,credit] of [
            ['七杀碑','作者自述与典故','草民之穷由天谴','咏张献忠也。'],
            ['约伯记 9:9','经文注释','步行在海浪之上','What is the exact idea'],
            ['约伯记 38:31','经文注释','你知道天的定例吗','The word bands']
        ]){
            const entry=catalog.locator('button').filter({hasText:work})
            if(!await entry.count())continue // Local selections can omit a work.
            await entry.click()
            assert.equal(await reader.locator('h2').innerText(),work)
            assert.ok((await reader.locator('blockquote').first().innerText()).includes(excerpt))
            assert.equal(await reader.locator('mark').count(),1)
            await reader.locator('nav button').filter({hasText:section}).filter({hasText:credit}).click()
            assert.ok((await visible.innerText()).includes(credit))
            if(section==='经文注释')assert.match(await visible.innerText(),/试译/)
            await back.click()
            await reader.getByText('赏析',{exact:true}).click()
            assert.ok(await visible.locator('p').count()>=3)
            await back.click()
            await back.click()
            assert.ok(await entry.evaluate(n=>document.activeElement===n))
        }
        await catalog.locator('summary').click()
        assert.deepEqual(await page.locator('#verse-choices input:checked').evaluateAll(nodes=>nodes.map(n=>n.value)),['chinese'])
        await page.locator('#verse-picker .editor-head button').click()
        pick='chinese19'
        await open()
        assert.equal(await size('.verse-original blockquote'),22)
        assert.equal(await size('.chapter-summary'),18)
        assert.equal(await size('.chapter-label'),16)
        assert.ok(await body.evaluate(n=>n.scrollWidth<=n.clientWidth))
        await capture('poem')
        const cards=reader.locator('nav button')
        const reviews=cards.filter({hasText:'名家评说'})
        assert.equal(await reviews.count(),2)
        assert.equal(await cards.count(),6)
        assert.match(await reviews.first().innerText(),/梁启超[\s\S]*自怜幽独/)
        await reviews.first().click()
        await capture('essay')
        assert.match(await visible.innerText(),/梁启超/)
        assert.doesNotMatch(await visible.innerText(),/王国维/)
        await back.click()
        await reviews.last().click()
        assert.match(await visible.innerText(),/王国维/)
        assert.doesNotMatch(await visible.innerText(),/梁启超/)
        await visible.locator('summary').first().click()
        assert.match(await visible.locator('details[open]').innerText(),/https:\/\//)
        await back.click()
        await reader.getByText('书中鉴赏',{exact:true}).click()
        assert.match(await visible.locator('h3').innerText(),/谭克.*宋词鉴赏大全集.*235–236 页/)
        assert.equal(await size('article p'),20)
        await capture('long-comment')
        assert.match(await visible.innerText(),/改以花写雪为写灯/)
        assert.match(await visible.locator('p').last().innerText(),/令人拍案。$/)
        await back.click()
        const backgrounds=cards.filter({hasText:'作品背景'})
        assert.equal(await backgrounds.count(),2)
        await backgrounds.last().scrollIntoViewIfNeeded()
        await capture('comments')
        await backgrounds.last().click()
        assert.match(await visible.innerText(),/“阑珊”说的是/)
        assert.doesNotMatch(await visible.innerText(),/正月十五/)
        await back.click()
        assert.ok(await backgrounds.last().evaluate(n=>document.activeElement===n))
        await backgrounds.first().click()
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
        assert.match(await visible.innerText(),/傅思均[\s\S]*Paraphrase/)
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
        cfg.features.starVerse.readerSizePx=40
        cfg.features.starVerse.readerFont='serif'
        cfg.features.starVerse.verses=[{text:'Line',work:'Title',author:'Poet',
            comment:['First','  ','Second'],context:[{title:'Place',text:'A village.\n\nA river.'},
                {text:'Invalid',url:'http://example.org'},'Late spring']}]
        await open()
        assert.equal(await size('.chapter-summary'),26)
        assert.match(await reader.locator('h2').evaluate(n=>getComputedStyle(n).fontFamily),/^"Noto Serif SC"/)
        assert.ok(await body.evaluate(n=>n.scrollWidth<=n.clientWidth))
        assert.equal(await cards.count(),4)
        assert.equal(await cards.filter({hasText:'Background'}).count(),2)
        await cards.filter({hasText:'Place'}).click()
        assert.equal(await visible.locator('p').count(),2)
        await back.click()
        await back.click()
        delete cfg.features.starVerse.readerSizePx
        cfg.features.starVerse.readerFont='unknown'
        cfg.features.starVerse.verses=['One line']
        await open()
        assert.equal(await size('.verse-original blockquote'),22)
        assert.match(await reader.locator('h2').evaluate(n=>getComputedStyle(n).fontFamily),/^"Noto Sans SC"/)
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
