// Headless Chrome, no external network. Check real GPU output as well as the Canvas fallback.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')

async function run(){
    const {parse,stringify}=await import('../web/assets/js/vendor/smol-toml/index.js')
    const config=parse(fs.readFileSync('web/assets/fieldsky.config.toml','utf8'))
    config.rememberPreferences=false
    config.interface.style='mist' // Natural sky baseline for palette comparisons.
    config.observer={lat:31,lon:120}
    config.features.speed.defaultRate=0
    config.features.ground.dynamic=false
    config.features.ground.terrain='cabin'
    config.features.starVerse.enabled=config.features.music.enabled=false
    config.magnitude.value=4.6
    Object.assign(config.view,{azimuth:174,altitude:35,fov:66})
    for(const id of ['art','centerArt','centerNames','centerLines','lines','constellationNames'])config.features[id].initial=false
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        for(const mode of ['fixed','perspective','fallback','missing']){
            const page=await browser.newPage({viewport:{width:412,height:915},deviceScaleFactor:2,locale:'zh-CN',timezoneId:'Asia/Shanghai'})
            const errors=[]
            page.on('pageerror',e=>errors.push(e.message))
            await page.clock.setFixedTime(new Date('2026-06-21T15:00Z'))
            config.view.projection=mode==='perspective'?'perspective':'fixed'
            await page.route('**/*',route=>{
                const url=new URL(route.request().url())
                if(url.origin!=='http://localhost')return route.abort()
                if(url.pathname==='/fieldsky.config.toml')return route.fulfill({body:stringify(config)})
                if(mode==='missing'&&url.pathname==='/sky/milky-way.webp')return route.abort()
                return route.fulfill({path:'web/assets'+(url.pathname==='/'?'/index.html':url.pathname)})
            })
            await page.addInitScript(mode=>{
                const base=HTMLCanvasElement.prototype,context=base.getContext
                const ctx=CanvasRenderingContext2D.prototype,put=ctx.putImageData
                window.writes=0
                // Only count the projected galaxy buffer. Photo thumbnails and the dust mask also write pixels.
                ctx.putImageData=function(...args){if(args[0].height>2*args[0].width&&args[0].height>300)window.writes++;return put.apply(this,args)}
                if(mode==='fallback')base.getContext=function(type,...args){return type==='webgl'?null:context.call(this,type,...args)}
            },mode)
            await page.goto('http://localhost/')
            await page.waitForFunction(()=>typeof window.fieldSkyTool==='function'&&document.querySelector('#overlay').height===1830)
            if(mode==='fixed'&&process.env.SKY_CAPTURE)await page.screenshot({path:process.env.SKY_CAPTURE})
            const result=await page.evaluate(async()=>{
                const tick=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
                const ctx=document.querySelector('#sky').getContext('2d')
                const sample=()=>ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height).data
                async function layer(feature,on){await window.fieldSkyTool('sky_switch',{feature,on});await tick();return sample()}
                function compare(a,b){
                    let changed=0,peak=0,total=0,x=0,y=0
                    for(let i=0;i<a.length;i+=4){
                        const delta=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
                        if(delta>10)changed++
                        if(delta>peak){peak=delta;x=i/4%ctx.canvas.width;y=Math.floor(i/4/ctx.canvas.width)}
                        total+=delta
                    }
                    return {changed,peak,mean:total/(a.length/4),x,y}
                }
                await tick()
                const night=sample()
                window.writes=0
                const off=await layer('milkyWay',false)
                const restored=await layer('milkyWay',true)
                const {localFrame,screenProject}=await import('/js/sky.js')
                const {azimuth:az,altitude:alt,fov,time}=window.fieldSkyTool('sky_state',{}).state
                const frame=localFrame({lat:31,lon:120},Date.parse(time))
                const centre=screenProject({az,alt},0,fov,ctx.canvas.width,ctx.canvas.height,true)(frame(266.405,-28.9362))
                const delta=compare(night,off)
                const distance=Math.hypot(delta.x-centre.x,delta.y-centre.y)
                // A paused observation must repaint on a style or tint change alone.
                const style=async id=>{
                    document.querySelector('#interface-style [value='+id+']').click()
                    // A theme switch can also decode a panorama and change
                    // the sky buffer size. Sample only the completed scene.
                    const deadline=performance.now()+10000
                    while(document.querySelector('#terrain-control').disabled){
                        if(performance.now()>deadline)throw Error('Terrain switch timed out')
                        await tick()
                    }
                    await tick()
                    return sample()
                }
                const tint=async id=>{
                    document.querySelector(id).click()
                    await tick()
                    return sample()
                }
                const prince=await style('prince')
                const plain=await tint('#sky-natural')
                const red=await tint('#night')
                const tinted=await tint('#sky-tint')
                const redOverTheme=await tint('#night')
                if(compare(red,redOverTheme).peak!==0)throw Error('Theme leaked into night mode')
                await tint('#sky-tint')
                const princeOff=await layer('milkyWay',false)
                await layer('milkyWay',true)
                const kitty=await style('kitty')
                const theme={
                    color:compare(night,prince).mean,distinct:compare(kitty,prince).mean,
                    plain:compare(night,plain).peak,repeat:compare(prince,tinted).peak,
                    galaxy:compare(prince,princeOff).peak,reset:compare(night,await style('mist')).peak
                }
                const noGround=await layer('ground',false)
                await window.fieldSkyTool('sky_time',{localTime:'2026-06-21T12:00'})
                await tick()
                const day=sample(),dayOff=await layer('milkyWay',false)
                theme.day=compare(day,await style('prince')).peak
                return {theme,delta,distance,writes:window.writes,restore:compare(night,restored).peak,ground:compare(night,noGround).peak,day:compare(day,dayOff).peak}
            })
            console.log(mode,result)
            assert.deepEqual(errors,[])
            const {color,distinct,plain,repeat,galaxy,reset,day}=result.theme
            assert.ok(color>5&&distinct>3)
            assert.deepEqual([plain,repeat,reset,day],[0,0,0,0])
            assert.equal(galaxy>0,mode!=='missing')
            assert.equal(result.restore,0)
            assert.equal(result.day,0)
            assert.equal(result.ground,0)
            if(mode==='missing')assert.equal(result.delta.peak,0)
            else{
                assert(result.delta.peak>45&&result.delta.changed>10000)
                assert(result.distance<195,'bright bulge must be near Sagittarius')
                assert.equal(result.writes>0,mode==='fallback')
            }
            await page.close()
        }
    }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
