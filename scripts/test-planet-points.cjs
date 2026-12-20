// A faint planet should cross the chart limit before it becomes a resolved disc.
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {chromium}=require('playwright-core')
const {connect}=require('./fieldsky-gpt.cjs')
const {solarDirections}=require('../web/assets/js/solar.js')

async function test(){
    const {parse,stringify}=await import('../web/assets/js/vendor/smol-toml/index.js')
    const config=parse(readFileSync('web/assets/fieldsky.config.toml','utf8'))
    config.rememberPreferences=false
    config.observer={lat:30.5728,lon:104.0668}
    config.magnitude.value=3
    config.features.speed.defaultRate=0
    for(const id of ['ground','atmosphere','milkyWay','deepSky','music','starVerse','starNames'])config.features[id].enabled=false
    for(const id of ['art','centerArt','lines','centerLines','constellationNames','centerNames'])config.features[id].initial=false
    const time=new Date('2026-12-19T20:00:00+08:00')
    // sky_position rounds to hundredths of a degree, wider than the close-up.
    const {az,alt}=solarDirections(config.observer,+time).get('Neptune')
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,timezoneId:'Asia/Shanghai',reducedMotion:'reduce'})
        const errors=[]
        page.on('pageerror',e=>errors.push(e.message))
        await page.clock.setFixedTime(time)
        await page.route('**/*',route=>{
            const url=new URL(route.request().url())
            if(url.origin!=='http://localhost')return route.abort()
            if(url.pathname==='/fieldsky.config.toml')return route.fulfill({body:stringify(config)})
            return route.fulfill({path:'web/assets'+url.pathname})
        })
        await page.goto('http://localhost/index.html')
        const run=await connect(page)
        const view=fov=>run('sky_view',{azimuth:az,altitude:alt,fov})
        async function sample(disc=false){
            await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
            // Only the inner 12 CSS px, well inside the selection ring. Wait for the real texture.
            const result=await page.waitForFunction(disc=>{
                const canvas=document.querySelector('#overlay')
                const data=canvas.getContext('2d').getImageData(canvas.width/2-12,canvas.height/2-12,24,24).data
                let center=0,area=0,blue=0
                for(let i=0;i<data.length;i+=4){
                    const alpha=data[i+3]
                    if(Math.abs(i/4%24-11.5)<1&&Math.abs(Math.floor(i/96)-11.5)<1)center=Math.max(center,alpha)
                    area+=alpha/(255*4)
                    if(alpha>200&&data[i+2]>data[i]+20)blue++
                }
                return (!disc||blue>300)&&{center,area}
            },disc,{timeout:10000})
            return result.jsonValue()
        }
        await view(64)
        assert.equal((await sample()).center,0)
        await view(.002)
        assert.ok((await sample(true)).area>100)
        // The texture is already loaded, so a transient fallback point cannot mask an oversized planet.
        await view(2)
        const point=await sample()
        assert.ok(point.center>0&&point.area<40)
        await view(64)
        const [{id}]=(await run('sky_search',{query:'海王星'})).matches
        assert.equal(id,'Neptune')
        const {state}=await run('sky_center',{id})
        assert.equal(state.selected,id)
        assert.equal(state.display.magnitude,3)
        const found=await sample()
        assert.ok(found.center>0&&found.area<12)
        config.features.planetModels.enabled=false
        await page.reload()
        await connect(page)
        await view(.002)
        const fallback=await sample()
        assert.ok(fallback.center>0&&fallback.area<55)
        assert.deepEqual(errors,[])
        console.log({point,found,fallback})
    }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
