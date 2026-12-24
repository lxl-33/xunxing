// Build one portable review file. Optionally pass a previous chat-prompts.json to compare by slot.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {lightReply2026} from '../web/assets/js/fomalhaut-prompt.js'

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
export function reviewPage(previous=null){
    const prompts=JSON.parse(read('../web/assets/chat-prompts.json'))
    const revision=createHash('sha256').update(JSON.stringify(prompts)).digest('hex').slice(0,16)
    const data=JSON.stringify({revision,prompts,previous,example:lightReply2026}).replaceAll('<','\\u003c')
    return read('chat-review.html').replace('<!--sky-->',()=>read('chat-review-sky.svg')).replace('<!--library-->',()=>data)
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
    const previous=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf8')):null
    const dir=new URL('../build/',import.meta.url)
    mkdirSync(dir,{recursive:true})
    const output=new URL('chat-review.html',dir)
    writeFileSync(output,reviewPage(previous))
    console.log(fileURLToPath(output))
}
