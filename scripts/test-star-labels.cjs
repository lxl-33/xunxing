const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {desktop,connect}=require('./fieldsky-gpt.cjs')

async function test(){
    const {page,close}=await desktop(true)
    try{
        const errors=[]
        page.on('pageerror',error=>errors.push(error))
        await page.setViewportSize({width:390,height:844})
        await page.clock.setFixedTime(new Date('2026-12-19T00:00Z'))
        const base=readFileSync('web/assets/fieldsky.config.toml','utf8')
            .replace('version = 2','version = 2\nobserver = {lat=30,lon=0}')
            .replace('defaultRate = 300','defaultRate = 0')
            .replace('durationMs = 1200','durationMs = 0')
            .replace(/(\[features\.(?:ground|milkyWay|starVerse|art)\][^[]*?enabled = )true/g,'$1false')
        let fixture=base
        await page.route('**/fieldsky.config.toml',route=>route.fulfill({body:fixture}))
        await page.addInitScript(()=>{
            const ctx=CanvasRenderingContext2D.prototype
            const clear=ctx.clearRect,fill=ctx.fillText
            ctx.clearRect=function(...args){
                if(this.canvas.id==='overlay')window.labels=[]
                return clear.apply(this,args)
            }
            ctx.fillText=function(text,...args){
                if(this.canvas.id==='overlay')window.labels.push(text)
                return fill.call(this,text,...args)
            }
        })
        await page.reload()
        const run=await connect(page)
        const labels=()=>page.evaluate(()=>new Promise(resolve=>
            requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(window.labels)))))
        const sirius='HIP 32349'
        async function look(id,fov=64){
            const {azimuth,altitude}=await run('sky_position',{id})
            await run('sky_view',{azimuth,altitude,fov})
            assert.equal((await run('sky_position',{id})).inView,true)
            return labels()
        }
        assert.ok((await look('Moon')).includes('月球'))
        assert.ok(!(await look('Jupiter')).includes('木星'))
        assert.ok(!(await look(sirius,8)).includes('天狼星'))
        assert.ok(!(await look(sirius)).includes('天狼星'))
        assert.equal((await run('sky_state',{})).state.display.starNames,false)

        // A hidden label must leave the point itself tappable.
        await page.mouse.click(195,422)
        await page.waitForSelector('#object-details:not([hidden])')
        assert.equal(await page.textContent('#object-title'),'天狼星')
        assert.ok((await labels()).includes('天狼星'))
        await page.click('#object-details .dismiss')
        await page.mouse.move(100,300)
        await page.mouse.down()
        await page.mouse.move(140,300,{steps:4})
        await page.mouse.up()
        assert.equal((await run('sky_position',{id:sirius})).inView,true)
        assert.ok(!(await labels()).includes('天狼星'))

        const [match]=(await run('sky_search',{query:'天狼星'})).matches
        await run('sky_center',{id:match.id})
        const focused=await labels()
        assert.ok(focused.includes('天狼星')&&!focused.includes('南河三'))
        assert.ok(!(await look(sirius)).includes('天狼星'))
        const toggle=on=>run('sky_switch',{feature:'starNames',on})
        assert.equal((await toggle(true)).starNames,true)
        const all=await labels()
        assert.ok(all.includes('天狼星')&&all.includes('南河三'))
        assert.equal((await toggle(false)).starNames,false)
        assert.ok(!(await labels()).includes('天狼星'))
        assert.ok(!(await look('Moon')).includes('月球'))

        // Android keeps earlier TOML files, including the last selected target.
        for(const initial of ['', 'initial = true']){
            fixture=base.replace(/(\[features\.starNames\]\nenabled = true\n)initial = false/,'$1'+initial)
                .replace('selected = ""','selected = "'+sirius+'"')
            await page.reload()
            await connect(page)
            assert.equal((await run('sky_state',{})).state.selected,sirius)
            assert.equal((await look(sirius)).includes('天狼星'),!!initial)
        }
        assert.deepEqual(errors,[])
        console.log('Automatic labels, tap, pan, search, session switches and saved configurations passed')
    }finally{await close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
