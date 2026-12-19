// Rebuild with node scripts/earth-history.mjs <NASA catalogue> <Nobel prize.json>.
// Store facts only. Eclipse dates follow NASA's Julian/Gregorian calendar and astronomical years.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const sources={
    eclipses:'https://eclipse.gsfc.nasa.gov/5MCSE/5MCSEcatalog.txt',
    physics:'https://api.nobelprize.org/v1/prize.json'
}
const eclipses={},physics={}
const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
const lines=readFileSync(process.argv[2],'latin1').trimEnd().split(/\r?\n/).slice(10)
assert.equal(lines.length,11898)
for(const line of lines){
    const [,,year,month,day,,,,,kind,,magnitude,latitude,,,,,duration]=line.trim().split(/\s+/)
    const mm=months.indexOf(month)+1
    assert.ok(mm&&'ATHP'.includes(kind[0]))
    // Duration at greatest eclipse in seconds, or the negated magnitude for partial/non-central events.
    const seconds=duration?.match(/^(\d+)m(\d+)s$/)
    const value=seconds?Number(seconds[1])*60+Number(seconds[2]):-Number(magnitude)
    const lat=parseFloat(latitude)*(latitude.endsWith('S')?-1:1)
    assert.ok(Number.isFinite(lat)&&Number.isFinite(value))
    ;(eclipses[Number(year)]??=[]).push([mm*100+Number(day),kind[0],value,lat])
}
assert.equal(Object.keys(eclipses).length,5000)
for(const {category,year,laureates} of JSON.parse(readFileSync(process.argv[3])).prizes){
    if(category==='physics'&&laureates&&year<=2025)
        physics[year]=laureates.map(person=>person.firstname+' '+person.surname)
}
assert.equal(Object.keys(physics).length,119)
const han='https://zh.wikisource.org/wiki/後漢書/卷1上'
// Each custom event has a date label in both languages, including the original lunar month where applicable.
const events={
    25:[
        {zh:['建武元年','刘秀定都洛阳','刘秀进入洛阳南宫，把新都定在了这里。'],
         en:['Jianwu 1','A capital at Luoyang','Liu Xiu entered the Southern Palace and made Luoyang his capital.'],source:han}
    ],
    26:[
        {zh:['正月','洛阳建高庙','东汉朝廷在洛阳建起高庙，迎来从长安送回的十一位汉帝的神主。'],
         en:['Lunar month 1','A temple in Luoyang','Tablets for eleven Han emperors were brought from Chang’an to the new temple.'],source:han},
        {zh:['三月','光武帝下诏议刑','听说冤案频发，刘秀召集大臣商议怎样减轻刑罚。'],
         en:['Lunar month 3','Sentences under review','Concerned about wrongful convictions, Emperor Guangwu asked officials to review harsh penalties.'],source:han},
        {zh:['六月','册立皇后和太子','郭氏被立为皇后，儿子刘彊被立为太子。'],
         en:['Lunar month 6','An empress and an heir','Lady Guo became empress and her son Liu Qiang was named crown prince.'],source:han}
    ],
    27:[
        {zh:['建武三年','赤眉军在宜阳投降','刘秀下令让县里的厨房给降众开饭。'],
         en:['Jianwu 3','The Red Eyebrows surrender','After the surrender at Yiyang, Liu Xiu ordered local kitchens to feed the rebels.'],
         source:'https://zh.wikisource.org/wiki/歷代通鑑纂要/卷16'}
    ],
    1166:[
        {zh:['三月','南宋放榜','萧国梁等四百九十三人登上了这一科的进士榜。'],
         en:['Lunar month 3','Exam results in Song China','Xiao Guoliang was among 493 candidates awarded degrees by the court.'],
         source:'https://zh.wikisource.org/wiki/宋史/卷033'}
    ],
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
         source:'https://almanac.upenn.edu/articles/75th-anniversary-of-the-electronic-numerical-integrator-and-computer-eniac'},
        {zh:['12月11日','为战后的孩子设立基金','联合国大会决定成立儿童基金会，救助饱受战火之苦的儿童。'],
         en:['Dec 11','A fund for children','The General Assembly established UNICEF to help children affected by war.'],
         source:'https://www.unicef.org/executiveboard/media/21016/file/1946-A-RES-57-I-Establishment-of-UNICEF-EN-ODS.pdf'}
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
writeFileSync('web/assets/encyclopedia/years.json',JSON.stringify({sources,events,physics,eclipses})+'\n')
