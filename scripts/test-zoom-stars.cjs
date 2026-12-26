const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {desktop,connect}=require('./xunxing-gpt.cjs')
const {faintLayer,pointGrowth,zoomLimit,starFade}=require('../web/assets/js/zoom-stars.js')
const {screenProject,localFrame}=require('../web/assets/js/sky.js')

function testProjection(){
    const data=readFileSync('web/assets/sky/faint.bin')
    const draw=faintLayer(data.buffer.slice(data.byteOffset,data.byteOffset+data.length))
    assert.throws(()=>faintLayer(new ArrayBuffer(8)))
    assert.equal(zoomLimit(3,110,64),3)
    assert.equal(zoomLimit(3,64,64),3)
    assert.equal(zoomLimit(3,32,64),4.55)
    assert.equal(zoomLimit(3,16,64),6.1)
    assert.equal(zoomLimit(3,2,64),9.35)
    assert.equal(zoomLimit(3,32,64,2),5)
    assert.equal(starFade(4,3,4),0)
    assert.ok(Math.abs(starFade(4,3,4.175)-.5)<.001)
    const growth=fov=>pointGrowth(3,fov,56,1.55,.2)
    assert.equal(growth(64)(2),0)
    assert.equal(growth(28)(2),.2)
    assert.equal(growth(28)(5),0)
    assert.ok(growth(7)(5)>growth(14)(5))
    assert.ok(growth(1)(9)>growth(2)(9))
    assert.equal(growth(.001)(9),1)
    assert.equal(pointGrowth(3,1,56,1.55,0)(4),0)
    const frame=localFrame({lat:31,lon:121},Date.UTC(2026,11,19))
    const stars=[]
    assert.equal(data.toString('ascii',0,4),'FSZ3')
    const identifiers=new Set()
    let p=4,missing=0
    for(let i=0;i<648;i++){
        const n=data.readUInt16LE(p)
        p+=2
        let previous=0
        for(let j=0;j<n;j++,p+=14){
            const mag=6+data[p+4]*3/255
            assert.ok(mag>=previous&&mag>6&&mag<=9)
            previous=mag
            if(data[p+5]===255)missing++
            identifiers.add(data.readBigUInt64LE(p+6))
            stars.push(frame(i%36*10+data.readUInt16LE(p)*10/65535,
                Math.floor(i/36)*10-90+data.readUInt16LE(p+2)*10/65535))
        }
    }
    assert.equal(p,data.length)
    assert.equal(missing,84)
    assert.ok(!identifiers.has(0n)&&identifiers.size===stars.length)
    assert.equal(stars.length,124912)
    for(const fixed of [false,true])for(const [ra,dec] of [[0,89],[359,-30],[90,0],[180,-89]]){
        const project=screenProject(frame(ra,dec),0,8,390,844,fixed)
        const expected=stars.map(project).filter(q=>q.depth>0&&q.x>=-1&&q.x<=391&&q.y>=-1&&q.y<=845)
        let count=0
        const ctx={save(){},restore(){},beginPath(){},arc(){count++},fill(){}}
        draw(ctx,project.fromAxes([frame(0,0),frame(90,0),frame(0,90)]),390,844,8,9.35,1,1.4,1)
        assert.equal(count,expected.length)
    }
}
async function test(){
    testProjection()
    const {page,close}=await desktop(true)
    try{
        const errors=[]
        page.on('pageerror',e=>errors.push(e))
        await page.setViewportSize({width:390,height:844})
        // This was the shipped Android configuration before the centre boost was removed.
        const legacy=readFileSync('web/assets/xunxing.config.toml','utf8')
            .replace(/^pointSizes = .*$/m,'')
            .replace('pointGrowth = 0','pointGrowth = 0.65')
            .replace('starEmphasis = 0','starEmphasis = 0.9')
        await page.route('**/xunxing.config.toml',route=>route.fulfill({body:legacy}))
        await page.reload()
        const run=await connect(page)
        await run('sky_speed',{rate:0})
        await run('sky_city',{city:'成都'})
        await run('sky_time',{localTime:'2026-12-19T02:00'})
        await run('sky_view',{azimuth:180,altitude:60,fov:64})
        await run('sky_adjust',{setting:'brightness',value:0})
        await run('sky_layer',{layer:'lines',mode:'off'})
        await run('sky_layer',{layer:'art',mode:'off'})
        await page.evaluate(()=>{
            const ctx=document.querySelector('#overlay').getContext('2d')
            const arc=ctx.arc,clear=ctx.clearRect
            ctx.clearRect=function(...args){window.points=[];return clear.apply(this,args)}
            ctx.arc=function(x,y,r,...args){
                if(r<5&&x>=0&&x<390&&y>=0&&y<844&&this.globalAlpha>.02)window.points.push([x,y,r,this.globalAlpha])
                return arc.call(this,x,y,r,...args)
            }
        })
        // The default field and the zoom boundary use only the bright catalogue.
        const loads=()=>page.evaluate(()=>performance.getEntriesByType('resource').filter(e=>e.name.endsWith('faint.bin')).length)
        const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
        assert.equal((await run('sky_state',{})).state.display.magnitude,4.5)
        await run('sky_zoom',{fov:56})
        await frame()
        assert.equal(await loads(),0)
        await run('sky_zoom',{fov:64})
        await frame()
        const nakedEye=await page.evaluate(()=>window.points.length)
        // Keep the original density for this fixed-field zoom sequence.
        await run('sky_adjust',{setting:'magnitude',value:4})
        const counts=[]
        for(const fov of [64,32,16,8,64]){
            await run('sky_zoom',{fov})
            assert.equal((await run('sky_state',{})).state.fov,fov)
            // With a base of 4, 16° already reaches magnitude 6.8. Wait for the catalogue redraw.
            if(fov===16)await page.waitForFunction(n=>window.points.length>n,counts[1],{timeout:5000})
            await frame()
            assert.equal(await loads(),counts.length>=2?1:0)
            counts.push(await page.evaluate(()=>window.points.length))
            await page.screenshot({path:'build/stars-'+fov+'.png'})
        }
        console.log('Star counts for 64°, 32°, 16°, 8°, 64°:',counts)
        assert.ok(nakedEye>counts[0])
        assert.equal(counts[0],counts[4])
        assert.ok(counts[1]<1.5*counts[0]&&counts[2]<2.3*counts[0])
        assert.ok(counts[3]>counts[2]&&counts[2]>counts[1]&&counts[1]>counts[0])
        // Line endpoints may need coordinates even when the star itself is filtered.
        const points=()=>page.evaluate(()=>window.points)
        const baseline=await points()
        assert.ok(baseline.length>0)
        for(const mode of ['center','all']){
            await run('sky_layer',{layer:'lines',mode})
            await run('sky_layer',{layer:'art',mode})
            await page.waitForTimeout(750)
            assert.deepEqual(await points(),baseline)
        }
        // The developer size control changes star cores without changing visibility.
        await page.mouse.click(190,120,{clickCount:7})
        await page.click('#developer-display')
        await page.locator('#star-size').press('End')
        await page.waitForFunction(r=>window.points[0]?.[2]===r*2,baseline[0][2])
        assert.deepEqual((await points()).map(p=>p[2]),baseline.map(p=>p[2]*2))
        assert.deepEqual(errors,[])
    }finally{await close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
