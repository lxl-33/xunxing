// Synthetic fixtures only. No Android device or timing dependency.
import assert from 'node:assert/strict'
import {compare} from './bench-compare.mjs'

const environment={model:'test',android:'15',userAgent:'test',config:'abc',size:[390,844],dpr:2,
    terrain:'cabin',ground:true,rate:300,reducedMotion:false,durationMs:5000}
const scene={presented:{frames:301,fps:60,p95:16.7,p99:25,over25:0}}
const frames={environment,scenes:{'summer-night':scene,pan:scene,day:scene}}
const triple=value=>[value,value,value]
const pan=changes=>({...frames,scenes:{...frames.scenes,pan:{presented:{...scene.presented,...changes}}}})
const flagged=rows=>rows.filter(row=>row.at(-1)==='复测').map(row=>row[0])
const base=triple(frames)
assert.deepEqual(flagged(compare(base,[frames,pan({fps:20}),frames])),[])
assert.deepEqual(flagged(compare(base,triple(pan({fps:57,over25:6})))),[])
for(const [change,label] of [[{fps:56.9},'FPS'],[{p95:20},'P95 ms'],[{over25:7},'>25 ms %']]){
    assert.deepEqual(flagged(compare(base,triple(pan(change)))),['pan '+label])
}
assert.throws(()=>compare(base.slice(1),base.slice(1)),/至少/)
assert.throws(()=>compare(base,[frames,frames,{...frames,environment:{...environment,dpr:3}}]),/视口/)
assert.throws(()=>compare(base,triple({...frames,scenes:{pan:scene}})),/有效显示帧/)
assert.throws(()=>compare(base,triple(pan({over25:301}))),/有效显示帧/)

const sample={processes:2,pssKiB:100*1024}
const resources=changes=>triple({environment:{...environment,durationMs:null},resources:{webViewFirstDrawMs:400,
    terrainLoadMs:[30,30,31,31,30,30,31,31],cabin:sample,afterSwitches:sample,moonlight:sample,...changes}})
assert.deepEqual(flagged(compare(resources(),resources())),[])
assert.throws(()=>compare(resources(),resources({terrainLoadMs:[1]})),/不完整/)
assert.throws(()=>compare(resources(),resources({moonlight:{...sample,processes:1}})),/进程数/)
for(const change of [{webViewFirstDrawMs:451},{terrainLoadMs:Array(8).fill(55)},{cabin:{...sample,pssKiB:120*1024}}]){
    assert.equal(flagged(compare(resources(),resources(change))).length,1)
}
console.log('Benchmark medians, regression limits and invalid samples passed')
