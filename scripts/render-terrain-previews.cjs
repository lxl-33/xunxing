// Run from the repository root with playwright-core and Chrome available.
// Bake the horizons once so opening the picker never allocates a WebGL context.
const {chromium}=require('playwright-core')
const {writeFileSync}=require('node:fs')

async function render(){
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const page=await browser.newPage()
        await page.route('**/*',route=>{
            const url=new URL(route.request().url())
            if(url.origin!=='http://localhost')return route.abort()
            if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'})
            return route.fulfill({path:'web/assets'+url.pathname})
        })
        await page.goto('http://localhost/')
        const previews=await page.evaluate(async target=>{
            const {skyPalette}=await import('/js/sky-palette.js')
            const {loadTerrain}=await import('/js/terrain.js')
            const {localFrame,screenProject,clamp}=await import('/js/sky.js')
            const {solarDirections}=await import('/js/solar.js')
            const {drawDisc,moonLight}=await import('/js/discs.js')
            const {loadGalaxy}=await import('/js/galaxy.js')
            const {starColor,starStyle}=await import('/js/star-style.js')
            const {stars}=await (await fetch('/catalog.json')).json()
            const galaxy=await loadGalaxy()
            const canvas=document.createElement('canvas')
            const w=canvas.width=900,h=canvas.height=312
            const ctx=canvas.getContext('2d')
            const riverSite={lat:30.45,lon:114.87}
            const riverTime=Date.UTC(2026,4,31,20,5)
            const directions=solarDirections(riverSite,riverTime)
            const scenes={
                yangtze:{az:188,alt:2,fov:36,...riverSite,time:riverTime,sun:directions.get('Sun'),moon:directions.get('Moon'),starlight:.44},
                sakura:{az:178,alt:2,fov:40,lat:31,time:Date.UTC(2026,5,21,15),sun:{az:270,alt:-16},starlight:.8},
                sahara:{az:180,alt:-2,fov:30,lat:24,time:Date.UTC(2026,5,21,12),sun:{az:257,alt:-4},starlight:.35},
                cabin:{az:183,alt:2,fov:36,lat:23,time:Date.UTC(2026,3,15,16),sun:{az:330,alt:-15},starlight:.86},
            }
            const output={}
            for(const [name,view] of Object.entries(scenes)){
                if(target&&target!==name)continue
                const {fov,lat,lon=118,time,sun,moon,starlight}=view
                const site={lat,lon}
                const frame=localFrame(site,time)
                const project=screenProject(view,0,fov,w,h)
                const horizon=project({az:view.az,alt:0}).y
                const draw=await loadTerrain(name,galaxy)
                const environment=draw(view,fov,w,h,1,true,{sun,moon,brightness:.96,atmosphere:true,seconds:12,frame,palette:name==='sakura'?skyPalette('kitty'):undefined,milkyWay:.56*starlight})
                environment.sky(ctx)
                for(const [,ra,dec,magnitude,,,bv] of stars){
                    const {x,y}=project(frame(ra,dec))
                    if(x<0||x>w||y<0||y>=horizon)continue
                    const {alpha,radius}=starStyle(magnitude,.9)
                    ctx.fillStyle='rgb('+starColor(bv,magnitude)+')'
                    ctx.globalAlpha=clamp(alpha*2*(1-y/horizon)*(.55+starlight),0,1)
                    ctx.beginPath()
                    ctx.arc(x,y,radius,0,Math.PI*2)
                    ctx.fill()
                }
                ctx.globalAlpha=1
                if(moon){
                    const {x,y}=project(moon)
                    drawDisc(ctx,x,y,11,moonLight(moon,sun,project))
                }
                environment.ground(ctx)
                output[name]=canvas.toDataURL('image/webp',.9).split(',')[1]
            }
            return output
        },process.argv[2])
        for(const [name,data] of Object.entries(previews)){
            writeFileSync('web/assets/terrain/preview-'+name+'.webp',Buffer.from(data,'base64'))
        }
    }finally{await browser.close()}
}
render().catch(error=>{console.error(error);process.exitCode=1})
