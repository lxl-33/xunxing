const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const page=await browser.newPage({viewport:{width:360,height:720},locale:'zh-CN'})
        page.setDefaultTimeout(8000)
        await page.clock.setFixedTime(new Date('2026-12-26T00:00:00Z'))
        await page.addInitScript(()=>{
            window.calls=[]
            window.Xunxing={configure(){},setObserver(){},writeConfig(){},follow(){},
                alertsOn:()=>!!window.calls.at(-1)?.[0],alertsAllowed:()=>false,
                saveAlerts:(data,ask)=>window.calls.push([data,ask])}
        })
        const config='observer = {lat=30,lon=120}\n'+fs.readFileSync('web/assets/xunxing.config.toml','utf8')
        await page.route('**/*',route=>{
            const url=new URL(route.request().url())
            if(url.origin!=='http://localhost')return route.abort()
            if(url.pathname==='/xunxing.config.toml')return route.fulfill({body:config})
            return route.fulfill({path:'web/assets'+(url.pathname==='/'?'/index.html':url.pathname)})
        })
        page.on('pageerror',console.error)
        await page.goto('http://localhost/')
        await page.locator('#tools-menu summary').first().click()
        await page.locator('#calendar').click()
        assert.equal(await page.locator('#calendar-list h3').count(),4)
        const toggle=page.locator('#calendar-notify')
        await toggle.check()
        const [data,ask]=await page.evaluate(()=>window.calls.at(-1))
        assert.deepEqual(JSON.parse(data).map(e=>e.major),[true,false,true,true])
        assert.match(await page.locator('#calendar-panel label').innerText(),/7、3、1/)
        assert.equal(ask,true)
        assert.match(await page.locator('#calendar-status').innerText(),/系统通知已关闭/)
        await toggle.uncheck()
        assert.equal(await page.evaluate(()=>window.calls.at(-1)[0]),'')
        console.log('Calendar menu, notification opt-in, blocked permission and cancellation passed')
    }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
