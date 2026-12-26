// Run from the project root with playwright-core and Chrome available.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')

async function test(browser,terrain,dynamic,reducedMotion){
    const {parse,stringify}=await import('../web/assets/js/vendor/smol-toml/index.js')
    const config=parse(fs.readFileSync('web/assets/xunxing.config.toml','utf8'))
    config.observer={lat:56,lon:0}
    config.rememberPreferences=false
    config.interface.followTerrain=false
    Object.assign(config.view,{azimuth:180,altitude:8,fov:64,projection:'fixed'})
    config.features.speed.defaultRate=0
    config.features.constellations.fadeMs=0
    for(const feature of Object.values(config.features))if('initial' in feature)feature.initial=false
    // The 15° view would load the faint catalogue and repaint once during
    // the idle check, independently of any terrain animation.
    for(const id of ['starVerse','music','art','zoomStars','milkyWay','directions','starNames','weather'])
        config.features[id].enabled=false
    config.features.atmosphere.initial=true
    Object.assign(config.features.ground,{terrain,dynamic,initial:true})
    const page=await browser.newPage({viewport:{width:420,height:800},timezoneId:'UTC',reducedMotion})
    const errors=[]
    page.on('pageerror',error=>errors.push(error))
    // Freeze the observation date only. The animation clock must keep advancing.
    await page.clock.setFixedTime(new Date('2026-12-22T12:00Z'))
    await page.route('**/*',route=>{
        const url=new URL(route.request().url())
        if(url.origin!=='http://localhost')return route.abort()
        if(url.pathname==='/xunxing.config.toml')return route.fulfill({body:stringify(config)})
        return route.fulfill({path:'web/assets'+(url.pathname==='/'?'/index.html':url.pathname)})
    })
    await page.goto('http://localhost/')
    await page.waitForFunction(()=>typeof window.xunxingTool==='function'&&document.querySelector('#overlay').height===800)
    const result=await page.evaluate(async terrain=>{
        const sky=document.querySelector('#sky').getContext('2d')
        const ground=document.querySelector('#overlay').getContext('2d')
        const state=()=>window.xunxingTool('sky_state',{}).state
        const frames=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
        // The centre of the horizon projects near y=451. Compare the foreground
        // with a patch below the overhanging pine or the cabin roof and front wall.
        const fixed=terrain==='yangtze'?[12,401,54,17]:[195,443,96,32]
        const sample=()=>[ground.getImageData(30,520,360,190).data,ground.getImageData(...fixed).data,
            sky.getImageData(10,180,400,180).data]
        function compare(a,b){
            let delta=0,changed=0,opaque=0
            for(let i=0;i<a.length;i+=4){
                const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
                delta+=d
                if(d>=2)changed++
                if(a[i+3]===255&&b[i+3]===255)opaque++
            }
            const pixels=a.length/4
            return {mean:delta/pixels,changed:changed/pixels,opaque:opaque/pixels}
        }
        function horizon(){
            const data=sky.getImageData(300,410,104,26).data
            const rgb=[0,0,0]
            for(let i=0;i<data.length;i+=4)for(let c=0;c<3;c++)rgb[c]+=data[i+c]
            return rgb.map(sum=>sum*4/data.length)
        }
        async function at(time){
            const result=await window.xunxingTool('sky_time',{localTime:'2026-12-22T'+time})
            if(result.error)throw Error(result.error)
            await frames()
            return horizon()
        }
        await frames()
        const {rate,time,display}=state()
        const day=horizon(),before=sample()
        await wait(1500)
        await frames()
        const after=sample(),end=state().time
        const [foreground,landmark,clouds]=before.map((data,i)=>compare(data,after[i]))
        await window.xunxingTool('sky_switch',{feature:'ground',on:false})
        await frames()
        const skyOnly=horizon()
        async function checkIdle(){
            await frames()
            const clear=ground.clearRect
            let paints=0
            ground.clearRect=function(...args){paints++;return clear.apply(this,args)}
            await wait(260)
            await frames()
            delete ground.clearRect
            if(paints)throw Error('Hidden terrain triggered '+paints+' full redraws')
        }
        await checkIdle()
        await window.xunxingTool('sky_switch',{feature:'ground',on:true})
        await window.xunxingTool('sky_view',{azimuth:180,altitude:80,fov:15})
        await checkIdle()
        await window.xunxingTool('sky_view',{azimuth:180,altitude:8,fov:64})
        const dusk=await at('15:40'),night=await at('23:00')
        return {rate,time,end,terrain:display.terrain,foreground,landmark,clouds,skyOnly,day,dusk,night}
    },terrain)
    await page.close()
    console.log(terrain,{dynamic,reducedMotion,foreground:result.foreground.mean,clouds:result.clouds.mean})
    assert.deepEqual(errors,[])
    assert.equal(result.terrain,terrain)
    assert.equal(result.rate,0)
    assert.equal(result.time,result.end)
    const {foreground,landmark,clouds,skyOnly,day,dusk,night}=result
    assert.ok(foreground.opaque>.99&&landmark.opaque>.9,'both patches should contain terrain')
    assert.ok(landmark.mean<.15,'the cliff or cabin should stay in place')
    if(dynamic&&reducedMotion==='no-preference'){
        assert.ok(foreground.changed>.002&&foreground.mean<15,'expected subtle water or grass motion')
        assert.equal(clouds.mean,0,'ground animation should leave clear skies still')
    }else{
        assert.equal(foreground.mean,0,'disabled motion should leave the foreground still')
        assert.equal(clouds.mean,0,'disabled motion should leave the clouds still')
        assert.deepEqual(skyOnly,day,'hiding the ground should preserve the daylight sky')
    }
    assert.ok(day[2]>night[2]+10,'the daytime horizon should be brighter than at night')
    assert.ok(dusk[0]>night[0]+3&&dusk[0]/dusk[2]>day[0]/day[2],'sunset should warm the horizon')
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        for(const terrain of ['yangtze','cabin']){
            await test(browser,terrain,true,'no-preference')
            await test(browser,terrain,false,'no-preference')
            await test(browser,terrain,true,'reduce')
        }
    }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
