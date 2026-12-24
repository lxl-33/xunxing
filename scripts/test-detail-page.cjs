const assert=require('node:assert/strict')
const {desktop,connect}=require('./fieldsky-gpt.cjs')
const {readFileSync}=require('node:fs')

async function test(){
    const {page,close}=await desktop(true)
    try{
        const errors=[]
        page.on('pageerror',err=>errors.push(String(err)))
        page.setDefaultTimeout(6000)
        const base=readFileSync('web/assets/fieldsky.config.toml','utf8')
        let config=base
        await page.route('**/fieldsky.config.toml',r=>r.fulfill({body:config}))
        const sheet=page.locator('#object-details')
        const back=sheet.locator('footer button').last()
        const reading=sheet.locator('.reading')
        const settled=()=>page.waitForFunction(()=>!document.querySelector('#object-details').classList.contains('resizing'))
        async function checkStar(id){
            const {accent}=require('../web/assets/encyclopedia/index.json')[id]??{}
            const [title,star,theme]=await sheet.evaluate(n=>[
                getComputedStyle(n.querySelector('h2')).color,
                getComputedStyle(n.querySelector('.portrait'),'::after').backgroundColor,
                getComputedStyle(document.querySelector('#verse-title')).color
            ])
            assert.equal(star,title)
            assert.notEqual(title,theme)
            if(accent)assert.equal(title,'rgb('+accent.slice(1).match(/../g).map(n=>parseInt(n,16)).join(', ')+')')
        }
        async function checkTheme(){
            await page.evaluate(()=>document.fonts.ready)
            const readings=await sheet.evaluate(n=>{
                const style=selector=>getComputedStyle(n.querySelector(selector))
                const expected=selector=>getComputedStyle(document.querySelector(selector))
                return [
                    ...n.classList.contains('stellar')?[]:[[style('h2').color,expected('#verse-title').color]],
                    [style('h2').fontFamily,expected('#chat-title').fontFamily],
                    [style('.reading p').fontFamily,expected('#chat-log').fontFamily],
                    [style('.reading p').color,expected('#chat-editor').color],
                    [style('header small').color,getComputedStyle(n).getPropertyValue('--reading-translation').trim()]
                ]
            })
            const last=readings.pop()
            assert.equal(last[0],'rgb('+last[1].slice(1).match(/../g).map(n=>parseInt(n,16)).join(', ')+')')
            for(const [actual,expected] of readings)assert.equal(actual,expected)
        }
        async function full(){
            await settled()
            assert.equal(await sheet.getAttribute('data-level'),'2')
            assert.deepEqual(await sheet.boundingBox(),{x:0,y:0,...page.viewportSize()})
            assert.ok(await page.locator('#sky').isHidden())
            assert.ok(await sheet.locator('.grip').isHidden())
            assert.ok(await reading.evaluate(n=>n.clientHeight>90&&n.scrollWidth<=n.clientWidth+1))
            assert.ok(await sheet.evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.scrollHeight<=n.clientHeight+1))
            assert.ok(await sheet.evaluate(n=>getComputedStyle(n).backgroundColor.startsWith('rgb(')))
            assert.ok(await sheet.locator('.dismiss').isHidden())
            assert.equal(await sheet.locator('footer button').count(),2)
            const title=await sheet.locator('header h2').boundingBox()
            assert.ok(title.y>=(page.viewportSize().height>480?38:20))
            assert.ok(await sheet.locator('header small').evaluate(n=>{
                const rect=n.getBoundingClientRect()
                return rect.bottom<=n.parentElement.getBoundingClientRect().bottom &&
                    n.scrollWidth<=n.clientWidth+1 && n.contains(document.elementFromPoint(rect.x+3,rect.y+rect.height/2))
            }))
            const rect=await back.boundingBox()
            const bar=await sheet.locator('footer').boundingBox()
            assert.ok(Math.abs(rect.x+rect.width-bar.x-bar.width)<1)
            assert.ok(rect.y>page.viewportSize().height-100&&rect.height>=44)
            assert.ok(await back.evaluate(b=>{
                const r=b.getBoundingClientRect()
                return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
            }))
        }
        for(const [style,lang,width,height] of [['mist','zh',390,844],['prince','zh',844,390],['kitty','en',320,620],['mist','en',1024,768],['kitty','zh',390,844],['prince','zh',390,844]]){
            const sample=style+'-'+width
            config=base.replace(/^style = "[^"]+"$/m,'style = "'+style+'"').replace('language = "auto"','language = "'+lang+'"')
            await page.emulateMedia({reducedMotion:width===1024?'reduce':'no-preference'})
            await page.setViewportSize({width,height})
            await page.reload()
            const run=await connect(page)
            await run('sky_city',{city:'成都'})
            await run('sky_speed',{rate:0})
            await run('sky_time',{localTime:'2026-12-19T22:00'})
            assert.equal(await page.locator('html').getAttribute('data-ui'),style)
            await run('sky_details',{id:'HIP 27989'})
            const guide=sheet.locator('.guide-toggle')
            assert.ok(await guide.isVisible())
            for(const item of [sheet,back,guide]){
                assert.equal(await item.evaluate(n=>getComputedStyle(n).borderRadius),'0px')
            }
            for(const item of [back,guide]){
                assert.ok((await item.boundingBox()).height>=44)
                assert.equal(await item.evaluate(n=>getComputedStyle(n).backgroundColor),'rgba(0, 0, 0, 0)')
            }
            await checkTheme()
            await checkStar('HIP 27989')
            await page.screenshot({path:'build/betelgeuse-'+sample+'.png'})
            await guide.click()
            assert.equal(await guide.getAttribute('aria-pressed'),'true')
            await guide.click()
            assert.equal(await guide.getAttribute('aria-pressed'),'false')
            await back.click()
            if(width===1024)assert.equal(await sheet.evaluate(n=>n.getAnimations().length),0)
            await full()
            const head=await sheet.locator('header').boundingBox()
            await page.mouse.move(head.x+50,head.y+18)
            await page.mouse.down()
            await page.mouse.move(head.x+50,head.y+78,{steps:4})
            await page.mouse.up()
            await settled()
            assert.equal(await sheet.getAttribute('data-level'),'1')
            await run('sky_details',{id:'HIP 32349'})
            await checkStar('HIP 32349')
            await back.click()
            await full()
            await sheet.locator('.chapters button').nth(2).click()
            await reading.evaluate(n=>n.scrollTop=n.scrollHeight)
            assert.ok(await reading.evaluate(n=>n.scrollTop>0))
            await sheet.locator('header h2').click()
            await full()
            await sheet.locator('.chapters button').last().click()
            assert.deepEqual(await sheet.locator('.earth-event time').evaluateAll(nodes=>nodes.map(n=>n.dateTime)),
                ['2018-05-05','2018-06-07','2018-05-29','2018-06-18'])
            assert.equal(await sheet.locator('.era-label').innerText(),lang==='zh'?'时代背景':'Historical context')
            await page.screenshot({path:'build/details-'+sample+'.png'})
            await back.click()
            assert.equal(await sheet.getAttribute('data-level'),'1')
            assert.ok(await page.locator('#sky').isVisible())
            await sheet.locator('.earth-link').click()
            await full()
            await page.evaluate(()=>window.dispatchEvent(new Event('fieldSkyDetailsBack')))
            assert.equal(await sheet.getAttribute('data-level'),'1')
            await run('sky_details',{id:'HIP 13268'})
            await checkStar('HIP 13268')
            await sheet.locator('.earth-link').click()
            await sheet.locator('.era-label').waitFor()
            await reading.evaluate(n=>n.scrollTop=n.scrollHeight)
            await full()
            await back.click()
            await settled()
            assert.equal(await sheet.getAttribute('data-level'),'1')
            await run('sky_details',{id:'Ori'})
            await back.click()
            await full()
            await checkTheme()
            await page.screenshot({path:'build/orion-reader-'+sample+'.png'})
            await sheet.locator('.guide-toggle').click()
            assert.equal(await sheet.getAttribute('data-level'),'1')
            assert.equal(await sheet.locator('.guide-toggle').getAttribute('aria-pressed'),'true')
            await back.click()
            await page.keyboard.press('Escape')
            assert.equal(await sheet.getAttribute('data-level'),'1')
            await page.keyboard.press('Escape')
            assert.ok(await sheet.isHidden())
        }
        assert.deepEqual(errors,[])
        console.log('Full-screen reading, scrolling, return, guide and dismissal passed for all three styles')
    }finally{await close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
