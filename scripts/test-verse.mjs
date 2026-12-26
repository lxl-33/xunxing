import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse} from '../web/assets/js/vendor/smol-toml/index.js'
const read=name=>readFileSync(new URL('../web/assets/'+name,import.meta.url),'utf8')
const options=parse(read('xunxing.config.toml')).features.starVerse
const entries=JSON.parse(read(options.library)), picks=JSON.parse(read(options.selection))
const ids=new Set(entries.map(v=>v.id))
assert.equal(entries.length,ids.size)
assert.equal(new Set(entries.map(v=>v.text)).size,entries.length)
for(const v of entries){
    assert.ok(v.full.includes(v.text)&&v.author&&v.work&&v.comment&&v.context,v.id)
    if(v.batch==='fieldnotes'){
        assert.ok(options.styles.includes(v.style),v.id)
        assert.ok(['epic','quiet','love','wonder','future','deep'].includes(v.mood),v.id)
        if(v.style!=='astra'){
            assert.equal(new URL(v.source).protocol,'https:')
            assert.ok(v.edition,v.id)
        }
    }
    if(v.style==='western')assert.ok(v.zh)
}
assert.ok(picks===null||picks.length&&picks.every(id=>ids.has(id)))
console.log(entries.length,'verses validated')

const archived=JSON.parse(read('verse-history.json'))
assert.equal(new Set(archived).size,archived.length)
for(const id of archived)assert.ok(ids.has(id),'Missing archived work: '+id)

for(const row of entries){
    if([row.reviewText,row.reviewCredit].some(Boolean))assert.ok(row.reviewCredit?.trim()&&row.reviewText?.trim(),row.id)
    for(const review of row.reviews??[]){
        assert.ok(review.credit.trim(),row.id)
        assert.notEqual(Boolean(review.quote?.trim()),Boolean(review.note?.trim()),row.id)
        if(review.url)assert.equal(new URL(review.url).protocol,'https:',row.id)
    }
}
