// Render the seven planets with the same projected axes used in the chart.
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
        const {image,samples}=await page.evaluate(async()=>{
            const {drawPlanet,planetRadius}=await import('/js/planet-model.js')
            const {solarDirections,phaseCosine,planetAppearance}=await import('/js/solar.js')
            const {localFrame,screenProject}=await import('/js/sky.js')
            const canvas=document.createElement('canvas')
            canvas.width=1200;canvas.height=600
            const ctx=canvas.getContext('2d',{willReadFrequently:true})
            ctx.fillStyle='#060d1a';ctx.fillRect(0,0,1200,600)
            const samples=[]
            for(const [i,id] of ['Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune','Saturn'].entries()){
                const ms=Date.UTC(i===7?2026:2018,5,19)
                const site={lat:30,lon:118},frame=localFrame(site,ms)
                const dirs=solarDirections(site,ms),dir=dirs.get(id)
                const project=screenProject(dir,0,8,300,300,true)
                const x=i%4*300+150,y=i<4?150:450
                const {magnitude,angularRadius}=planetAppearance(id,ms)
                if(!Number.isFinite(magnitude)||!(angularRadius>0))throw Error(id+' appearance')
                if(id==='Neptune'){
                    if(!(magnitude>7&&magnitude<9))throw Error('Neptune magnitude '+magnitude)
                    if(planetRadius(id,1,390,angularRadius)!==0)throw Error('Neptune at 1 degree')
                    const diameter=2*planetRadius(id,.05,390,angularRadius)
                    if(!(diameter>4&&diameter<6))throw Error('Neptune diameter '+diameter)
                }
                if(id==='Jupiter'&&!(magnitude<0&&planetRadius(id,1,390,angularRadius)>1.5))throw Error('Jupiter at 1 degree')
                const r=planetRadius(id,.001,324,angularRadius)
                if(planetRadius(id,64,324,angularRadius)!==0)throw Error('Model at wide angle')
                await new Promise((resolve,reject)=>{
                    const timeout=setTimeout(()=>reject(Error(id+' failed to load')),10000)
                    function draw(){
                        if(drawPlanet(ctx,id,x,y,r,dir,dirs.get('Sun'),ms,frame,project,draw)){
                            clearTimeout(timeout)
                            resolve()
                        }
                    }
                    draw()
                })
                const data=ctx.getImageData(x-150,y-150,300,300).data
                let lit=0,ring=0
                for(let j=0;j<data.length;j+=4){
                    if(data[j]+data[j+1]+data[j+2]<95)continue
                    lit++
                    if(Math.hypot(j/4%300-150,Math.floor(j/1200)-150)>r*1.1)ring++
                }
                samples.push({id,lit,ring,phase:phaseCosine(id,ms)})
            }
            return {image:canvas.toDataURL(),samples}
        })
        console.log(samples)
        if(process.env.PLANET_PREVIEW)fs.writeFileSync(process.env.PLANET_PREVIEW,Buffer.from(image.split(',')[1],'base64'))
        for(const {id,lit,ring,phase} of samples){
            assert.ok(lit>500&&Math.abs(phase)<=1,id)
            assert.ok(id==='Saturn'?ring>100:ring===0,id)
        }
    }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
