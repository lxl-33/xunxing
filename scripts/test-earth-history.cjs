const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {desktop,connect}=require('./fieldsky-gpt.cjs')
const {lightJourney}=require('../web/assets/js/details.js')
const {annualEvents,eraStories,yearLabel}=require('../web/assets/js/earth-history.js')
const data=require('../web/assets/encyclopedia/years.json')
const date=+new Date(2026,0,31)
for(const [distance,year,label] of [[80,1946,'1946 年'],[2000,26,'公元 26 年'],[2026,0,'公元前 1 年'],[2027,-1,'公元前 2 年']]){
    const d=lightJourney(date,distance*12,[]).departure
    assert.equal(d.getFullYear(),year)
    assert.equal(yearLabel(year,true),label)
}
const bce=lightJourney(date,2026*12+1,[]).departure
assert.equal(bce.getFullYear(),-1)
assert.equal(bce.getMonth(),11)
assert.equal(yearLabel(-1,false),'2 BCE')
for(const e of [...Object.values(data.events).flat(),...data.periods]){
    assert.equal(new URL(e.source).protocol,'https:')
    for(const lang of ['zh','en']){
        assert.equal(e[lang].length,3)
        assert.ok(e[lang].every(part=>part.trim().length))
        assert.equal(/\p{Script=Han}/u.test(e[lang].join('')),lang==='zh')
    }
    if('from' in e)assert.ok(e.from<=e.to)
}
assert.ok(!('eclipses' in data))
assert.doesNotMatch(JSON.stringify(data),/日[全偏环]?食|solar eclipse/i)
assert.equal(annualEvents(data,1946,true)[0][1],'重庆召开政治协商会议')
assert.match(annualEvents(data,26,true)[2][2],/被卖的子女/)
assert.match(annualEvents(data,906,true)[0][2],/郭应图/)
assert.match(annualEvents(data,1026,true)[0][2],/两石米/)
assert.match(annualEvents(data,1166,true)[0][1],/田地/)
assert.match(annualEvents(data,1579,true)[0][1],/书院/)
for(const zh of [true,false]){
    for(let year=-13000;year<=2025;year++){
        const rows=annualEvents(data,year,zh),context=eraStories(data,year,zh)
        assert.ok(rows.length<=5&&context.length<=2,year)
        assert.ok(rows.length||context.length,year)
        if(year>=1917)assert.ok(rows.length,year)
    }
    assert.deepEqual(annualEvents(data,825,zh),[])
    assert.deepEqual(eraStories(data,3000,zh),[])
    assert.deepEqual(annualEvents(data,3000,zh),[])
}
console.log('Chinese and world history, period boundaries, BCE and annual records passed')

async function test(){
    const {page,close}=await desktop(true)
    try{
        const errors=[]
        page.on('pageerror',e=>errors.push(String(e)))
        page.setDefaultTimeout(7000)
        await page.setViewportSize({width:390,height:844})
        const config=readFileSync('web/assets/fieldsky.config.toml','utf8')
        let fixture=config
        await page.route('**/fieldsky.config.toml',r=>r.fulfill({body:fixture}))
        const sheet=page.locator('#object-details')
        for(const zh of [true,false]){
            fixture=config.replace('language = "auto"',zh?'language = "zh"':'language = "en"')
            await page.reload()
            const run=await connect(page)
            await run('sky_city',{city:'成都'})
            await run('sky_speed',{rate:0})
            await run('sky_time',{localTime:'2026-12-19T22:00'})
            for(const [id,match,file] of [['HIP 102333',zh?/西南联大在昆明告别/:/farewell in Kunming/,'80'],['HIP 77645',zh?/洛阳建高庙/:/temple in Luoyang/,'2000']]){
                await run('sky_details',{id})
                await sheet.locator('.earth-link').click()
                await sheet.locator('.earth-event').first().waitFor()
                assert.match(await sheet.locator('.story-panel').innerText(),match)
                if(file==='80')assert.equal(await sheet.locator('.era-label').innerText(),zh?'同年 · 世界':'Elsewhere that year')
                assert.ok(await sheet.locator('.reading').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
                await page.screenshot({path:'build/year-'+file+(zh?'-zh':'-en')+'.png'})
            }
            await run('sky_time',{localTime:'2027-12-19T22:00'})
            await sheet.locator('.story-panel').getByText(zh?'赤眉军在宜阳投降':'The Red Eyebrows surrender').waitFor()
            await run('sky_time',{localTime:'2026-12-19T22:00'})
            for(const [id,file] of [['HIP 13268','1026'],['HIP 38957','826']]){
                await run('sky_details',{id})
                await sheet.locator('.earth-link').click()
                await sheet.locator('.era-label').waitFor()
                const panel=sheet.locator('.story-panel')
                assert.match(await panel.innerText(),new RegExp(file))
                assert.equal(await panel.locator('.earth-event:has(~.era-label)').count(),file==='826'?1:2)
                assert.ok(await sheet.locator('.reading').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
                await page.screenshot({path:'build/history-'+file+(zh?'-zh':'-en')+'.png'})
            }
            await run('sky_time',{localTime:'2025-12-19T22:00'})
            await sheet.locator('.story-panel h3').filter({hasText:/825/}).waitFor()
            assert.equal(await sheet.locator('.earth-event:has(~.era-label)').count(),0)
            assert.equal(await sheet.locator('.era-label ~ .earth-event').count(),2)
            await run('sky_details',{id:'HIP 27989'})
            await sheet.locator('.star-data dd').first().waitFor({state:'attached'})
            assert.ok(await sheet.locator('.earth-link').isHidden())
        }
        fixture=config.replace('showLightTravel = true','showLightTravel = false')
        await page.reload()
        const run=await connect(page)
        await run('sky_city',{city:'成都'})
        for(const id of ['HIP 77645','HIP 32349']){
            await run('sky_details',{id})
            await sheet.locator('.star-data dd').first().waitFor({state:'attached'})
            assert.ok(await sheet.locator('.earth-link').isHidden())
            assert.equal(await sheet.locator('[data-chapter="4"]').count(),0)
        }
        assert.deepEqual(errors,[])
        console.log('80.2 and 2000 ly, dynamic sky date, both languages, unknown distance and opt-out passed')
    }finally{await close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
