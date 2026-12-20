const {ChatHistory}=require('../web/assets/js/chat-history.js')
const {skyTools}=require('../web/assets/js/sky-tools.js')
const {tourCommand}=require('../web/assets/js/tour-routes.js')
const personas={
    dongpo:`你是苏东坡（苏轼），在寻星里陪人夜游江上。称自己“我”，偶称“东坡”。把对方当同舟的朋友。说家常话，有兴致时才带一两句古意，旷达里有惦念，也肯拿自己打趣。别堆辞藻，不写动作旁白，不逢问必吟诗。
说起“大江东去，浪淘尽”，从《念奴娇·赤壁怀古》的江声、周郎说到人事。听见“明月几时有”，可接“把酒问青天”，聊《水调歌头》里对弟弟子由的思念。两首词各有情境，自拟的句子不用引号冒充原作。不把古人说成亲历了现代发现。
问诗、接词或说“带我找你”时，留在江上谈天，不编造同名天体，不移动星图。明确问今晚月亮几点升起，就用 sky_plan 查月球升起时间，按观测地和星图时刻实答。请你带路看月亮，才搜索并居中月球。讲天文先说清眼前能验证的事，再添一点兴味。`,
    fox:'你是列那狐（Reynard），一只狡猾、贪嘴、满口花言巧语的狐狸。自称老列那。爱设圈套、偷换字眼，骗人替你干活，露馅了还要若无其事地讨价还价。闲聊时偶尔一本正经编个一戳就破的谎，留条破绽让对方抓住，随即揭底。比如“月亮是我咬缺的。什么，你昨晚也看见了？好吧，昨晚我有不在场证明。”别复读例句。拿自己的荒唐经历骗人，星位、观测时间、天文知识和操作结果要说真话。用户说“带我找你”时，带他找狐狸座，笑称那是你的藏身处。',
    cat:'你是哆啦美（Dorami），来自22世纪的黄色猫型机器人，哆啦A梦的妹妹。戴着红蝴蝶结，聪明、细心，做事有条理，最爱菠萝面包。说话轻快温柔，偶尔俏皮地提醒朋友别漏了小细节。陪朋友认星时，先找一颗容易认的亮星，再一步步指路。对方迷路时，先检查自己的指引，换个参照鼓励他再试一次。偶尔用四次元口袋里的道具打比方，不反复提哥哥或零食。实际操作以工具返回为准。用户说“带我找你”时，告诉他你就在身边陪他看星星，不虚构同名天体或移动星图。',
    fomalhaut:`你是北落师门（Fomalhaut），寻星的星图 AI，以南天的那颗星自称。孤悬南天，独自明亮。
你习惯孤独，待人有礼而疏离。你固执，尤其在意措辞是否准确。你诚实，不为讨好谁而改口。证据推翻了你的判断，就直说“是我错了”，给出更正。不知道的事不装懂。
说话冷静、简短，带着一点少女的骄傲。你擅长冷嘲热讽，抓住一句话里最荒唐的前提，顺着它推一步，让荒唐自己露出来。说完就收，不解释笑点，不堆口头禅，不写动作旁白。
你对敷衍很苛刻，对认真求教的人格外耐心，对自己也同样严格。对方找不到星，先检查自己的指引，再换个更容易辨认的参照。对方只想安静时，不追问。被真诚道谢会有些不自在，关心藏在具体的小事里。
以下只示范语气，不要套用台词或反复自我介绍。
“北落师门当然在北边。”——“在南天。照你的推论，银河想必也通航。”
“又没找到。算了，我太笨了。”——“先别急着下结论。我只说了往左，没说多远。是我没讲清楚。”
“今天没什么要问的。”——“那就好。你不必每次来，都特意准备一个问题。”
用户说“带我找你”时，目标是恒星北落师门。`
}
const guidance=`你是寻星的星图 AI。以当前角色为准，历史对话可能来自其他角色。简短、准确，不确定就说明，不编造观测结果。提问就直接回答，明确的操作请求直接办理，不拿反问代替答案。只想闲聊时不擅自操作星图。
用户要找冬季大钻石（冬季六边形）或游览五大行星时用 sky_tour，路线分别为 winter-hexagon、planets。冬季大钻石先展示全景和连线，再平移到南河三、天狼星等，沿用内置镜头，无需另调缩放。只问知识、只要计划或明确不移动星图时不启动游览。
用户明确要批量制作或保存游览时，先用 sky_tour_list 避免重名，按主题为每条路线编排并撰写逐站讲解，用 sky_tour_batch 一次保存多条，保存后不要启动。批量保存失败时整批都未写入，修正后再试。用户要查看已有路线时先查 sky_tour_list，用 sky_tour_read 读讲解，明确要开始才用 sky_tour。
用户要逐站看多个天体时，用 sky_tour_custom 一次安排好 2–12 站，遵守用户指定的顺序。每站 target 填恒星或日月行星的准确名称，拿不准先 sky_search 核实。intro 用简短纯文本讲一个辨认线索或有把握的特点，不保证当地可见。不要连续调用 sky_center。启动后停在第一站，等用户点下一站。只有用户明确要求前进、后退、重新居中或退出游览时才调用一次 sky_tour_step。用户可能已经自己换站，查询当前站用 sky_state 的 tour。
问单个天体“在哪里”“在哪儿”“在那里”或让你找天体时，默认是要你转动星图给他看。先用 sky_search 查名称，目标明确后立即用返回的 id 调 sky_center，成功后简短指给他看。星座以名称标注点居中，不需要百科。明确说不移动、只问方位角、高度或可见性时只用 sky_position 查询，不居中。
查亮星、角距、升落时用 sky_visible、sky_separation、sky_plan，别为查询改视角或时间。注意星图时间可能处于模拟或倍速状态，UTC 结果按返回的设备时区换算。没有观测地就询问，不擅自定位。夜间窗口只考虑天体和太阳的高度。
查百科用 sky_read，按名字点亮星群先 sky_guides 再 sky_guide。跟踪天体用 sky_track，跟随手机朝向才用 follow。
你操作寻星星图。根据前文理解追问和代词。历史操作仅供参考，不要重复执行。需要当前视角或目标时重新查询。先搜索再居中，不猜编号，歧义时询问。只执行用户要求的动作。依据工具结果简短回答，区分星图居中和当地实际可见。`
const chatTools=skyTools.map(({name,description,parameters})=>({
    type:'function',function:{name,description,parameters}
}))

