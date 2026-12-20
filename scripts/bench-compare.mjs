// Compare complete rounds, without pooling frames or giving faster runs extra weight.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

function median(values){
    assert(values.every(v=>Number.isFinite(v)&&v>=0),'指标缺失或无效')
    const sorted=values.toSorted((a,b)=>a-b)
    const mid=Math.floor(sorted.length/2)
    return (sorted[mid]+sorted[sorted.length-1-mid])/2
}

export function compare(before,after){
    assert(before.length>=3&&after.length>=3,'两版均至少需要 3 轮有效样本')
    assert.equal(before.length,after.length,'两版轮数不同')
    const env=before[0].environment
    assert(env?.model&&env.android&&env.userAgent&&env.config&&env.size?.length===2&&env.dpr>0,'缺少环境信息')
    assert(env.terrain==='cabin'&&env.ground&&env.rate===300&&env.reducedMotion===false,'基准场景不符')
    const all=[...before,...after]
    for(const run of all)assert.deepEqual(run.environment,env,'设备、视口、配置或采样时间不同')
    const rows=[]
    function metric(label,get,regressed){
        const a=median(before.map(get)), b=median(after.map(get))
        const flag=regressed?.(a,b)?'复测':regressed?'通过':'观察'
        rows.push([label,a.toFixed(2),b.toFixed(2),flag])
    }
    if(env.durationMs===null){
        for(const {resources:r} of all){
            assert(r?.webViewFirstDrawMs>0&&r.terrainLoadMs?.length===8,'资源采样不完整')
        }
        metric('WebView 首绘 ms',r=>r.resources.webViewFirstDrawMs,(a,b)=>b-a>Math.max(50,a*.1))
        metric('地景切换 ms',r=>median(r.resources.terrainLoadMs),(a,b)=>b-a>Math.max(20,a*.1))
        for(const stage of ['cabin','afterSwitches','moonlight']){
            const count=before[0].resources[stage]?.processes
            assert(count>0&&all.every(r=>r.resources[stage]?.processes===count&&r.resources[stage].pssKiB>0),
                stage+' 缺少 PSS 或采样进程数不同')
            metric(stage+' PSS MiB',r=>r.resources[stage].pssKiB/1024,(a,b)=>b-a>a*.1)
        }
    }else{
        assert(env.durationMs===5000,'标准帧测试每场景 5 秒')
        for(const name of ['summer-night','pan','day']){
            const sample=r=>r.scenes?.[name]?.presented
            for(const r of all){
                const s=sample(r)
                assert(s&&Number.isInteger(s.frames)&&s.frames>=3&&s.fps>0&&s.p95>0&&s.p99>=s.p95&&
                    Number.isInteger(s.over25)&&s.over25>=0&&s.over25<s.frames,name+' 缺少有效显示帧')
            }
            metric(name+' FPS',r=>sample(r).fps,(a,b)=>b<a*.95)
            metric(name+' P95 ms',r=>sample(r).p95,(a,b)=>b-a>Math.max(2,a*.1))
            metric(name+' P99 ms',r=>sample(r).p99)
            metric(name+' >25 ms %',r=>100*sample(r).over25/(sample(r).frames-1),(a,b)=>b-a>2)
        }
    }
    return rows
}

function main(){
    assert(process.argv.length===4,'用法：./dev bench compare 基线.jsonl 候选.jsonl')
    const read=file=>readFileSync(file,'utf8').trim().split(/\r?\n/).map(line=>JSON.parse(line))
    const before=read(process.argv[2])
    const rows=compare(before,read(process.argv[3]))
    const env=before[0].environment
    console.log([env.model,'Android '+env.android,env.size.join('×'),'各 '+before.length+' 轮中位数'].join(' · '))
    console.log(['指标','基线','候选','判定'].join('\t'))
    for(const row of rows)console.log(row.join('\t'))
    if(rows.some(row=>row.at(-1)==='复测'))process.exitCode=1
}

if(import.meta.url===pathToFileURL(process.argv[1]).href)try{
    main()
}catch(error){
    console.error('无法比较：'+error.message)
    process.exitCode=2
}
