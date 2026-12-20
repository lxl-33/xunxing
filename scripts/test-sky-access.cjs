const assert=require('node:assert/strict')
const {randomBytes,generateKeyPairSync,sign}=require('node:crypto')
const {once}=require('node:events')
const fs=require('node:fs')
const path=require('node:path')
const {tmpdir}=require('node:os')
const {createServer}=require('./sky-server.cjs')
const {accessControl}=require('./sky-access.cjs')

const token=randomBytes(32).toString('hex')
const prompt={prompt:'介绍恒星'}
const midnight=Date.parse('2026-12-21T00:00:00+08:00')/1000
let now=midnight-3600
function phone(device=randomBytes(32).toString('hex')){
    const keys=generateKeyPairSync('ec',{namedCurve:'prime256v1'})
    const key=keys.publicKey.export({format:'der',type:'spki'}).toString('base64')
    return {device,packet(data=prompt,stamp=now,unit=device){
        const nonce=randomBytes(16).toString('hex')
        const body=JSON.stringify(data)
        const payload=['POST','/v1/sky',stamp,nonce,unit,body].join('\n')
        const signature=sign('sha256',Buffer.from(payload),keys.privateKey).toString('base64')
        return {body,headers:{'X-Sky-Time':String(stamp),'X-Sky-Device':unit,
            'X-Sky-Key':key,'X-Sky-Nonce':nonce,'X-Sky-Signature':signature}}
    }}
}
async function test(){
    const dir=fs.mkdtempSync(path.join(tmpdir(),'sky-test-'))
    const file=path.join(dir,'quota.db')
    const calls=[]
    let server,url
    const config={model:'mock',request:async body=>{
        calls.push(body)
        if(body.messages.at(-1).content==='tool')return {choices:[{finish_reason:'tool_calls',
            message:{role:'assistant',tool_calls:[{id:'1',function:{name:'sky_state',arguments:'{}'}}]}}]}
        return {choices:[{finish_reason:'stop',message:{role:'assistant',content:'ok'}}]}
    }}
    async function start(options={}){
        if(server)await new Promise(resolve=>server.close(resolve))
        const auth=accessControl({SKY_USAGE_DB:':memory:',...options},()=>now)
        server=createServer(token,config,auth)
        server.listen(0,'127.0.0.1')
        await once(server,'listening')
        url='http://127.0.0.1:'+server.address().port+'/v1/sky'
    }
    async function send(packet,status=200,error,ip='192.0.2.5'){
        const response=await fetch(url,{method:'POST',body:packet.body,
            headers:{'Content-Type':'application/json','X-Sky-IP':ip,...packet.headers}})
        const result=await response.json()
        assert.equal(response.status,status,JSON.stringify(result))
        if(error)assert.equal(result.error,error)
        const retry=Number(response.headers.get('retry-after'))
        if(status===429)assert.ok(retry>0)
        return {...result,retry}
    }
    const a=phone(),b=phone()
    const paired=()=>({body:JSON.stringify(prompt),headers:{Authorization:'Bearer '+token}})
    try{
        assert.throws(()=>accessControl({SKY_USAGE_DB:':memory:',SKY_DEVICE_DAY:'0'}))
        await start({SKY_USAGE_DB:file})
        const orig=a.packet()
        await send({...orig,body:'{}'},401)
        await send({...orig,headers:{}},401)
        await send(a.packet(prompt,now-301),401,'clock_skew')
        await send(a.packet({}),400)
        await send(a.packet({prompt:'星'.repeat(12000)}),413)
        await send(orig)
        assert.equal(calls[0].max_tokens,2048)
        await start({SKY_USAGE_DB:file})
        await send(orig,401)
        for(let i=1;i<8;i++)await send(a.packet())
        assert.equal((await send(a.packet(),429,'rate_limit')).retry,60)
        now+=59
        await send(a.packet(),429,'rate_limit','192.0.2.6')
        await send(phone(a.device).packet(),429,'rate_limit')
        await send(a.packet(prompt,now,b.device),429,'rate_limit')
        assert.equal(calls.length,8)
        for(let i=8;i<50;i++){
            if(i%8===0)now+=60
            await send(a.packet())
        }
        assert.equal((await send(a.packet(),429,'daily_limit')).retry,midnight-now)
        assert.equal(calls.length,50)
        now=midnight
        await send(a.packet())
        await start({SKY_DEVICE_DAY:1,SKY_MODEL_DAY:2})
        const step=await send(a.packet({prompt:'tool'}))
        const result={cursor:step.cursor,result:{ok:true}}
        await send(b.packet(result),410)
        await send(a.packet(result),200)
        await send(a.packet(result),410)
        await send(a.packet(),429,'daily_limit')
        await send(b.packet(),429,'service_limit')
        await send(paired(),429,'service_limit')
        await start({SKY_IP_NEW_KEYS_HOUR:1})
        await send(a.packet())
        await send(b.packet(),429,'rate_limit')
        await send(a.packet())
        now+=3600
        await send(b.packet())
        // Two devices share one IPv4. A third install must not reset the IP budget.
        await start({SKY_USAGE_DB:path.join(dir,'ip.db')})
        for(let i=0;i<100;i++){
            if(i%16===0)now+=60
            await send((i%2?a:b).packet())
        }
        await start({SKY_USAGE_DB:path.join(dir,'ip.db')})
        const c=phone()
        const packet=c.packet()
        packet.headers['X-Forwarded-For']='198.51.100.5'
        assert.equal((await send(packet,429,'service_limit')).retry,midnight+86400-now)
        await send(c.packet(),200,null,'192.0.2.7')
        now=midnight+86400
        await send(c.packet())
        await start({SKY_IP_MINUTE:1})
        await send(a.packet(),200,null,'2001:db8:1::1')
        await send(b.packet(),429,'rate_limit','2001:db8:1::2')
        await send(b.packet(),200,null,'2001:db8:2::1')
        await start({SKY_SITE_DAY:1})
        await send(paired())
        await send(b.packet(),429,'service_limit','192.0.2.99')
        await start()
        await send(a.packet({prompt:'tool'}))
        await send(a.packet({prompt:'tool'}))
        await send(a.packet(),429,'busy')
        await send(b.packet())
        console.log('Signed requests, body binding, replay, restart, 8/min, 50/day, UTC+8, 100/day per IPv4, key/IP/site budgets, cursors and provider limits passed')
    }finally{
        if(server)await new Promise(resolve=>server.close(resolve))
        fs.rmSync(dir,{recursive:true,force:true})
    }
}
test().catch(error=>{console.error(error);process.exitCode=1})
