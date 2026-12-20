// Check displaced lunar geometry, illumination direction and solar limb darkening.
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
        page.on('console',msg=>{if(msg.type()==='warning')console.warn(msg.text())})
        const result=await page.evaluate(async()=>{
            const {drawDisc}=await import('/js/discs.js')
            const canvas=document.createElement('canvas')
            canvas.width=1200;canvas.height=800
            const ctx=canvas.getContext('2d',{willReadFrequently:true})
            const options={models:true,day:0,altitude:50,redraw:()=>{}}
            await new Promise((resolve,reject)=>{
                const timeout=setTimeout(()=>reject(Error('Moon failed to load')),10000)
                options.redraw=()=>{clearTimeout(timeout);resolve()}
                drawDisc(ctx,200,200,173,{cosine:0,angle:0},options)
            })
            ctx.fillStyle='#071123';ctx.fillRect(0,0,1200,800)
            const phases=[{cosine:-1,angle:0},{cosine:0,angle:0},{cosine:.64,angle:Math.PI},{cosine:-.55,angle:2.4}]
            phases.forEach((phase,i)=>drawDisc(ctx,200+i%3*400,i<3?200:600,173,phase,options))
            drawDisc(ctx,600,600,146,undefined,options)
            drawDisc(ctx,1000,600,146,undefined,{...options,altitude:2})
            const sample=(x,y)=>ctx.getImageData(x,y,1,1).data
            const sum=(x,y)=>sample(x,y).slice(0,3).reduce((a,b)=>a+b)
            return {
                right:sum(680,200)-sum(520,200),left:sum(860,200)-sum(1140,200),
                full:sum(200,200),limb:sum(600,600)-sum(742,600),
                warmth:sample(600,600)[2]-sample(1000,600)[2],
                image:canvas.toDataURL()
            }
        })
        const {image,...samples}=result
        console.log(samples)
        if(process.env.DISC_PREVIEW)fs.writeFileSync(process.env.DISC_PREVIEW,Buffer.from(image.split(',')[1],'base64'))
        assert.ok(samples.right>150&&samples.left>100&&samples.full>300)
        assert.ok(samples.limb>40&&samples.warmth>35)
    }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
