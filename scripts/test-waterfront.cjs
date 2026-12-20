// Exercise the WebGL waterfront at fixed camera, solar angle and wind time.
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
            const draw=await loadTerrain(null)
            const canvas=document.createElement('canvas')
            const w=canvas.width=540,h=canvas.height=820
            const ctx=canvas.getContext('2d')
            const out=[]
            for(const name of ['yangtze','sakura']){
                await draw.changeTerrain(name)
                for(const alt of [-22,-3,24]){
                    const render=(seconds,moonAlt=14,elevation=5,fov=64,az=180)=>{
                        const pass=draw({az,alt:elevation},fov,w,h,1,true,{
                            sun:{az:193,alt},moon:{az:174,alt:moonAlt},brightness:1,seconds,
                            atmosphere:true,palette:skyPalette(name==='sakura'?'kitty':'mist')
                        })
                        ctx.clearRect(0,0,w,h)
                        pass.sky(ctx)
                        pass.ground(ctx)
                        return ctx.getImageData(0,0,w,h).data
                    }
                    const start=render(0),next=render(4),tick=render(4+1/16),back=render(0)
                    const image=preview?canvas.toDataURL():undefined
                    const dark=render(0,-35)
                    let sky=0,water=0,flashes=0,moon=0
                    for(let i=0;i<start.length;i+=4){
                        const y=Math.floor(i/(4*w))
                        if(start[i]!==back[i])throw Error('Wind did not reset')
                        const delta=Math.abs(next[i]-start[i])
                        if(y<200&&delta>3)sky++
                        if(y>550&&y<632){
                            if(delta>3)water++
                            if(Math.abs(tick[i]-next[i])>60)flashes++
                            if(start[i+2]-dark[i+2]>4)moon++
                        }
                    }
                    if(name==='yangtze'&&alt===24){
                        // A 32° upward drag at 64° FOV moves the river by half
                        // the screen width. Its bank and sails must not bow.
                        const level=render(0,14,0),tilted=render(0,14,-32)
                        let drift=0
                        for(let y=h/2;y<h/2+55;y++)for(let x=0;x<w;x++){
                            const i=(w*y+x)*4,j=i-4*w*w/2
                            if(Math.abs(level[i]-tilted[j])>5)drift++
                        }
                        if(drift>w)throw Error('River bank warped during upward drag')
                        // At the nadir a mirrored gravel tile used to replace the current.
                        const down=render(0,14,-90),later=render(1,14,-90)
                        let ripples=0
                        for(let i=0;i<down.length;i+=4){
                            if(down[i+3]!==255)throw Error('Missing water below the observer')
                            if(Math.abs(down[i+2]-later[i+2])>4)ripples++
                        }
                        if(ripples<w*h*.18)throw Error('River current missing at nadir')
                    }
                    if(name==='sakura'&&alt===-22){
                        // Zoom into the western waterfall, excluding the animated lake.
                        const falls=render(0,14,1,16,271),flow=render(.25,14,1,16,271)
                        let moving=0
                        for(let y=260;y<540;y++)for(let x=180;x<360;x++){
                            const i=(w*y+x)*4+2
                            if(Math.abs(falls[i]-flow[i])>5)moving++
                        }
                        if(moving<500)throw Error('Waterfall is still')
                        const down=render(0,14,-90),later=render(1,14,-90)
                        let ripples=0,petals=0
                        for(let i=0;i<down.length;i+=4){
                            if(down[i+3]!==255)throw Error('Hole below the observer')
                            if(Math.abs(down[i+2]-later[i+2])>4)ripples++
                            if(down[i]>155&&down[i]-down[i+1]>35)petals++
                        }
                        if(ripples<w*h*.1||petals<100)throw Error('Missing close water or petals')
                        if(preview){
                            out.push({name:'lake',alt,image:canvas.toDataURL()})
                            render(1,14,-2,20)
                            out.push({name:'bridge',alt,image:canvas.toDataURL()})
                        }
                    }
                    out.push({name,alt,sky,water,flashes,moon,image})
                }
            }
            return out
        },!!process.env.WATER_PREVIEW)
        for(const {name,alt,sky,water,flashes,moon,image} of results){
            if(image)fs.writeFileSync(process.env.WATER_PREVIEW+name+alt+'.png',Buffer.from(image.split(',')[1],'base64'))
            if(name==='lake'||name==='bridge')continue
            console.log({name,alt,sky,water,flashes,moon})
            assert.ok(sky===0&&water>500&&flashes<500)
            if(name==='yangtze'&&alt===-22)assert.ok(moon>500)
        }
    }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
