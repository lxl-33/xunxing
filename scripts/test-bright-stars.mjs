import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {search,localFrame} from '../web/assets/js/sky.js'
import {observationPlan} from '../web/assets/js/observation-plan.js'
import {lightJourney} from '../web/assets/js/details.js'

const read=file=>JSON.parse(readFileSync(new URL('../web/assets/'+file,import.meta.url)))
const entries=read('encyclopedia/index.json'),{stars}=read('catalog.json')
const star=id=>stars.find(s=>s[0]===id)
const rigel='HIP 24436',procyon='HIP 37279',sirius='HIP 32349',shoulder='HIP 27989'
const check=(id,mag,related,ids)=>{
    const entry=entries[id],s=star(id)
    assert.equal(s[3],mag)
    for(const q of [id,s[4],s[5]])assert.equal(search(stars,q)[0][0],id)
    assert.ok(entries[related])
    assert.equal(entry.related,related)
    assert.deepEqual(entry.guide.ids,ids)
    assert.ok(ids.every(star)&&ids.includes(id))
    assert.ok(entry.guide.fitFov>0&&entry.guide.fitFov<=110)
    for(const url of [entry.source,...entry.references])assert.equal(new URL(url).protocol,'https:')
    for(const lang of ['zh','en']){
        const copy=entry[lang]
        assert.equal(copy.facts.length,3)
        assert.ok(copy.facts[0][1].includes(String(mag).replace('-','−')))
        const reading=copy.poem??copy.observation
        assert.ok(copy.sections.length>=2&&copy.stories.length>=3&&reading?.quote)
        for(const text of [...copy.stories,reading])assert.ok(text.credit&&text.body.split('\n\n').length>=3)
        // An English story may print a Chinese source passage above its translation.
        const stories=copy.stories.map((story,i)=>{
            const original=entry.zh.stories[i]?.quote
            if(lang!=='en'||!original||!story.quote?.startsWith(original+'\n\n'))return story
            const translation=story.quote.slice(original.length+2)
            assert.match(translation,/[a-z]/i,id)
            return {...story,quote:translation}
        })
        assert.equal(/\p{Script=Han}/u.test(JSON.stringify({...copy,stories})),lang==='zh',id)
        let start=0
        for(const text of copy.highlights){
            const index=copy.intro.indexOf(text,start)
            assert.ok(index>=start,text)
            start=index+text.length
        }
    }
}
check(rigel,.13,shoulder,[shoulder,rigel])
check(procyon,.37,sirius,[sirius,procyon,shoulder])
assert.equal(entries[rigel].lightMonths,undefined)
assert.deepEqual(entries[rigel].guide.ids,entries[shoulder].guide.ids)
assert.deepEqual(entries[procyon].guide.ids,entries[sirius].guide.ids)
assert.equal(entries[procyon].guide.closed,true)
const {lightMonths,events}=entries[procyon]
assert.equal(lightMonths,Math.round(3.26156/.2846*12))
const journey=(year,month)=>lightJourney(+new Date(year,month-1,31),lightMonths,events)
assert.deepEqual(journey(2026,12).nearby.map(e=>e.date),['2015-06-13','2015-07-14','2015-07-31','2015-06-09','2015-07-14'])
assert.ok(!journey(2026,12).nearby.some(e=>e.zh[0].includes('屠呦呦')))
assert.ok(journey(2027,4).nearby.some(e=>e.date==='2015-10-05'&&e.zh[0].includes('屠呦呦')))
assert.equal(journey(2027,1).departure.getMonth(),6)
assert.equal(journey(2027,1).nearby.length,5)
assert.equal(journey(2020,1).nearby.length,0)
for(const event of events){
    assert.ok(event.credit&&new URL(event.source).protocol==='https:')
    for(const lang of ['zh','en'])assert.ok(event[lang].length===2&&event[lang][1].length<75)
}
const plan=(id,lat,date='2026-12-19')=>observationPlan(star(id),{lat,lon:0},Date.parse(date+'T12:00Z'),12)
for(const lat of [40,-34])assert.equal(plan(procyon,lat).rises[0]<plan(sirius,lat).rises[0],lat===40)
console.log('Winter guides, HIP positions, rising order and Procyon light-time dates passed')

const polaris='HIP 11767',arcturus='HIP 69673'
const pointers=['HIP 53910','HIP 54061',polaris]
const arc=['HIP 62956','HIP 65378','HIP 67301',arcturus]
check(polaris,2.02,arcturus,pointers)
check(arcturus,-.05,polaris,arc)
for(const id of [polaris,arcturus])assert.equal(entries[id].lightMonths,undefined)
const angle=(a,b)=>{
    const [,ra,dec]=star(a),[,rb,db]=star(b),rad=Math.PI/180
    return Math.acos(Math.sin(dec*rad)*Math.sin(db*rad)+Math.cos(dec*rad)*Math.cos(db*rad)*Math.cos((ra-rb)*rad))/rad
}
const extensions=angle(pointers[1],polaris)/angle(...pointers)
assert.ok(extensions>5&&extensions<5.5)
assert.ok(Math.abs(angle(arc[2],arcturus)-31)<1)
for(const date of ['2026-05-18','2026-12-19']){
    const north=plan(polaris,40,date),south=plan(polaris,-34,date)
    assert.equal(north.horizon,'always_above')
    assert.ok(Math.abs(north.highest.altitude-40)<1)
    assert.equal(south.horizon,'always_below')
    assert.equal(south.windows.length,0)
    assert.equal(plan(polaris,0,date).horizon,'crosses')
    assert.equal(plan(arcturus,75,date).horizon,'always_above')
    assert.equal(plan(arcturus,-75,date).horizon,'always_below')
    assert.ok(Math.abs(plan(arcturus,-34,date).highest.altitude-37)<1)
}
function evening(lat,date,id){
    const [,ra,dec]=star(id)
    return localFrame({lat,lon:0},Date.parse(date+'T21:00Z'))(ra,dec).alt
}
for(const id of [...pointers,...arc])assert.ok(evening(40,'2026-05-18',id)>30)
assert.ok(evening(40,'2026-12-19',arcturus)<0)
assert.ok(evening(-34,'2026-05-18',arcturus)>30)
assert.ok(arc.slice(0,3).every(id=>evening(-34,'2026-05-18',id)<8))
console.log('Polaris and Arcturus: guide separations, five latitudes, two seasons and low/hidden routes passed')
