import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,stringify} from '../web/assets/js/vendor/smol-toml/index.js'
import {loadConfig} from '../web/assets/js/config.js'
import {constellationMap} from '../web/assets/js/boundaries.js'
import {solarNames} from '../web/assets/js/engine.js'
import {localFrame,search} from '../web/assets/js/sky.js'

const read=file=>readFileSync(new URL('../web/assets/'+file,import.meta.url),'utf8')
const config=parse(read('xunxing.config.toml'))
const entries=JSON.parse(read(config.features.objectDetails.catalog))
const {stars}=JSON.parse(read('catalog.json'))
globalThis.window={Xunxing:{}}
globalThis.fetch=async file=>({json:async()=>JSON.parse(read(file)),text:async()=>stringify(config)})
const {labels}=await constellationMap('zh-Hans')
const patterns=labels.filter(l=>entries[l.id]).map(l=>[l.id,...l.point,0,l.cn,l.en])
const objects=[...patterns,...stars,...solarNames.map(([id,cn])=>[id,0,0,0,cn,id])]
const observationIds=['Mercury','Mars','Jupiter','Saturn','Uranus','Neptune']
for(const [id] of solarNames){
    const entry=entries[id]
    assert.ok(entry,id)
    assert.ok(entry.references?.length,id)
    for(const lang of ['zh','en']){
        assert.ok(entry[lang].sections.length>=2,id)
        assert.ok(entry[lang].stories.length>=(['Sun','Moon'].includes(id)?4:3),id)
        const reading=entry[lang].poem??entry[lang].observation
        assert.ok(reading?.quote,id)
        if(observationIds.includes(id)){
            assert.equal(entry[lang].poem,undefined,id)
            assert.match(entry[lang].observation.credit,lang==='zh'?/原创观测短章$/:/Original observing note$/)
        }else assert.ok(entry[lang].poem,id)
    }
}
const summer=['HIP 91262','HIP 97649','HIP 102098']
for(const id of ['Ori','HIP 32349','Lyr','Aql','Cyg',...summer])assert.ok(entries[id],id)
for(const [id,entry] of Object.entries(entries)){
    assert.equal(entry.zh.stories.length,entry.en.stories.length,id)
    for(const [i,story] of entry.zh.stories.entries()){
        const english=entry.en.stories[i]
        assert.equal(!!story.quote,!!english.quote,story.title)
        if(!story.quote)continue
        // Keep the original passage with its translation, including non-Chinese sources.
        const original=story.quote.split('\n\n')[0]
        assert.ok(english.quote.startsWith(original+'\n\n'),story.title)
        assert.match(english.quote.slice(original.length),/[a-z]/i,story.title)
    }
    for(const url of entry.references??[])assert.equal(new URL(url).protocol,'https:',id)
    for(const event of entry.events??[]){
        for(const lang of ['zh','en']){
            const brief=event[lang]
            assert.equal(brief.length,2,event.date)
            assert.ok(brief[1].trim()&&brief[1].length<75,lang+' '+event.date)
        }
    }
    const target=objects.find(s=>s[0]===id)
    assert.ok(target,id)
    for(const q of [id,target[4],target[5]].filter(Boolean))
        assert.equal(search(objects,q)[0][0],id,q)
    for(const link of [entry.related].flat())assert.ok(entries[link],link)
    assert.match(entry.accent,/^#[0-9a-f]{6}$/i)
    if(entry.guide){
        const ids=entry.guide.ids
        assert.ok(ids.length>=2&&new Set(ids).size===ids.length)
        for(const hip of ids)assert.ok(stars.some(s=>s[0]===hip),hip)
        if(summer.includes(id)){
            assert.deepEqual(ids,summer)
            assert.equal(entry.guide.closed,true)
        }
    }
    if(entry.image)assert.ok(read(entry.image).length)
    for(const lang of ['zh','en']){
        assert.ok(entry[lang].intro)
        let index=0
        for(const word of entry[lang].highlights??[]){
            index=entry[lang].intro.indexOf(word,index)
            assert.ok(index>=0,word)
            index+=word.length
        }
        assert.equal(entry[lang].facts.length,3)
        assert.ok(entry[lang].sections.length)
        const {stories}=entry[lang]
        const reading=entry[lang].poem??entry[lang].observation
        assert.ok(stories.length>=3&&reading?.quote)
        assert.equal(/\p{Script=Han}/u.test(reading.quote),lang==='zh')
        for(const story of [...stories,reading])assert.ok(story.credit&&story.title&&story.body.split('\n\n').length>=3)
        for(const story of stories){
            assert.ok(story.summary?.trim()&&story.summary.length<story.body.length,story.title)
            assert.equal(/\p{Script=Han}/u.test(story.summary),lang==='zh',story.title)
        }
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

const {questions}=sirius
assert.ok(Array.isArray(questions))
for(const question of questions){
    for(const lang of ['zh','en']){
        const {title,body,credit}=question[lang]
        assert.ok(title.trim()&&body.trim()&&credit.trim(),title)
        for(const text of [title,body])assert.equal(/\p{Script=Han}/u.test(text),lang==='zh',title)
    }
    if(question.source!==undefined)assert.equal(new URL(question.source).protocol,'https:')
    if(question.activity!==undefined)assert.ok(['earth','week'].includes(question.activity),question.activity)
    if(question.photo){
        const {src,credit,x,y}=question.photo
        assert.ok(credit.trim()&&readFileSync(new URL('../web/assets/'+src,import.meta.url)).length,src)
        for(const pos of [x,y])assert.ok(Number.isFinite(pos)&&pos>=0&&pos<=100,src)
    }
}
assert.ok(questions.some(q=>q.photo?.x===28.2&&q.photo.y===74.3),'Sirius B marker in the bundled photograph')
for(const activity of ['earth','week'])assert.ok(questions.some(q=>q.activity===activity),activity)

// From the same spot in Chengdu, compare seven sidereal days with the rounded
// instruction a child can follow on a clock, and with an unadjusted week.
const [,ra,dec]=stars.find(s=>s[0]==='HIP 32349')
const tonight=Date.parse('2026-12-19T22:00:00+08:00')
const position=ms=>localFrame({lat:30.67,lon:104.07},tonight+ms)(ra,dec)
const start=position(0)
assert.ok(start.alt>10)
const siderealWeek=7*86164.09*1000,week=7*86400000
for(const key of ['az','alt']){
    assert.ok(Math.abs(position(siderealWeek)[key]-start[key])<0.001,key)
    assert.ok(Math.abs(position(week-28*60000)[key]-start[key])<0.15,key)
    assert.ok(Math.abs(position(week)[key]-start[key])>4,key)
}
console.log('Sirius questions, companion marker and one-week prediction passed')

assert.deepEqual(summer.filter(id=>entries[id].guide.searchable),['HIP 91262'])
for(const id of summer.slice(0,2)){
    const {events,lightMonths}=entries[id]
    for(const month of [7,11]){
        const journey=lightJourney(+new Date(2026,month,17),lightMonths,events)
        assert.equal(journey.nearby.length,3)
        for(const item of journey.nearby){
            assert.equal(item.zh.length,2)
            assert.equal(item.en.length,2)
            assert.equal(new URL(item.source).protocol,'https:')
        }
    }
}
assert.equal(entries['HIP 102098'].lightMonths,undefined)
console.log('Summer Triangle guides, related objects and dates passed')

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

// A source passage belongs to its own story, even when several share a star.
const qixi=entries['HIP 91262'].zh.stories.findIndex(story=>story.quote?.includes('有喜子网于瓜上'))
assert.ok(qixi>0)
const festival=entries['HIP 91262']
assert.match(festival.zh.stories[qixi].credit,/宗懔.*荆楚岁时记/)
assert.match(festival.zh.stories[qixi].body,/蜘蛛/)
assert.doesNotMatch(festival.zh.stories[qixi].body,/小蜘蛛/)
assert.ok(festival.en.stories[qixi].quote.startsWith(festival.zh.stories[qixi].quote+'\n\n'))
assert.match(festival.en.stories[qixi].quote,/spider/)
