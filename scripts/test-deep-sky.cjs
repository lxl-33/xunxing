const assert=require('node:assert/strict')
const {readFileSync,mkdirSync}=require('node:fs')
const {desktop,connect}=require('./xunxing-gpt.cjs')
const {run:ask}=require('./sky-model.cjs')

const expected={
    M45:'Tau',M78:'Ori',M31:'And',M42:'Ori',M7:'Sco',M13:'Her',M1:'Tau',M8:'Sgr',M16:'Ser',M57:'Lyr',M33:'Tri',M51:'CVn',
    M44:'Cnc',M11:'Sct','NGC 5139':'Cen','NGC 104':'Tuc',M81:'UMa',M82:'UMa',M101:'UMa',M104:'Vir',M87:'Vir',M64:'Com',
    LMC:'Dor',SMC:'Tuc',M20:'Sgr',M27:'Vul',M17:'Sgr','NGC 7293':'Aqr',B33:'Ori','NGC 3372':'Car'
}
const sisters=['Alcyone','Merope','Electra','Celaeno','Taygeta','Asterope','Maia']
const {stars}=require('../web/assets/catalog.json')
async function test(){
    const {page,close}=await desktop(true)
    try{
        const errors=[]
        page.on('pageerror',e=>errors.push(e))
        page.setDefaultTimeout(8000)
        const base=readFileSync('web/assets/xunxing.config.toml','utf8')
            .replace('durationMs = 1200','durationMs = 0')
        let config=base
        await page.route('**/xunxing.config.toml',r=>r.fulfill({body:config}))
        await page.setViewportSize({width:390,height:844})
        await page.reload()
        const run=await connect(page)
        const search=async query=>(await run('sky_search',{query})).matches
        const state=async()=>(await run('sky_state',{})).state
        const sheet=page.locator('#object-details')
        const more=sheet.locator('footer button').last()
        const settled=()=>page.waitForFunction(()=>!document.querySelector('#object-details').classList.contains('resizing'))
        mkdirSync('build/deep-sky',{recursive:true})
        const capture=name=>page.screenshot({path:'build/deep-sky/'+name+'.png'})
        await run('sky_city',{city:'成都'})
        await run('sky_speed',{rate:0})
        await run('sky_time',{localTime:'2026-12-20T21:30'})
        const before=await state()
        const all=await search('深空天体')
        assert.deepEqual(all.map(o=>o.id).sort(),Object.keys(expected).sort())
        for(const [query,kind,count] of [['星云','nebula',12],['星团','cluster',7],['星系','galaxy',11]]){
            const group=await search(query)
            assert.equal(group.length,count,query)
            assert.ok(group.every(o=>o.type===kind),query)
            assert.deepEqual(group,all.filter(o=>o.type===kind))
        }
        for(const {id,zh,en,type,aliases} of all){
            const names=[id,zh,en]
            if(/^M\d+$/.test(id))names.push('Messier '+id.slice(1))
            else assert.ok(!aliases.some(a=>/^(Messier|梅西耶)/.test(a)),id)
            for(const query of names)assert.equal((await search(query))[0].id,id,query)
            const pos=await run('sky_position',{id})
            assert.equal(pos.constellation,expected[id],id)
            assert.equal(pos.type,type)
            if(id==='B33')assert.equal(pos.magnitude,null)
            else assert.ok(Number.isFinite(pos.magnitude),id)
            const read=await run('sky_read',{id})
            assert.equal(read.title,zh)
            assert.equal(read.facts.length,3)
            assert.equal(read.facts[0][1],pos.magnitude?.toFixed(1)??'—',id)
            assert.equal(read.related.length,1)
            assert.ok(expected[read.related[0]],id)
        }
        for(const [q,id] of [['七姐妹星','M45'],['七姐妹星团','M45'],['Seven Sisters','M45'],['m 45','M45'],
            ['奥特曼的故乡在哪里？','M78'],['光之国','M78'],['NGC 2068','M78'],['M 78 星云','M78'],
            ['Messier 33','M33'],['Barnard 33','B33'],['NGC104','NGC 104'],['M104','M104'],['Caldwell 63','NGC 7293'],
            ['上帝之眼','NGC 7293'],['天鹅星云','M17'],['大麦哲伦星系','LMC'],['47 Tuc','NGC 104'],['M87*','M87']])
            assert.deepEqual((await search(q)).map(m=>m.id),[id],q)
        assert.equal((await run('sky_plan',{id:'M78'})).estimated,true)
        const sep=await run('sky_separation',{id:'M78',otherId:'HIP 26727'})
        assert.ok(Math.abs(sep.degrees-2.5)<.1)
        const guide=(await run('sky_read',{id:'M45'})).guide
        assert.deepEqual(guide.ids.map(id=>stars.find(s=>s[0]===id)[5]),sisters)
        // Independently measured star centres on the Palomar plate, in pixels.
        const [ra,dec,x,y,width,height,rotation]=await page.evaluate(async()=>
            (await import('./js/deep-sky-frames.js')).frames['palomar-m45'])
        const rad=Math.PI/180,c=Math.cos(rotation*rad),s=Math.sin(rotation*rad)
        for(const [hip,px,py] of [[17702,506,505],[17847,146,549],[17499,1064,502],[17573,862,261],
            [17608,752,654],[17531,995,169],[17851,143,471],[17489,1080,337],[17579,846,86]]){
            const [,a,d]=stars.find(star=>star[0]==='HIP '+hip)
            const west=(ra-a)*Math.cos(dec*rad),south=dec-d
            const dx=1280*(x+(c*west+s*south)/width)-px
            const dy=923*(y+(c*south-s*west)/height)-py
            assert.ok(Math.hypot(dx,dy)<1.2,'M45 registration HIP '+hip)
        }
        assert.deepEqual(await state(),before)
        // Warm the photo cache, then zoom back out. Tiny objects must not
        // leave enlarged thumbnails or invisible touch targets in the sky.
        const samples=await page.evaluate(async groups=>{
            const {localFrame,screenProject}=await import('./js/sky.js')
            const {deepSkyCatalog}=await import('./js/deep-sky.js')
            const {deepSkyLayer}=await import('./js/deep-sky-layer.js')
            const {targets,entries}=deepSkyCatalog(groups.map(id=>[id,0,0,0,id,id]))
            const frame=localFrame({lat:31,lon:120},Date.UTC(2026,11,20))
            const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
            ctx.canvas.width=ctx.canvas.height=390
            const result=[]
            for(const s of targets.filter(s=>s.deepSky.kind==='nebula'||s[0]==='M81')){
                const layer=deepSkyLayer([s],entries,new Map(),()=>{})
                function sample(fov,night=1){
                    const project=screenProject(frame(s[1],s[2]),0,fov,390,390)
                    ctx.clearRect(0,0,390,390)
                    layer.draw(ctx,frame,project,390,390,fov,1,false,true,night)
                    const data=ctx.getImageData(0,0,390,390).data
                    let peak=0
                    for(let i=3;i<data.length;i+=4)peak=Math.max(peak,data[i])
                    return {peak,hit:layer.radii.has(s)}
                }
                let near=sample(s.deepSky.fitFov)
                for(let n=0;n<120&&near.peak<100;n++){
                    await new Promise(requestAnimationFrame)
                    near=sample(s.deepSky.fitFov)
                }
                result.push({id:s[0],near,medium:sample(12),wide:sample(64),day:sample(12,0)})
            }
            return result
        },[...new Set(Object.values(expected))])
        assert.equal(samples.length,13)
        for(const {id,near,medium,wide,day} of samples){
            assert.ok(near.hit&&near.peak>100,id+' close view')
            assert.ok(medium.hit&&medium.peak>0,id+' zoomed preview')
            assert.ok(wide.peak<=45,id+' oversized wide-field glow: '+wide.peak)
            if(['M57','M81','B33'].includes(id))assert.deepEqual(wide,{peak:0,hit:false},id)
            assert.deepEqual(day,{peak:0,hit:false},id+' daylight')
        }
        // At the default limit only Alcyone would normally be visible.
        // The group must be discoverable before selection or any zoom.
        const {azimuth,altitude}=await run('sky_position',{id:'M45'})
        await run('sky_view',{azimuth,altitude,fov:64})
        const paint=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        await paint()
        // Resolve several distinct blue-white cores, not one saturated spot.
        const cores=await page.evaluate(()=>{
            const ctx=document.querySelector('#overlay').getContext('2d')
            const pixels=ctx.getImageData(180,407,30,30).data,points=[]
            for(let i=0;i<pixels.length;i+=4){
                if(pixels[i]<125||pixels[i+2]<190)continue
                const x=i/4%30,y=Math.floor(i/120)
                if(points.every(([u,v])=>Math.hypot(x-u,y-v)>3))points.push([x,y])
            }
            return points.length
        })
        assert.ok(cores>=4,'distinct wide-field cores: '+cores)
        await capture('wide-cluster')
        await page.mouse.click(195,422)
        await sheet.waitFor()
        assert.equal((await state()).selected,'M45')
        await page.waitForFunction(()=>window.xunxingTool('sky_state',{}).state.fov<3)
        await settleImage()
        await capture('cluster')
        await run('sky_zoom',{fov:1.35})
        await paint()
        await capture('cluster-zoom')
        // Use the same sky projection to tap Electra after another zoom.
        const star=await run('sky_position',{id:'HIP 17499'})
        const point=await page.evaluate(async ({view,star})=>{
            const {screenProject}=await import('./js/sky.js')
            const sky=document.querySelector('#sky')
            return screenProject({az:view.azimuth,alt:view.altitude},0,view.fov,sky.clientWidth,sky.clientHeight)(
                {az:star.azimuth,alt:star.altitude})
        },{view:await state(),star})
        assert.ok(point.y>0&&point.y<(await sheet.boundingBox()).y)
        await page.mouse.click(point.x,point.y)
        await page.waitForFunction(()=>window.xunxingTool('sky_state',{}).state.selected==='HIP 17499')
        await sheet.locator('.dismiss').click()
        async function settleImage(){
            await page.waitForFunction(()=>{
                const ctx=document.querySelector('#overlay').getContext('2d')
                const data=ctx.getImageData(110,100,170,220).data
                let blue=0
                for(let i=0;i<data.length;i+=4)if(data[i+2]-data[i]>65&&data[i+2]>100)blue++
                return blue>1500
            })
        }
        for(const [query,id] of [['七姐妹星','M45'],['奥特曼的故乡','M78']]){
            await ask(query+'在哪里？',run,{request:()=>assert.fail('Exact alias should resolve locally')})
            assert.equal((await state()).selected,id)
        }
        await run('sky_panel',{panel:'search'})
        await page.locator('.deep-sky-groups button').first().waitFor()
        await capture('search')
        await page.getByRole('button',{name:'星云',exact:true}).click()
        assert.equal(await page.locator('#results button').count(),12)
        await page.fill('#query','深空天体')
        assert.equal(await page.locator('#results button').count(),all.length)
        assert.match(await page.locator('#results button').last().innerText(),/船底座大星云/)
        await page.fill('#query','七姐妹星')
        assert.equal(await page.locator('#results button').count(),1)
        await page.press('#query','Enter')
        await sheet.waitFor()
        await page.waitForFunction(()=>window.xunxingTool('sky_state',{}).state.fov<4)
        assert.equal(await page.textContent('#object-title'),'昴星团')
        await sheet.locator('.guide-toggle').click()
        await page.waitForFunction(()=>document.querySelector('.guide-toggle').getAttribute('aria-pressed')==='true')
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        await capture('seven-sisters')
        await sheet.locator('.dismiss').click()
        await run('sky_center',{id:'M78'})
        await run('sky_zoom',{fov:12})
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        await page.mouse.click(195,422)
        await sheet.waitFor()
        assert.match(await page.textContent('#object-title'),/M78/)
        assert.match(await sheet.innerText(),/虚构.*光之国/)
        assert.doesNotMatch(await page.textContent('#coordinates'),/星等/)
        await more.click()
        await settled()
        await sheet.locator('[data-chapter=sky]').click()
        await page.waitForFunction(()=>document.querySelector('.sky-photo img')?.naturalWidth>0)
        assert.match(await sheet.innerText(),/ESO.*CC BY 4.0/)
        await capture('m78')
        await sheet.locator('.related button').click()
        assert.equal((await state()).selected,'M42')
        await run('sky_details',{id:'B33'})
        assert.equal(await page.textContent('#object-title'),'马头星云')
        await more.click()
        await settled()
        await sheet.locator('[data-chapter=sky]').click()
        await page.waitForFunction(()=>document.querySelector('.sky-photo img')?.naturalWidth>0)
        await capture('horsehead')
        await sheet.locator('.related button').click()
        assert.equal((await state()).selected,'M78')
        await run('sky_night',{on:true})
        assert.equal((await state()).night,true)
        await page.setViewportSize({width:320,height:640})
        config=base.replace('language = "auto"','language = "en"')
        await page.reload()
        await connect(page)
        await run('sky_city',{city:'Chengdu'})
        for(const {id,en} of all){
            assert.equal((await run('sky_read',{id})).title,en)
            assert.equal((await run('sky_details',{id})).opened,id)
            await page.waitForFunction(()=>document.querySelector('.sky-photo img')?.naturalWidth>0)
            assert.ok(await sheet.evaluate(s=>s.scrollWidth<=s.clientWidth+1&&s.querySelector('.reading').scrollWidth<=s.clientWidth+1),id)
        }
        await more.click()
        await settled()
        await sheet.locator('[data-chapter=sky]').click()
        await capture('english')
        config=base.replace('showImages = true','showImages = false')
        await page.reload()
        await connect(page)
        await run('sky_city',{city:'成都'})
        await run('sky_details',{id:'M13'})
        await paint()
        assert.ok(Math.abs((await state()).fov-4)<.001)
        config=base.replace('[features.deepSky]\nenabled = true','[features.deepSky]\nenabled = false')
        await page.reload()
        await connect(page)
        assert.deepEqual(await search('七姐妹星'),[])
        assert.equal((await run('sky_center',{id:'M45'})).error,'unknown_target')
        assert.equal((await run('sky_read',{id:'M78'})).error,'no_entry')
        assert.equal((await search('Orion'))[0].id,'Ori')
        config=base.replace('[features.objectDetails]\nenabled = true','[features.objectDetails]\nenabled = false')
        await page.reload()
        await connect(page)
        assert.equal((await search('七姐妹星'))[0].id,'M45')
        assert.equal((await run('sky_center',{id:'M45'})).state.selected,'M45')
        assert.deepEqual(errors,[])
        console.log(all.length,'deep-sky objects, positions, aliases, seven stars, offline photos, mobile UI and feature switches passed')
    }finally{await close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
