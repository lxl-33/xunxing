const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const {join}=require('node:path')
const fs=require('node:fs/promises')
const assert=require('node:assert/strict')

async function test(){
    const browser=await chromium.launch({channel:'chrome'})
    try{
        const page=await browser.newPage()
        page.setDefaultTimeout(4000)
        const errors=[]
        page.on('pageerror',error=>errors.push(error))
        page.on('request',request=>{if(/^https?:/.test(request.url()))errors.push(request.url())})
        const go=()=>page.goto(pathToFileURL(join(__dirname,'persona-review.html')).href)
        const click=action=>page.locator('[data-do="'+action+'"]').click()
        const download=async()=>{
            const wait=page.waitForEvent('download')
            await page.click('#export')
            const file=await wait
            return JSON.parse(await fs.readFile(await file.path(),'utf8'))
        }
        await go()
        const original=await download()
        assert.equal(original.common.length,5)
        assert.deepEqual(original.personas.map(p=>p.id),['fomalhaut','dongpo','fox','cat'])
        for(const p of original.personas){
            assert.equal(p.examples.length,8)
            for(const example of p.examples)assert.ok(p.prompt.includes(example.answer))
            for(const section of [...original.common,...p.sections])assert.ok(p.prompt.includes(section.text))
        }
        await click('edit')
        const draft='初稿 <em>夜游</em> & 观星'
        await page.locator('.doc textarea').first().fill(draft)
        await click('done')
        await click('note')
        await page.getByLabel('需调整').check()
        await page.getByLabel('审阅意见').fill('再短一些')
        await page.getByText('保存意见').click()
        await page.reload()
        assert.equal(await page.locator('.doc p').first().textContent(),draft)
        await click('role-1')
        assert.ok(!(await page.locator('.doc').textContent()).includes(draft))
        await click('part-2')
        await click('edit')
        await page.locator('.doc textarea').first().fill('共用修改')
        await click('done')
        await click('mode-1')
        for(let n=0;n<8;n++){
            await click('scene-'+n)
            assert.deepEqual(await page.locator('.answer').allTextContents(),original.personas.map(p=>p.examples[n].answer))
        }
        await click('sample-2')
        await page.locator('dialog textarea').fill('改写的晚安')
        await page.getByText('保存回答').click()
        const edited=await download()
        assert.deepEqual(edited.personas[0].review,{status:'需调整',note:'再短一些'})
        assert.ok(edited.personas.every(p=>p.prompt.includes('共用修改')&&!p.prompt.includes('再短一些')))
        assert.ok(edited.personas[2].prompt.includes('改写的晚安'))
        await click('mode-2')
        const questions=new Set()
        for(let n=0;n<8;n++){
            const answer=await page.locator('.answer').textContent()
            const i=edited.personas.findIndex(p=>p.examples.some(s=>s.answer===answer))
            assert.notEqual(i,-1)
            questions.add(await page.locator('.focus p').first().textContent())
            await click('guess-'+(n===0?(i+1)%4:i))
            assert.equal(await page.locator('.grid button:disabled').count(),4)
            await click('next')
        }
        assert.equal(questions.size,8)
        assert.match(await page.locator('main h2').innerText(),/7 \/ 8/)
        await click('again')
        await click('mode-0')
        await click('role-0')
        await click('part-0')
        await click('edit')
        await click('reset')
        await click('close')
        assert.equal(await page.locator('.doc textarea').first().inputValue(),draft)
        await click('reset')
        await page.locator('dialog .primary').click()
        await click('done')
        assert.equal(await page.locator('.doc p').first().textContent(),original.personas[0].sections[0].text)
        for(const width of [320,390,768,880,1280]){
            await page.setViewportSize({width,height:850})
            for(const i of [0,1,2]){
                await click('mode-'+i)
                assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow at '+width+' mode '+i)
            }
        }
        await page.addInitScript(()=>{Storage.prototype.setItem=()=>{throw Error('disabled')}})
        await go()
        await click('edit')
        await page.locator('.doc textarea').first().fill('临时稿')
        await click('done')
        assert.match(await page.locator('#toast').innerText(),/不可用/)
        assert.ok((await download()).personas[0].prompt.includes('临时稿'))
        assert.deepEqual(errors,[])
        console.log('Persona review: offline, edits, review, export, reset, quiz, layout and storage failure passed')
    }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
