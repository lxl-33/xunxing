const assert=require('node:assert/strict')
const {desktop,connect}=require('./fieldsky-gpt.cjs')
const fs=require('node:fs')

;(async()=>{
    const {page,close}=await desktop(true)
    try{
        await page.setViewportSize({width:390,height:820})
        await page.addInitScript(()=>{
            const proto=CanvasRenderingContext2D.prototype,stroke=proto.stroke
            proto.stroke=function(...args){
                if(this.canvas.id==='overlay'&&this.getLineDash().join(',')==='9,6')window.eclipticDrawn=true
                return stroke.apply(this,args)
            }
        })
        const config=fs.readFileSync('web/assets/fieldsky.config.toml','utf8')
            .replace('version = 2','version = 2\nobserver = {lat=31,lon=120}')
        let fixture=config
        await page.route('**/fieldsky.config.toml',route=>route.fulfill({body:fixture}))
        await page.reload()
        const run=await connect(page)
        await run('sky_view',{azimuth:180,altitude:40,fov:110})
        await page.waitForFunction(()=>window.eclipticDrawn)
        await page.click('#graphics-menu summary')
        assert.equal(await page.textContent('#ecliptic'),'黄道线')
        await page.click('#ecliptic')
        assert.equal((await run('sky_state',{})).state.display.ecliptic,false)
        await page.reload()
        await page.waitForFunction(()=>!!window.fieldSkyTool)
        assert.equal(await page.getAttribute('#ecliptic','aria-pressed'),'false')
        await run('sky_view',{azimuth:180,altitude:40,fov:110})
        assert.equal(await page.evaluate(()=>!!window.eclipticDrawn),false)
        await run('sky_switch',{feature:'ecliptic',on:true})
        await page.waitForFunction(()=>window.eclipticDrawn)
        assert.equal(await page.getAttribute('#ecliptic','aria-pressed'),'true')
        fixture=config.replace('[features.ecliptic]\nenabled = true','[features.ecliptic]\nenabled = false')
        await page.reload()
        await page.waitForFunction(()=>!!window.fieldSkyTool)
        assert.equal((await run('sky_switch',{feature:'ecliptic',on:true})).error,'feature_disabled')
        assert.ok(await page.locator('#ecliptic').evaluate(n=>n.hidden))
        console.log('Ecliptic layer, persistence, tool switch and disabled state passed')
    }finally{await close()}
})().catch(e=>{console.error(e);process.exitCode=1})