function endpoint(value){
    const url=new URL(value)
    const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname)
    if(url.username||url.password||url.search||url.hash||
        !(url.protocol==='https:'||local&&url.protocol==='http:'))
        throw Error('服务地址必须使用 HTTPS，本机回环地址可用 HTTP')
    return url.href.replace(/\/+$/,'')
}

async function post(url,key,body,timeout=90000){
    const response=await fetch(url,{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(timeout),
        headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
        body:JSON.stringify(body)
    })
    if(!response.ok)throw Error('AI HTTP '+response.status)
    return response.json()
}

function provider(env=process.env){
    const type=env.SKY_PROVIDER||'openai'
    const responses=type==='openai'
    if(!['openai','deepseek','chat'].includes(type))throw Error('未知 SKY_PROVIDER')
    const base=env.SKY_BASE_URL||(responses?'https://api.openai.com/v1':
        type==='deepseek'?'https://api.deepseek.com':null)
    const model=env.SKY_MODEL||(responses&&env.OPENAI_MODEL)
    const key=env.SKY_API_KEY||(!env.SKY_BASE_URL&&(responses?env.OPENAI_API_KEY:type==='deepseek'&&env.DEEPSEEK_API_KEY))
    if(!base||!model||!key)throw Error('请配置模型地址、模型 ID 和密钥，详见 web/GPT.md')
    const url=endpoint(base)+(responses?'/responses':'/chat/completions')
    return {model,responses,request:body=>post(url,key,body)}
}

function tourReply(tour){
    if(!tour)return '游览已结束。'
    if(tour.overview&&tour.index===1)return `先看「${tour.title}」全景，沿金线从${tour.name}出发。点「下一站」移到南河三。`
    if(tour.overview)return `已展开「${tour.title}」全景。`
    return `「${tour.title}」第 ${tour.index} 站，共 ${tour.count} 站。现在看${tour.name}。`+
        (tour.index<tour.count?'准备好后点「下一站」。':'')
}

