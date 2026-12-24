// Run from the project root with playwright-core and Chrome available.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')

;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const page=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,locale:'zh-CN'})
        const errors=[]
        page.on('pageerror',error=>errors.push(error))
        const {parse,stringify}=await import('../web/assets/js/vendor/smol-toml/index.js')
        const config=parse(fs.readFileSync('web/assets/fieldsky.config.toml','utf8'))
        config.features.location.promptOnStart=false
        config.features.speed.defaultRate=0
        config.observer={lat:30,lon:0}
        // At this instant Sirius lies at azimuth 321.65°, altitude −73.62°.
        await page.clock.setFixedTime(new Date('2026-12-22T12:00Z'))
        Object.assign(config.view,{azimuth:321.65,altitude:0,fov:64})
        Object.assign(config.features.pan,{startPx:0,jitterPx:0})
        for(const key of ['centerNames','centerLines','centerArt'])config.features[key].initial=false
        config.features.ground.terrain='yangtze'
        config.features.ground.keepGroundOnPan=true // Isolate the landscape switch from automatic fading.
        config.interface.style='mist' // Exercise migration of a saved Mist landscape.
        assert.equal(config.interface.followTerrain,true)
        assert.equal(config.interface.terrainByStyle.mist,'yangtze')
        const defaults=stringify(config)
        delete config.guide.mistTerrain
        delete config.interface.terrainByStyle.mist
        config.interface.followTerrain=false
        // Simulate a saved preference from before the standalone prairie was retired.
        config.features.ground.terrain='prairie'
        delete config.features.ground.initial
        // An installed version may have saved the old Prince-only landscape table.
        delete config.guide.sakuraTown
        delete config.interface.terrainByStyle.kitty
        await page.addInitScript(({defaults,saved})=>{
            const usage=window.terrainUsage={contexts:0,uploads:0,closed:0,live:0}
            const decoded=window.terrainBitmaps=new Set()
            const decode=window.createImageBitmap
            window.createImageBitmap=async function(...args){
                const image=await decode.apply(this,args)
                // The Milky Way uses the cropped, five-argument overload.
                if(args[0] instanceof Blob&&args.length===2||args[0] instanceof ImageBitmap&&args.length===6)decoded.add(image)
                return image
            }
            const context=HTMLCanvasElement.prototype.getContext
            HTMLCanvasElement.prototype.getContext=function(type,...rest){
                const result=context.call(this,type,...rest)
                if(type==='webgl'&&result){usage.contexts++;window.terrainGL=result}
                return result
            }
            // Dust enhancement also closes a 4K source bitmap before upload.
            const uploaded=new WeakSet()
            const gl=WebGLRenderingContext.prototype
            const upload=gl.texImage2D,part=gl.texSubImage2D,create=gl.createTexture,drop=gl.deleteTexture
            window.terrainBands=[]
            gl.texSubImage2D=function(...args){
                const source=args.at(-1)
                if(source?.width===8192){
                    if(!window.retriedMeadow){
                        window.retriedMeadow=true
                        throw Error('Simulated texture allocation failure')
                    }
                    window.terrainBands.push([args[3],source.height])
                }
                return part.apply(this,args)
            }
            gl.texImage2D=function(...args){
                // Simulate an 8K-capable GPU failing its first meadow upload.
                const source=args.at(-1)
                if(source?.width===8192&&!window.retriedMeadow){
                    window.retriedMeadow=true
                    throw Error('Simulated texture allocation failure')
                }
                if(decoded.has(source))window.uploadedTerrain=true
                if(source instanceof ImageBitmap&&source.width===4096&&!decoded.has(source)){
                    uploaded.add(source)
                    usage.uploads++
                }
                return upload.apply(this,args)
            }
            gl.createTexture=function(){usage.live++;return create.call(this)}
            gl.deleteTexture=function(texture){if(texture)usage.live--;return drop.call(this,texture)}
            const close=ImageBitmap.prototype.close
            ImageBitmap.prototype.close=function(){
                decoded.delete(this)
                if(uploaded.delete(this))usage.closed++
                return close.call(this)
            }
            if(localStorage.getItem('fieldsky.config.toml'))return
            localStorage.setItem('fieldsky.config.source',defaults)
            localStorage.setItem('fieldsky.config.toml',saved)
        },{defaults,saved:stringify(config)})
        let failRiver=true,failDesert=false
        const textures=new Set()
        await page.route('**/*',route=>{
            const url=new URL(route.request().url())
            if(url.origin!=='http://localhost')return route.abort()
            if(url.pathname==='/fieldsky.config.toml')return route.fulfill({body:defaults})
            if(failDesert&&/^\/terrain\/sahara(-8k)?\.webp$/.test(url.pathname))return route.abort()
            if(failRiver&&/^\/terrain\/yangtze(-8k)?\.webp$/.test(url.pathname))return route.abort()
            if(/^\/terrain\/(cabin|sahara|sakura|yangtze)(-8k)?\.webp$/.test(url.pathname))textures.add(url.pathname)
            return route.fulfill({path:'web/assets'+(url.pathname==='/'?'/index.html':url.pathname)})
        })
        const picker=page.locator('dialog#terrain-picker')
        const options=picker.locator('button[data-terrain]')
        const ground=page.locator('#ground')
        async function menu(){
            await page.waitForFunction(()=>typeof window.fieldSkyTool==='function')
            if(!await page.isVisible('#terrain-control'))await page.click('#graphics-menu summary')
            await ground.waitFor()
        }
        async function open(){
            await menu()
            await page.click('button#terrain-control')
            await picker.waitFor()
        }
        async function visible(on){
            assert.equal(await ground.getAttribute('aria-pressed'),String(on))
            assert.equal(await page.evaluate(()=>window.fieldSkyTool('sky_state',{}).state.display.ground),on)
        }
        const switchGround=on=>page.evaluate(on=>window.fieldSkyTool('sky_switch',{feature:'ground',on}),on)
        const tool=terrain=>page.evaluate(terrain=>window.fieldSkyTool('sky_terrain',{terrain}),terrain)
        async function selected(id,manual=id){
            const current=picker.locator('[aria-pressed=true]')
            assert.equal(await current.getAttribute('data-terrain'),id)
            const name=await current.locator('[data-text="'+id+'"]').textContent()
            assert.ok(name.trim())
            assert.equal(await page.textContent('#terrain-name'),name)
            assert.equal(await page.evaluate(()=>window.fieldSkyTool('sky_state',{}).state.display.terrain),id)
            const saved=await page.evaluate(()=>localStorage.getItem('fieldsky.config.toml'))
            assert.equal(parse(saved).features.ground.terrain,manual)
            assert.ok(textures.has('/terrain/'+id+'.webp')||textures.has('/terrain/'+id+'-8k.webp'))
        }
        // Hold the Milky Way response until independent startup requests
        // have begun. No reliance on a machine-specific time budget.
        let release
        const held=new Promise(resolve=>{release=resolve})
        await page.route('**/sky/milky-way.webp',async route=>{
            await held
            await route.fallback()
        },{times:1})
        const parallel=Promise.all([
            page.waitForRequest(/\/terrain\/cabin(-8k)?\.webp$/),
            page.waitForRequest('**/sky/chinese.json'),
            page.waitForRequest('**/sky/milky-way.webp')
        ])
        await page.goto('http://localhost/',{waitUntil:'domcontentloaded'})
        try{await parallel}finally{release()}
        await menu()
        await visible(true)
        assert.equal(await page.getByRole('button',{name:'地景',exact:true}).count(),1)
        await ground.click()
        await visible(false)
        assert.equal(await picker.isVisible(),false)
        await selected('cabin')
        assert.ok(textures.has('/terrain/cabin.webp'),'expected the standard meadow after failed HD upload')
        const released=async()=>assert.deepEqual(await page.evaluate(()=>[!!window.uploadedTerrain,window.terrainBitmaps.size]),
            [true,0],'release decoded images after upload, retry or partial failure')
        await released()
        await page.keyboard.press('Escape')
        // Pan to Sirius without targeting it. Only the independent switch can
        // reveal the star, since keepGroundOnPan is still on.
        await page.mouse.move(180,610)
        await page.mouse.down()
        await page.mouse.move(180,196,{steps:4})
        await page.mouse.up()
        await page.waitForFunction(()=>window.fieldSkyTool('sky_state',{}).state.altitude< -73)
        async function checkGround(on){
            const pixels=await page.evaluate(async()=>{
                await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
                const ctx=document.querySelector('#overlay').getContext('2d')
                const center=ctx.getImageData(176,366,8,8).data
                const patch=ctx.getImageData(110,300,140,140).data
                const sky=document.querySelector('#sky').getContext('2d').getImageData(180,370,1,1).data
                return {sky:[...sky],star:center.some((v,i)=>i%4===2&&v>180&&center[i+1]>100),
                    clear:patch.filter((v,i)=>i%4===3&&v===0).length/(140*140)}
            })
            if(on)assert.equal(pixels.clear,0)
            else{
                assert.deepEqual(pixels.sky,[4,9,19,255])
                assert.ok(pixels.clear>.9&&pixels.star,'transparent ground should expose Sirius')
            }
        }
        await checkGround(false)
        for(const on of [true,false]){
            assert.equal((await switchGround(on)).ground,on)
            await visible(on)
            await checkGround(on)
        }
        await open()
        await visible(false)
        await selected('cabin')
        assert.deepEqual(await options.evaluateAll(items=>items.map(item=>item.dataset.terrain).sort()),['cabin','sahara','sakura','yangtze'])
        for(const id of ['cabin','sahara','sakura','yangtze']){
            const preview=picker.locator('[data-terrain="'+id+'"] img')
            assert.equal(await preview.getAttribute('src'),'terrain/preview-'+id+'.webp')
            await preview.evaluate(image=>image.decode())
        }
        assert.equal((await tool('prairie')).error,'invalid_arguments')
        assert.equal((await tool('yangtze')).error,'terrain_unavailable')
        await released()
        await selected('cabin')
        const river=picker.locator('[data-terrain=yangtze]')
        await river.click()
        await picker.locator('#terrain-status').filter({hasText:/失败/}).waitFor()
        await selected('cabin')
        await visible(false)
        failRiver=false
        await river.click()
        await picker.waitFor({state:'hidden'})
        await selected('yangtze')
        await visible(true)
        await switchGround(false)
        await page.reload()
        await open()
        await visible(true)
        await selected('yangtze')
        await switchGround(false)
        assert.equal((await tool('cabin')).terrain,'cabin')
        await visible(true)
        await selected('cabin')
        await page.keyboard.press('Escape')
        await picker.waitFor({state:'hidden'})
        await selected('cabin')
        assert.equal((await tool('yangtze')).terrain,'yangtze')
        await open()
        await picker.locator('[data-terrain=cabin]').click()
        await picker.waitFor({state:'hidden'})
        await selected('cabin')
        for(let n=0;n<8;n++){
            const name=n%2?'cabin':'yangtze'
            assert.equal((await tool(name)).terrain,name)
        }
        assert.deepEqual(await page.evaluate(()=>window.terrainUsage),{contexts:1,uploads:1,closed:1,live:4})
        await released()
        const style=id=>page.evaluate(id=>document.querySelector('#interface-style [value='+id+']').click(),id)
        const follow=page.locator('#follow-terrain')
        const ready=async()=>{
            await page.waitForFunction(()=>typeof window.fieldSkyTool==='function'&&!document.querySelector('#terrain-control').disabled)
        }
        await switchGround(false)
        assert.equal(await follow.getAttribute('aria-pressed'),'false')
        await follow.evaluate(b=>b.click())
        await ready()
        await selected('yangtze','cabin')
        failDesert=true
        await style('prince')
        await ready()
        await selected('cabin')
        assert.equal(await follow.getAttribute('aria-pressed'),'false')
        failDesert=false
        await follow.evaluate(b=>b.click())
        await ready()
        await selected('sahara','cabin')
        await visible(false)
        await page.reload()
        await ready()
        await selected('sahara','cabin')
        await style('mist')
        await ready()
        await selected('yangtze','cabin')
        await page.evaluate(()=>{
            for(const key of ['prince','kitty'])document.querySelector('#interface-style [value='+key+']').click()
        })
        await ready()
        await selected('sakura','cabin')
        assert.equal(await follow.getAttribute('aria-pressed'),'true')
        await page.reload()
        await ready()
        await selected('sakura','cabin')
        await follow.evaluate(b=>b.click())
        await ready()
        await selected('cabin')
        await follow.evaluate(b=>b.click())
        await ready()
        await selected('sakura','cabin')
        await style('prince')
        await ready()
        await selected('sahara','cabin')
        assert.equal((await tool('yangtze')).terrain,'yangtze')
        await selected('yangtze')
        await page.reload()
        await ready()
        assert.equal(await follow.getAttribute('aria-pressed'),'false')
        await selected('yangtze')
        await follow.evaluate(b=>b.click())
        await ready()
        await selected('sahara','yangtze')
        await style('mist')
        await ready()
        await selected('yangtze')
        assert.equal((await tool('sahara')).terrain,'sahara')
        await selected('sahara')
        assert.equal(await page.evaluate(()=>window.terrainUsage.live),7) // Panorama, sky, noise and four desert maps
        const bands=await page.evaluate(()=>window.terrainBands)
        const start=bands.findLastIndex(([row])=>row===0)
        assert.ok(start>=0,'expected an 8K panorama upload in bands')
        let height=0
        for(const [row,rows] of bands.slice(start)){
            assert.equal(row,height)
            assert.ok(rows>0&&rows<=256)
            height+=rows
        }
        assert.equal(height,2048)
        await released()
        assert.equal((await tool('sakura')).terrain,'sakura')
        await selected('sakura')
        assert.equal(await page.evaluate(()=>window.terrainUsage.live),3)
        const saved=parse(await page.evaluate(()=>localStorage.getItem('fieldsky.config.toml')))
        saved.features.ground.initial=false
        saved.language='en'
        saved.interface.style='kitty'
        saved.interface.followTerrain=true
        saved.interface.terrainByStyle.kitty='yangtze'
        await page.evaluate(toml=>localStorage.setItem('fieldsky.config.toml',toml),stringify(saved))
        await page.reload()
        await menu()
        await visible(false)
        await selected('yangtze','sakura')
        assert.equal(await picker.locator('[data-text=sakura]').textContent(),'Cherry Blossom Town')
        assert.equal(await page.getByRole('button',{name:'Landscape',exact:true}).count(),1)
        await open()
        await picker.locator('[data-terrain=cabin]').click()
        await picker.waitFor({state:'hidden'})
        await visible(true)
        await page.reload()
        await menu()
        await visible(false)
        // Older WebViews can decode an individual texture via <img> even
        // if createImageBitmap rejects it. Release both the URL and source.
        const fallback=await page.evaluate(async()=>{
            const {decodeTexture,releaseTexture}=await import('/js/texture-image.js')
            const bitmap=window.createImageBitmap
            window.createImageBitmap=async()=>{throw Error('Unsupported bitmap format')}
            try{
                const image=await decodeTexture('terrain/preview-cabin.webp',true)
                const decoded=image instanceof HTMLImageElement&&image.naturalWidth>0
                const revoked=await fetch(image.src).then(()=>false,()=>true)
                releaseTexture(image)
                return {decoded,revoked,cleared:!image.hasAttribute('src')}
            }finally{window.createImageBitmap=bitmap}
        })
        assert.deepEqual(fallback,{decoded:true,revoked:true,cleared:true})
        const lost=await page.evaluate(()=>{
            const hide=persisted=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted}))
            hide(true)
            const cached=window.terrainGL.isContextLost()
            hide(false)
            return [cached,window.terrainGL.isContextLost()]
        })
        assert.deepEqual(lost,[false,true])
        assert.deepEqual(errors,[])
        console.log('Landscape migration, previews, retry, session toggle, below-horizon view and sky tools passed')
    }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
