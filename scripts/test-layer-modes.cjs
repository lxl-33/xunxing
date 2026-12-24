// Run from the project root with playwright-core and Chrome available.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')

async function test(browser){
    const page=await browser.newPage({viewport:{width:390,height:820},locale:'zh-CN'})
    page.setDefaultTimeout(10000)
    // Read hit boxes only after the final pointer event has been projected.
    const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
    const errors=[]
    page.on('pageerror',error=>errors.push(error))
    await page.clock.setFixedTime(new Date('2026-12-15T00:00Z'))
    let config=fs.readFileSync('web/assets/fieldsky.config.toml','utf8')
        // A randomly selected long verse can cover the drag start and open its reader.
        .replace(/(\[features.starVerse\][^[]*?enabled = )true/,'$1false')
        .replace('defaultRate = 300','defaultRate = 1')
        .replace('altitude = 14','altitude = 60')
        .replace('azimuth = 180','azimuth = 150')
        .replace('version = 2','version = 2\nobserver = {lat=30,lon=0}')
    await page.route('**/*',route=>{
        const url=new URL(route.request().url())
        if(url.origin!=='http://localhost')return route.abort()
        if(url.pathname==='/fieldsky.config.toml')return route.fulfill({body:config})
        return route.fulfill({path:'web/assets'+(url.pathname==='/'?'/index.html':url.pathname)})
    })
    await page.addInitScript(()=>{
        const ctx=CanvasRenderingContext2D.prototype
        const clear=ctx.clearRect,fill=ctx.fillText
        ctx.clearRect=function(...args){
            if(this.canvas.id==='overlay'){window.names=[];window.compass=[]}
            return clear.apply(this,args)
        }
        ctx.fillText=function(name,x,y,...args){
            if(this.canvas.id==='overlay'&&this.fillStyle==='#c6e2e1'){
                window.names.push({name,x,y,font:this.font})
                window.maxNames=Math.max(window.maxNames??0,window.names.length)
            }
            if(this.canvas.id==='overlay'&&/^[东南西北]$/.test(name))
                window.compass.push({name,x,font:this.font,align:this.textAlign,color:this.fillStyle})
            return fill.call(this,name,x,y,...args)
        }
    })
    await page.goto('http://localhost/')
    await page.waitForFunction(()=>window.names?.length===1)
    assert.deepEqual(await page.evaluate(()=>window.names.map(n=>n.name).sort()),['麒麟座'])
    assert.match(await page.evaluate(()=>window.names[0].font),/16px .*LXGW WenKai/)
    await page.mouse.move(220,240)
    await page.mouse.down()
    await page.mouse.move(275,240,{steps:5})
    await page.mouse.up()
    await page.waitForTimeout(1200)
    assert.ok(await page.isChecked('#boundariesOff'))
    // This view used to show Mon, CMi and Gem simultaneously.
    assert.deepEqual(await page.evaluate(()=>window.names.map(n=>n.name)),['麒麟座'])
    for(const id of ['centerNames','centerLines','centerArt'])assert.ok(await page.isChecked('#'+id))
    for(const id of ['constellationNames','lines','art'])assert.ok(!await page.isChecked('#'+id))
    await page.mouse.move(275,240)
    await page.mouse.down()
    await page.mouse.move(135,240,{steps:8})
    await page.mouse.up()
    await settle()
    await page.waitForFunction(()=>window.names.length===1&&window.names.some(n=>n.name==='猎户座'))
    assert.equal(await page.evaluate(()=>window.maxNames),1)
    const orion=await page.evaluate(()=>window.names.find(n=>n.name==='猎户座'))
    await page.mouse.click(orion.x,orion.y)
    await page.waitForSelector('#object-details:not([hidden])')
    assert.match(await page.textContent('#object-details'),/猎户座/)
    await page.waitForFunction(()=>window.names.length===1&&window.names[0].name==='猎户座')
    // Older installations could show all names without a centerNames section.
    config=config.replace('[features.constellations]','[features.constellations]\ncenterRadiusPercent = 12')
        .replace(/\[features.centerBoundaries\][^[]*/, '')
        .replace(/(\[features.boundaries\][^[]*?initial = )false/,'$1true')
        .replace(/\[features.centerNames\][^[]*/, '')
        .replace(/(\[features.constellationNames\][^[]*?initial = )false/,'$1true')
    await page.reload()
    await page.waitForFunction(()=>window.names?.length>1)
    await page.click('#graphics-menu summary')
    await page.click('#constellations')
    assert.ok(await page.isChecked('#boundaries'))
    for(const [all,center] of [['lines','centerLines'],['art','centerArt'],['constellationNames','centerNames'],['boundaries','centerBoundaries']]){
        for(const id of [all,all+'Off',center]){
            await page.click('#'+id)
            assert.equal(await page.isChecked('#'+id),true)
            assert.equal(await page.locator('input[name="'+all+'"]:checked').count(),1)
        }
    }
    await page.waitForFunction(()=>window.names.length===1)
    await page.waitForTimeout(600)
    await page.screenshot({path:'build/layer-modes.png'})
    const first=await page.evaluate(()=>window.names[0])

    await page.click('#graphics-menu summary')
    await page.mouse.move(330,280)
    await page.mouse.down()
    await page.mouse.move(238,280,{steps:6})
    await page.mouse.up()
    await settle()
    await page.waitForFunction(name=>window.names.length===1&&window.names[0].name!==name,first.name)
    await page.waitForFunction(()=>localStorage.getItem('fieldsky.config.toml')?.includes('features.centerNames'))
    await page.waitForTimeout(600)
    await page.reload()
    await page.waitForFunction(()=>window.names?.length===1)
    for(const id of ['centerNames','centerLines','centerArt'])assert.ok(await page.isChecked('#'+id))
    assert.ok(await page.isChecked('#centerBoundaries'))
    await settle()
    const before=await page.evaluate(()=>window.names[0])
    assert.equal(before.name,'猎户座')
    await page.mouse.move(330,240)
    await page.mouse.down()
    await page.mouse.move(300,240,{steps:4})
    await page.mouse.up()
    await settle()
    await page.waitForFunction(before=>window.names.length===1&&window.names[0].name===before.name&&
        window.names[0].x<before.x-10,before)
    const label=await page.evaluate(()=>window.names[0])
    await page.mouse.click(label.x,label.y)
    await page.waitForSelector('#object-details:not([hidden])')
    assert.match(await page.textContent('#object-details'),/猎户座/)
    await page.reload()
    await page.waitForFunction(()=>!!window.fieldSkyTool)
    for(const [i,letter] of [...'北东南西'].entries()){
        await page.evaluate(azimuth=>window.fieldSkyTool('sky_view',{azimuth,altitude:10,fov:64}),i*90)
        await page.waitForFunction(letter=>window.compass?.some(d=>d.name===letter),letter)
        const [mark]=await page.evaluate(()=>window.compass)
        assert.equal(mark.align,'center')
        assert.equal(mark.color,'#ffedbf')
        assert.match(mark.font,/18px/)
        assert.ok(Math.abs(mark.x-195)<1)
    }
    await page.evaluate(()=>window.fieldSkyTool('sky_switch',{feature:'directions',on:false}))
    await page.waitForFunction(()=>window.compass.length===0)
    assert.deepEqual(errors,[])
    console.log('Centered label, pan, preferences and details passed',first,before,label)
}

;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{await test(browser)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
