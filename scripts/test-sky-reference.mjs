import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright-core'

const source=JSON.parse(readFileSync('web/assets/encyclopedia/index.json','utf8'))
const entry=source.Ori
const catalog={Ori:{...entry,related:['HIP 32349','constructor','missing']},'HIP 32349':source['HIP 32349']}
catalog.duplicate={...entry,guide:{...entry.guide,ids:entry.guide.ids.slice().reverse()}}
for(let i=0;i<15;i++)catalog['extra'+i]={...entry,guide:{zh:'示例'+i,en:'Demo '+i,ids:['A','B'+i]}}

const browser=await chromium.launch({channel:'chrome'})
try{
    const page=await browser.newPage()
    await page.route('**/*',route=>{
        const url=route.request().url()
        if(url==='http://localhost/')return route.fulfill({contentType:'text/html',body:'<main></main>'})
        if(url==='http://localhost/earth-history.js')return route.fulfill({path:'web/assets/js/earth-history.js'})
        if(url==='http://localhost/details.js')return route.fulfill({path:'web/assets/js/details.js'})
        if(url==='http://localhost/entries')return route.fulfill({json:catalog})
        return route.abort()
    })
    await page.goto('http://localhost/')
    for(const zh of [true,false]){
        const values=await page.evaluate(async zh=>{
            const {objectDetails}=await import('/details.js')
            let redraws=0
            const create=options=>objectDetails({catalog:'/entries',...options},zh,
                id=>id==='Ori'?(zh?'猎户座':'Orion'):id,()=>{},()=>redraws++)
            const details=await create({})
            const copy=details.read('Ori')
            copy.guide.ids.length=0
            copy.facts[0][0]='changed'
            const summary=details.read('Ori')
            const unknown=['__proto__','constructor','toString','missing'].every(id=>!details.has(id)&&details.read(id)===null)
            const matches=details.findGuides("  Orion's  belt ")
            const listing=details.findGuides('*')
            const unchanged=redraws===0&&!details.current&&!details.highlightGuide('Ori')
            details.show('Ori')
            const shown=details.highlightGuide('Ori')&&!details.highlightGuide('HIP 32349')
            const disabled=await create({showRelated:false,showGuide:false})
            disabled.show('Ori')
            return {summary,unknown,matches,listing,unchanged,shown,hidden:disabled.read('Ori'),
                blocked:!disabled.highlightGuide('Ori')&&!disabled.findGuides('三星').length}
        },zh)
        const lang=zh?'zh':'en'
        assert.equal(values.unknown&&values.unchanged&&values.shown&&values.blocked,true)
        assert.deepEqual(values.summary,{id:'Ori',title:zh?'猎户座':'Orion',subtitle:entry[lang].subtitle,
            intro:entry[lang].intro,facts:entry[lang].facts,related:['HIP 32349'],
            guide:{name:entry.guide[lang],ids:entry.guide.ids,closed:false}})
        assert.deepEqual(values.matches,[{id:'Ori',zh:entry.guide.zh,en:entry.guide.en}])
        assert.equal(values.listing.length,12)
        assert.equal(values.hidden.guide,undefined)
        assert.deepEqual(values.hidden.related,[])
    }
    console.log('Read-only reference, guide deduplication, localization and feature switches passed')
}finally{await browser.close()}
