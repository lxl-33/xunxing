import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {attachNames,traditionalNames} from '../web/assets/js/star-names.js'
import {search,searchTargets} from '../web/assets/js/sky.js'
const read=file=>JSON.parse(readFileSync('web/assets/'+file))
const names=read('sky/chinese.json')
const {stars}=read('catalog.json')
assert.equal(Object.keys(names.bright).length,2489)
// Loading traditional names must invalidate a search made against the base catalogue.
assert.deepEqual(search(stars,'河鼓二'),[])
const dim=attachNames(stars,names)
assert.equal(dim.length,570)
const all=stars.concat(dim)
assert.equal(new Set(all.map(s=>s[0])).size,all.length)
for(const [query,id,zh] of [
    ['河鼓二','HIP 97649','牛郎星'],['Altair','HIP 97649','牛郎星'],
    ['北斗五','HIP 62956','玉衡'],['勾陈一','HIP 11767','北极星'],
    ['司怪四','HIP 27913','司怪四'],['大火','HIP 80763','心宿二'],
    ['HIP36982','Gaia 5212973747583246720','小斗九']
]){
    const first=search(all,query)[0]
    assert.equal(first[0],id,query)
    assert.equal(first[4],zh)
}
assert.equal(new Set(dim.map(s=>s[8])).size,dim.length)
const partials=Array.from({length:15},(_,i)=>['HIP '+i,0,0,1,'','Star '+i])
const match=['Test',0,0,1,'','',null,['S tar']]
function* candidates(){yield* partials;yield match;yield match}
assert.deepEqual(search(candidates(),' STar 在哪里？'),[match,match,...partials.slice(0,10)])
const targets=new Map([[match[0],match]])
match[7][0]='Changed'
assert.deepEqual(searchTargets(targets,'star'),[])
assert.deepEqual(searchTargets(targets,'changed'),[match])
match[7].push('Second')
assert.deepEqual(searchTargets(targets,'second'),[match])
match[7].pop()
assert.deepEqual(searchTargets(targets,'second'),[])
match[4]='新星'
match[5]='Nova'
assert.deepEqual(searchTargets(targets,'Nova'),[match])
assert.deepEqual(searchTargets(targets,'新星'),[match])
targets.set(partials[0][0],partials[0])
assert.deepEqual(searchTargets(targets,'star'),[partials[0]])
targets.delete(partials[0][0])
assert.deepEqual(searchTargets(targets,'star'),[])
assert.deepEqual(await traditionalNames(stars,''),[])
assert.throws(()=>attachNames(stars,{}))
console.log('Chinese names, system aliases and 64-bit identifiers passed')
