// Gradle runs this only for artwork changes. The output directory is disposable.
// Keep full dimensions and alpha, including the RGB under transparent pixels.
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {mkdtemp,mkdir,readFile,writeFile,cp,rm,stat,rename} from 'node:fs/promises'
import {dirname,join,basename,resolve} from 'node:path'
import {strict as assert} from 'node:assert'

const [converter,assets,output]=process.argv.slice(2)
assert(basename(output)==='packedThemes'&&resolve(assets)!==resolve(output))
const convert=promisify(execFile)
// Gradle snapshots output paths between tasks. Publish only completed themes.
await mkdir(dirname(output),{recursive:true})
const staging=await mkdtemp(output+'-')
try{
    await pack(staging)
    await rm(output,{recursive:true,force:true})
    await rename(staging,output)
}finally{await rm(staging,{recursive:true,force:true})}

async function pack(staging){
    const jobs=[]
    const themes=[]
    for(const theme of ['moonlight','glass']){
        const source=join(assets,'themes',theme),dest=join(staging,'themes',theme)
        const manifest=JSON.parse(await readFile(join(source,'theme.json'),'utf8'))
        await mkdir(dest,{recursive:true})
        await cp(source,dest,{recursive:true})
        themes.push({manifest,dest})
        const images=new Map()
        for(const plate of manifest.plates){
            if(!/^[\w-]+\.(png|gif)$/i.test(plate.image))continue
            if(!images.has(plate.image))images.set(plate.image,[])
            images.get(plate.image).push(plate)
        }
        for(const [name,plates] of images)jobs.push(async()=>{
            const src=join(dest,name)
            const animated=/\.gif$/i.test(name)
            const temp=src+'.tmp.webp'
            try{
                await convert(converter,[src,...(animated?['-coalesce','-loop','0']:[]),
                    '-define','webp:lossless=true','-define','webp:method=5','-define','webp:exact=true',temp],
                    {env:{...process.env,MAGICK_THREAD_LIMIT:'1'}})
                if((await stat(temp)).size>=(await stat(src)).size)return
                await rename(temp,src+'.webp')
                await rm(src)
                for(const plate of plates)plate.image=name+'.webp'
            }finally{await rm(temp,{force:true})}
        })
    }
    async function worker(){
        while(jobs.length)await jobs.shift()()
    }
    const results=await Promise.allSettled([worker(),worker(),worker()])
    for(const result of results)if(result.status==='rejected')throw result.reason
    for(const {manifest,dest} of themes)await writeFile(join(dest,'theme.json'),JSON.stringify(manifest))
}
