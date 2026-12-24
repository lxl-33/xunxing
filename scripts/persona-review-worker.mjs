// Hosted only on the owner-private review Site. Sites authenticates before dispatch.
// The deployment step embeds the standalone review page, never a key or local history.
const model='deepseek-flash'
const constraints='这是寻星的网页试聊，当前没有任何星图、观测地、实时星位、定位或天气工具。前面提及的操作均为角色示例。本轮只以北落师门的身份对话，绝不声称完成了操作、看见用户或查到了实时数据。需要实际操作时简短说明网页限制，能用已有知识回答的就直接答。'
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
const fail=(error,status)=>json({error},status)
const valid=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.length<=max

async function input(request){
    const limit=128*1024
    if(Number(request.headers.get('content-length'))>limit||!request.body)return
    const reader=request.body.getReader()
    const decoder=new TextDecoder()
    let size=0,raw=''
    while(true){
        const {done,value}=await reader.read()
        if(done)break
        size+=value.length
        if(size>limit){await reader.cancel();return}
        raw+=decoder.decode(value,{stream:true})
    }
    const {instructions,history,question}=JSON.parse(raw+decoder.decode())
    if(!valid(instructions,16000)||!valid(question,2000)||!Array.isArray(history)||history.length>10)return
    const messages=[{role:'system',content:instructions+'\n\n'+constraints}]
    for(const turn of history){
        if(!valid(turn?.question,2000)||!valid(turn?.answer,5000))return
        messages.push({role:'user',content:turn.question},{role:'assistant',content:turn.answer})
    }
    messages.push({role:'user',content:question})
    return messages
}

export function createReviewWorker(page){
    return {async fetch(request,env){
        const url=new URL(request.url)
        if(request.method==='GET'&&['/','/index.html'].includes(url.pathname)){
            return new Response(page,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
        }
        if(url.pathname!=='/api/chat'||request.method!=='POST')return fail('not_found',404)
        if(request.headers.get('origin')!==url.origin||request.headers.get('content-type')!=='application/json')return fail('forbidden',403)
        if(!env.DEEPSEEK_API_KEY)return fail('not_configured',503)
        const messages=await input(request).catch(()=>null)
        if(!messages)return fail('invalid_input',400)
        const timeout=AbortSignal.timeout(45000)
        try{
            const res=await fetch('https://api.deepseek.com/chat/completions',{
                method:'POST',redirect:'error',signal:timeout,
                headers:{Authorization:'Bearer '+env.DEEPSEEK_API_KEY,'Content-Type':'application/json'},
                body:JSON.stringify({model,messages,thinking:{type:'disabled'},max_tokens:700,stream:false})
            })
            if(!res.ok){
                const error=({401:'credentials',402:'balance',403:'credentials',429:'rate_limit'})[res.status]
                return fail(error||'provider',res.status===429?429:502)
            }
            const choice=(await res.json()).choices?.[0]
            if(choice?.finish_reason==='length')return fail('truncated',502)
            const answer=choice?.message?.content
            if(!valid(answer,5000))return fail('empty',502)
            return json({answer:answer.trim(),model})
        }catch{
            return timeout.aborted?fail('timeout',504):fail('provider',502)
        }
    }}
}
