const assert=require('node:assert/strict')
const fs=require('node:fs')
const {desktop,connect}=require('./xunxing-gpt.cjs')
const {localFrame}=require('../web/assets/js/sky.js')
const file=fs.readFileSync('web/assets/sky/faint.bin')
const config=fs.readFileSync('web/assets/xunxing.config.toml','utf8')

async function test(){
    const {page,close}=await desktop(true)
    try{
        const errors=[]
        page.on('pageerror',e=>errors.push(String(e)))
        page.setDefaultTimeout(6000)
        await page.setViewportSize({width:390,height:844})
        // Keep the ground opaque when panning below the horizon for the occlusion check.
        let fixture=config.replace('durationMs = 1200','durationMs = 0')
            .replace('keepGroundOnPan = false','keepGroundOnPan = true')
        await page.route('**/xunxing.config.toml',r=>r.fulfill({body:fixture}))
        await page.reload()
        const run=await connect(page)
        const sheet=page.locator('#object-details')
        const first=await run('sky_read',{id:'HIP 21421'})
        assert.equal(first.title,'毕宿五')
        assert.ok(first.subtitle.includes('金牛座'))
        assert.ok(await sheet.isHidden())
        const view=async (azimuth,altitude,fov=8)=>{
            await run('sky_view',{azimuth,altitude,fov})
            await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        }
        await run('sky_speed',{rate:0})
        await run('sky_switch',{feature:'ground',on:false})
        await page.locator('#location .editor-head button').click()
        async function openReader(){
            await sheet.locator('footer button').last().click()
            await sheet.locator('[data-chapter=sky]').click()
        }
        async function closeReader(){
            await sheet.locator('footer button').last().click()
            await sheet.locator('footer button').last().click()
            await sheet.locator('.dismiss').click()
        }
        await run('sky_details',{id:'HIP 21421'})
        await openReader()
        await page.waitForFunction(()=>document.querySelector('.star-horizon')?.textContent.includes('设置观测地点'))
        await closeReader()
        await run('sky_city',{city:'成都'})
        await run('sky_time',{localTime:'2026-12-19T02:00'})
        await run('sky_adjust',{setting:'brightness',value:0})
        const {azimuth,altitude}=await run('sky_position',{id:'HIP 21421'})
        await view(azimuth,altitude)
        await page.mouse.click(195,422)
        await sheet.waitFor()
        assert.equal(await sheet.locator('h2').textContent(),'毕宿五')
        await openReader()
        await page.waitForFunction(()=>document.querySelector('.star-horizon')?.textContent.includes('升起'))
        await sheet.locator('.star-data dd').first().waitFor()
        assert.match(await sheet.locator('.star-data').textContent(),/K5\+III/)
        await page.screenshot({path:'build/bright-card.png'})
        await closeReader()
        const ms=Date.parse((await run('sky_state',{})).state.time)
        const frame=localFrame({lat:30.5728,lon:104.0668},ms)
        let p=4,dim
        for(let i=0;i<648&&!dim;i++){
            const n=file.readUInt16LE(p)
            p+=2
            for(let j=0;j<n;j++,p+=14){
                const ra=i%36*10+file.readUInt16LE(p)*10/65535
                const dec=Math.floor(i/36)*10-90+file.readUInt16LE(p+2)*10/65535
                const {az,alt}=frame(ra,dec)
                if(alt>35&&alt<65&&file[p+4]>150){
                    dim={id:'Gaia '+file.readBigUInt64LE(p+6),az,alt,ra,dec};break
                }
            }
        }
        const centre=dim
        await view(centre.az,centre.alt)
        await page.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('faint.bin')))
        await page.mouse.click(195,422)
        await sheet.waitFor()
        assert.equal((await run('sky_state',{})).state.selected,dim.id)
        assert.ok((await sheet.textContent()).includes(dim.id))
        await openReader()
        await sheet.locator('.star-data dd').first().waitFor()
        assert.ok((await sheet.locator('.star-data').textContent()).includes('光年'))
        await page.screenshot({path:'build/faint-card.png'})
        assert.ok(await sheet.evaluate(el=>el.scrollWidth<=el.clientWidth))
        await closeReader()
        await run('sky_switch',{feature:'ground',on:true})
        // Put this exact star below the horizon, then try the same hit.
        await run('sky_time',{localTime:'2026-12-19T14:00'})
        const below=await run('sky_position',{id:dim.id})
        assert.ok(below.altitude<0)
        await view(below.azimuth,below.altitude)
        await page.mouse.click(195,422)
        assert.ok(await sheet.isHidden())
        fixture=fixture.replace('language = "auto"','language = "en"')
        await page.reload()
        await connect(page)
        assert.equal((await run('sky_read',{id:'HIP 21421'})).title,'Aldebaran')
        await run('sky_city',{city:'成都'})
        await run('sky_details',{id:'HIP 61941'})
        await openReader()
        await sheet.locator('.star-data dd').first().waitFor()
        assert.match(await sheet.locator('.star-data').textContent(),/6740 K/)
        await page.screenshot({path:'build/gaia-card.png'})
        await page.route('**/sky/physics.bin',r=>r.abort())
        await page.route('**/encyclopedia/index.json',r=>r.abort())
        await page.reload()
        await connect(page)
        await run('sky_city',{city:'成都'})
        await run('sky_details',{id:'HIP 61941'})
        await sheet.waitFor()
        assert.ok(await sheet.locator('.facts').isVisible())
        await page.unroute('**/encyclopedia/index.json')
        fixture=fixture.replace('basicStars = true','basicStars = false')
        await page.reload()
        await connect(page)
        assert.ok((await run('sky_read',{id:'HIP 21421'})).error)
        assert.ok((await run('sky_read',{id:'HIP 32349'})).intro)
        assert.deepEqual(errors,[])
        console.log('Bright and faint clicks, names, offline cards, localization and opt-out passed')
    }finally{await close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
