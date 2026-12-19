const assert=require('node:assert/strict')
const {desktop,connect,ask,skyTools}=require('./fieldsky-gpt.cjs')
async function test(){
    const {page,close}=await desktop(true)
    try{
        const errors=[]
        page.on('pageerror',e=>errors.push(e))
        const run=await connect(page)
        const config=require('node:fs').readFileSync('web/assets/fieldsky.config.toml','utf8')
        const reverse=(await run('sky_speed',{rate:-1101})).state
        assert.equal(reverse.rate,-1101)
        await page.waitForFunction(t=>Date.parse(window.fieldSkyTool('sky_state',{}).state.time)<t,Date.parse(reverse.time))
        assert.equal((await run('sky_speed',{rate:0})).state.rate,0)
        const view={azimuth:155,altitude:35,fov:42}
        const {state}=await run('sky_view',view)
        for(const k in view)assert.equal(state[k],view[k])
        for(const [name,args] of [['eval',{}],['sky_state',null],['sky_night',{on:'true'}],
            ['sky_speed',{rate:2004}],['sky_speed',{rate:-1102}],['sky_speed',{rate:1.2}],['sky_center',{id:'unknown'}],
            ['sky_view',{...view,fov:0}],['sky_view',{...view,altitude:91}],['sky_state',{extra:0}]]){
            assert.ok((await run(name,args)).error)
        }
        assert.deepEqual((await run('sky_state',{})).state,state)
        await page.route('https://api.open-meteo.com/**',route=>route.fulfill({json:{
            timezone:'Asia/Shanghai',current:{time:1770000000,temperature_2m:22,cloud_cover:37,weather_code:2,wind_speed_10m:4},
            hourly:{time:[]}
        }}))
        assert.equal((await run('sky_city',{city:'成都'})).city,'成都')
        const forecast=await run('sky_weather',{city:'Shanghai'})
        assert.equal(forecast.cloudPercent,37)
        assert.equal(forecast.city,'上海')
        assert.equal((await run('sky_state',{})).state.display.city,'成都')
        assert.equal((await run('sky_weather',{city:'current'})).city,'成都')
        await page.route('https://api.open-meteo.com/**',route=>route.abort())
        assert.equal((await run('sky_weather',{city:'current'})).error,'forecast_unavailable')
        await run('sky_home',{icon:'all',show:false})
        assert.equal(await page.isVisible('#speed'),false)
        await page.mouse.click(350,210)
        assert.equal(await page.isVisible('#speed'),true)
        const call=(name,args)=>({type:'function_call',name,arguments:JSON.stringify(args),call_id:name})
        const layoutReply=await ask('把按钮排到右下',run,'mock',async body=>{
            assert.ok(body.tools.some(tool=>tool.name==='sky_layout'))
            const last=body.input.at(-1)
            if(last.role==='user')return {status:'completed',output:[call('sky_layout',{mode:'right'})]}
            assert.equal(JSON.parse(last.output).iconLayout,'right')
            return {status:'completed',output:[{type:'message',content:[{type:'output_text',text:'已切换到右下竖排'}]}]}
        })
        assert.equal(layoutReply,'已切换到右下竖排')
        assert.equal(await page.locator('main').getAttribute('data-icon-layout'),'right')
        await run('sky_layout',{mode:'bottom'})
        const reply=await ask('定位天狼星',run,'mock',async body=>{
            assert.deepEqual(body.tools,skyTools)
            const last=body.input.at(-1)
            let output
            if(last.role==='user')output=call('sky_search',{query:'天狼星'})
            else{
                assert.equal(last.type,'function_call_output')
                const result=JSON.parse(last.output)
                if(last.call_id==='sky_search'){
                    assert.equal(result.matches[0].id,'HIP 32349')
                    output=call('sky_center',{id:result.matches[0].id})
                }else{
                    assert.equal(last.call_id,'sky_center')
                    assert.equal(result.state.selected,'HIP 32349')
                    assert.notEqual(result.state.azimuth,155)
                    output={type:'message',content:[{type:'output_text',text:'完成'}]}
                }
            }
            return {status:'completed',output:[output]}
        })
        assert.equal(reply,'完成')
        assert.match(await page.locator('#target-name').textContent(),/天狼星/)
        assert.equal((await run('sky_center',{id:'Ori'})).state.selected,'Ori')
        await run('sky_night',{on:true})
        assert.ok(await page.isChecked('#night'))
        await run('sky_night',{on:false})
        assert.ok(await page.isChecked('#sky-natural'))
        assert.equal((await run('sky_live',{})).state.rate,1)
        const {client}=require('./sky-model.cjs')
        const {createServer}=require('./sky-server.cjs')
        const token='test'.repeat(10)
        const server=createServer(token,{model:'mock',responses:false,request:async({messages})=>{
            const last=messages.at(-1)
            if(last.role==='tool'){
                assert.equal(JSON.parse(last.content).state.selected,'Moon')
                return {choices:[{finish_reason:'stop',message:{content:'已居中月球'}}]}
            }
            const action={name:'sky_center',arguments:JSON.stringify({id:'Moon'})}
            return {choices:[{finish_reason:'tool_calls',message:{role:'assistant',tool_calls:[
                {id:'moon',type:'function',function:action}
            ]}}]}
        }})
        server.listen(0,'127.0.0.1')
        await require('node:events').once(server,'listening')
        try{
            const send=client({SKY_SERVER:'http://127.0.0.1:'+server.address().port,SKY_TOKEN:token})
            assert.equal(await send('居中月球',run),'已居中月球')
            assert.equal((await run('sky_state',{})).state.selected,'Moon')
        }finally{server.close()}
        const id='HIP 113368'
        await run('sky_speed',{rate:0})
        await run('sky_center',{id})
        await run('sky_track',{on:true})
        await run('sky_shift',{minutes:60})
        const shifted=await run('sky_position',{id})
        await page.waitForFunction(p=>{
            const {state}=window.fieldSkyTool('sky_state',{})
            return state.trackingTarget&&Math.abs(state.altitude-p.altitude)<.01&&Math.abs(state.azimuth-p.azimuth)<.01
        },shifted)
        await run('sky_track',{on:false})
        assert.equal((await run('sky_guide',{id:'Ori'})).guide.ids.length,3)
        assert.equal(await page.locator('#object-details .guide-toggle').getAttribute('aria-pressed'),'true')
        let fixture=config.replace('[features.skyTools]\nenabled = true\nsunBelow = 12','[features.skyTools]\nenabled = true\nsunBelow = 6')
            .replace('showGuide = true','showGuide = false')
            .replace('[features.target]\nenabled = true','[features.target]\nenabled = false')
            .replace('[features.time]\nenabled = true','[features.time]\nenabled = false')
        await page.route('**/fieldsky.config.toml',route=>route.fulfill({body:fixture}))
        const reload=async()=>{
            await page.reload()
            await page.waitForFunction(()=>typeof window.fieldSkyTool==='function')
        }
        await reload()
        await run('sky_city',{city:'成都'})
        await run('sky_speed',{rate:0})
        assert.equal((await run('sky_plan',{id})).sunBelow,6)
        assert.equal((await run('sky_read',{id:'Ori'})).guide,undefined)
        for(const [name,args] of [['sky_guide',{id:'Ori'}],['sky_guides',{query:'*'}],['sky_track',{on:true}],['sky_shift',{minutes:1}]]){
            assert.equal((await run(name,args)).error,'feature_disabled',name)
        }
        fixture=config.replace('[features.objectDetails]\nenabled = true','[features.objectDetails]\nenabled = false')
        await reload()
        const labels=Object.entries(require('../web/assets/constellation-labels.json'))
        assert.equal(labels.length,88)
        const missing=await page.evaluate(labels=>labels.flatMap(([id,[zh,en]])=>
            [zh,en,id].filter(query=>window.fieldSkyTool('sky_search',{query}).matches[0]?.id!==id)),labels)
        assert.deepEqual(missing,[])
        assert.equal((await run('sky_read',{id:'CMi'})).error,'feature_disabled')
        await run('sky_city',{city:'成都'})
        await run('sky_speed',{rate:0})
        const dog=await run('sky_position',{id:'CMi'})
        const centered=(await run('sky_center',{id:'CMi'})).state
        assert.equal(centered.selected,'CMi')
        assert.equal(Math.round(centered.azimuth*100)/100%360,dog.azimuth)
        assert.equal(Math.round(centered.altitude*100)/100,dog.altitude)
        await run('sky_panel',{panel:'search'})
        await page.fill('#query','大犬座')
        await page.press('#query','Enter')
        assert.equal((await run('sky_state',{})).state.selected,'CMa')
        assert.equal(await page.isVisible('#object-details'),false)
        fixture=fixture.replace('[features.search]\nenabled = true','[features.search]\nenabled = false')
        await reload()
        for(const [name,args] of [['sky_search',{query:'小犬座'}],['sky_center',{id:'CMi'}],['sky_position',{id}],['sky_plan',{id}],['sky_visible',{scope:'sky',limit:1}],
            ['sky_separation',{id,otherId:'Moon'}],['sky_read',{id:'Ori'}],['sky_guide',{id:'Ori'}]]){
            assert.equal((await run(name,args)).error,'feature_disabled',name)
        }
        await page.route('**/fieldsky.config.toml',route=>route.fulfill({
            body:config.replace('[features.skyTools]\nenabled = true','[features.skyTools]\nenabled = false')
        }))
        await page.reload()
        await page.waitForSelector('#panel[open]')
        assert.equal(await page.isVisible('#speed'),false)
        await page.click('#location .editor-head button')
        await page.waitForSelector('#speed[data-rate]')
        assert.equal(await page.evaluate(()=>typeof window.fieldSkyTool),'undefined')
        assert.deepEqual(errors,[])
        console.log('FieldSky browser controls and simulated Responses loop passed')
    }finally{await close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
