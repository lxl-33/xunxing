const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {desktop,connect}=require('./xunxing-gpt.cjs')
const entries=require('../web/assets/encyclopedia/index.json')
const {stars}=require('../web/assets/catalog.json')
const cases=[
    ['HIP 24436','2026-12-19T00:15'],
    ['HIP 37279','2026-12-19T00:15'],
    ['HIP 11767','2026-05-18T22:00'],
    ['HIP 69673','2026-05-18T22:00']
]

async function test(){
    const {page,close}=await desktop(true)
    try{
        const errors=[]
        page.on('pageerror',e=>errors.push(e))
        page.setDefaultTimeout(6000)
        const base=readFileSync('web/assets/xunxing.config.toml','utf8').replace('durationMs = 1200','durationMs = 0')
        let fixture=base
        await page.route('**/xunxing.config.toml',r=>r.fulfill({body:fixture}))
        const sheet=page.locator('#object-details')
        const frames=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        for(const lang of ['zh','en']){
            const zh=lang==='zh',width=zh?390:360,height=zh?844:740
            const name=id=>stars.find(s=>s[0]===id)[zh?4:5]
            fixture=base.replace('language = "auto"','language = "'+lang+'"')
            await page.setViewportSize({width,height})
            await page.reload()
            const run=await connect(page)
            await run('sky_city',{city:'成都'})
            await run('sky_speed',{rate:0})
            await run('sky_adjust',{setting:'brightness',value:0})
            for(const [id,localTime] of cases){
                const entry=entries[id],guide=entry.guide
                const file='build/'+stars.find(s=>s[0]===id)[5].toLowerCase()+'-'+lang
                await run('sky_time',{localTime})
                const pos=await run('sky_position',{id})
                assert.ok(pos.altitude>10)
                await run('sky_view',{azimuth:pos.azimuth,altitude:pos.altitude,fov:8})
                await frames()
                await page.mouse.click(width/2,height/2)
                await sheet.waitFor()
                assert.equal(await sheet.locator('h2').textContent(),name(id))
                await sheet.locator('.dismiss').click()
                await run('sky_view',{azimuth:180,altitude:45,fov:110})
                await run('sky_panel',{panel:'search'})
                await page.fill('#query',name(id))
                await page.press('#query','Enter')
                await sheet.waitFor()
                assert.equal(await sheet.locator('h2').textContent(),name(id))
                assert.equal((await run('sky_read',{id})).intro,entry[lang].intro)
                assert.equal(await sheet.locator('.open-model').count(),0)
                const toggle=sheet.locator('.guide-toggle')
                if(await toggle.getAttribute('aria-pressed')!=='true')await toggle.click()
                await frames()
                assert.equal(await sheet.locator('.guide-toggle').getAttribute('aria-pressed'),'true')
                await page.screenshot({path:file+'.png'})
                assert.ok(await sheet.locator('.guide-toggle+small').isHidden(),name(id))
                const guides=await run('sky_guides',{query:guide[lang]})
                assert.equal(guides.matches.length,1)
                assert.ok(await sheet.locator('.reading').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
                await sheet.locator('footer button').last().click()
                const chapters=sheet.locator('.chapters button')
                const count=entry[lang].stories.length+2+Number(!!(entry.lightMonths||entry.lightYears))
                assert.equal(await chapters.count(),count)
                for(let i=1;i<count;i++){
                    const kind=await chapters.nth(i).getAttribute('data-chapter')
                    await chapters.nth(i).click()
                    if(kind==='earth'){
                        await sheet.locator('.earth-event').first().waitFor()
                        const n=await sheet.locator('.earth-event').count()
                        if(entry.lightMonths)assert.deepEqual(
                            await sheet.locator('.earth-event time').evaluateAll(rows=>rows.map(t=>t.dateTime).sort()),
                            ['2015-06-09','2015-06-13','2015-07-14','2015-07-14','2015-07-31'])
                        else assert.ok(n>=2&&n<=5)
                        await page.screenshot({path:file+'-earth.png'})
                    }else assert.ok(await sheet.locator('.story-panel cite').count())
                    if(kind==='poem'||kind==='observation')assert.equal(await sheet.locator('blockquote').textContent(),entry[lang][kind].quote)
                    const area=sheet.locator('.reading')
                    assert.ok(await area.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
                    await area.evaluate(n=>n.scrollTop=n.scrollHeight)
                    await sheet.locator('footer button').last().click()
                }
                await chapters.first().click()
                await run('sky_night',{on:true})
                await sheet.locator('.related button').first().click()
                assert.equal(await sheet.locator('h2').textContent(),name(entry.related))
                assert.equal((await run('sky_state',{})).state.night,true)
                await sheet.locator('.dismiss').click()
                await run('sky_night',{on:false})
            }
        }
        assert.deepEqual(errors,[])
        console.log(cases.length+' bilingual cards: tap, search, unique guides, chapters, timeline, night and related links passed')
    }finally{await close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
