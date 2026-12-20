// One JSON line per completed round. See TESTING.md for the comparison protocol.
// Usage: node scripts/bench-android.cjs [all|day|summer-night|pan|resources] [seconds per scene]
// Foreground debug build, one device or ANDROID_SERIAL. Omit the scene to run all.
// One temporary, unsaved configuration. The normal page is reloaded in finally.
const {android}=require('./fieldsky-gpt.cjs')
const {execFileSync}=require('node:child_process')
const {createHash}=require('node:crypto')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const shell=(...args)=>execFileSync('adb',['shell',...args],{encoding:'utf8',timeout:5000})
function displayed(){
    const report=shell('dumpsys','gfxinfo','org.xunxing.app','framestats')
    const times=new Set()
    let index=-1
    for(const row of report.split('\n')){
        if(row.startsWith('Flags,'))index=row.split(',').indexOf('DisplayPresentTime')
        if(index<0||!/^\d+,/.test(row))continue
        const time=Number(row.split(',')[index])
        if(time>0&&Number.isSafeInteger(time))times.add(time/1e6)
    }
    return [...times].sort((a,b)=>a-b)
}
function stats(times){
    if(times.length<3)return null
    const intervals=times.slice(1).map((v,i)=>v-times[i]).sort((a,b)=>a-b)
    const pct=n=>+intervals[Math.floor((intervals.length-1)*n)].toFixed(1)
    const fps=1000*intervals.length/(times.at(-1)-times[0])
    return {frames:times.length,fps:+fps.toFixed(2),p50:pct(.5),p95:pct(.95),p99:pct(.99),over25:intervals.filter(v=>v>25).length}
}
// Capture both halves of this app's WebView. Never include unrelated browser processes.
function memory(){
    const rows=shell('ps','-A','-o','PID,NAME').trim().split('\n').map(r=>r.trim().split(/\s+/))
    const processes=rows.filter(([,n])=>n==='org.xunxing.app'||n?.startsWith('org.xunxing.app:')&&n.includes('sandboxed_process'))
    assert(processes.some(([,n])=>n==='org.xunxing.app'),'missing app process')
    const samples=processes.map(([pid])=>{
        const report=shell('dumpsys','meminfo',pid)
        const match=report.match(/TOTAL PSS:\s+(\d+)/)
        assert(match,'missing PSS for '+pid)
        return Number(match[1])
    })
    return {pssKiB:samples.reduce((a,b)=>a+b,0),processes:samples.length}
}
// sky_time expects the device's local wall clock. Both suites target the same instant.
const localTime=(page,time)=>page.evaluate(time=>{
    const date=new Date('2026-06-21T'+time+'+08:00')
    return new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,16)
},time)
async function resources(page){
    for(let n=0;n<40&&!await page.evaluate(()=>window.firstSky);n++)await wait(100)
    const initial=await page.evaluate(()=>({
        webViewFirstDrawMs:Math.round(window.firstSky??0),width:document.querySelector('#overlay').width,
        fixture:window.benchmarkActive,visible:!document.hidden,rate:window.fieldSkyTool('sky_state',{}).state.rate
    }))
    assert(initial.fixture&&initial.visible&&initial.webViewFirstDrawMs>0&&initial.rate===300,'test scene did not render')
    const tool=(name,args)=>page.evaluate(async([name,args])=>{
        if(document.hidden||window.interrupted)throw Error('Scene interrupted')
        const t=performance.now()
        const result=await window.fieldSkyTool(name,args)
        if(result.error)throw Error(result.error)
        return Math.round(performance.now()-t)
    },[name,args])
    async function sample(){
        await wait(1200)
        const dom=await page.evaluate(()=>{
            if(document.hidden||window.interrupted)throw Error('Scene interrupted')
            const images=[...document.querySelectorAll('#plates img')]
            return {images:images.length,loaded:new Set(images.filter(i=>i.src).map(i=>i.src)).size}
        })
        const readings=[memory(),memory(),memory()].sort((a,b)=>a.pssKiB-b.pssKiB)
        assert(readings.every(r=>r.processes===readings[0].processes),'unstable process count')
        return {...dom,...readings[1]}
    }
    await tool('sky_speed',{rate:0})
    await tool('sky_time',{localTime:await localTime(page,'23:00')})
    const cabin=await sample()
    const switches=[]
    for(let n=0;n<8;n++){
        switches.push(await tool('sky_terrain',{terrain:n%2?'cabin':'yangtze'}))
        await wait(180)
    }
    const afterSwitches=await sample()
    await tool('sky_theme',{theme:'moonlight'})
    for(let azimuth=0;azimuth<360;azimuth+=30){
        await tool('sky_view',{azimuth,altitude:32,fov:64})
        await wait(210)
    }
    const moonlight=await sample()
    assert(await page.evaluate(()=>!document.hidden&&!window.interrupted),'Scene interrupted')
    return {webViewFirstDrawMs:initial.webViewFirstDrawMs,cabin,terrainLoadMs:switches,afterSwitches,moonlight}
}
async function run(){
    const profile=process.argv[2]==='resources'
    const scenes=[['summer-night','23:00',27,false],['pan','23:00',27,true],['day','12:00',16,false]]
    const selected=scenes.filter(([name])=>!process.argv[2]||process.argv[2]==='all'||process.argv[2]===name)
    const duration=Number(process.argv[3]??5)*1000
    assert(profile||selected.length&&duration>=3000&&duration<=120000,'expected all, day, summer-night, pan or resources and 3–120 seconds')
    const {parse,stringify}=await import('../web/assets/js/vendor/smol-toml/index.js')
    const config=parse(fs.readFileSync('web/assets/fieldsky.config.toml','utf8'))
    Object.assign(config,{rememberPreferences:false,observer:{lat:31,lon:120},state:{}})
    // A style's mapped landscape otherwise takes precedence over ground.terrain.
    config.interface.followTerrain=false
    config.theme.active='classical'
    Object.assign(config.view,{azimuth:180,altitude:25,fov:64,projection:'fixed'})
    config.magnitude.value=3.9
    config.features.speed.defaultRate=300
    Object.assign(config.features.ground,{enabled:true,initial:true,terrain:'cabin',dynamic:true})
    for(const key of ['starVerse','music'])config.features[key].enabled=false
    for(const key of ['centerArt','centerLines','centerNames'])config.features[key].initial=true
    for(const key of ['art','lines','constellationNames'])config.features[key].initial=false
    const toml=stringify(config)
    const {page,close}=await android()
    let session,identifier
    async function ready(){
        for(let n=0;n<60;n++){
            if(await page.evaluate(()=>typeof window.fieldSkyTool==='function'))return
            await wait(180)
        }
        throw Error(await page.evaluate(()=>[document.hidden,document.querySelector('#status')?.textContent,document.readyState].join(' ')))
    }
    try{
        assert.equal(await page.evaluate(()=>document.hidden),false,'bring FieldSky to the foreground')
        session=await page.context().newCDPSession(page)
        await session.send('Page.enable')
        await session.send('Runtime.enable')
        const fixture=(toml,profile)=>{
            const fetch=window.fetch.bind(window)
            window.fetch=(url,options)=>url==='fieldsky.config.toml'?Promise.resolve(new Response(toml)):fetch(url,options)
            window.benchmarkActive=true
            document.addEventListener('pointerdown',e=>{if(e.isTrusted)window.interrupted=true},true)
            document.addEventListener('visibilitychange',()=>{if(document.hidden)window.interrupted=true})
            if(!profile)return
            const proto=CanvasRenderingContext2D.prototype
            const clear=proto.clearRect
            proto.clearRect=function(...args){
                if(this.canvas.id==='overlay'){
                    proto.clearRect=clear
                    queueMicrotask(()=>{window.firstSky=performance.now()})
                }
                return clear.apply(this,args)
            }
        }
        ;({identifier}=await session.send('Page.addScriptToEvaluateOnNewDocument',{source:'('+fixture+')('+JSON.stringify(toml)+','+profile+')'}))
        await page.reload({waitUntil:'domcontentloaded',timeout:10000})
        await ready()
        assert(await page.evaluate(()=>window.benchmarkActive),'WebView did not load the temporary configuration')
        const environment=await page.evaluate(()=>{
            const {display,rate,timezone}=window.fieldSkyTool('sky_state',{}).state
            return {timezone,userAgent:navigator.userAgent,size:[innerWidth,innerHeight],dpr:devicePixelRatio,
                reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,rate,terrain:display.terrain,
                ground:display.ground,layers:display.layers,galaxy:display.milkyWay,theme:display.theme}
        })
        assert(!environment.reducedMotion&&environment.rate===300&&environment.ground&&environment.terrain==='cabin',
            'expected dynamic cabin at 300× with reduced motion off')
        assert.equal(environment.theme,'classical')
        for(const layer of ['art','lines','names'])assert.equal(environment.layers[layer],'center',layer)
        Object.assign(environment,{model:shell('getprop','ro.product.model').trim(),android:shell('getprop','ro.build.version.release').trim(),
            config:createHash('sha256').update(toml).digest('hex'),durationMs:profile?null:duration})
        if(profile)return {environment,resources:await resources(page)}
        const results={}
        for(const [name,time,alt,pan] of selected){
            await page.evaluate(async({localTime,alt})=>{
                window.fieldSkyTool('sky_speed',{rate:300})
                const result=await window.fieldSkyTool('sky_time',{localTime})
                if(result.error)throw Error(result.error)
                const view=window.fieldSkyTool('sky_view',{azimuth:180,altitude:alt,fov:64})
                if(view.error)throw Error(view.error)
            },{localTime:await localTime(page,time),alt})
            await wait(1400)
            const initial=displayed().at(-1)??0
            const times=new Set()
            const frames=await Promise.all([page.evaluate(async({pan,duration})=>{
                const raf=[],draw=[]
                let moved=false
                const start=performance.now()
                // Observe actual rendering operations, including frames with unchanged readouts.
                const ctx=document.getElementById('overlay').getContext('2d')
                const clear=ctx.clearRect
                ctx.clearRect=function(...args){draw.push(performance.now());return clear.apply(this,args)}
                // Synthetic pointer events have no OS pointer to capture. Send the
                // gesture directly to the same element as a captured finger.
                const sky=document.getElementById('sky')
                const touch=(type,x)=>sky.dispatchEvent(new PointerEvent(type,{pointerId:42,clientX:x,clientY:385,pointerType:'touch',buttons:1}))
                if(pan){
                    sky.setPointerCapture=()=>{}
                    try{touch('pointerdown',205)}finally{delete sky.setPointerCapture}
                }
                try{
                    while(performance.now()-start<duration){
                        const t=await new Promise((ok,fail)=>{
                            const timer=setTimeout(()=>fail(Error('No frames for 2 seconds, visibility: '+document.visibilityState)),2000)
                            requestAnimationFrame(t=>{clearTimeout(timer);ok(t)})
                        })
                        raf.push(t)
                        if(window.interrupted)throw Error('Scene interrupted by touch or app switch')
                        if(pan){
                            touch('pointermove',205+155*Math.sin((t-start)*.0023))
                            if(!moved&&t-start>350)moved=Math.abs(window.fieldSkyTool('sky_state',{}).state.azimuth-180)>2
                        }
                    }
                    const {azimuth:az,rate,altitude,fov}=window.fieldSkyTool('sky_state',{}).state
                    return {raf,draw,visible:!document.hidden,az,rate,altitude,fov,moved}
                }finally{
                    delete ctx.clearRect
                    if(pan)touch('lostpointercapture',205)
                }
            },{pan,duration}),(async()=>{
                const until=Date.now()+duration-100
                while(Date.now()<until){
                    await wait(Math.min(1080,until-Date.now()))
                    for(const t of displayed())if(t>initial)times.add(t)
                }
            })()])
            const {raf,draw,visible,az,rate,altitude,fov,moved}=frames[0]
            assert.equal(rate,300)
            assert.equal(altitude,alt)
            assert.equal(fov,64)
            if(pan)assert(moved,'pan did not move')
            else assert.equal(az,180)
            assert(visible)
            const displayedTimes=[...times].sort((a,b)=>a-b)
            assert(displayedTimes.at(-1)-displayedTimes[0]>=duration*.85,'incomplete Android display timestamps')
            results[name]={raf:stats(raf),render:stats(draw),presented:stats(displayedTimes)}
            assert(Object.values(results[name]).every(Boolean),'too few frames in '+name)
        }
        return {environment,scenes:results}
    }finally{
        try{
            if(identifier){
                await session.send('Page.removeScriptToEvaluateOnNewDocument',{identifier})
                await page.reload({waitUntil:'domcontentloaded',timeout:10000})
                await ready().catch(error=>console.warn('Normal page:',error.message))
            }
        }finally{await close()}
    }
}
run().then(result=>console.log(JSON.stringify(result))).catch(error=>{console.error(error);process.exitCode=1})
