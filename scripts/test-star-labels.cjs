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
            .replace('defaultRate = 1','defaultRate = 0')
            .replace('durationMs = 1200','durationMs = 0')
            .replace(/(\[features\.(?:ground|milkyWay|starVerse|art)\][^[]*?enabled = )true/g,'$1false')
        let fixture=base
        await page.route('**/fieldsky.config.toml',route=>route.fulfill({body:fixture}))
        await page.addInitScript(()=>{
            const ctx=CanvasRenderingContext2D.prototype
            const clear=ctx.clearRect,fill=ctx.fillText
            ctx.clearRect=function(...args){
                if(this.canvas.id==='overlay'){window.labels=[];window.boxes=[]}
                return clear.apply(this,args)
            }
            ctx.fillText=function(text,...args){
                if(this.canvas.id==='overlay'){
                    window.labels.push(text)
                    const [x,y]=args,m=this.measureText(text)
                    window.boxes.push({text,left:x-m.actualBoundingBoxLeft,right:x+m.actualBoundingBoxRight,
                        top:y-m.actualBoundingBoxAscent,bottom:y+m.actualBoundingBoxDescent})
                }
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
        const algol='HIP 14576',capella='HIP 24608'
        assert.ok((await look(algol)).includes('大陵五'))
        assert.ok((await look(capella)).includes('五车二'))
        async function orion(names,hidden){
            const shown=await look('HIP 26311')
            for(const name of hidden)assert.ok(!shown.includes(name),'Unexpected label '+name)
            const boxes=await page.evaluate(()=>window.boxes)
            for(const name of names){
                const matches=boxes.filter(b=>b.text===name)
                assert.equal(matches.length,1,name+' must have one label')
                const a=matches[0]
                for(const b of boxes)if(b!==a)
                    assert.ok(a.right+3<=b.left||b.right+3<=a.left||a.bottom+3<=b.top||b.bottom+3<=a.top,
                        name+' overlaps '+b.text)
            }
        }
        async function tapLabel(name){
            const b=await page.evaluate(name=>window.boxes.find(b=>b.text===name),name)
            await page.mouse.click((b.left+b.right)/2,(b.top+b.bottom)/2)
            await page.waitForSelector('#object-details:not([hidden])')
            assert.equal(await page.textContent('#object-title'),name)
            await page.click('#object-details .dismiss')
        }
        const others=['参宿一','参宿二','参宿三','参宿五','参宿六','伐三','玉井三']
        await orion(['参宿四','参宿七'],others)
        await tapLabel('参宿七')
        // Lesser-known stars are still available by search.
        await run('sky_center',{id:'HIP 26311'})
        assert.ok((await labels()).includes('参宿二'))
        assert.ok((await look(sirius,8)).includes('天狼星'))
        const {azimuth,altitude}=await run('sky_position',{id:sirius})
        // At 8° the edge is 1.6° away, clear of other bright stars.
        for(const [offset,visible] of [[1.55,true],[1.65,false]]){
            await run('sky_view',{azimuth,altitude:altitude-offset,fov:8})
            assert.equal((await labels()).includes('天狼星'),visible)
        }
        assert.ok((await look(sirius)).includes('天狼星'))
        assert.equal((await run('sky_state',{})).state.display.starNames,false)

        // Tapping the automatic label opens the same card as tapping the point.
        await tapLabel('天狼星')
        assert.ok((await labels()).includes('天狼星'))
        await page.mouse.move(100,300)
        await page.mouse.down()
        await page.mouse.move(220,300,{steps:6})
        await page.mouse.up()
        assert.equal((await run('sky_position',{id:sirius})).inView,true)
        assert.ok(!(await labels()).includes('天狼星'))

        const [match]=(await run('sky_search',{query:'天狼星'})).matches
        await run('sky_center',{id:match.id})
        const focused=await labels()
        assert.ok(focused.includes('天狼星')&&!focused.includes('南河三'))
        assert.ok((await look(sirius)).includes('天狼星'))
        const toggle=on=>run('sky_switch',{feature:'starNames',on})
        assert.equal((await toggle(true)).starNames,true)
        const all=await labels()
        assert.equal(all.filter(n=>n==='天狼星').length,1)
        assert.ok(all.includes('南河三'))
        assert.ok((await look(algol)).includes('大陵五'))
        assert.equal((await toggle(false)).starNames,false)
        assert.ok(!(await labels()).includes('大陵五'))
        assert.ok(!(await look('Moon')).includes('月球'))

        // Android keeps earlier TOML files, including the last selected target.
        for(const initial of ['', 'initial = true']){
            fixture=base.replace(/(\[features\.starNames\]\nenabled = true\n)initial = false/,'$1'+initial)
                .replace('centerRadius = 0.2\ncenter = true\n','')
                .replace('extraImportant = ["HIP 14576"]','')
                .replace('selected = ""','selected = "'+sirius+'"')
            await page.reload()
            await connect(page)
            assert.equal((await run('sky_state',{})).state.selected,sirius)
            const names=await look(sirius)
            assert.ok(names.includes('天狼星'))
            assert.equal(names.includes('南河三'),!!initial)
            assert.ok((await look('HIP 26311')).includes('参宿四'))
            assert.ok((await look(algol)).includes('大陵五'))
        }
        fixture=base.replace('language = "auto"','language = "en"').replace('projection = "fixed"','projection = "perspective"')
        await page.setViewportSize({width:844,height:390})
        await page.reload()
        await connect(page)
        assert.ok((await look(capella)).includes('Capella'))
        assert.ok((await look(algol)).includes('Algol'))
        await orion(['Betelgeuse','Rigel'],['Alnitak','Alnilam','Mintaka','Bellatrix','Saiph','Hatysa','Cursa'])
        assert.ok(!(await look('HIP 73555',8)).includes('Nekkar')) // 3.52 mag, visible but outside the label cut.
        await page.setViewportSize({width:390,height:844})
        fixture=base.replace('centerRadius = 0.2','centerRadius = 0.08')
        await page.reload()
        await connect(page)
        const belt=await look('HIP 26311')
        assert.ok(!belt.includes('参宿七')&&!belt.includes('参宿四'))
        // Explicit additions and stars with encyclopedia stories use the same collision checks.
        const entries=JSON.parse(readFileSync('web/assets/encyclopedia/index.json','utf8'))
        entries['HIP 26311']=entries['HIP 32349']
        await page.route('**/encyclopedia/index.json',route=>route.fulfill({json:entries}))
        fixture=base.replace('extraImportant = ["HIP 14576"]','extraImportant = ["HIP 26727","HIP 25930"]')
        await page.reload()
        await connect(page)
        await orion(['参宿一','参宿二','参宿三','参宿四','参宿七'],['参宿五','参宿六','玉井三','伐三'])
        await tapLabel('参宿三')
        fixture=base.replace('center = true\ncatalog = "sky/chinese.json"','center = false\ncatalog = "sky/chinese.json"')
        await page.reload()
        await connect(page)
        assert.ok(!(await look(algol)).includes('大陵五'))
        await page.mouse.click(195,422)
        await page.waitForSelector('#object-details:not([hidden])')
        assert.ok((await labels()).includes('大陵五'))
        assert.deepEqual(errors,[])
        console.log('Automatic labels, tap, pan, search, session switches and saved configurations passed')
    }finally{await close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
