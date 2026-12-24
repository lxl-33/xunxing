import assert from 'node:assert/strict'
import {fomalhautPrompt} from '../web/assets/js/fomalhaut-prompt.js'
import {askCustomAi} from '../web/assets/js/custom-ai.js'
import {skyController,skyTools} from '../web/assets/js/sky-tools.js'

const ask={prompt:'居中，再打开夜视',persona:'fox',history:[{question:'找天狼星',answer:'已找到'}]}
const done=content=>({choices:[{finish_reason:'stop',message:{role:'assistant',content}}]})
const call=(id,name='sky_state',args='{}')=>({id,type:'function',function:{name,arguments:args}})
const batch=(...calls)=>({choices:[{finish_reason:'tool_calls',message:{
    role:'assistant',content:null,reasoning_content:'temporary',tool_calls:calls
}}]})
const requests=[],actions=[]
const first=call('a','sky_center','{"id":"HIP 32349"}'),second=call('b','sky_night','{"on":true}')
const answer=await askCustomAi(ask,async(name,args)=>{
    actions.push([name,args])
    return {state:{selected:'HIP 32349'}}
},async payload=>{
    requests.push(payload)
    return requests.length===1?batch(first,second):done('已居中')
})
assert.equal(answer,'已居中')
assert.deepEqual(actions,[['sky_center',{id:'HIP 32349'}],['sky_night',{on:true}]])
assert.deepEqual(Object.keys(requests[0]).sort(),['messages','tools'])
assert.deepEqual(requests[0].tools.map(t=>t.function.name),skyTools.map(t=>t.name))
assert.match(requests[0].messages[0].content,/列那狐/)
assert.ok(!requests[0].messages[0].content.includes(fomalhautPrompt))
assert.deepEqual(requests[0].messages.slice(1),[
    {role:'user',content:'找天狼星'},{role:'assistant',content:'已找到'},{role:'user',content:ask.prompt}
])
assert.deepEqual(requests[1].messages.slice(-3),[
    batch(first,second).choices[0].message,
    ...['a','b'].map(id=>({role:'tool',tool_call_id:id,content:'{"state":{"selected":"HIP 32349"}}'}))
])
for(const [persona,name] of [['cat','哆啦美'],['dongpo','苏东坡'],['fomalhaut','北落师门'],[undefined,'北落师门'],['unknown','北落师门']]){
    const reply=await askCustomAi({prompt:'你好',persona},assert.fail,async({messages})=>{
        const system=messages[0].content
        assert.ok(system.includes(name))
        assert.equal(system.startsWith(fomalhautPrompt+'\n'),name==='北落师门')
        assert.match(system,/sky_search.*sky_center/)
        assert.match(system,/定位、查天气和保存路线须得到用户明确要求/)
        assert.equal(messages.length,2)
        assert.ok(!JSON.stringify(messages).includes('temporary'))
        return {choices:[{message:{content:'你好'}}]}
    })
    assert.equal(reply,'你好')
}

// The existing controller validates model-supplied arguments and feature flags.
const run=skyController({enabled:()=>false,center:assert.fail})
await askCustomAi(ask,run,async({messages})=>{
    if(messages.at(-1).role==='user')return batch(call('1','sky_center'),call('2','sky_center','{"id":"Moon"}'))
    assert.deepEqual(messages.slice(-2).map(m=>JSON.parse(m.content).error),['invalid_arguments','feature_disabled'])
    return done('未能居中')
})
const malformed=[null,{},done(' '),done('x'.repeat(32769)),batch(),batch(first,first),
    batch(first,call('b','chatStep')),batch(call('a','sky_state','[]')),batch(call('a','sky_state','{')),
    batch(...Array.from({length:11},(_,i)=>call(String(i)))),
    {choices:[{message:{role:'system',content:'test'}}]},{choices:[{finish_reason:'length',message:{content:'cut'}}]}]
for(const value of malformed)await assert.rejects(askCustomAi(ask,assert.fail,async()=>value),/invalid_response/)
await assert.rejects(askCustomAi(ask,assert.fail,async()=>{throw Error('network')}),/network/)
await assert.rejects(askCustomAi({prompt:'星'.repeat(100000)},assert.fail,assert.fail),/invalid_response/)
let count=0
await assert.rejects(askCustomAi(ask,async()=>({}),async()=>batch(call(String(++count)))),/invalid_response/)
assert.equal(count,10)
let executed=0
await assert.rejects(askCustomAi(ask,async()=>({n:++executed}),async()=>batch(call('1'),call('2'))),/invalid_response/)
assert.equal(executed,10)
console.log('Custom AI text, history, personas, tool batches, disabled tools, malformed replies and bounds passed')
