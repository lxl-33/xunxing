import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,stringify} from '../web/assets/js/vendor/smol-toml/index.js'
import {loadConfig} from '../web/assets/js/config.js'
const config=parse(readFileSync(new URL('../web/assets/xunxing.config.toml',import.meta.url),'utf8'))
globalThis.window={Xunxing:{}}
globalThis.fetch=async()=>({text:async()=>stringify(config)})
assert.deepEqual((await loadConfig()).layout.readout,['target'])
config.layout.readout.push('coordinates')
assert.ok((await loadConfig()).layout.readout.includes('coordinates'))
delete config.guide.readout
const upgraded=await loadConfig()
assert.deepEqual(upgraded.layout.readout,['target'])
assert.ok(upgraded.features.directions.enabled)

const verseGuide=config.guide.starVerse
assert.equal(config.features.starVerse.readerSizePx,16)
config.guide.starVerse=verseGuide.replace('16–28，默认 16','16–28，默认 20')
for(const [saved,expected] of [[20,16],[23,23]]){
    config.features.starVerse.readerSizePx=saved
    const updated=await loadConfig()
    assert.equal(updated.features.starVerse.readerSizePx,expected)
    assert.equal(updated.guide.starVerse,verseGuide)
}
config.guide.starVerse=verseGuide
config.features.starVerse.readerSizePx=20
assert.equal((await loadConfig()).features.starVerse.readerSizePx,20)
config.features.starVerse.readerSizePx=16

const accent=config.interface.accent
assert.equal(accent,'#e4c592')
config.interface.accent='#93d9d0'
assert.equal((await loadConfig()).interface.accent,'#93d9d0')
delete config.guide.observation
const legacy=await loadConfig()
assert.equal(legacy.interface.accent,accent)
assert.ok(legacy.guide.observation)
config.interface.accent='#c58b71'
assert.equal((await loadConfig()).interface.accent,'#c58b71')

assert.equal(config.artOpacity,.12)
const opacityGuide=config.guide.opacity
for(const [suffix,previous] of [['',.24],['，默认 0.18',.18]]){
    config.guide.opacity=opacityGuide.replace('，默认 0.12',suffix)
    for(const [saved,expected] of [[previous,.12],[0,0],[.4,.4]]){
        config.artOpacity=saved
        const migrated=await loadConfig()
        assert.equal(migrated.artOpacity,expected)
        assert.equal(migrated.guide.opacity,opacityGuide)
    }
    config.guide.opacity=opacityGuide
    config.artOpacity=previous
    assert.equal((await loadConfig()).artOpacity,previous)
}

assert.deepEqual([config.view.fov,config.magnitude.value],[80,4.5])
const previous=structuredClone(config)
delete previous.guide.nakedEye
previous.view.fov=64
previous.magnitude.value=4
const loadSaved=async saved=>{
    globalThis.fetch=async()=>({text:async()=>stringify(saved)})
    return loadConfig()
}
const wide=await loadSaved(previous)
assert.deepEqual([wide.view.fov,wide.magnitude.value],[80,4.5])
assert.equal(wide.guide.nakedEye,config.guide.nakedEye)
wide.view.fov=64
wide.magnitude.value=4
const again=await loadSaved(wide)
assert.deepEqual([again.view.fov,again.magnitude.value],[64,4])
previous.view.maxFov=72
previous.magnitude.max=4
const bounded=await loadSaved(previous)
assert.deepEqual([bounded.view.fov,bounded.magnitude.value],[72,4])
previous.view.fov=48
previous.magnitude.value=3.5
const personal=await loadSaved(previous)
assert.deepEqual([personal.view.fov,personal.magnitude.value],[48,3.5])
globalThis.fetch=async()=>({text:async()=>stringify(config)})

// Old Android files stored the last layer-slider positions. Migrate once,
// then keep the developer's chosen brightness and wide-field density.
delete config.guide.skyDisplay
config.brightness.value=0
config.magnitude.value=3
const display=await loadConfig()
assert.deepEqual([display.brightness.value,display.magnitude.value],[48,4.5])
assert.ok(display.guide.skyDisplay)
config.guide.skyDisplay=display.guide.skyDisplay
const custom=await loadConfig()
assert.deepEqual([custom.brightness.value,custom.magnitude.value],[0,3])

assert.equal(config.interface.style,'mist')
const roles=config.interface.assistantByStyle
assert.equal(roles[config.interface.style],'fomalhaut')
assert.deepEqual({...roles},{mist:'fomalhaut',prince:'fomalhaut',kitty:'cat'})
const currentGuide=config.guide.chatPersona
for(const guide of ['浮光用北落师门。','浮光默认用 dongpo（苏东坡）。','浮光默认用苏东坡。']){
    config.guide.chatPersona=guide
    roles.mist=guide.includes('苏东坡')?'dongpo':'fomalhaut'
    roles.prince='fox'
    const updated=await loadConfig()
    assert.deepEqual({...updated.interface.assistantByStyle},{mist:'fomalhaut',prince:'fomalhaut',kitty:'cat'})
    assert.equal(updated.guide.chatPersona,currentGuide)
}
Object.assign(roles,{mist:'fox',prince:'dongpo'})
assert.deepEqual({...(await loadConfig()).interface.assistantByStyle},{...roles})
config.guide.chatPersona=currentGuide
Object.assign(roles,{mist:'dongpo',prince:'fox'})
assert.deepEqual({...(await loadConfig()).interface.assistantByStyle},{...roles})
delete config.interface.assistantByStyle
assert.deepEqual({...(await loadConfig()).interface.assistantByStyle},{mist:'fomalhaut',prince:'fomalhaut'})
