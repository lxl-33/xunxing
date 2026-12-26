const http=require('node:http')
const {randomBytes,timingSafeEqual}=require('node:crypto')
const {provider,conversation}=require('./sky-model.cjs')

function validHistory(history){
    return Array.isArray(history)&&history.length<=20&&history.every(turn=>
        turn&&Object.keys(turn).length===2&&typeof turn.question==='string'&&turn.question.trim()&&
        turn.question.length<=4000&&typeof turn.answer==='string'&&turn.answer.trim()&&turn.answer.length<=6000)
}

function createServer(token,config,access,log,feedback){
    if(!token||token.length<32||!/^[!-~]+$/.test(token))throw Error('SKY_TOKEN 至少需要 32 个非空白 ASCII 字符')
    const secret=Buffer.from('Bearer '+token)
    const pending=new Map()
    const running=new Set()
    const feedbackHeaders={
        'Access-Control-Allow-Origin':'*',
        'Access-Control-Allow-Methods':'POST, OPTIONS',
        'Access-Control-Allow-Headers':'Content-Type',
        'Cache-Control':'no-store'
    }
    const model=access?access.provider(config):config
    const server=http.createServer(async(req,res)=>{
        const send=(status,body)=>{
            res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
            res.end(JSON.stringify(body))
        }
        try{
            if(req.url==='/v1/verse-feedback'){
                if(req.method==='OPTIONS'){
                    res.writeHead(204,feedbackHeaders).end()
                    return
                }
                if(req.method!=='POST')return send(404,{error:'not_found'})
                // Use the same anonymous source limiter as AI requests when enabled.
                access?.source(req)
                const chunks=[]
                let size=0
                for await(const chunk of req){
                    size+=chunk.length
                    if(size>16384)return send(413,{error:'too_large'})
                    chunks.push(chunk)
                }
                let body
                try{body=JSON.parse(Buffer.concat(chunks).toString())}
                catch{return send(400,{error:'invalid_json'})}
                if(!body||typeof body!=='object'||Array.isArray(body)||
                    typeof body.key!=='string'||!body.key.trim()||body.key.length>12000||
                    !['like','dislike','clear'].includes(body.reaction)||
                    !['zh','en'].includes(body.language))return send(400,{error:'invalid_body'})
                feedback?.record(body.key.trim(),body.reaction,body.language)
                res.writeHead(204,feedbackHeaders).end()
                return
            }
            if(req.method!=='POST'||req.url!=='/v1/sky')return send(404,{error:'not_found'})
            const ip=access?.source(req)
            const auth=Buffer.from(req.headers.authorization||'')
            const paired=auth.length===secret.length&&timingSafeEqual(auth,secret)
            if(!paired&&(!access||auth.length||!req.headers['x-sky-key']))return send(401,{error:'unauthorized'})
            if(req.headers['content-type']?.split(';')[0]!=='application/json')return send(415,{error:'json_required'})
            const chunks=[]
            let size=0
            for await(const chunk of req){
                size+=chunk.length
                if(size>32768)return send(413,{error:'too_large'})
                chunks.push(chunk)
            }
            const raw=Buffer.concat(chunks)
            const who=access?.identify(req,raw,ip,paired)
            let body
            try{body=JSON.parse(raw.toString())}
            catch{return send(400,{error:'invalid_json'})}
            if(!body||typeof body!=='object'||Array.isArray(body))return send(400,{error:'invalid_body'})
            let session
            if(Object.keys(body).every(key=>key==='prompt'||key==='history'||key==='persona')&&
                (body.persona===undefined||['fox','cat','dongpo','fomalhaut'].includes(body.persona))&&
                (body.history===undefined||validHistory(body.history))&&typeof body.prompt==='string'&&body.prompt.trim()&&body.prompt.length<=4000){
                const open=[...running,...pending.values()]
                if(open.length>=32||who&&(
                    open.filter(s=>s.who.unit===who.unit||s.who.install===who.install).length>=2||
                    open.filter(s=>s.who.ip===ip).length>=10)){
                    res.setHeader('Retry-After','10')
                    return send(429,{error:'busy'})
                }
                access?.accept(who,true)
                const {prompt,history,persona='fomalhaut'}=body
                session={who,prompt,persona,steps:conversation(prompt,model,history,persona)}
            }else if(Object.keys(body).length===2&&typeof body.cursor==='string'&&body.result&&
                typeof body.result==='object'&&!Array.isArray(body.result)){
                session=pending.get(body.cursor)
                if(!session||session.who?.owner!==who?.owner)return send(410,{error:'expired_or_used'})
                access?.accept(who,false)
                pending.delete(body.cursor)
                clearTimeout(session.timer)
            }else return send(400,{error:'invalid_body'})
            running.add(session)
            try{
                const step=await session.steps.next(body.result)
                if(step.done){
                    if(log&&typeof step.value==='string'&&step.value.trim()){
                        try{log.record(session.persona,session.prompt,step.value)}
                        catch{console.error('Xunxing chat log write failed')}
                    }
                    return send(200,{text:step.value})
                }
                const cursor=randomBytes(32).toString('hex')
                session.timer=setTimeout(()=>pending.delete(cursor),120000).unref()
                pending.set(cursor,session)
                send(200,{cursor,...step.value})
            }finally{running.delete(session)}
        }catch(error){
            if(access&&error instanceof require('./sky-access.cjs').Denied){
                if(error.retryAfter)res.setHeader('Retry-After',String(error.retryAfter))
                return send(error.status,{error:error.message})
            }
            send(502,{error:'model_request_failed'})
        }
    })
    server.requestTimeout=25000
    server.headersTimeout=12000
    server.maxConnections=128
    server.on('close',()=>{
        for(const entry of pending.values())clearTimeout(entry.timer)
        pending.clear()
        access?.close()
        log?.close()
        feedback?.close()
    })
    return server
}
module.exports={createServer}
if(require.main===module){
    const port=Number(process.env.SKY_PORT||8787)
    const access=process.env.SKY_USAGE_DB?require('./sky-access.cjs').accessControl():null
    const log=require('./sky-chat-log.cjs').chatLog()
    const feedback=require('./verse-feedback-log.cjs').feedbackLog()
    createServer(process.env.SKY_TOKEN,provider(),access,log,feedback).listen(port,'127.0.0.1',()=>{
        console.log('Xunxing AI listening on 127.0.0.1:'+port)
    })
}
