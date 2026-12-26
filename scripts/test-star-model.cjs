const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {desktop,connect}=require('./xunxing-gpt.cjs')
const {starLens}=require('../web/assets/js/star-model.js')

const lens=starLens(),a=['HIP 1'],b=['Gaia 2']
function frame(now,stars,complete=true,reduced=true){
    lens.begin(390,844,.42)
    for(const args of stars)lens.add(...args)
    lens.finish(now,complete,reduced)
}
const one=[[a,44,700]]
frame(0,one)
assert.equal(lens.adjust(.5,100),false) // The sky still responds during confirmation.
frame(101,one)
assert.equal(lens.radius(a[0]),0)
frame(200,one)
assert.equal(lens.radius(a[0]),0)
assert.ok(lens.adjust(Math.SQRT1_2,201))
frame(202,one)
assert.ok(Math.abs(lens.radius(a[0])-1.597)<.002)
for(let i=0;i<7;i++){
    lens.adjust(.01,203+i)
    frame(203+i,one)
}
assert.ok(Math.abs(lens.radius(a[0])*2/390-.42)<.001)
assert.equal(lens.hit(65,710),a)
for(const core of [3.9,3.5,2.6,.88]){
    frame(225,[[a,44,700,core]])
    assert.equal(lens.radius(a[0]),390*.42/2)
    assert.match(lens.status(true,225),/已达上限/)
}
lens.adjust(1.2,230)
frame(245,one)
assert.ok(lens.radius(a[0])>0&&lens.radius(a[0])<390*.42/2)
for(const [x,y] of [[0,0],[389,843],[0,420],[389,1],[44,700]]){
    frame(300,[...one,[b,x,y]])
    assert.equal(lens.single,false)
    assert.equal(lens.radius(a[0]),0)
    assert.equal(lens.adjust(.5,1000),false)
}
frame(1100,one)
frame(1300,[[b,44,700]])
lens.adjust(.1,1320)
frame(1330,[[b,44,700]])
assert.equal(lens.radius(b[0]),0)
frame(1400,one,false)
assert.equal(lens.single,false)
assert.equal(lens.tap(44,700),undefined)
frame(1500,[])
assert.equal(lens.single,false)
const pair=[...one,[b,270,420,.88]]
frame(1600,pair)
assert.equal(lens.tap(44,700),undefined)
lens.pointAt(260,430)
assert.equal(lens.focus().star,b)
frame(1650,[[a,260,430],[b,221,421,.88]])
assert.equal(lens.focus().star,b) // Do not switch as the guide moves towards the centre.
assert.equal(lens.single,false)
lens.reset()
assert.equal(lens.focus(),undefined)
frame(1700,one)
frame(1900,one)
lens.adjust(.001,1901)
frame(2000,one,true,false)
const firstStep=lens.radius(a[0])
assert.ok(firstStep>1&&firstStep<=Math.exp(.18))
lens.adjust(1.05,2001)
frame(2017,one,true,false)
assert.ok(lens.radius(a[0])<firstStep)
frame(2200,[[b,160,420,.88]])
assert.equal(lens.tap(195,422),undefined)
assert.equal(lens.tap(164,421),b)
assert.equal(lens.radius(b[0]),390*.42/2)
assert.equal(lens.tap(200,421),b)
assert.ok(lens.adjust(1.2,2201))
frame(2202,[[b,160,420,.88]])
assert.ok(lens.radius(b[0])<390*.42/2)
lens.tap(160,420)
assert.ok(lens.rotate(100,4))
frame(2250,[[b,160,420,.88]])
assert.equal(lens.radius(b[0]),390*.42/2)
assert.ok(lens.rotate(-150,36))
frame(2350,[[b,160,420,.88]])
assert.equal(lens.radius(b[0]),390*.42/2)
lens.reset()
assert.equal(lens.rotate(20,0),false)

