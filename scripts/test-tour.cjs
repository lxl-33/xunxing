const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {desktop,connect}=require('./fieldsky-gpt.cjs')

async function test(){
    const {page,close}=await desktop(true)
    try{
        const errors=[]
        page.on('pageerror',e=>errors.push(e))
        page.setDefaultTimeout(6500)
        await page.setViewportSize({width:320,height:640})
        await page.clock.setFixedTime(new Date('2026-12-22T12:00Z'))
        const base=readFileSync('web/assets/fieldsky.config.toml','utf8')
            .replace('version = 2','version = 2\nobserver = {lat=30,lon=0}')
            .replace('defaultRate = 300','defaultRate = 0').replace('durationMs = 1200','durationMs = 0')
        let fixture=base
        await page.route('**/fieldsky.config.toml',r=>r.fulfill({body:fixture}))
        await page.addInitScript(()=>{
            window.calls=0
            window.speech=[]
            window.FieldSky={configure(){},readState(){return ''},writeConfig(){},setObserver(){},follow(){},
                speakTour(id,text,zh){window.speech.push({id,text,zh})},stopTourVoice(){window.speech.push('stop')},
                languages(){return 'zh-CN'},supportsChat(){return true},chatStep(){window.calls++;throw Error('offline')}}
        })
        await page.reload()
        const run=await connect(page)
        const state=async()=>(await run('sky_state',{})).state
        const step=action=>run('sky_tour_step',{action})
        const winter={route:'winter-hexagon'}
        const checkLayout=async()=>assert.ok(await page.locator('#tour').evaluate(el=>{
            const r=el.getBoundingClientRect()
            return r.width>0&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&el.scrollWidth<=el.clientWidth+1
        }))
        await page.click('#tools-menu summary')
        await page.click('#ai-chat')
        await page.fill('#chat-input','带我游历冬季大钻石')
        await page.press('#chat-input','Enter')
        await page.waitForSelector('#tour')
        assert.equal(await page.isVisible('#chat-editor'),false)
        assert.equal(await page.evaluate(()=>window.calls),0)
        const ids=[37826,37279,32349,24436,21421,24608]
        const checkOverview=async()=>{
            assert.ok((await state()).tour.overview)
            await page.waitForFunction(()=>window.fieldSkyTool('sky_state',{}).state.fov===92)
            for(const hip of ids)assert.ok((await run('sky_position',{id:'HIP '+hip})).inView)
        }
        await checkOverview()
        const opening=await page.innerText('#tour-intro')
        assert.match(opening,/金线.*北河三.*南河三/)
        assert.equal(await page.innerText('#tour-upcoming'),'南河三')
        assert.equal((await step('previous')).error,'first_stop')
        assert.equal(await page.evaluate(()=>window.speech.length),0)
        await page.click('#tour-voice')
        const reading=await page.evaluate(()=>window.speech[0])
        assert.ok(reading.zh&&reading.text.includes('北河三'))
        await checkLayout()
        await page.click('#tour-next')
        assert.equal((await state()).tour.name,'南河三')
        await page.waitForFunction(()=>document.querySelector('#tour-position').textContent.includes('地平线下'))
        assert.equal(await page.evaluate(()=>window.speech.at(-1)),'stop')
        await page.click('#tour-voice')
        await page.evaluate(id=>window.dispatchEvent(new CustomEvent('tourVoiceEnd',{detail:{id,ok:true}})),reading.id)
        assert.equal(await page.getAttribute('#tour-voice','aria-pressed'),'true')
        await page.click('#tour-previous')
        await page.mouse.move(100,125)
        await page.mouse.down()
        await page.mouse.move(165,165,{steps:4})
        await page.mouse.up()
        await page.click('#tour-recenter')
        await checkOverview()
        assert.equal(await page.innerText('#tour-intro'),opening)
        const intros=new Set([opening])
        for(const [i,hip] of ids.entries()){
            if(!i)continue
            await page.click('#tour-next')
            const id='HIP '+hip
            const {tour,selected}=await state()
            assert.deepEqual([tour.title,tour.index,tour.count,tour.id,tour.overview,selected],['冬季大钻石',i+1,6,id,false,id])
            assert.ok((await page.innerText('#tour-name')).includes(tour.name))
            const intro=await page.innerText('#tour-intro')
            assert.ok(intro.trim()&&!intros.has(intro))
            intros.add(intro)
            const pos=await run('sky_position',{id})
            await page.waitForFunction(p=>{
                const s=window.fieldSkyTool('sky_state',{}).state
                return Math.abs(s.altitude-p.altitude)<.01&&Math.abs(s.azimuth-p.azimuth)<.01
            },pos)
            assert.equal((await state()).fov,92)
        }
        await page.click('#tour-next')
        await checkOverview()
        assert.notEqual(await page.innerText('#tour-intro'),opening)
        await page.setViewportSize({width:690,height:320})
        await checkLayout()
        await page.click('#tour-previous')
        assert.equal((await state()).tour.name,'五车二')
        await page.click('#tour-next')
        await page.setViewportSize({width:320,height:640})
        await page.click('#tour-next')
        assert.equal((await state()).tour,null)
        assert.equal(await page.isVisible('#tour'),false)

        assert.equal((await run('sky_tour',{route:'planets'})).tour.id,'Mercury')
        for(const id of ['Venus','Mars','Jupiter','Saturn'])assert.equal((await step('next')).tour.id,id)
        const before=await state()
        const a={target:'木星',intro:'看木星。'},b={target:'HIP 37826',intro:'再看北河三。'}
        const custom=stops=>run('sky_tour_custom',{title:'两站',stops})
        for(const stops of [[a],Array(13).fill(a),[a,{...b,target:'无此天体'}],[a,{...b,target:'Jupiter'}],
            [a,{...b,extra:true}],[a,{...b,intro:' '}],[a,{...b,intro:'星'.repeat(201)}]]){
            assert.ok((await custom(stops)).error)
            assert.deepEqual((await state()).tour,before.tour)
            assert.equal((await state()).selected,before.selected)
        }
        assert.equal((await custom([a,b])).tour.id,'Jupiter')
        assert.equal((await step('next')).tour.name,'北河三')
        assert.equal(await page.innerText('#tour-intro'),b.intro)
        assert.equal((await step('previous')).tour.id,'Jupiter')
        assert.equal((await step('recenter')).tour.index,1)
        assert.equal((await step('exit')).tour,null)

        fixture=base.replace('language = "auto"','language = "en"').replace('winterFov = 92','winterFov = 86')
        await page.reload()
        await connect(page)
        await run('sky_panel',{panel:'search'})
        assert.equal(await page.locator('#results .tour-result').count(),2)
        await page.fill('#query','冬季六边形')
        await page.click('#results button')
        assert.equal((await state()).tour.name,'Pollux')
        assert.ok((await state()).tour.overview)
        await page.waitForFunction(()=>window.fieldSkyTool('sky_state',{}).state.fov===86)
        assert.match(await page.innerText('#tour-intro'),/Gemini/)
        assert.equal((await step('next')).tour.name,'Procyon')
        await run('sky_zoom',{fov:72})
        assert.equal((await step('next')).tour.name,'Sirius')
        await page.waitForFunction(()=>document.querySelector('#tour-position').textContent!=='')
        assert.equal((await state()).fov,72)
        await checkLayout()
        await page.click('#tour-close')
        assert.equal((await state()).tour,null)
        assert.equal((await run('sky_tour',winter)).tour.title,'Winter Hexagon')
        await run('sky_center',{id:'Mars'})
        assert.equal((await state()).tour,null)
        // An older Android TOML receives the feature once, even without encyclopedia cards.
        fixture=base.replace(/^tour = .*$/m,'').replace(/\[features.tour\][^[]+/,'')
            .replace('[features.objectDetails]\nenabled = true','[features.objectDetails]\nenabled = false')
        await page.reload()
        await connect(page)
        assert.equal((await run('sky_tour',winter)).tour.id,'HIP 37826')
        await page.evaluate(()=>window.dispatchEvent(new Event('fieldSkyDetailsBack')))
        assert.equal((await state()).tour,null)
        for(const feature of ['tour','search']){
            fixture=base.replace('[features.'+feature+']\nenabled = true','[features.'+feature+']\nenabled = false')
            await page.reload()
            await connect(page)
            for(const result of [await run('sky_tour',winter),await custom([a,b]),await step('next'),
                await run('sky_tour_list',{}),await run('sky_tour_read',winter)])
                assert.equal(result.error,'feature_disabled')
            assert.equal(await page.isVisible('#tour'),false)
        }
        // Android WebView uses origin storage, independently of preference files.
        fixture=base
        await page.reload()
        await connect(page)
        const examples=JSON.parse(readFileSync('web/GPT.md','utf8').split('### 用 MCP 批量制作游览')[1].split('```json')[1].split('```')[0])
        const save=()=>run('sky_tour_batch',examples)
        await run('sky_panel',{panel:'search'})
        await page.fill('#query','肩与脚')
        assert.equal((await save()).saved.length,2)
        assert.equal((await state()).tour,null)
        await page.click('#results .tour-result')
        assert.equal(await page.innerText('#tour-intro'),examples.tours[1].stops[0].intro)
        await page.click('#tour-next')
        assert.equal((await state()).tour.name,'参宿七')
        fixture=base.replace('allowBatch = true','allowBatch = false')
        await page.reload()
        await connect(page)
        assert.equal((await save()).error,'feature_disabled')
        assert.equal((await run('sky_tour_list',{})).tours.length,4)
        await page.click('#tools-menu summary')
        await page.click('#ai-chat')
        await page.fill('#chat-input','我要找冬季大三角之旅')
        await page.press('#chat-input','Enter')
        await page.waitForSelector('#tour')
        assert.equal((await state()).tour.name,'天狼星')
        assert.equal(await page.evaluate(()=>window.calls),0)
        await page.evaluate(()=>localStorage.setItem('fieldsky.tours.v1','broken'))
        fixture=base
        await page.reload()
        await connect(page)
        assert.equal((await save()).error,'tour_storage_unavailable')
        assert.equal(await page.evaluate(()=>localStorage.getItem('fieldsky.tours.v1')),'broken')
        assert.equal((await run('sky_tour',winter)).tour.name,'北河三')
        assert.deepEqual(errors,[])
        console.log('Offline chat, bilingual tours, centering, overview, custom route validation and feature gates passed')
    }finally{await close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
