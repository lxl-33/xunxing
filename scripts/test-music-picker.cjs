// Run from the project root with playwright-core and Chrome available.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')

async function test(browser){
    const {parse,stringify}=await import('../web/assets/js/vendor/smol-toml/index.js')
    const config=parse(fs.readFileSync('web/assets/xunxing.config.toml','utf8'))
    config.features.location.promptOnStart=false
    const music=config.features.music
    const tracks=JSON.parse(fs.readFileSync('web/assets/'+music.catalog,'utf8'))
    assert.ok(tracks.length>=5)
    assert.equal(new Set(tracks.map(track=>track.file)).size,tracks.length)
    const original=tracks.find(track=>track.file===music.file)
    assert.ok(original)
    let toml=stringify(config)
    const origin='https://appassets.androidplatform.net'
    const page=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,locale:'zh-CN'})
    page.setDefaultTimeout(10000)
    const errors=[]
    page.on('pageerror',error=>errors.push(error))
    await page.route('**/*',route=>{
        const url=new URL(route.request().url())
        if(url.origin!==origin)return route.abort()
        if(url.pathname==='/xunxing.config.toml')return route.fulfill({body:toml})
        return route.fulfill({path:'web/assets'+url.pathname})
    })
    await page.addInitScript(()=>{
        window.Xunxing={configure(){},follow(){},setObserver(){},writeConfig(value){window.saved=value}}
        // Retain Chrome's decoder and playback clock, even on a silent test machine.
        window.Audio=new Proxy(window.Audio,{construct(Audio,args){
            const audio=new Audio(...args)
            audio.muted=true
            window.musicAudio=audio
            return audio
        }})
    })
    const picker=page.locator('#music-picker')
    const choose=page.locator('#music-control #music-choose')
    const toggle=page.locator('#music-control #music')
    async function menu(){
        await page.waitForFunction(()=>window.saved&&typeof window.xunxingTool==='function')
        if(!await toggle.isVisible())await page.click('#tools-menu summary')
        await choose.waitFor()
    }
    async function playing(track){
        await page.waitForFunction(file=>{
            const a=window.musicAudio
            if(a?.error)throw Error(a.src+' '+a.error.message)
            return a?.currentSrc===new URL(file,location.href).href&&a.loop&&!a.paused&&
                a.readyState>=a.HAVE_CURRENT_DATA&&a.currentTime>0.05
        },track.file)
        assert.equal(await toggle.getAttribute('aria-pressed'),'true')
        assert.ok((await choose.textContent()).includes(track.zh))
    }
    async function visibility(hidden){
        await page.evaluate(hidden=>{
            Object.defineProperty(document,'hidden',{value:hidden,configurable:true})
            document.dispatchEvent(new Event('visibilitychange'))
        },hidden)
    }
    await page.goto(origin+'/index.html')
    await menu()
    if(music.initial!==true)await toggle.click()
    await playing(original)
    if(process.env.MUSIC_PREVIEW)await page.screenshot({path:'build/night-scores/music-menu.png'})
    await toggle.click()
    assert.equal(await toggle.getAttribute('aria-pressed'),'false')
    assert.ok(await page.evaluate(()=>window.musicAudio.paused))
    await choose.click()
    await picker.waitFor()
    const rows=picker.locator('#music-list button[data-file]')
    await rows.first().waitFor()
    assert.equal(await rows.count(),tracks.length)
    const others=tracks.filter(track=>track!==original)
    for(const track of [others[0],original,...others.slice(1)]){
        const row=picker.locator('#music-list button[data-file="'+track.file+'"]')
        assert.ok((await row.textContent()).includes(track.zh))
        await row.click()
        await playing(track)
        assert.equal(await row.getAttribute('aria-pressed'),'true')
        assert.ok(await picker.isVisible())
    }
    if(process.env.MUSIC_PREVIEW)await page.screenshot({path:'build/night-scores/music-picker.png'})
    const selected=others.at(-1)
    const active=picker.locator('button[aria-current=true]')
    await active.click()
    assert.equal(await active.getAttribute('aria-pressed'),'false')
    assert.ok(await page.evaluate(()=>window.musicAudio.paused))
    await active.click()
    await playing(selected)
    await visibility(true)
    assert.ok(await page.evaluate(()=>window.musicAudio.paused))
    toml=await page.evaluate(()=>window.saved)
    assert.equal(parse(toml).features.music.file,selected.file)
    await visibility(false)
    await playing(selected)
    await picker.locator('.editor-head button').click()
    await picker.waitFor({state:'hidden'})
    await page.reload()
    await menu()
    if(music.initial!==true)await toggle.click()
    await playing(selected)
    for(const on of [false,true]){
        const result=await page.evaluate(on=>window.xunxingTool('sky_switch',{feature:'music',on}),on)
        assert.equal(result.music,on)
        assert.equal(await toggle.getAttribute('aria-pressed'),String(on))
        assert.equal(await page.evaluate(()=>window.musicAudio.paused),!on)
    }
    await playing(selected)

    // Android upgrades keep the device's previous single-file configuration.
    delete music.catalog
    music.initial=false
    music.volume=0.12
    config.guide.music='features.music: file (assets), volume (0–1)'
    toml=stringify(config)
    await page.reload()
    await menu()
    assert.equal(await toggle.getAttribute('aria-pressed'),'false')
    await toggle.click()
    await playing(original)
    assert.equal(await page.evaluate(()=>window.musicAudio.volume),music.volume)
    await choose.click()
    await rows.first().waitFor()
    assert.equal(await rows.count(),tracks.length)
    await picker.locator('button[data-file="'+selected.file+'"]').click()
    await playing(selected)

    // A bad catalog must not silence the configured file or break the rest of the menu.
    config.language='en'
    music.catalog='music/broken.json'
    toml=stringify(config)
    await page.route('**/music/broken.json',route=>route.fulfill({body:'{}'}))
    await page.reload()
    await menu()
    await choose.click()
    await rows.first().waitFor()
    assert.equal(await rows.count(),1)
    assert.equal(await rows.first().getAttribute('data-file'),music.file)
    await rows.first().click()
    await page.waitForFunction(()=>window.musicAudio.currentTime>0.05)
    assert.deepEqual(errors,[])
    console.log(tracks.length+' offline tracks decoded and played. Picker, toggles, background pause, reload and upgrade passed.')
}

;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    try{await test(browser)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
