import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,stringify} from '../web/assets/js/vendor/smol-toml/index.js'
import {loadConfig} from '../web/assets/js/config.js'
const config=parse(readFileSync(new URL('../web/assets/fieldsky.config.toml',import.meta.url),'utf8'))
globalThis.window={FieldSky:{}}
globalThis.fetch=async()=>({text:async()=>stringify(config)})
assert.deepEqual((await loadConfig()).layout.readout,['target'])
config.layout.readout.push('coordinates')
assert.ok((await loadConfig()).layout.readout.includes('coordinates'))
delete config.guide.readout
const upgraded=await loadConfig()
assert.deepEqual(upgraded.layout.readout,['target'])
assert.ok(upgraded.features.directions.enabled)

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

// Old Android files stored the last layer-slider positions. Migrate once,
// then keep the developer's chosen brightness and wide-field density.
delete config.guide.skyDisplay
config.brightness.value=0
config.magnitude.value=6
const display=await loadConfig()
assert.deepEqual([display.brightness.value,display.magnitude.value],[48,3])
assert.ok(display.guide.skyDisplay)
config.guide.skyDisplay=display.guide.skyDisplay
const custom=await loadConfig()
assert.deepEqual([custom.brightness.value,custom.magnitude.value],[0,6])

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
