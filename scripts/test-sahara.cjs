// Render the actual WebGL passes with fixed viewpoints and wind times.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')

;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const page=await browser.newPage()
        await page.route('**/*',route=>{
            const url=new URL(route.request().url())
            if(url.origin!=='http://localhost')return route.abort()
            return route.fulfill(url.pathname==='/'?{body:'<!doctype html>',contentType:'text/html'}:{path:'web/assets'+url.pathname})
        })
        await page.goto('http://localhost/')
        const results=await page.evaluate(async preview=>{
            const {loadTerrain}=await import('/js/terrain.js')
            const {skyPalette}=await import('/js/sky-palette.js')
            const draw=await loadTerrain('sahara')
            const canvas=document.createElement('canvas')
            const w=canvas.width=420,h=canvas.height=780
            const ctx=canvas.getContext('2d')
            const out=[]
            for(const alt of [-30,-4,8,35]){
                const render=(seconds,az=184,moonAlt=-40)=>{
                    const pass=draw({az:180,alt:14},64,w,h,1,true,{
                        sun:{az,alt},moon:{az:35,alt:moonAlt},brightness:1,seconds,atmosphere:true,palette:skyPalette('prince')
                    })
                    ctx.clearRect(0,0,w,h)
                    pass.ground(ctx)
                    const ground=ctx.getImageData(0,0,w,h).data
                    ctx.globalCompositeOperation='destination-over'
                    pass.sky(ctx)
                    ctx.globalCompositeOperation='source-over'
                    return {ground,pixels:ctx.getImageData(0,0,w,h).data}
                }
                const start=render(0),next=render(3),repeat=render(0)
                const image=preview?canvas.toDataURL():undefined
                const shifted=alt===-30?render(0,184,40):render(0,285)
                let sky=0,sand=0,relit=0
                for(let i=0;i<start.pixels.length;i+=4){
                    if(start.ground[i+3]!==next.ground[i+3])throw Error('Moving skyline')
                    if(start.pixels[i]!==repeat.pixels[i])throw Error('Wind did not reset')
                    if(start.ground[i+3]===255&&Math.abs(shifted.ground[i]-start.ground[i])>6)relit++
                    if(Math.abs(start.pixels[i]-next.pixels[i])>3){
                        if(start.ground[i+3]===255)sand++
                        if(start.ground[i+3]===0)sky++
                    }
                }
                out.push({alt,sky,sand,relit,image})
            }
            return out
        },!!process.env.SAHARA_PREVIEW)
        for(const {alt,sky,sand,relit,image} of results){
            console.log({alt,sky,sand,relit})
            if(image)fs.writeFileSync(process.env.SAHARA_PREVIEW+alt+'.png',Buffer.from(image.split(',')[1],'base64'))
            assert.ok(sky>1000&&sand>1000&&relit>1000)
        }
    }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
