const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const path=require('node:path')

async function test(){
    const {createReviewWorker}=await import('./persona-review-worker.mjs')
    const worker=createReviewWorker(await fs.readFile(path.join(__dirname,'persona-review.html'),'utf8'))
    const origin='https://review.test'
    const env={DEEPSEEK_API_KEY:'mock-secret'}
    const headers={origin,'Content-Type':'application/json'}
    const post=(body,extra={},config=env)=>worker.fetch(new Request(origin+'/api/chat',{
        method:'POST',headers:{...headers,...extra},body:JSON.stringify(body)
    }),config)
    const ok={instructions:'模板',history:[],question:'你好'}
    assert.equal((await post(ok,{origin:'https://elsewhere.test'})).status,403)
    assert.equal((await post(ok,{},{})).status,503)
    for(const body of [null,{}, {...ok,question:' '},{...ok,history:Array(11).fill(ok)},
        {...ok,instructions:'x'.repeat(140000)},{...ok,history:[{role:'system',content:'x'}]}]){
        assert.equal((await post(body)).status,400)
    }
    const browser=await chromium.launch({channel:'chrome'})
    const requests=[],errors=[]
    let failure=false
    const realFetch=global.fetch
    global.fetch=async(url,init)=>{
        assert.equal(url,'https://api.deepseek.com/chat/completions')
        assert.equal(init.headers.Authorization,'Bearer mock-secret')
        requests.push(JSON.parse(init.body))
        if(failure)return new Response('mock-secret',{status:429})
        return Response.json({choices:[{message:{content:'回答 '+requests.length+' <b>星星</b>',reasoning_content:'private'}}]})
    }
    try{
        const page=await browser.newPage()
        page.setDefaultTimeout(5000)
        page.on('pageerror',e=>errors.push(e))
        await page.route('**/*',async route=>{
            const r=route.request()
            assert.equal(new URL(r.url()).origin,origin)
            const reply=await worker.fetch(new Request(r.url(),{method:r.method(),headers:r.headers(),body:r.postData()}),env)
            const body=await reply.text()
            assert.doesNotMatch(body,/mock-secret|reasoning_content/)
            await route.fulfill({status:reply.status,headers:Object.fromEntries(reply.headers),body})
        })
        const click=name=>page.locator('[data-do="'+name+'"]').click()
        await page.goto(origin+'/?chat=fomalhaut')
        assert.equal(requests.length,0)
        await click('start-1')
        assert.equal(await page.inputValue('#message'),'一秒是多少光年？')
        await click('start-2')
        assert.match(await page.inputValue('#message'),/B−V/)
        await click('start-0')
        assert.equal(requests.length,0)
        await page.locator('#message').press('Enter')
        await page.waitForSelector('.reply .bubble:not(.muted)')
        assert.equal(await page.locator('.reply .bubble').textContent(),'回答 1 <b>星星</b>')
        assert.equal(requests[0].model,'deepseek-flash')
        assert.match(requests[0].messages[0].content,/我会一直待在南天，后会有期/)
        assert.match(requests[0].messages[0].content,/星等这把尺子/)
        assert.match(requests[0].messages[0].content,/雪之下雪乃/)
        assert.equal(requests[0].messages.length,2)
        await click('tune')
        await page.locator('.doc textarea').first().fill('新模板')
        await click('mode-3')
        await page.fill('#message','我得告诉你一声啊。')
        await page.click('#send')
        await page.waitForSelector('.reply:nth-child(4) .bubble:not(.muted)')
        assert.match(requests[1].messages[0].content,/新模板/)
        assert.deepEqual(requests[1].messages.map(m=>m.role),['system','user','assistant','user'])
        assert.equal(requests[1].messages[2].content,'回答 1 <b>星星</b>')
        assert.ok(!JSON.stringify(await page.evaluate(()=>({...localStorage}))).includes('我得告诉你一声啊'))
        failure=true
        await page.fill('#message','请再讲一次')
        await page.click('#send')
        await page.waitForSelector('.chatError:not(:empty)')
        assert.match(await page.locator('.chatError').textContent(),/频繁/)
        assert.equal(await page.inputValue('#message'),'请再讲一次')
        await click('clear')
        assert.equal(await page.locator('.reply').count(),0)
        for(const width of [320,390,768,860,1280]){
            await page.setViewportSize({width,height:800})
            assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow at '+width)
            if(process.env.PERSONA_CAPTURE)await page.screenshot({path:'build/chat-'+width+'.png'})
        }
        assert.deepEqual(errors,[])
        console.log('Chat passed: origin, input bounds, template, follow-up, output escaping, failure, reset, layouts')
    }finally{global.fetch=realFetch;await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
