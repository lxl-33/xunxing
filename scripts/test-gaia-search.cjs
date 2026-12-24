const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {desktop,connect}=require('./xunxing-gpt.cjs')
const {faintLayer}=require('../web/assets/js/zoom-stars.js')
const {searchTargets}=require('../web/assets/js/sky.js')
const id='Gaia 2965695877329800960'
const bytes=readFileSync('web/assets/sky/faint.bin')
const file=faintLayer(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length))
const config=readFileSync('web/assets/xunxing.config.toml','utf8')

async function test(){
    let offset=4,total=0
    for(let i=0;i<648;i++){
        const n=bytes.readUInt16LE(offset)
        offset+=2
        if(n)for(const j of [0,n-1]){
            const p=offset+j*14,key=bytes.readBigUInt64LE(p+6)
            const s=file.find(key)
            assert.equal(s[0],'Gaia '+key)
            assert.equal(s[1],i%36*10+bytes.readUInt16LE(p)*10/65535)
            assert.equal(s[2],Math.floor(i/36)*10-90+bytes.readUInt16LE(p+2)*10/65535)
            assert.equal(s[8],total+j)
        }
        offset+=n*14
        total+=n
    }
    assert.equal(total,124912)
    const targets=new Map()
    for(const q of [id,'Gaia DR3 2965695877329800960','2965695877329800960','gaia2965695877329800960在哪里？']){
        const [s]=await searchTargets(targets,q,async key=>file.find(key))
        assert.equal(s[0],id)
    }
    assert.deepEqual(await searchTargets(targets,'Gaia 2965695877329800961',async k=>file.find(k)),[])
    assert.equal(file.find(0n),undefined)
    const {page,close}=await desktop(true)
    try{
        const errors=[]
        page.on('pageerror',e=>errors.push(e))
        page.setDefaultTimeout(7000)
        await page.setViewportSize({width:390,height:844})
        let fixture=config.replace('durationMs = 1200','durationMs = 0')
        await page.route('**/xunxing.config.toml',route=>route.fulfill({body:fixture}))
        let loads=0,release
        const gate=new Promise(resolve=>{release=resolve})
        await page.route('**/sky/faint.bin',async r=>{loads++;await gate;await r.fulfill({body:bytes})})
        await page.reload()
        const run=await connect(page)
        await run('sky_city',{city:'成都'})
        await run('sky_speed',{rate:0})
        await run('sky_time',{localTime:'2026-12-19T02:00'})
        await run('sky_view',{azimuth:180,altitude:45,fov:64})
        assert.equal((await run('sky_search',{query:'河鼓二'})).matches[0].id,'HIP 97649')
        assert.equal(loads,0)
        await run('sky_panel',{panel:'search'})
        await page.fill('#query',id)
        await page.press('#query','Enter')
        const concurrent=run('sky_search',{query:'Gaia DR3 2965695877329800960'})
        release()
        assert.equal((await concurrent).matches[0].id,id)
        await page.locator('#object-details').waitFor()
        assert.equal(loads,1)
        const {state}=await run('sky_state',{})
        assert.equal(state.selected,id)
        assert.ok(state.fov<64)
        const info=await run('sky_read',{id})
        const pos=await run('sky_position',{id})
        await page.screenshot({path:'build/gaia-search.png'})
        await page.locator('#object-details .dismiss').click()
        await run('sky_view',{azimuth:pos.azimuth,altitude:pos.altitude,fov:4})
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        await page.mouse.click(195,422)
        await page.locator('#object-details').waitFor()
        assert.equal((await run('sky_state',{})).state.selected,id)
        assert.deepEqual(await run('sky_read',{id}),info)
        assert.equal(loads,1)
        await page.locator('#object-details .dismiss').click()
        await page.unroute('**/sky/faint.bin')
        await page.route('**/sky/faint.bin',r=>r.abort())
        await page.reload()
        await connect(page)
        assert.deepEqual((await run('sky_search',{query:id})).matches,[])
        assert.equal((await run('sky_search',{query:'Rigel'})).matches[0].id,'HIP 24436')
        fixture=fixture.replace('searchById = true','searchById = false')
        await page.unroute('**/sky/faint.bin')
        await page.reload()
        await connect(page)
        assert.deepEqual((await run('sky_search',{query:id})).matches,[])
        assert.deepEqual(errors,[])
        console.log('Gaia search: tile endpoints, 64-bit precision, lazy load, Enter, tool, tap, fallback and opt-out passed')
    }finally{await close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