async function test(){
    const {page,close}=await desktop(true)
    try{
        const errors=[]
        page.on('pageerror',e=>errors.push(e))
        page.setDefaultTimeout(9000)
        let fixture=readFileSync('web/assets/xunxing.config.toml','utf8').replace('durationMs = 1200','durationMs = 0')
        await page.route('**/xunxing.config.toml',r=>r.fulfill({body:fixture}))
        await page.setViewportSize({width:390,height:844})
        const gaia='Gaia 2965695877329800960'
        const frames=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        const wheel=async delta=>{
            await page.locator('#sky').evaluate((c,dy)=>c.dispatchEvent(new WheelEvent('wheel',{deltaY:dy})),delta)
            await frames()
        }
        const count=page.locator('#star-count')
        const size=()=>page.evaluate(()=>window.disc)
        async function start(){
            await page.reload()
            const run=await connect(page)
            await run('sky_city',{city:'成都'})
            await run('sky_speed',{rate:0})
            await run('sky_time',{localTime:'2026-12-19T02:00'})
            await run('sky_adjust',{setting:'brightness',value:0})
            await page.evaluate(()=>{
                const ctx=document.querySelector('#overlay').getContext('2d')
                const gradient=ctx.createRadialGradient,clear=ctx.clearRect,arc=ctx.arc
                ctx.arc=function(x,y,r){
                    if(r<10&&Math.hypot(x-195,y-422)<1)window.pointRadius=r
                    return arc.apply(this,arguments)
                }
                ctx.clearRect=function(...args){window.disc=0;return clear.apply(this,args)}
                ctx.createRadialGradient=function(x,y,a,u,v,r){
                    if(Math.hypot(x-195,y-422)<1)window.disc=r
                    return gradient.apply(this,arguments)
                }
            })
            return run
        }
        const run=await start()
        await run('sky_search',{query:gaia})
        // sky_position rounds to hundredths of a degree, wider than a close pair.
        const {localFrame}=require('../web/assets/js/sky.js')
        const {faintLayer}=require('../web/assets/js/zoom-stars.js')
        const {stars}=require('../web/assets/catalog.json')
        const bytes=readFileSync('web/assets/sky/faint.bin')
        const dim=faintLayer(new Uint8Array(bytes).buffer).find(BigInt(gaia.slice(5)))
        const view=async(id,fov,offset=0)=>{
            const [,ra,dec]=id===gaia?dim:stars.find(s=>s[0]===id)
            const ms=Date.parse((await run('sky_state',{})).state.time)
            const pos=localFrame({lat:30.5728,lon:104.0668},ms)(ra,dec)
            await run('sky_view',{azimuth:pos.az-offset/Math.cos(pos.alt*Math.PI/180),altitude:pos.alt,fov})
            await frames()
        }
        // At a 6 mag baseline, the Gaia core reaches the 3 px growth cap sooner.
        for(const [id,wide] of [['HIP 24436',32],[gaia,8]]){
            const radii=[]
            for(const fov of [wide,wide/2,wide/4,wide]){
                await page.evaluate(()=>{window.pointRadius=0})
                await view(id,fov)
                radii.push(await page.evaluate(()=>window.pointRadius))
            }
            console.log(id,'point radii',radii)
            assert.ok(radii[0]>0)
            // Measure the filled star itself, before the single-star lens takes over.
            assert.ok(radii[1]>radii[0]+.5&&radii[2]>radii[1]+.5)
            assert.equal(radii[0],radii[3])
        }
        // Rigel and its faint companion remain two even inside the same halo.
        await view('HIP 24436',.1)
        assert.match(await count.textContent(),/2 颗/)
        await wheel(-150)
        assert.equal(await size(),0)
        await page.screenshot({path:'build/zoom-double.png'})
        await run('sky_speed',{rate:300})
        await page.waitForTimeout(520)
        assert.match(await count.textContent(),/2 颗/)
        await run('sky_speed',{rate:0})
        // Both stars used to leave the screen together at 0.05 degrees.
        await view('HIP 24436',.1,.034)
        assert.match(await count.textContent(),/2 颗/)
        await page.evaluate(()=>{
            const el=document.querySelector('#star-count')
            window.labels=[]
            window.counterObserver=new MutationObserver(()=>window.labels.push(el.textContent))
            window.counterObserver.observe(el,{childList:true})
        })
        const session=await page.context().newCDPSession(page)
        const touch=(type,...xs)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:xs.map((x,id)=>({x,y:422,id}))})
        for(let i=0;i<14;i++){
            await touch('touchStart',300,360)
            await touch('touchMove',270,390)
            await touch('touchEnd')
            await frames()
            if((await count.textContent()).includes('可继续放大'))break
        }
        await page.waitForFunction(()=>document.querySelector('#star-count').textContent.includes('可继续放大'))
        const labels=await page.evaluate(()=>{window.counterObserver.disconnect();return window.labels})
        assert.ok(!labels.some(t=>t.includes('内 0 颗')),JSON.stringify(labels))
        assert.equal((await run('sky_state',{})).state.selected,null)
        assert.equal(await size(),0)
        for(const [id,file,fov] of [[gaia,'gaia',.15],['HIP 24436','rigel',.001],['HIP 27989','betelgeuse',.15]]){
            await view(id,fov)
            await page.waitForFunction(()=>document.querySelector('#star-count').textContent.includes('可继续放大'))
            assert.equal(await size(),0)
            assert.equal((await run('sky_state',{})).state.selected,null)
            await page.screenshot({path:'build/zoom-single-'+file+'.png'})
            const core=await page.evaluate(()=>window.pointRadius)
            await touch('touchStart',145,245)
            await touch('touchMove',95,295)
            await touch('touchEnd')
            await page.waitForFunction(()=>window.disc>1)
            await page.waitForTimeout(550)
            const small=await size()
            const ratio=small/1.6/core // Gradient extends to 1.6 times the visible disc radius.
            assert.ok(Math.abs(ratio-1.597)<.05,'Unexpected diameter ratio '+ratio)
            await page.waitForTimeout(120)
            assert.ok(Math.abs(await size()-small)<.1)
            for(let n=0;n<48&&!(await count.textContent()).includes('已达上限');n++)await wheel(-180)
            await page.waitForFunction(()=>document.querySelector('#star-count').textContent.includes('已达上限'))
            assert.ok(Math.abs((await size())/1.6-81.9)<.01)
            assert.ok((await size())>small)
            assert.ok(Math.abs((await run('sky_state',{})).state.fov-fov)<.00001)
            assert.match(await count.textContent(),/已达上限/)
            await page.screenshot({path:'build/star-zoom-'+file+'.png'})
            if(file==='rigel'){
                // Release one captured pointer while the other finger still moves.
                await page.evaluate(()=>document.querySelector('#sky').addEventListener('pointerdown',e=>window.lastTouch=e.pointerId))
                await touch('touchStart',145,245)
                await touch('touchMove',95,295)
                await page.evaluate(()=>document.querySelector('#sky').releasePointerCapture(window.lastTouch))
                await touch('touchMove',95,297)
                await touch('touchMove',78,297)
                await touch('touchEnd')
                await frames()
                assert.ok(Math.abs((await size())/1.6-81.9)<.01)
                assert.match(await count.textContent(),/已达上限/)
            }
            if(file==='betelgeuse'){
                await page.mouse.click(223,422)
                assert.equal((await run('sky_state',{})).state.selected,id)
                await frames()
                assert.ok(await page.locator('#object-details').isVisible())
                assert.ok(Math.abs((await size())/1.6-81.9)<.01)
            }else{
                for(let n=0;n<48&&await size();n++)await wheel(180)
                await page.waitForFunction(()=>!window.disc)
            }
        }
        // The Android double-tap timeout must not postpone or replay a direct tap.
        await page.addInitScript(()=>{
            window.Xunxing={configure(){},readState(){return ''},writeConfig(){},follow(){},setObserver(){},
                languages(){return 'zh-CN'},supportsChat(){return true}}
        })
        await start()
        await run('sky_search',{query:gaia})
        await view(gaia,.15)
        await page.waitForFunction(()=>document.querySelector('#star-count').textContent.includes('可继续放大'))
        await page.evaluate(()=>document.querySelector('#sky').addEventListener('pointerup',()=>{
            window.selectedOnRelease=window.xunxingTool('sky_state',{}).state.selected
        },{once:true}))
        await touch('touchStart',195)
        await touch('touchEnd')
        assert.equal(await page.evaluate(()=>window.selectedOnRelease),gaia)
        await frames()
        assert.ok(Math.abs((await size())/1.6-81.9)<.01)
        await page.waitForTimeout(450)
        const sheet=page.locator('#object-details')
        assert.ok(await sheet.isVisible())
        assert.ok((await sheet.innerText()).includes(gaia))
        assert.match(await sheet.innerText(),/视星等/)
        assert.ok(await sheet.locator('.portrait').isHidden())
        assert.ok(await sheet.locator('.reading p').first().isHidden())
        const skyBox=await page.locator('#sky').boundingBox()
        const starY=skyBox.y+skyBox.height/2
        assert.ok(starY-82>0&&starY+82<(await sheet.boundingBox()).y)
        assert.match(await count.textContent(),/已达上限/)
        assert.ok(Math.abs((await size())/1.6-81.9)<.01)
        await page.screenshot({path:'build/star-tap-max.png'})
        const drag=async(from,to)=>{
            await touch('touchStart',from)
            await touch('touchMove',to)
            await touch('touchEnd')
            await frames()
            return (await size())/1.6
        }
        const surface=()=>page.evaluate(()=>{
            const ctx=document.querySelector('#overlay').getContext('2d')
            const data=ctx.getImageData(155,382,80,80).data
            return Array.from(data.filter((_,i)=>i%4===1))
        })
        const difference=(a,b)=>a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)/a.length
        const beforeDrag=(await run('sky_state',{})).state
        const original=await surface()
        const nudged=await drag(195,220)
        assert.ok(Math.abs(nudged-81.9)<.01,'Small drag radius '+nudged)
        assert.ok(difference(original,await surface())>6,'Surface should visibly turn')
        const afterDrag=(await run('sky_state',{})).state
        assert.equal(afterDrag.selected,gaia)
        assert.equal(afterDrag.fov,beforeDrag.fov)
        assert.ok(Math.abs(afterDrag.azimuth-beforeDrag.azimuth)<.00001)
        await page.waitForTimeout(200)
        assert.ok(Math.abs((await size())/1.6-nudged)<.01)
        assert.ok(Math.abs(await drag(220,195)-81.9)<.01)
        assert.ok(difference(original,await surface())<1,'Opposite drags should return to the original orientation')
        assert.ok(Math.abs(await drag(135,279)-81.9)<.01)
        assert.ok(difference(original,await surface())>10)
        await page.screenshot({path:'build/star-turned.png'})
        await wheel(180)
        await page.waitForTimeout(550)
        const smaller=(await size())/1.6
        assert.ok(smaller>60&&smaller<81.9,'Zoom out gradually after rotating')
        await page.mouse.click(195,starY)
        await frames()
        assert.ok(Math.abs((await size())/1.6-81.9)<.01)
        const turned=await surface()
        await sheet.locator('footer button').last().click()
        assert.equal(await sheet.getAttribute('data-level'),'2')
        await sheet.locator('[data-chapter=sky]').click()
        await sheet.locator('.star-data dd').first().waitFor()
        await sheet.locator('footer button').last().click()
        await sheet.locator('footer button').last().click()
        await page.setViewportSize({width:844,height:390})
        await page.waitForTimeout(400)
        const wide=await page.locator('#sky').boundingBox()
        assert.ok(wide.x+wide.width/2+82<(await sheet.boundingBox()).x)
        await page.setViewportSize({width:390,height:844})
        await sheet.locator('.dismiss').click()
        await page.waitForTimeout(350)
        assert.ok(await sheet.isHidden())
        assert.ok(Math.abs((await size())/1.6-81.9)<.01)
        assert.ok(difference(turned,await surface())<1,'Closing the card must keep the same orientation')
        await page.route('**/sky/faint.bin',r=>r.abort())
        await start()
        await view('HIP 27989',.15)
        await wheel(-150)
        assert.equal(await size(),0)
        assert.match(await count.textContent(),/未就绪/)
        await page.unroute('**/sky/faint.bin')
        fixture=fixture.replace('[features.starModel]\nenabled = true','[features.starModel]\nenabled = false')
        await start()
        await view('HIP 27989',.15)
        await wheel(-150)
        assert.ok(await count.isHidden())
        assert.equal(await size(),0)
        assert.deepEqual(errors,[])
        console.log('Pinch, stable cap, star intro, rotation, portrait/landscape, details, dismissal, reverse and offline fallback passed')
    }finally{await close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
