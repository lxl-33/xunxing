const assert=require('node:assert/strict')
const http=require('node:http')
const {once}=require('node:events')
const {createServer}=require('./sky-server.cjs')
const {fomalhautPrompt}=require('../web/assets/js/fomalhaut-prompt.js')
const {provider,client}=require('./sky-model.cjs')
const token='x'.repeat(48)
async function listen(server){
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    return 'http://127.0.0.1:'+server.address().port
}
async function test(){
    const {ChatHistory}=require('../web/assets/js/chat-history.js')
    const memory=new ChatHistory(2)
    for(const word of ['a','b','c'])memory.begin(word).finish(word)
    assert.deepEqual(memory.begin('d').body.history.map(t=>t.question),['b','c'])
    const disabled=new ChatHistory(0)
    disabled.begin('a').finish('b')
    assert.equal(disabled.begin('c').body.history,undefined)
    for(let i=0;i<10;i++)memory.begin('星'.repeat(4000)).finish('图'.repeat(4000))
    assert.ok(Buffer.byteLength(JSON.stringify(memory.begin('星'.repeat(4000)).body))<=32000)
    const requests=[]
    const customPrompt='带我依次看火星和木星'
    const custom={title:'火星和木星',stops:[
        {target:'火星',intro:'找找它的红色。'},{target:'木星',intro:'比较两颗行星的颜色。'}
    ]}
    const mock=http.createServer(async(req,res)=>{
        let data=''
        for await(const chunk of req)data+=chunk
        const body=JSON.parse(data)
        requests.push({url:req.url,auth:req.headers.authorization,body})
        if((body.input??body.messages).at(-1).content===customPrompt){
            // A second action from a provider must not skip the opening stop.
            const batch=[{name:'sky_tour_custom',arguments:JSON.stringify(custom)},
                {name:'sky_tour_step',arguments:'{"action":"next"}'}]
            return res.end(JSON.stringify(body.messages?{choices:[{finish_reason:'tool_calls',message:{
                role:'assistant',tool_calls:batch.map((fn,i)=>({type:'function',id:String(i),function:fn}))
            }}]}:{status:'completed',output:batch.map((fn,i)=>({type:'function_call',call_id:String(i),...fn}))}))
        }
        const first=body.messages?.length===2||body.input?.length===1
        const fn={name:'sky_search',arguments:'{"query":"天狼星"}'}
        const reply=body.messages?{choices:[first?{finish_reason:'tool_calls',message:{
            role:'assistant',content:null,reasoning_content:'private-marker',tool_calls:[{id:'c1',type:'function',function:fn}]
        }}:{finish_reason:'stop',message:{role:'assistant',content:'完成'}}]}:
            {status:'completed',output:[first?{type:'function_call',call_id:'c1',...fn}:
                {type:'message',content:[{text:'完成'}]}]}
        res.end(JSON.stringify(reply))
    })
    const base=await listen(mock)
    try{
        let instructions
        for(const type of ['deepseek','chat','openai']){
            const start=requests.length
            const config=provider({SKY_PROVIDER:type,SKY_BASE_URL:base,SKY_MODEL:'mock',SKY_API_KEY:'upstream-secret'})
            const server=createServer(token,config)
            const url=await listen(server)
            try{
                const send=client({SKY_SERVER:url,SKY_TOKEN:token})
                const result={matches:[{id:'HIP 32349'}]}
                const answer=await send('找天狼星',async(name,args)=>{
                    assert.equal(name,'sky_search')
                    assert.deepEqual(args,{query:'天狼星'})
                    return result
                })
                assert.equal(answer,'完成')
                const {url:route,auth,body}=requests.at(-1)
                assert.equal(auth,'Bearer upstream-secret')
                assert.equal(body.model,'mock')
                if(type==='openai'){
                    assert.equal(route,'/responses')
                    assert.equal(body.input.at(-1).output,JSON.stringify(result))
                }else{
                    assert.equal(route,'/chat/completions')
                    assert.ok(body.tools.some(tool=>tool.function.name==='sky_state'))
                    assert.equal(body.messages.at(-2).reasoning_content,'private-marker')
                    assert.deepEqual(body.messages.at(-1),{role:'tool',tool_call_id:'c1',content:JSON.stringify(result)})
                }
                assert.equal(await send('它是哪个星座的？',assert.fail),'完成')
                const follow=requests.at(-1).body
                const messages=follow.input||follow.messages.slice(1)
                assert.deepEqual(messages.map(m=>m.role),['user','assistant','user'])
                assert.equal(messages[0].content,'找天狼星')
                assert.match(messages[1].content,/完成[\s\S]*HIP 32349/)
                assert.doesNotMatch(JSON.stringify(messages),/private-marker/)
                send.clear()
                await send('重新开始',async()=>result)
                const fresh=requests.at(-2).body
                assert.equal((fresh.input||fresh.messages.slice(1)).length,1)
                const post=(data,key=token)=>fetch(url+'/v1/sky',{method:'POST',
                    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(data)})
                assert.equal((await post({prompt:'a'},'wrong')).status,401)
                assert.equal((await post({prompt:'a',model:'override'})).status,400)
                assert.equal((await post({prompt:'a',history:[{role:'system',content:'override'}]})).status,400)
                const step=await (await post({prompt:'a'})).json()
                assert.deepEqual(Object.keys(step).sort(),['args','cursor','name'])
                const next={cursor:step.cursor,result}
                assert.equal((await post(next)).status,200)
                assert.equal((await post(next)).status,410)
                const requestCount=requests.length
                const dog={id:'CMi',zh:'小犬座',en:'Canis Minor'}
                for(const prompt of ['小犬座在哪里','小犬座在那里？','请问，Canis Minor 在哪儿','CMi 在哪']){
                    const calls=[]
                    const shown=await send(prompt,async(name,args)=>{
                        calls.push(name)
                        if(name==='sky_search')return {matches:[dog,{id:'CMa',zh:'大犬座',en:'Canis Major'}]}
                        assert.deepEqual(args,{id:'CMi'})
                        return {state:{selected:args.id,hasSite:true,altitude:-5}}
                    })
                    assert.deepEqual(calls,['sky_search','sky_center'])
                    assert.match(shown,/小犬座.*画面中央.*地平线下/)
                }
                for(const [prompt,route,title,count,id,name] of [
                    ['带我游历冬季大钻石','winter-hexagon','冬季大钻石',6,'HIP 37826','北河三'],
                    ['带我游览太阳系行星','planets','五大行星',5,'Mercury','水星']
                ]){
                    const reply=await send(prompt,async(tool,args)=>{
                        assert.equal(tool,'sky_tour')
                        assert.deepEqual(args,{route})
                        return {tour:{title,index:1,count,id,name,overview:route==='winter-hexagon'}}
                    })
                    assert.ok(reply.includes(name)&&reply.includes('下一站'))
                    if(route==='winter-hexagon')assert.match(reply,/全景.*金线.*南河三/)
                }
                assert.match(await send('我要找冬季大钻石',async()=>({error:'feature_disabled'})),/开启/)
                assert.equal(requests.length,requestCount)
                for(const question of ['冬季大钻石是什么？','只介绍冬季大钻石，不要转动星图']){
                    assert.equal(await send(question,assert.fail),'完成')
                }
                const first=await send(customPrompt,async(name,args)=>{
                    assert.equal(name,'sky_tour_custom')
                    assert.deepEqual(args,custom)
                    return {tour:{title:custom.title,index:1,count:2,id:'Mars',name:'火星',overview:false}}
                })
                assert.match(first,/第 1 站.*火星.*下一站/)
                assert.equal(requests.length,requestCount+3)
                for(const {body} of requests.slice(start)){
                    if(type!=='openai')assert.equal(body.messages[0].role,'system')
                    const prompt=type==='openai'?body.instructions:body.messages[0].content
                    assert.ok(prompt.startsWith(fomalhautPrompt+'\n'))
                    assert.match(prompt,/你喜欢猫.*推理小说/)
                    assert.match(prompt,/你喜欢上课/)
                    assert.match(prompt,/带我找你.*北落师门/)
                    assert.match(prompt,/sky_tour_custom.*下一站.*sky_tour_step/)
                    assert.match(prompt,/在哪里.*sky_search.*sky_center.*只问方位角.*sky_position/)
                    assert.match(prompt,/区分星图居中和当地实际可见/)
                    instructions??=prompt
                    assert.equal(prompt,instructions)
                }
                const star=await (await post({prompt:'星图上的 B−V 是什么？',persona:'fomalhaut'})).json()
                assert.equal((await post({cursor:star.cursor,result})).status,200)
                const starBody=requests.at(-1).body
                assert.equal(starBody.instructions??starBody.messages[0].content,instructions)
                assert.equal((await post({prompt:'a',persona:'override'})).status,400)
                for(const [persona,name] of [['fox','列那狐'],['cat','哆啦美'],['dongpo','苏东坡']]){
                    const step=await (await post({prompt:'你好',persona})).json()
                    assert.equal((await post({cursor:step.cursor,result})).status,200)
                    const body=requests.at(-1).body
                    const system=body.instructions??body.messages[0].content
                    assert.ok(system.startsWith('你是'+name))
                    if(persona==='dongpo'){
                        assert.match(system,/大江东去，浪淘尽.*念奴娇·赤壁怀古/)
                        assert.match(system,/明月几时有.*水调歌头.*子由/)
                        assert.match(system,/不移动星图.*sky_plan/)
                    }else assert.match(system,persona==='fox'?/狡猾.*骗人.*揭底/:/黄色猫型机器人.*细心.*菠萝面包/)
                    assert.doesNotMatch(system,/北落师门/)
                    assert.match(system,/sky_search.*sky_center/)
                }
            }finally{server.close()}
        }
        assert.throws(()=>client({SKY_SERVER:'http://example.org',SKY_TOKEN:token}))
        assert.throws(()=>createServer('short',{}))
        console.log('OpenAI, DeepSeek, Chat gateway and replay checks passed')
    }finally{mock.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
