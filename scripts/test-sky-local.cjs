const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const http=require('node:http')
const {once}=require('node:events')
const {spawn}=require('node:child_process')
const fs=require('node:fs')
const path=require('node:path')
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'sky-test-'))
async function test(){
    const mock=http.createServer(async(req,res)=>{
        let data=''
        for await(const chunk of req)data+=chunk
        const messages=JSON.parse(data).messages
        const last=messages.at(-1)
        if(last.content==='它是什么？'){
            const content=messages.at(-2).role==='assistant'?'月球':'无上下文'
            res.end(JSON.stringify({choices:[{finish_reason:'stop',message:{content}}]}))
            return
        }
        const done=last.role==='tool'
        const message=done?{content:JSON.parse(last.content).state.selected}:
            {role:'assistant',tool_calls:[{id:'one',type:'function',function:{name:'sky_center',arguments:'{"id":"Moon"}'}}]}
        res.end(JSON.stringify({choices:[{finish_reason:done?'stop':'tool_calls',message}]}))
    })
    mock.listen(0,'127.0.0.1')
    await once(mock,'listening')
    const url='http://127.0.0.1:18788'
    let browser,child
    async function launch(){
        child=spawn(process.execPath,['scripts/sky-local.cjs'],{env:{...process.env,XDG_CONFIG_HOME:dir,SKY_UI_PORT:'18788',SKY_PORT:'18787'}})
        await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('服务未启动')})])
    }
    try{
        await launch()
        assert.equal((await fetch(url+'/save',{method:'POST'})).status,403)
        browser=await chromium.launch({channel:'chrome'})
        const page=await browser.newPage()
        page.setDefaultTimeout(15000)
        await page.goto(url)
        await page.selectOption('#type','chat')
        await page.fill('#base','http://127.0.0.1:'+mock.address().port)
        await page.fill('#model','test-model')
        await page.fill('#key','dummy-secret')
        await page.click('#save button')
        await page.waitForSelector('#workspace')
        assert.match(await page.locator('#current').innerText(),/北落师门.*test-model/)
        assert.equal(await page.locator('#prompt').getAttribute('placeholder'),'带我找你')
        assert.equal(fs.statSync(path.join(dir,'xunxing/local-ai.json')).mode&0o777,0o600)
        assert.ok(!(await (await fetch(url+'/status')).text()).includes('dummy-secret'))
        child.kill()
        await once(child,'exit')
        // Simulate an upgrade from the previous workstation directory.
        fs.renameSync(path.join(dir,'xunxing'),path.join(dir,'fieldsky'))
        await launch()
        assert.equal(fs.statSync(path.join(dir,'xunxing/local-ai.json')).mode&0o777,0o600)
        assert.deepEqual(fs.readFileSync(path.join(dir,'xunxing/local-ai.json')),
            fs.readFileSync(path.join(dir,'fieldsky/local-ai.json')))
        await page.reload()
        await page.waitForFunction(()=>typeof document.querySelector('#sky').contentWindow.xunxingTool==='function')
        await page.fill('#prompt','月球')
        await page.click('#ask button')
        await page.waitForFunction(()=>document.querySelector('#reply').textContent==='Moon')
        for(const text of ['月球','无上下文']){
            if(text==='无上下文')await page.click('#reset')
            await page.fill('#prompt','它是什么？')
            await page.click('#ask button')
            await page.waitForFunction(text=>document.querySelector('#reply').textContent===text,text)
        }
        console.log('Local setup, permissions, restart and Moon command passed')
    }finally{
        child?.kill()
        mock.close()
        await browser?.close()
        fs.rmSync(dir,{recursive:true,force:true})
    }
}
test().catch(error=>{console.error(error);process.exitCode=1})
