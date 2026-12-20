// Inspect the transparent star layer at a fixed sky position, without selection or constellation emphasis.
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {chromium}=require('playwright-core')

async function test(){
    const {parse,stringify}=await import('../web/assets/js/vendor/smol-toml/index.js')
    const config=parse(readFileSync('web/assets/fieldsky.config.toml','utf8'))
    config.rememberPreferences=false
    config.observer={lat:31,lon:120}
    config.magnitude.value=3
    const features=config.features
    features.speed.defaultRate=0
    for(const id of ['atmosphere','ground','milkyWay','deepSky','starVerse','music'])features[id].enabled=false
    for(const id of ['art','centerArt','lines','centerLines','constellationNames','centerNames','starNames'])features[id].initial=false
    const browser=await chromium.launch({channel:'chrome'})
    try{
        const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,reducedMotion:'reduce'})
        const errors=[]
        page.on('pageerror',e=>errors.push(e.message))
        await page.clock.setFixedTime(new Date('2026-12-18T18:00Z'))
        await page.route('**/*',route=>{
            const url=new URL(route.request().url())
            if(url.origin!=='http://localhost')return route.abort()
            if(url.pathname==='/fieldsky.config.toml')return route.fulfill({body:stringify(config)})
            return route.fulfill({path:'web/assets'+url.pathname})
        })
        async function sample(){
            await page.goto('http://localhost/index.html')
            await page.waitForFunction(()=>typeof window.fieldSkyTool==='function')
            return page.evaluate(async()=>{
                const ctx=document.querySelector('#overlay').getContext('2d')
                async function profile(id){
                    const {azimuth,altitude}=await window.fieldSkyTool('sky_position',{id})
                    await window.fieldSkyTool('sky_view',{azimuth,altitude,fov:64})
                    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
                    const {width,height}=ctx.canvas
                    const data=ctx.getImageData(width/2-24,height/2-24,48,48).data
                    // Average all quadrants and compare equal-radius bands at 7–10 CSS px (DPR 2).
                    const alpha=(x,y)=>data[(y*48+x)*4+3]
                    const light=(x,y)=>(alpha(24+x,24+y)+alpha(23-x,24+y)+alpha(24+x,23-y)+alpha(23-x,23-y))/4
                    const mean=values=>values.reduce((a,b)=>a+b)/values.length
                    const axis=[14,15,16,17,18,19]
                    return {core:light(0,0),near:light(4,0),horizontal:mean(axis.map(x=>light(x,0))),
                        vertical:mean(axis.map(y=>light(0,y))),diagonal:mean([10,11,12,13].map(d=>light(d,d)))}
                }
                return {sirius:await profile('HIP 32349'),tureis:await profile('HIP 39757')} // −1.46 and 2.81 mag
            })
        }
        const {sirius,tureis}=await sample()
        console.log({sirius,tureis})
        assert.ok(sirius.core>sirius.horizontal&&sirius.horizontal>sirius.vertical+2&&sirius.vertical>sirius.diagonal+2)
        assert.ok(tureis.core>tureis.near&&tureis.near>tureis.horizontal)
        features.starLight.spikes=0
        const soft=await sample()
        assert.ok(soft.sirius.near>soft.sirius.diagonal&&soft.sirius.diagonal>0)
        assert.ok(Math.abs(soft.sirius.horizontal-soft.sirius.vertical)<3)
        assert.ok(Math.abs(soft.sirius.horizontal-soft.sirius.diagonal)<4)
        assert.ok(Math.abs(soft.tureis.near-tureis.near)<2&&Math.abs(soft.tureis.horizontal-tureis.horizontal)<2)
        features.starLight={enabled:false,spikes:1}
        const off=await sample()
        assert.ok(off.tureis.core>0&&off.tureis.near===0)
        assert.ok(Math.abs(off.sirius.horizontal-off.sirius.vertical)<3)
        delete features.starLight
        delete config.guide.starLight
        const upgraded=await sample()
        assert.ok(Math.abs(upgraded.sirius.horizontal-sirius.horizontal)<2)
        assert.deepEqual(errors,[])
    }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
