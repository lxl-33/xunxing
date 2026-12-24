// Serial by design. Several suites share ports, local assets and a software GPU.
import {spawnSync} from 'node:child_process'
import {mkdtempSync,readdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

function run(command,...args){
    const result=spawnSync(command,args,{stdio:'inherit',env:{...process.env,TZ:'Asia/Shanghai'}})
    if(result.error)throw result.error
    if(result.signal)throw Error(command+' terminated by '+result.signal)
    return result.status===0
}

// A local Gradle build packages checked-in JS. Never overwrite it during validation.
function checkJS(){
    const out=mkdtempSync(join(tmpdir(),'xunxing-js-'))
    const tsc=process.env.TSC?[process.env.TSC]:['npx','--yes','--package','typescript@6.0.3','tsc']
    try{
        return run(...tsc,'-p','.','--outDir',out)&&run('diff','-qr','-x','vendor',out,'web/assets/js')
    }finally{rmSync(out,{recursive:true,force:true})}
}

const quick=['clock-frames','projection','ground-coverage','readout','line-reveal','observation-plan','details','star-names','bench-compare']
const groups={quick,unit:[],service:[],assets:[],browser:[],apk:[]}
const tests=new Map([['js',checkJS]])
for(const dir of ['scripts','scripts/art']){
    for(const file of readdirSync(dir).sort()){
        const match=/^test-([\w-]+)\.(mjs|cjs|sh|py)$/.exec(file)
        if(!match)continue
        const [,name,ext]=match
        if(tests.has(name)||Object.hasOwn(groups,name)||['list','all'].includes(name))throw Error('重复的用例名 '+name)
        const command=ext==='sh'?'bash':ext==='py'?'python3':process.execPath
        tests.set(name,()=>run(command,join(dir,file)))
        if(name==='packed-themes')groups.apk.push(name)
        else if(['sky-access','sky-chat-log','sky-server','phone-ai'].includes(name))groups.service.push(name)
        else if(dir==='scripts/art'||['milky-way','terrain'].includes(name))groups.assets.push(name)
        else if(ext==='cjs'||name==='sky-reference')groups.browser.push(name)
        else groups.unit.push(name)
    }
}
groups.all=['js',...groups.unit,...groups.service,...groups.assets,...groups.browser]
const args=process.argv.slice(2)
if(args.length===0)args.push('quick')
if(args.length===1&&args[0]==='list'){
    console.log('js   编译 TypeScript 并比对打包脚本')
    for(const [name,items] of Object.entries(groups)){
        console.log(name+' ('+items.length+')  '+(name==='all'?'js + unit + service + assets + browser':items.join(' ')))
    }
    process.exit(0)
}

const selected=new Set()
for(const arg of args){
    const names=Object.hasOwn(groups,arg)?groups[arg]:[arg]
    if(!names.length||names.some(name=>!tests.has(name))){
        console.error('用例不存在或分组为空：'+arg+'。请运行 ./dev test list')
        process.exit(2)
    }
    for(const name of names)selected.add(name)
}
const failed=[]
for(const name of selected){
    console.log('\n▶ '+name)
    try{
        if(tests.get(name)())continue
    }catch(error){console.error(error.message)}
    failed.push(name)
}
console.log('\n通过 '+(selected.size-failed.length)+'/'+selected.size+' 项')
if(failed.length){
    console.error('失败或未能执行：'+failed.join(' '))
    process.exitCode=1
}
