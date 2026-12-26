import assert from 'node:assert/strict'
import {events} from '../web/assets/js/calendar.js'
import {solarDirections} from '../web/assets/js/solar.js'

const now=Date.UTC(2026,11,26)
const east={lat:30,lon:120}
const list=events(east,now,true)
assert.deepEqual(list.filter(e=>e.major).map(e=>e.title),['象限仪座流星雨','英仙座流星雨','双子座流星雨'])
assert.deepEqual(list.filter(e=>!e.major).map(e=>e.title),['天琴座流星雨'])
for(const e of list){
    assert.equal(e.end-e.start,3600000)
    for(const t of [e.start,e.end])assert.ok(solarDirections(east,t,'Sun').get('Sun').alt<=-12)
}
assert.equal(events(east,list[0].end,true).length,3)
assert.deepEqual(events(east,Date.UTC(2028,0,1),true),[])
const egypt=events({lat:25.7,lon:32.6},now,false).filter(e=>e.solar)
assert.equal(egypt.length,1)
assert.equal(egypt[0].major,true)
assert.ok(egypt[0].start<Date.UTC(2027,7,2,10,6)&&egypt[0].end>Date.UTC(2027,7,2,10,6))
const south=events({lat:-34,lon:-58},now,false)
assert.equal(south[0].major,false)
assert.equal(south[0].title,'Solar eclipse')
assert.equal(new Date(south[0].start).getUTCMonth(),1)
assert.ok(!south.some(e=>e.title==='Perseids'))
console.log('Meteor darkness, hemisphere, eclipse visibility and expiry passed')
