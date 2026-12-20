const http=require('node:http')
const {randomBytes,timingSafeEqual}=require('node:crypto')
const {provider,conversation}=require('./sky-model.cjs')

function validHistory(history){
    return Array.isArray(history)&&history.length<=20&&history.every(turn=>
        turn&&Object.keys(turn).length===2&&typeof turn.question==='string'&&turn.question.trim()&&
        turn.question.length<=4000&&typeof turn.answer==='string'&&turn.answer.trim()&&turn.answer.length<=6000)
}

function createServer(token,config){
    if(!token||token.length<32||!/^[!-~]+$/.test(token))throw Error('SKY_TOKEN 至少需要 32 个非空白 ASCII 字符')
    const secret=Buffer.from('Bearer '+token)
    const pending=new Map()
    let active=0
    const server=http.createServer(async(req,res)=>{
        const send=(status,body)=>{
            res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
            res.end(JSON.stringify(body))
        }
        if(req.method!=='POST'||req.url!=='/v1/sky')return send(404,{error:'not_found'})
        const auth=Buffer.from(req.headers.authorization||'')
        if(auth.length!==secret.length||!timingSafeEqual(auth,secret))return send(401,{error:'unauthorized'})
        if(req.headers['content-type']?.split(';')[0]!=='application/json')return send(415,{error:'json_required'})
        let body
        try{
            const chunks=[]
            let size=0
            for await(const chunk of req){
                size+=chunk.length
                if(size>32768)return send(413,{error:'too_large'})
                chunks.push(chunk)
            }
            body=JSON.parse(Buffer.concat(chunks).toString())
        }catch{return send(400,{error:'invalid_json'})}
        if(!body||typeof body!=='object'||Array.isArray(body))return send(400,{error:'invalid_body'})
        let steps
        if(Object.keys(body).every(key=>key==='prompt'||key==='history'||key==='persona')&&
            (body.persona===undefined||['fox','cat','dongpo','fomalhaut'].includes(body.persona))&&
            (body.history===undefined||validHistory(body.history))&&typeof body.prompt==='string'&&body.prompt.trim()&&body.prompt.length<=4000){
            if(active+pending.size>=32)return send(429,{error:'busy'})
            steps=conversation(body.prompt,config,body.history,body.persona)
        }else if(Object.keys(body).length===2&&typeof body.cursor==='string'&&body.result&&
            typeof body.result==='object'&&!Array.isArray(body.result)){
            const entry=pending.get(body.cursor)
            if(!entry)return send(410,{error:'expired_or_used'})
            pending.delete(body.cursor)
            clearTimeout(entry.timer)
            steps=entry.steps
        }else return send(400,{error:'invalid_body'})
        active++
        try{
            const step=await steps.next(body.result)
            if(step.done)return send(200,{text:step.value})
            const cursor=randomBytes(32).toString('hex')
            const timer=setTimeout(()=>pending.delete(cursor),120000).unref()
            pending.set(cursor,{steps,timer})
            send(200,{cursor,...step.value})
        }catch{send(502,{error:'model_request_failed'})}
        finally{active--}
    })
    server.on('close',()=>{
        for(const entry of pending.values())clearTimeout(entry.timer)
        pending.clear()
    })
    return server
}
module.exports={createServer}
if(require.main===module){
    const port=Number(process.env.SKY_PORT||8787)
    createServer(process.env.SKY_TOKEN,provider()).listen(port,'127.0.0.1',()=>{
        console.log('FieldSky AI listening on 127.0.0.1:'+port)
    })
}
