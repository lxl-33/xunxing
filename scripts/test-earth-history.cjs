const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {desktop,connect}=require('./xunxing-gpt.cjs')
const {lightJourney}=require('../web/assets/js/details.js')
const {annualEvents,eraStories,yearLabel}=require('../web/assets/js/earth-history.js')
const data=require('../web/assets/encyclopedia/years.json')
const date=+new Date(2026,0,31)
for(const [distance,year,label] of [[80,1946,'1946 年'],[2000,26,'公元 26 年'],[2026,0,'公元前 1 年'],[2027,-1,'公元前 2 年']]){
    const d=lightJourney(date,distance*12,[]).departure
    assert.equal(d.getFullYear(),year)
    assert.equal(yearLabel(year,true),label)
}
const bce=lightJourney(date,2026*12+1,[]).departure
assert.equal(bce.getFullYear(),-1)
assert.equal(bce.getMonth(),11)
assert.equal(yearLabel(-1,false),'2 BCE')
for(const e of [...Object.values(data.events).flat(),...data.periods]){
    assert.equal(new URL(e.source).protocol,'https:')
    for(const lang of ['zh','en']){
        assert.equal(e[lang].length,3)
        assert.ok(e[lang].every(part=>part.trim().length))
        assert.equal(/\p{Script=Han}/u.test(e[lang].join('')),lang==='zh')
    }
    if('from' in e)assert.ok(e.from<=e.to)
}
assert.ok(!('eclipses' in data))
assert.doesNotMatch(JSON.stringify(data),/日[全偏环]?食|solar eclipse/i)
// Keep the Qin burial complex distinct from its modern discovery.
assert.equal(eraStories(data,-214,true)[0][1],'秦始皇陵兵马俑')
assert.match(eraStories(data,-214,false)[0][1],/Terracotta Army/)
assert.ok(annualEvents(data,1974,true).some(row=>row[1].includes('兵马俑')))
// Western Han dates use astronomical numbering (123 BCE is year -122).
const champion=annualEvents(data,-122,true)
assert.ok(champion.some(([,title,lead])=>title==='霍去病封冠军侯'&&lead.includes('八百轻骑')))
for(const year of [-123,-121])assert.ok(!annualEvents(data,year,true).some(row=>row[1].includes('冠军侯')))
assert.match(annualEvents(data,-118,true)[0][1],/封狼居胥/)
assert.match(annualEvents(data,-32,true)[0][1],/昭君出塞/)
for(const [year,title] of [[-204,'萧何'],[-191,'萧规曹随'],[-134,'张骞'],[-119,'霍去病'],[-92,'司马迁'],[-88,'苏武'],[-63,'汉宣帝']])
    assert.ok(eraStories(data,year,true).some(row=>row[1].includes(title)),String(year))
