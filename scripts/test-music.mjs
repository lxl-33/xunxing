import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {musicControl} from '../web/assets/js/music.js'
import {loadConfig} from '../web/assets/js/config.js'
import {parse,stringify} from '../web/assets/js/vendor/smol-toml/index.js'
const toml=readFileSync(new URL('../web/assets/xunxing.config.toml',import.meta.url),'utf8')
const config=parse(toml)
const options=config.features.music
assert.ok(readFileSync(new URL('../web/assets/'+options.file,import.meta.url)).length>0)
globalThis.window={Xunxing:{}}
globalThis.fetch=async()=>({text:async()=>stringify(config)})
delete config.features.music
assert.equal((await loadConfig()).features.music,undefined)
delete config.guide.music
config.layout.top=config.layout.top.filter(id=>id!=='music')
const upgraded=await loadConfig()
assert.equal(upgraded.features.music.file,options.file)
assert.equal(upgraded.layout.top.at(-1),'music')
let audio,visibility,errors=0
globalThis.document={hidden:false,addEventListener:(name,fn)=>{assert.equal(name,'visibilitychange');visibility=fn}}
globalThis.Audio=class{
    constructor(){audio=this}
    async play(){this.playing=true}
    pause(){this.playing=false}
}
const button={setAttribute(k,v){this[k]=v}}
assert.equal(options.initial,true)
musicControl(button,{...options,initial:false},()=>errors++)
assert.ok(!audio.playing)
document.hidden=true
musicControl(button,upgraded.features.music,()=>errors++)
assert.ok(!audio.playing)
document.hidden=false
await visibility()
assert.ok(audio.playing)
button.onclick()
musicControl(button,options,()=>errors++)
assert.equal(button['aria-pressed'],'true')
assert.ok(audio.playing&&audio.loop)
assert.equal(audio.volume,options.volume)
document.hidden=true
await visibility()
assert.ok(!audio.playing)
document.hidden=false
await visibility()
assert.ok(audio.playing)
button.onclick()
await visibility()
assert.ok(!audio.playing)
audio.play=async()=>{throw Error('decode')}
button.onclick()
await Promise.resolve()
assert.equal(errors,1)
assert.equal(button['aria-pressed'],'false')
