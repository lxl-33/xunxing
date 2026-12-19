const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {mkdtempSync,rmSync}=require('node:fs')
const {tmpdir}=require('node:os')
const {join}=require('node:path')
const {createInterface}=require('node:readline')

async function session(home,check){
    const child=spawn(process.execPath,['scripts/sky-mcp.cjs','--headless'],{
        stdio:['pipe','pipe','inherit'],env:{...process.env,XDG_DATA_HOME:home}
    })
    const closed=once(child,'close')
    const replies=createInterface({input:child.stdout})[Symbol.asyncIterator]()
    let id=0
    async function rpc(method,params={}){
        child.stdin.write(JSON.stringify({jsonrpc:'2.0',method,id:++id,params})+'\n')
        const reply=JSON.parse((await replies.next()).value)
        assert.equal(reply.id,id)
        assert.ok(reply.result,JSON.stringify(reply.error))
        return reply.result
    }
    async function call(name,args={}){
        const result=await rpc('tools/call',{name,arguments:args})
        const data=JSON.parse(result.content[0].text)
        assert.equal(result.isError,!!data.error,name)
        return data
    }
    try{
        await rpc('initialize',{protocolVersion:'2025-11-25'})
        child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n')
        const {tools}=await rpc('tools/list')
        for(const name of ['sky_tour_batch','sky_tour_read','sky_tour_list','sky_tour'])
            assert.ok(tools.some(t=>t.name===name),name)
        await check(call,tours=>call('sky_tour_batch',{tours}))
    }finally{
        child.stdin.end()
        assert.equal((await closed)[0],0)
    }
}

async function test(){
    const home=mkdtempSync(join(tmpdir(),'fieldsky-tours-'))
    const stops=[{target:'北河三',intro:'看双子座。'},{target:'木星',intro:'看木星。'}]
    const a={id:'twins-1',title:'从双子座出发',stops}
    const b={id:'b'.repeat(40),title:'从木星出发',stops:[...stops].reverse()}
    const extra={id:'extra',title:'不应写入',stops}
    const summary=({id,title,stops})=>({id,title,count:stops.length})
    const routes=[a,b,...Array.from({length:18},(_,i)=>({id:'pair-'+i,title:'练习 '+i,stops}))]
    try{
        await session(home,async(call,batch)=>{
            const initial=await call('sky_tour_list')
            for(const id of ['planets','winter-hexagon'])assert.ok(initial.tours.some(t=>t.id===id))
            await call('sky_tour',{route:'planets'})
            const active=(await call('sky_tour_step',{action:'next'})).tour
            assert.equal(active.id,'Venus')
            for(const [target,error] of [['无此天体','unknown_target'],['HIP 37826','duplicate_target']]){
                const bad={...b,stops:[stops[0],{...stops[1],target}]}
                const result=await batch([extra,bad])
                assert.deepEqual([result.error,result.route,result.stop,result.target],[error,b.id,2,target])
                assert.deepEqual(await call('sky_tour_list'),initial)
            }
            for(const id of ['1x','Bad','bad_id','a'.repeat(41),'winter-hexagon'])
                assert.ok((await batch([{...a,id}])).error,id)
            for(const invalid of [[],[...routes,extra],[a,{...b,id:a.id}],[a,{...b,title:a.title}],
                [{...a,title:'五大行星'}],[{...a,stops:stops.slice(1)}]])
                assert.ok((await batch(invalid)).error)
            assert.deepEqual(await call('sky_tour_list'),initial)
            assert.deepEqual(await batch(routes),{saved:routes.map(summary),unchanged:[]})
            assert.deepEqual(await batch([a]),{saved:[],unchanged:[summary(a)]})
            for(const conflict of [{...a,stops:b.stops},{...a,id:'another'}])
                assert.ok((await batch([extra,conflict])).error)
            assert.deepEqual((await call('sky_state')).state.tour,active)
        })
        await session(home,async(call,batch)=>{
            const {tours}=await call('sky_tour_list')
            assert.ok(!tours.some(t=>t.id===extra.id))
            for(const route of routes)assert.deepEqual(tours.find(t=>t.id===route.id),summary(route))
            const {itinerary}=await call('sky_tour_read',{route:a.id})
            assert.deepEqual(itinerary,{...a,stops:[{...stops[0],target:'HIP 37826'},{...stops[1],target:'Jupiter'}]})
            assert.deepEqual(await batch([a,b]),{saved:[],unchanged:[summary(a),summary(b)]})
            const {tour}=await call('sky_tour',{route:a.id})
            assert.deepEqual([tour.title,tour.index,tour.count,tour.id],[a.title,1,2,'HIP 37826'])
            assert.equal((await call('sky_tour_step',{action:'next'})).tour.id,'Jupiter')
        })
        console.log('MCP tour batches, atomic validation, idempotent retries and restart passed')
    }finally{rmSync(home,{recursive:true,force:true})}
}
test().catch(error=>{console.error(error);process.exitCode=1})