for(let year=-205;year<=8;year++){
    const stories=eraStories(data,year,true)
    assert.ok(stories.length)
    assert.doesNotMatch(JSON.stringify(stories),/长安城里的两座市场|陶屋里也有灶台/)
}
// A building may be part of the setting, but construction catalogues are not stories.
const titles=[...Object.values(data.events).flat(),...data.periods].map(e=>e.zh[1]).join(' ')
assert.doesNotMatch(titles,/大雁塔始建|紫禁城建成|金字塔|修堤挡潮|王陵|龙门石窟|神建庙|泥砖房|几千人接力抄书|三峡|长城上的人|开通济渠|营造法式|云冈崖壁|西湖边的新都城|长城站建成/)
for(const [year,title] of [[-226,'荆轲'],[208,'赤壁'],[353,'兰亭'],[383,'淝水'],[960,'陈桥'],[1429,'贞德'],[1781,'赫歇尔'],[1930,'甘地']]){
    assert.ok(annualEvents(data,year,true).some(row=>row[1].includes(title)),String(year))
    for(const y of [year-1,year+1])assert.ok(!annualEvents(data,y,true).some(row=>row[1].includes(title)),String(y))
}
const war=annualEvents(data,1858,true)
assert.deepEqual(war.map(row=>row[0]),['5月20日','6月26日','7月1日'])
assert.match(war[0][1],/第二次鸦片战争/)
assert.match(war[1][1],/天津条约/)
assert.match(war[2][1],/自然选择/)
const all=Object.values(data.events).flat()
assert.ok(all.filter(e=>e.world).length>=all.length*.4,'Keep a substantial world history selection')
assert.deepEqual(annualEvents(data,2005,true).map(e=>e[1]),['「惠更斯」号落在土卫六','《京都议定书》生效'])
assert.doesNotMatch(JSON.stringify(data),/农业税条例即将废止|鱼藻宫看竞渡|增设水师总兵/)
assert.ok(data.events[2015].some(e=>e.zh[0]==='10月5日'&&e.zh[1].includes('屠呦呦')))
assert.ok(data.events[2018].some(e=>e.zh[0]==='7月6日'&&e.zh[1].includes('贸易')))
assert.equal(data.events[825],undefined)
assert.deepEqual(eraStories(data,825,true).map(row=>row[1]),['白居易与元稹隔空唱和','花拉子米怎样分遗产'])
assert.equal(annualEvents(data,-217,true)[0][0],'前218年')
assert.equal(annualEvents(data,-217,false)[0][0],'218 BCE')
assert.match(eraStories(data,1775,true)[0][1],/纱锭/)
for(const [year,story,work] of [[410,'木兰','木兰诗'],[1530,'空城计','三国演义'],[-600,'奥德修斯','奥德赛']]){
    const row=eraStories(data,year,true).find(r=>r[1].includes(story))
    assert.ok(row?.[2].includes(work),story)
}
assert.deepEqual(eraStories({events:{},periods:[
    {from:1,to:2,zh:['短时段']},{from:1,to:3,zh:['较长时段']},
    {from:0,to:4,world:true,zh:['其他地区']},{from:3,to:3,world:true,zh:['未发生']}
]},2,true),[['短时段'],['其他地区']])
for(const [year,title] of [
    [200,'官渡'],[617,'太原起兵'],[628,'赎回饥民'],[744,'李白和杜甫'],[960,'陈桥兵变'],
    [1054,'客星'],[1140,'郾城'],[1279,'崖山'],[1351,'红巾军'],[1449,'土木堡'],
    [1556,'华县大地震'],[1644,'清军入关'],[1689,'尼布楚'],[1791,'红楼梦'],[1839,'虎门销烟'],
    [1840,'第一次鸦片战争'],[1842,'南京条约'],[1856,'第二次鸦片战争'],[1859,'物种起源'],
    [1860,'北京条约'],[1894,'甲午战争'],[1898,'戊戌变法'],[1911,'武昌起义']
]){
    assert.ok(annualEvents(data,year,true).some(row=>row[1].includes(title)),String(year))
}
assert.equal(annualEvents(data,1946,true)[0][1],'联合国大会首次开会')
assert.match(annualEvents(data,26,true)[0][2],/被卖的子女/)
assert.deepEqual(annualEvents(data,1026,true),[])
assert.match(eraStories(data,1026,true)[0][1],/司马光砸缸/)
assert.match(annualEvents(data,1579,true)[0][1],/乌得勒支/)
for(const zh of [true,false]){
    const visible=new Set()
    for(let year=-17999;year<=2025;year++){
        const rows=annualEvents(data,year,zh),context=eraStories(data,year,zh)
        assert.ok(rows.length<=5&&context.length<=2,year)
        assert.ok(rows.length||context.length,year)
        if(rows.length<3)for(const row of context)visible.add(row)
        if(data.events[year]){
            assert.equal(rows.length,data.events[year].length,'Hidden event in '+year)
            assert.equal(new Set(rows.map(row=>row[1])).size,rows.length,'Repeated title in '+year)
        }
    }
    for(const story of data.periods)
        assert.ok(visible.has(story[zh?'zh':'en']),'Hidden background: '+story.zh[1])
    assert.deepEqual(annualEvents(data,580,zh),[])
    assert.deepEqual(eraStories(data,3000,zh),[])
    assert.deepEqual(annualEvents(data,3000,zh),[])
}
console.log('Chinese and world history, period boundaries, BCE and annual records passed')

