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
                const render=(seconds,az=184,moonAlt=-40,bearing=180)=>{
                    const pass=draw({az:bearing,alt:14},64,w,h,1,true,{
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
                // At fixed time, a small pan and return must restore every grain.
                // Check adjacent animated frames for strong flashes on nearby sand.
                const pan=render(0,184,-40,180+64/w)
                const tick=render(1/16)
                const back=render(0)
                let sky=0,sand=0,relit=0,panDelta=0,count=0
                for(let i=0;i<start.pixels.length;i+=4){
                    if(i>=4*w*(h-160)){
                        if(back.pixels[i]!==start.pixels[i])throw Error('Unstable surface after pan')
                        if(Math.abs(start.pixels[i]-tick.pixels[i])>5)throw Error('Foreground flash')
                        panDelta+=Math.abs(start.pixels[i]-pan.pixels[i])
                        count++
                    }
                    if(start.ground[i+3]!==next.ground[i+3])throw Error('Moving skyline')
                    if(start.pixels[i]!==repeat.pixels[i])throw Error('Wind did not reset')
                    if(start.ground[i+3]===255&&Math.abs(shifted.ground[i]-start.ground[i])>6)relit++
                    if(Math.abs(start.pixels[i]-next.pixels[i])>3){
                        if(start.ground[i+3]===255)sand++
                        if(start.ground[i+3]===0)sky++
                    }
                }
                out.push({alt,sky,sand,relit,image,panDelta:panDelta/count})
            }
            // A stationary camera can reuse the lit foreground between wind
            // ticks. A pan, large time change or pause must refresh it now.
            const gl=WebGLRenderingContext.prototype,original=gl.drawArrays
            let passes=0
            gl.drawArrays=function(...args){
                if(this.isEnabled(this.SCISSOR_TEST))passes++
                return original.apply(this,args)
            }
            try{
                const frame=(az,alt,seconds,playing=true)=>draw({az,alt:14},64,w,h,1,true,{
                    sun:{az:184,alt},moon:{az:35,alt:-40},brightness:1,seconds,atmosphere:true,playing
                })
                frame(180,35,1)
                frame(180,35.02,1)
                if(passes!==1)throw Error('Ground cache missed between wind ticks')
                frame(180,35.04,1.07)
                frame(181,35.04,1.07)
                frame(181,36,1.07)
                frame(181,36.01,1.07,false)
                if(passes!==5)throw Error('Stale ground lighting')
            }finally{gl.drawArrays=original}
            return out
        },!!process.env.SAHARA_PREVIEW)
        for(const {alt,sky,sand,relit,image,panDelta} of results){
            console.log({alt,sky,sand,relit,panDelta})
            if(image)fs.writeFileSync(process.env.SAHARA_PREVIEW+alt+'.png',Buffer.from(image.split(',')[1],'base64'))
            assert.ok(sky===0&&relit>1000)
            assert.ok(sand>50&&panDelta<6)
            if(alt<0)assert.ok(sand<2000,'Only isolated crest dust should move without direct light')
        }
    }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
