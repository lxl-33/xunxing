import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,stringify} from '../web/assets/js/vendor/smol-toml/index.js'
import {loadConfig} from '../web/assets/js/config.js'
import {constellationMap} from '../web/assets/js/boundaries.js'
import {solarNames} from '../web/assets/js/engine.js'
import {search} from '../web/assets/js/sky.js'

const read=file=>readFileSync(new URL('../web/assets/'+file,import.meta.url),'utf8')
const config=parse(read('fieldsky.config.toml'))
const entries=JSON.parse(read(config.features.objectDetails.catalog))
const {stars}=JSON.parse(read('catalog.json'))
globalThis.window={FieldSky:{}}
globalThis.fetch=async file=>({json:async()=>JSON.parse(read(file)),text:async()=>stringify(config)})
const {labels}=await constellationMap('zh-Hans')
const patterns=labels.filter(l=>entries[l.id]).map(l=>[l.id,...l.point,0,l.cn,l.en])
const objects=[...patterns,...stars,...solarNames.map(([id,cn])=>[id,0,0,0,cn,id])]
for(const [id,cn] of solarNames){
    const entry=entries[id]
    assert.ok(entry,id)
    for(const q of [id,cn])assert.equal(search(objects,q)[0][0],id,q)
    assert.ok(entry.references?.length,id)
    for(const lang of ['zh','en']){
        assert.ok(entry[lang].sections.length>=2,id)
        assert.ok(entry[lang].stories.length>=(['Sun','Moon'].includes(id)?4:3),id)
        assert.ok(entry[lang].poem.quote,id)
    }
}
for(const [q,id] of [['猎户座','Ori'],['Orion','Ori'],['Sirius','HIP 32349'],['天狼星','HIP 32349']]){
    assert.equal(search([...patterns,...stars],q)[0][0],id)
    const entry=entries[id]
    assert.ok(entries[entry.related])
    assert.match(entry.accent,/^#[0-9a-f]{6}$/i)
    assert.equal(new Set(entry.guide.ids).size,3)
    for(const hip of entry.guide.ids)assert.ok(stars.some(s=>s[0]===hip))
    if(entry.image)assert.ok(read(entry.image).length)
    for(const lang of ['zh','en']){
        assert.ok(entry[lang].intro)
        for(const word of entry[lang].highlights)assert.ok(entry[lang].intro.includes(word))
        assert.equal(entry[lang].facts.length,3)
        assert.ok(entry[lang].sections.length)
        const {stories,poem}=entry[lang]
        assert.ok(stories.length>=3&&poem.quote)
        assert.equal(/\p{Script=Han}/u.test(poem.quote),lang==='zh')
        for(const story of [...stories,poem])assert.ok(story.credit&&story.title&&story.body.split('\n\n').length>=3)
    }
}
delete config.features.objectDetails
assert.equal((await loadConfig()).features.objectDetails,undefined)
delete config.guide.objectDetails
assert.equal((await loadConfig()).features.objectDetails.enabled,true)
console.log('Object details catalog, search and configuration passed')

const {lightJourney}=await import('../web/assets/js/details.js')
const sirius=entries['HIP 32349']
const travel=date=>lightJourney(date.getTime(),sirius.lightMonths,sirius.events)
const may=travel(new Date(2026,11,17))
assert.equal(may.departure.getFullYear(),2018)
assert.equal(may.departure.getMonth(),4)
assert.deepEqual(may.nearby.map(e=>e.date),['2018-05-05','2018-06-07','2018-05-29','2018-06-18'])
assert.deepEqual(may.nearby.map(e=>!!e.background),[false,false,true,true])
assert.match(may.nearby[0].zh[0],/洞察号/)
assert.match(may.nearby[1].zh[0],/有机分子/)
assert.match(may.nearby[2].zh[1],/七月生效/)
assert.match(may.nearby[3].zh[0],/筹建太空军/)
for(const event of may.nearby){
    for(const lang of ['zh','en']){
        assert.equal(event[lang].length,2)
        assert.ok(event[lang][1].length<75)
        assert.ok(event[lang].every(part=>part.trim().length))
    }
    assert.ok(event.credit&&event.references.length)
    for(const source of [event.source,...event.references])assert.equal(new URL(source).protocol,'https:')
}
assert.equal(travel(new Date(2027,0,31)).departure.getMonth(),5)
assert.equal(travel(new Date(2020,1,29)).nearby.length,0)
console.log('Sirius light travel and historical dates passed')

const shoulder=entries['HIP 27989']
for(const query of ['参宿四','Betelgeuse','HIP 27989'])assert.equal(search(stars,query)[0][0],'HIP 27989')
assert.equal(shoulder.related,'Ori')
assert.deepEqual(shoulder.guide.ids,['HIP 27989','HIP 24436'])
assert.ok(!shoulder.guide.closed&&!shoulder.lightMonths)
for(const link of [shoulder.source,...shoulder.references])assert.equal(new URL(link).protocol,'https:')
for(const lang of ['zh','en']){
    const copy=shoulder[lang]
    assert.equal(copy.facts.length,3)
    assert.ok(copy.stories.length>=3&&copy.poem.quote)
    for(const item of [...copy.stories,copy.poem])assert.ok(item.credit&&item.body.split('\n\n').length>=3)
}
console.log('Betelgeuse names, red and blue comparison, references and timeline policy passed')
