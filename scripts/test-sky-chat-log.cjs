const assert=require('node:assert/strict')
const {spawnSync}=require('node:child_process')
const {once}=require('node:events')
const fs=require('node:fs')
const {tmpdir}=require('node:os')
const {join}=require('node:path')
const {DatabaseSync}=require('node:sqlite')
const {accessControl}=require('./sky-access.cjs')
const {chatLog}=require('./sky-chat-log.cjs')
const {createServer}=require('./sky-server.cjs')

const token='x'.repeat(48)
const config={model:'mock',request:async({messages})=>{
    const prompt=messages.findLast(m=>m.role==='user').content
    if(prompt==='fail')throw Error('private failure')
    const n=messages.filter(m=>m.role==='tool').length
    if(prompt==='查星'&&n<2)return {choices:[{finish_reason:'tool_calls',message:{
        role:'assistant',reasoning_content:'private reasoning',
        tool_calls:[{id:String(n),function:{name:'sky_state',arguments:'{}'}}]
    }}]}
    const content=prompt==='empty'?'   ':'答：'+prompt
    return {choices:[{finish_reason:'stop',message:{role:'assistant',content}}]}
}}

async function test(){
    const dir=fs.mkdtempSync(join(tmpdir(),'sky-chat-'))
    const env={SKY_CHAT_DB:join(dir,'chat.sqlite')}
    const day=86400
    let now=1700000000,server,url,db
    async function start(options=env){
        db?.close()
        if(server)await new Promise(resolve=>server.close(resolve))
        const access=accessControl({SKY_USAGE_DB:':memory:'},()=>now)
        server=createServer(token,config,access,chatLog(options,()=>now))
        server.listen(0,'127.0.0.1')
        await once(server,'listening')
        url='http://127.0.0.1:'+server.address().port+'/v1/sky'
        assert.equal(fs.statSync(env.SKY_CHAT_DB).mode&0o777,0o600)
        db=new DatabaseSync(env.SKY_CHAT_DB)
    }
    async function send(body,status=200,key=token){
        const res=await fetch(url,{method:'POST',body:JSON.stringify(body),
            headers:{'Content-Type':'application/json',Authorization:'Bearer '+key}})
        const result=await res.json()
        assert.equal(res.status,status,JSON.stringify(result))
        return result
    }
    const rows=()=>db.prepare('SELECT * FROM chat_turns ORDER BY id').all().map(({id,...turn})=>turn)
    try{
        assert.equal(chatLog({}),null)
        for(const days of ['0','1.5'])assert.throws(()=>chatLog({...env,SKY_CHAT_RETENTION_DAYS:days}))
        fs.writeFileSync(env.SKY_CHAT_DB,'')
        fs.chmodSync(env.SKY_CHAT_DB,0o644)
        assert.throws(()=>chatLog(env),/0600/)
        fs.unlinkSync(env.SKY_CHAT_DB)
        await start()
        const first=await send({prompt:'查星',persona:'fox',history:[{question:'旧问题',answer:'旧回答'}]})
        assert.deepEqual(rows(),[])
        const question="星图 '🌟'\n第二行"
        assert.equal((await send({prompt:question})).text,'答：'+question)
        const next={cursor:first.cursor,result:{secret:'private tool result'}}
        const second=await send(next)
        await send(next,410)
        assert.equal(rows().length,1)
        const last={cursor:second.cursor,result:{ok:true}}
        assert.equal((await send(last)).text,'答：查星')
        await send(last,410)
        await send({prompt:'unauthorized'},401,'wrong')
        await send({prompt:' '},400)
        await send({prompt:'fail'},502)
        await send({prompt:'empty'})
        await send({prompt:'查星'}) // Abandoned before the first tool result.
        const saved=[
            {created_at:now,persona:'fomalhaut',question,answer:'答：'+question},
            {created_at:now,persona:'fox',question:'查星',answer:'答：查星'}
        ]
        assert.deepEqual(rows(),saved)
        const read=limit=>spawnSync(process.execPath,[require.resolve('./sky-chat-log.cjs'),env.SKY_CHAT_DB,limit],{encoding:'utf8'})
        const latest=read('1')
        assert.equal(latest.status,0,latest.stderr)
        assert.equal(JSON.parse(latest.stdout).question,'查星')
        assert.notEqual(read('0').status,0)
        now+=29*day
        await start()
        assert.deepEqual(rows(),saved)
        db.exec("CREATE TRIGGER reject_insert BEFORE INSERT ON chat_turns BEGIN SELECT RAISE(ABORT,'blocked'); END")
        const warn=console.error,warnings=[]
        console.error=(...args)=>warnings.push(args)
        try{assert.equal((await send({prompt:'写入失败'})).text,'答：写入失败')}
        finally{console.error=warn}
        assert.deepEqual(warnings,[['FieldSky chat log write failed']])
        assert.deepEqual(rows(),saved)
        db.exec('DROP TRIGGER reject_insert')
        await send({prompt:'近期'})
        now+=2*day
        await start()
        assert.deepEqual(rows().map(r=>r.question),['近期'])
        await start({...env,SKY_CHAT_RETENTION_DAYS:'1'})
        assert.deepEqual(rows(),[])
        await start({})
        assert.equal((await send({prompt:'禁用'})).text,'答：禁用')
        assert.deepEqual(rows(),[])
        console.log('Chat logging, tool continuations, isolation, failures, restart and retention passed')
    }finally{
        if(server)await new Promise(resolve=>server.close(resolve))
        db?.close()
        fs.rmSync(dir,{recursive:true,force:true})
    }
}
test().catch(error=>{console.error(error);process.exitCode=1})