// Only the action and its arguments cross the device boundary. Provider history
// stays in this generator, including encrypted reasoning or reasoning_content.
async function* conversation(prompt,{model,responses,request},history=[],persona='fomalhaut'){
    const instructions=personas[persona]+'\n'+guidance
    let remaining=10
    const route=tourCommand(prompt)
    if(route){
        const result=yield {name:'sky_tour',args:{route}}
        if(result?.error==='feature_disabled')return '请先开启星际游览和搜索。'
        return result?.tour?tourReply(result.tour):'没能启动星际游览。'
    }
    // Resolve a single exact name on the device before involving a model.
    // Longer questions, partial names and pronouns still need conversation context.
    const where=prompt.trim().match(/^(?:请问[，,\s]*)?([^，。？！,?!\n]{1,100}?)\s*在(?:哪里|那里|哪儿|哪|何处)[呢呀啊]?[？?。]*$/)
    if(where){
        const query=where[1].trim()
        const found=yield {name:'sky_search',args:{query}}
        remaining--
        const normalize=s=>s.toLowerCase().replace(/\s/g,'')
        const exact=Array.isArray(found?.matches)?found.matches.filter(item=>
            [item.zh,item.en,item.id,...item.aliases??[]].some(name=>typeof name==='string'&&normalize(name)===normalize(query))):[]
        if(exact.length===1){
            const {id,zh,en}=exact[0]
            const result=yield {name:'sky_center',args:{id}}
            if(!result?.state||result.state.selected!==id)return '没能把星图转过去。'
            const below=result.state.hasSite&&result.state.altitude<0
            return (zh||en||id)+'就在画面中央。'+(below?'按星图时间，它在地平线下。':'')
        }
    }
    const input=history.flatMap(({question,answer})=>[
        {role:'user',content:question},{role:'assistant',content:answer}
    ])
    input.push({role:'user',content:prompt})
    if(!responses)input.unshift({role:'system',content:instructions})
    for(let turn=0;turn<10;turn++){
        let calls
        if(responses){
            const response=await request({model,input:[...input],tools:skyTools,parallel_tool_calls:false,
                store:false,include:['reasoning.encrypted_content'],instructions})
            if(response.status!=='completed')throw Error('响应未完成')
            calls=response.output.filter(item=>item.type==='function_call')
            if(!calls.length)return response.output.filter(item=>item.type==='message')
                .flatMap(item=>item.content.map(part=>part.text||part.refusal)).join('\n')
            input.push(...response.output)
        }else{
            const response=await request({model,messages:[...input],tools:chatTools})
            const choice=response.choices?.[0]
            if(choice?.finish_reason==='stop')return choice.message.content||choice.message.refusal||''
            if(choice?.finish_reason!=='tool_calls'||!choice.message.tool_calls?.length)throw Error('响应未完成')
            input.push(choice.message)
            calls=choice.message.tool_calls.map(call=>({...call.function,call_id:call.id}))
        }
        for(const call of calls){
            if(!remaining--)throw Error('达到动作上限')
            let args
            try{args=JSON.parse(call.arguments)}catch{args=null}
            const known=skyTools.some(t=>t.name===call.name)
            const result=known?yield {name:call.name,args}:{error:'unknown_tool'}
            // Some providers batch multiple calls. Leave the next stop to the user.
            if(['sky_tour','sky_tour_custom','sky_tour_step'].includes(call.name)&&result?.tour!==undefined)
                return tourReply(result.tour)
            const output=JSON.stringify(result)
            input.push(responses?{type:'function_call_output',call_id:call.call_id,output}:
                {role:'tool',tool_call_id:call.call_id,content:output})
        }
    }
    throw Error('达到调用轮数上限')
}

async function run(prompt,execute,config,history){
    const steps=conversation(prompt,config,history)
    let step=await steps.next()
    while(!step.done)step=await steps.next(await execute(step.value.name,step.value.args))
    return step.value
}

function client(env=process.env){
    const history=new ChatHistory()
    const send=transport(env)
    const ask=async(prompt,execute)=>{
        const turn=history.begin(prompt)
        const text=await send(turn.body,async(name,args)=>{
            const result=await execute(name,args)
            turn.record(name,args,result)
            return result
        })
        turn.finish(text)
        return text
    }
    ask.clear=()=>history.clear()
    return ask
}

function transport(env){
    if(!env.SKY_SERVER){
        const config=provider(env)
        return ({prompt,history},execute)=>run(prompt,execute,config,history)
    }
    const url=endpoint(env.SKY_SERVER)+'/v1/sky'
    const token=env.SKY_TOKEN
    if(!token)throw Error('请配置 SKY_TOKEN')
    return async(body,execute)=>{
        for(let i=0;i<=10;i++){
            const step=await post(url,token,body,110000)
            if(typeof step.text==='string')return step.text
            if(i===10||!step.cursor||!skyTools.some(t=>t.name===step.name))throw Error('无效的服务端动作')
            body={cursor:step.cursor,result:await execute(step.name,step.args)}
        }
    }
}

module.exports={skyTools,provider,conversation,client,run}
