const assert=require('node:assert/strict')
const fs=require('node:fs')
const {desktop}=require('./xunxing-gpt.cjs')

async function test(){
    const {parse,stringify}=await import('../web/assets/js/vendor/smol-toml/index.js')
    const cfg=parse(fs.readFileSync('web/assets/xunxing.config.toml','utf8'))
    cfg.observer={lat:30,lon:0}
    cfg.language='zh'
    cfg.features.speed.defaultRate=0
    cfg.features.music.enabled=false
    cfg.view.altitude=40
    cfg.observer.lon=120
    cfg.rememberPreferences=false
    const {page,close}=await desktop(true)
    try{
        page.setDefaultTimeout(8000)
        await page.setViewportSize({width:390,height:844})
        await page.emulateMedia({reducedMotion:'reduce'})
        await page.clock.setFixedTime(new Date('2026-12-19T14:00:00Z'))
        await page.route('**/xunxing.config.toml',r=>r.fulfill({body:stringify(cfg)}))
        let verse='sky-river'
        await page.route('**/verse-selection.json',r=>r.fulfill({json:[verse]}))
        const color=selector=>page.locator(selector).first().evaluate(n=>getComputedStyle(n).color)
        const rgb=hex=>'rgb('+hex.slice(1).match(/../g).map(n=>parseInt(n,16)).join(', ')+')'
        const capture=async name=>{
            await page.evaluate(()=>document.fonts.ready)
            if(process.env.READING_PREVIEW)await page.screenshot({path:'build/reading/'+name+'.png'})
        }
        for(const theme of ['mist','kitty','prince']){
            cfg.interface.style=theme
            const colors=cfg.interface.reading[theme]
            await page.reload()
            const button=page.locator('#star-verse button')
            await page.waitForFunction(()=>typeof window.xunxingTool==='function')
            await button.waitFor()
            await capture(theme+'-verse')
            assert.equal(await color('#star-verse span'),rgb(colors.verse))
            assert.equal(await color('#star-verse small'),rgb(colors.credit))
            assert.ok(await page.evaluate(()=>Array.from(document.fonts).some(f=>f.family.includes('WenKai')&&f.status==='loaded')))
            await button.click()
            await page.locator('#verse-reader').waitFor()
            await page.locator('.verse-expand').click()
            assert.equal(await color('#verse-reader mark'),await color('#verse-reader blockquote'))
            assert.equal(await color('#verse-reader .chapter-summary'),rgb(colors.text))
            assert.match(await page.locator('#verse-title').evaluate(n=>getComputedStyle(n).fontFamily),/^"Noto Sans SC"/)
            assert.equal(await color('#verse-reader .chapter-title'),rgb(colors.credit))
            await capture(theme+'-reader')
            await page.keyboard.press('Escape')
            await page.evaluate(async()=>{
                const {renderReply}=await import('./js/chat-markdown.js')
                const log=document.querySelector('#chat-log')
                const article=document.createElement('article')
                const q=document.createElement('p'),a=document.createElement('div')
                q.className='question'
                q.textContent='怎么找到天狼星？'
                a.className='answer'
                article.append(q,a)
                log.append(article)
                document.querySelector('#chat-input').placeholder='还有呢？'
                document.querySelector('#chat-reset').hidden=false
                document.querySelector('#chat-editor').showModal()
                document.querySelector('#chat-close').blur()
                renderReply(a,'## 冬夜的天狼星\n\n**天狼星**位于大犬座，是夜空中最亮的恒星。\n\n- 视星等约 **−1.46**\n- 距离约 *8.6 光年*\n\n> 顺着猎户座腰带的三星向东南延伸。')
            })
            await capture(theme+'-chat')
            for(const [selector,role] of [['.question','question'],['h2','heading'],['strong','highlight'],['blockquote','quote']]){
                assert.equal(await color('#chat-log article '+selector),rgb(colors[role]))
            }
            assert.ok(await page.locator('#chat-log').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
        }
        cfg.interface.reading.prince.verse='#abcdef'
        cfg.interface.reading.prince.credit='invalid'
        cfg.interface.reading.prince.titleFont='serif'
        cfg.interface.reading.prince.bodyFont='wenkai'
        await page.reload()
        await page.locator('#star-verse button').waitFor()
        assert.equal(await color('#star-verse span'),rgb('#abcdef'))
        assert.equal(await color('#star-verse small'),await color('#speed-custom'))
        const font=selector=>page.locator(selector).first().evaluate(n=>getComputedStyle(n).fontFamily)
        assert.match(await font('#star-verse span'),/^"Noto Serif SC"/)
        await page.waitForFunction(()=>typeof window.xunxingTool==='function')
        await page.evaluate(()=>window.xunxingTool('sky_details',{id:'HIP 32349'}))
        assert.equal(await font('#object-details h2'),await font('#star-verse span'))
        assert.match(await font('#object-details .reading p'),/^"LXGW WenKai"/)
        verse='western1'
        cfg.features.starVerse.styles=['western']
        cfg.interface.reading.prince.translation='#afffcd'
        await page.reload()
        await page.locator('#star-verse .verse-translation').waitFor()
        assert.equal(await color('#star-verse .verse-translation'),rgb('#afffcd'))
        await page.locator('#star-verse button').click()
        assert.equal(await color('#verse-reader .verse-translation'),rgb(cfg.interface.reading.prince.text))
        await page.route('**/xunxing.config.toml?bundled',r=>r.fulfill({body:stringify(cfg)}))
        const saved={...cfg,guide:{},interface:{style:'prince',reading:{kitty:{heading:'#ab1234'}}}}
        await page.route('**/xunxing.config.toml',r=>r.fulfill({body:stringify(saved)}))
        const migrated=await page.evaluate(async()=>{
            window.Xunxing={}
            const {loadConfig}=await import('./js/config.js')
            return (await loadConfig()).interface.reading
        })
        cfg.interface.reading.kitty.heading='#ab1234'
        assert.deepEqual(migrated,cfg.interface.reading)
        console.log('Offline WenKai, verse, reader, AI, custom colors and fallback passed')
    }finally{await close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
