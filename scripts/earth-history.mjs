// Run from the repository root. Chinese accounts come first within each year.
import {readFileSync,writeFileSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {pathToFileURL} from 'node:url'
import {events as china,periods} from './china-history.mjs'

const international={
    1579:[
        {zh:['1月','乌得勒支同盟','尼德兰北部几个省签约，联手对抗西班牙。'],
         en:['Jan','The Union of Utrecht','Several northern provinces of the Netherlands joined forces against Spain.'],
         source:'https://www.rijksmuseum.nl/nl/collectie/object/De-Unie-van-Utrecht-1579--ae7dff2ae9dd096b2f1195e65dd78d8e'}
    ],
    1945:[
        {zh:['10月24日','联合国成立','《联合国宪章》生效，联合国正式成立。'],
         en:['Oct 24','The United Nations begins','The UN Charter came into force, bringing the organization into being.'],
         source:'https://www.un.org/en/about-us/un-charter/'}
    ],
    1946:[
        {zh:['1月10日','联合国大会首次开会','各国代表在伦敦威斯敏斯特中央大厅举行首次大会。'],
         en:['Jan 10','The first UN General Assembly','Delegates gathered at Central Hall in Westminster, London.'],
         source:'https://www.un.org/en/pdfs/UN%20Journal%20GA%20no.1.pdf'},
        {zh:['2月14日','电子计算机 ENIAC 亮相','宾夕法尼亚大学向公众展示了这台能执行多种计算任务的机器。'],
         en:['Feb 14','ENIAC makes its debut','The University of Pennsylvania unveiled its general-purpose electronic computer.'],
         source:'https://almanac.upenn.edu/articles/75th-anniversary-of-the-electronic-numerical-integrator-and-computer-eniac'}
    ],
    1947:[
        {zh:['10月31日','联合国日定下来了','联合国大会决定把每年 10 月 24 日定为联合国日。'],
         en:['Oct 31','A day for the UN','The General Assembly designated October 24 as United Nations Day.'],
         source:'https://cdn.un.org/unyearbook/yun/pdf/1947-48/1947-48_225.pdf'}
    ],
    1948:[
        {zh:['12月10日','《世界人权宣言》通过','在巴黎举行的联合国大会表决通过了这份宣言。'],
         en:['Dec 10','A declaration of human rights','The UN General Assembly adopted the Universal Declaration of Human Rights in Paris.'],
         source:'https://www.un.org/en/about-us/udhr/history-of-the-declaration'}
    ],
    1989:[
        {zh:['3月','万维网的第一份提案','蒂姆·伯纳斯-李想让世界各地的科学家更方便地分享资料。'],
         en:['Mar','The first proposal for the Web','Tim Berners-Lee wanted scientists around the world to share information more easily.'],
         source:'https://home.cern/science/computing/the-birth-of-the-web/short-history-web/'}
    ]
}

const events={...china}
for(const [year,items] of Object.entries(international))
    events[year]=[...(events[year]??[]),...items.map(e=>({...e,world:true}))]

// Keep the original accounts intact. A changed source must be reconciled before
// an older revision can be applied, even if its title has stayed the same.
export const original={events,periods}
export function compileHistory(edits){
    const result=structuredClone(original)
    for(const {group,before,after} of edits){
        const rows=group==='periods'?result.periods:result.events[group]
        const row=rows?.find(e=>isDeepStrictEqual(e,before))
        if(!row)throw Error('年表原文已变，请核对 history-edits.json 中的「'+before.zh[1]+'」')
        row.zh=after.zh
        row.en=after.en
        row.source=after.source
    }
    return result
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
    const data=compileHistory(JSON.parse(readFileSync(new URL('./history-edits.json',import.meta.url),'utf8')))
    writeFileSync('web/assets/encyclopedia/years.json',JSON.stringify(data)+'\n')
}