async function test(){
    const {page,close}=await desktop(true)
    try{
        const errors=[]
        page.on('pageerror',e=>errors.push(String(e)))
        page.setDefaultTimeout(7000)
        await page.setViewportSize({width:390,height:844})
        const config=readFileSync('web/assets/xunxing.config.toml','utf8')
        let fixture=config
        await page.route('**/xunxing.config.toml',r=>r.fulfill({body:fixture}))
        const sheet=page.locator('#object-details')
        for(const zh of [true,false]){
            fixture=config.replace('language = "auto"',zh?'language = "zh"':'language = "en"')
            await page.reload()
            const run=await connect(page)
            await run('sky_city',{city:'成都'})
            await run('sky_speed',{rate:0})
            await run('sky_time',{localTime:'2026-12-19T22:00'})
            for(const [id,match,file] of [
                ['HIP 91971',zh?/第二次鸦片战争/:/Second Opium War/,'168'],
                ['HIP 102333',zh?/西南联大在昆明告别/:/farewell in Kunming/,'80'],
                ['HIP 77645',zh?/被卖的孩子/:/A way home/,'2000']
            ]){
                await run('sky_details',{id})
                await sheet.locator('.earth-link').click()
                await sheet.locator('.earth-event').first().waitFor()
                assert.match(await sheet.locator('.story-panel').innerText(),match)
                if(file==='168'){
                    assert.match(await sheet.locator('.story-panel').innerText(),/1858/)
                    assert.equal(await sheet.locator('.earth-event').count(),3)
                    assert.deepEqual(await sheet.locator('.earth-event cite').allTextContents(),data.events[1858].map(e=>e.source))
                    assert.match(await sheet.locator('.earth-event').nth(2).innerText(),zh?/自然选择/:/natural selection/)
                }
                if(file==='80')assert.match(await sheet.locator('.story-panel').innerText(),/ENIAC/)
                assert.equal(await sheet.locator('.earth-event .reference').count(),await sheet.locator('.earth-event').count())
                if(file==='2000')assert.equal(await sheet.locator('.era-label').innerText(),zh?'时代背景':'Historical context')
                assert.ok(await sheet.locator('.reading').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
                await page.screenshot({path:'build/year-'+file+(zh?'-zh':'-en')+'.png'})
            }
            await run('sky_time',{localTime:'1878-12-19T22:00'})
            const hanPanel=sheet.locator('.story-panel')
            await hanPanel.getByText(zh?'霍去病封冠军侯':'Huo Qubing becomes Marquis of Guanjun').waitFor()
            assert.match(await hanPanel.innerText(),zh?/公元前 123 年/:/123 BCE/)
            assert.ok(await sheet.locator('.reading').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
            await page.screenshot({path:'build/history-han-'+(zh?'zh':'en')+'.png'})
            await run('sky_time',{localTime:'2027-12-19T22:00'})
            await sheet.locator('.story-panel').getByText(zh?'赤眉军在宜阳投降':'The Red Eyebrows surrender').waitFor()
            await run('sky_time',{localTime:'2028-12-19T22:00'})
            await sheet.locator('.story-panel h3').filter({hasText:/28/}).waitFor()
            assert.equal(await sheet.locator('.earth-event:has(~.era-label)').count(),0)
            assert.equal(await sheet.locator('.era-label ~ .earth-event').count(),2)
            await run('sky_time',{localTime:'2026-12-19T22:00'})
            for(const [id,file] of [['HIP 13268','1026'],['HIP 38957','826']]){
                await run('sky_details',{id})
                await sheet.locator('.earth-link').click()
                await sheet.locator('.era-label').waitFor()
                const panel=sheet.locator('.story-panel')
                assert.match(await panel.innerText(),new RegExp(file))
                assert.equal(await panel.locator('.earth-event:has(~.era-label)').count(),file==='1026'?0:1)
                if(file==='1026')assert.match(await panel.innerText(),zh?/司马光砸缸/:/Sima Guang/)
                assert.ok(await sheet.locator('.reading').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
                await page.screenshot({path:'build/history-'+file+(zh?'-zh':'-en')+'.png'})
            }
            await run('sky_time',{localTime:'2025-12-19T22:00'})
            await sheet.locator('.story-panel h3').filter({hasText:/825/}).waitFor()
            await sheet.locator('.story-panel').getByText(zh?'花拉子米怎样分遗产':'Al-Khwarizmi divides an inheritance').waitFor()
            await page.screenshot({path:'build/history-825'+(zh?'-zh':'-en')+'.png'})
            await run('sky_time',{localTime:'1817-12-19T22:00'})
            await sheet.locator('.story-panel').getByText(zh?'李渊太原起兵':'Li Yuan rises at Taiyuan').waitFor()
            await run('sky_time',{localTime:'2026-12-19T22:00'})
            await run('sky_details',{id:'HIP 91971'})
            await sheet.locator('.earth-link').click()
            await run('sky_time',{localTime:'1949-12-19T22:00'})
            await sheet.locator('.story-panel').getByText(zh?'赫歇尔发现天王星':'Herschel spots Uranus').waitFor()
            assert.match(await sheet.locator('.story-panel').innerText(),/1781/)
            assert.ok(await sheet.locator('.reading').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
            await page.screenshot({path:'build/history-1781-'+(zh?'zh':'en')+'.png'})
            await run('sky_time',{localTime:'2026-12-19T22:00'})
            await run('sky_details',{id:'HIP 32349'})
            await sheet.locator('.earth-link').click()
            await sheet.locator('.story-panel').getByText(zh?'「洞察号」飞向火星':'InSight sets off for Mars').waitFor()
            assert.equal(await sheet.locator('.era-label ~ .earth-event').count(),2)
            assert.match(await sheet.locator('.story-panel').innerText(),zh?/太空军/:/Space Force/)
            await page.screenshot({path:'build/history-sirius-'+(zh?'zh':'en')+'.png'})
            await run('sky_time',{localTime:'2014-01-19T22:00'})
            await sheet.locator('.story-panel').getByText(zh?'「惠更斯」号落在土卫六':'Huygens lands on Titan').waitFor()
            assert.doesNotMatch(await sheet.locator('.story-panel').innerText(),/农业税|agricultural tax/i)
            await page.screenshot({path:'build/history-2005-'+(zh?'zh':'en')+'.png'})
            await run('sky_details',{id:'HIP 27989'})
            await sheet.locator('.star-data dd').first().waitFor({state:'attached'})
            assert.ok(await sheet.locator('.earth-link').isHidden())
        }
        fixture=config.replace('showLightTravel = true','showLightTravel = false')
        await page.reload()
        const run=await connect(page)
        await run('sky_city',{city:'成都'})
        for(const id of ['HIP 77645','HIP 32349']){
            await run('sky_details',{id})
            await sheet.locator('.star-data dd').first().waitFor({state:'attached'})
            assert.ok(await sheet.locator('.earth-link').isHidden())
            assert.equal(await sheet.locator('[data-chapter="earth"]').count(),0)
            if(id==='HIP 77645')assert.match(await sheet.innerText(),/距离约 2000 光年/)
        }
        assert.deepEqual(errors,[])
        console.log('80.2, 168 and 2000 ly, dynamic sky date, both languages, unknown distance and opt-out passed')
    }finally{await close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
