import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {verseComments} from '../web/assets/js/star-verse.js'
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

const archived=JSON.parse(read('verse-history.json'))
assert.equal(new Set(archived).size,archived.length)
for(const id of archived)assert.ok(ids.has(id),'Missing archived work: '+id)

for(const row of entries){
    if([row.reviewText,row.reviewCredit].some(Boolean))assert.ok(row.reviewCredit?.trim()&&row.reviewText?.trim(),row.id)
    const count=value=>Array.isArray(value)?value.length:1
    assert.equal(verseComments(row,row.style,true).length,
        (row.reviews?.length??0)+Number(!!row.reviewText)+count(row.comment)+count(row.context),row.id)
    for(const review of row.reviews??[]){
        assert.ok(review.credit.trim(),row.id)
        assert.equal([review.quote,review.note,review.text].filter(v=>v?.trim()).length,1,row.id)
        if(review.url)assert.equal(new URL(review.url).protocol,'https:',row.id)
    }
}

const notes=verseComments({reviews:[
    {credit:'A',text:'One'}, {credit:'B',text:'Two'}, {credit:'C',quote:'Quote',note:'Ambiguous'},
    {credit:'D',quote:'Quote',url:'https://'},null
],context:'First paragraph.\n\nSecond paragraph.'},'custom',false)
assert.deepEqual(notes.map(item=>[item.label,item.text]),[
    ['Book commentary','One'],['Book commentary','Two'],['Background','First paragraph.\n\nSecond paragraph.']
])

// Check the corrected source notes and distinguish paraphrases from quotations.
const selectedWork=id=>entries.find(v=>v.id===id)
const poem=selectedWork('epic-whetstone')
assert.equal(poem.author,'燕垒生')
assert.equal(poem.full.split('\n')[1],poem.text)
assert.equal(poem.reviewKind,'author')
assert.ok(poem.reviews.some(r=>r.quote==='咏张献忠也。'&&r.url===poem.source))
assert.ok(poem.reviews.some(r=>r.credit.includes('天官书')&&r.quote.includes('荧惑')))
for(const [id,n,offset] of [['sky-pleiades',6,2],['fieldnotes-s13',5,0]]){
    const row=selectedWork(id)
    assert.equal(row.reviewKind,'notes')
    assert.equal(row.full.split('\n').length,n)
    assert.equal(row.full.split('\n')[offset],row.text)
    assert.ok(row.reviews.some(r=>r.quote&&r.translation&&r.url.includes('barnes/job/')))
    assert.ok(row.reviews.some(r=>r.note&&r.credit.includes('张若一')))
}
// The anthology uses a different title and reading for Zhao Gu's poem.
const autumn=selectedWork('fieldnotes-t12')
assert.equal(autumn.work,'长安晚秋')
assert.match(autumn.full,/残星几点雁横塞/)
assert.match(autumn.reviewCredit,/唐诗鉴赏大全集.*长安秋望.*403 页/)
assert.match(autumn.reviewText,/残星数点雁横塞/)
assert.match(selectedWork('epic-sirius').reviewCredit,/夏于全.*49–50 页/)
assert.match(selectedWork('fieldnotes-r3').reviewCredit,/谭克.*230–231 页/)
// The full essays must survive imports that previously kept only selected sentences.
for(const [id,paragraphs,ending] of [
    ['epic-sirius',8,'又含蓄恰切。'],['sky-tower',4,'返璞归真之妙。'],
    ['sky-river',4,'互藏其宅的一个范例。'],['chinese1',4,'妇女的悲惨命运。'],
    ['chinese19',6,'令人拍案。'],['epic-sail',7,'此词豪放的特色。'],
    ['fieldnotes-t6',5,'蔑视之情。'],['fieldnotes-t12',6,'妙不可言。'],
    ['fieldnotes-r4',5,'等语之下？'],['fieldnotes-t10',7,'人们的共鸣。'],
    ['fieldnotes-r3',7,'不可多得的佳品。'],['fieldnotes-t8',3,'明达又蕴藉的特点。']
]){
    const {reviewCredit,reviewText}=selectedWork(id)
    assert.match(reviewCredit,/· 全文$/,id)
    assert.equal(reviewText.split('\n\n').length,paragraphs,id)
    assert.ok(reviewText.endsWith(ending),id)
}
const chapters=new Set()
for(const [id,critic] of [['sky-river','傅思均'],['fieldnotes-t8','吴小林'],['chinese1','袁行霈'],
    ['fieldnotes-r4','陈长明'],['epic-sail','徐培均']]){
    const row=selectedWork(id)
    const review=row.reviews.find(r=>r.credit.startsWith(critic)&&r.credit.includes('鉴赏辞典'))
    assert.ok(review?.note&&review.credit.includes(row.work.split('·')[0]),id)
    assert.ok(row.reviewCredit.startsWith(review.credit)&&row.reviewText.length>1000,id)
    assert.match(review.url,/^https:\/\/weread\.qq\.com\/web\/reader\/[a-z0-9]+k[a-z0-9]+$/)
    chapters.add(review.url)
}
assert.equal(chapters.size,5)
assert.match(selectedWork('chinese1').full,/卧看牵牛织女星/)
assert.match(selectedWork('chinese1').context,/袁行霈.*坐看/)
const birds=selectedWork('fieldnotes-s8')
assert.match(birds.edition,/第六则/)
assert.equal(birds.full.split('\n')[0].match(/\bmiss\b/g)?.length,2)
assert.ok(birds.reviews.some(r=>r.note&&r.credit.includes('杨建民')))
assert.doesNotMatch(birds.context,/索回露珠/)
assert.doesNotMatch(selectedWork('fieldnotes-r9').context,/隔着一整天/)
for(const [id,source] of [['fieldnotes-t10','漫斋诗话'],['fieldnotes-t8','杜诗详注'],['fieldnotes-r8','文选']]){
    const notes=selectedWork(id).reviews
    assert.ok(notes?.some(r=>r.note&&r.credit.includes(source)),id)
}
console.log(entries.length,'verses validated')
