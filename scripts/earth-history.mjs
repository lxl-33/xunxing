// Run from the repository root. Only explicit editorial selections enter the packaged timeline.
import {readFileSync,writeFileSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {pathToFileURL} from 'node:url'
import {events as china,periods as chinesePeriods} from './china-history.mjs'
import {events as world,periods as globalPeriods} from './world-history.mjs'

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

// Records in the source annals remain available for research, including
// years without a suitable event. Never fill gaps with a routine decree.
const selected=[
    [-769,'周王室东迁'],
    [-631,'晋文公退避三舍'],
    [-226,'荆轲刺秦王'],
    [-201,'垓下之围'],
    [-122,'霍去病封冠军侯'],
    [-120,'霍去病两征河西'],
    [-118,'霍去病封狼居胥'],
    [-116,'霍去病陪葬茂陵'],
    [-80,'苏武归汉'],
    [-32,'昭君出塞'],
    [23,'刘秀决战昆阳'],
    [26,'被卖的孩子可以回家了'],
    [27,'赤眉军在宜阳投降'],
    [73,'班超出使鄯善'],
    [105,'蔡伦献纸'],
    [132,'张衡制成候风地动仪'],
    [200,'官渡之战'],
    [208,'赤壁之战'],
    [227,'诸葛亮上《出师表》'],
    [263,'邓艾偷渡阴平'],
    [280,'王濬楼船下益州'],
    [317,'晋室渡江'],
    [353,'王羲之写《兰亭集序》'],
    [383,'淝水之战'],
    [405,'陶渊明辞官归田'],
    [494,'北魏迁都洛阳'],
    [581,'杨坚建立隋朝'],
    [589,'隋统一南北'],
    [617,'李渊太原起兵'],
    [628,'赎回饥民的孩子'],
    [641,'文成公主入藏'],
    [643,'魏征去世'],
    [645,'玄奘带经书回到长安'],
    [744,'李白和杜甫相遇'],
    [754,'鉴真抵达奈良'],
    [755,'安禄山起兵'],
    [756,'杜甫写《月夜》'],
    [757,'长安城里的《春望》'],
    [806,'白居易写《长恨歌》'],
    [815,'元稹听说白居易被贬'],
    [816,'浔阳江头的琵琶声'],
    [826,'白居易和刘禹锡在扬州初逢'],
    [828,'刘禹锡再游玄都观'],
    [868,'王玠为父母印经'],
    [907,'唐朝落幕'],
    [960,'陈桥兵变'],
    [1046,'范仲淹写《岳阳楼记》'],
    [1054,'宋人看见一颗「客星」'],
    [1082,'苏轼两游赤壁'],
    [1127,'靖康之变'],
    [1140,'郾城之战'],
    [1162,'辛弃疾闯营擒叛将'],
    [1206,'成吉思汗得名'],
    [1210,'陆游绝笔《示儿》'],
    [1271,'忽必烈定国号'],
    [1279,'崖山海战'],
    [1279,'文天祥过零丁洋'],
    [1303,'太原平阳大地震'],
    [1351,'红巾军起义'],
    [1368,'朱元璋建立明朝'],
    [1405,'郑和船队首航'],
    [1407,'《永乐大典》编成'],
    [1449,'土木堡之变'],
    [1449,'于谦力主留守北京'],
    [1556,'华县大地震'],
    [1567,'隆庆开海'],
    [1578,'《本草纲目》初稿完成'],
    [1602,'《坤舆万国全图》在北京刊印'],
    [1607,'《几何原本》有了中译本'],
    [1613,'徐霞客启程游天台山'],
    [1637,'《天工开物》刊行'],
    [1644,'清军入关'],
    [1662,'郑成功收复台湾'],
    [1689,'签订《尼布楚条约》'],
    [1716,'《康熙字典》编成'],
    [1791,'《红楼梦》印出一百二十回'],
    [1839,'虎门销烟开始'],
    [1840,'第一次鸦片战争爆发'],
    [1842,'《南京条约》签订'],
    [1843,'上海开埠'],
    [1851,'金田起义'],
    [1855,'黄河在铜瓦厢改道'],
    [1856,'第二次鸦片战争爆发'],
    [1858,'第二次鸦片战争打到大沽口'],
    [1858,'中英签订《天津条约》'],
    [1860,'《北京条约》签订'],
    [1872,'首批留美幼童出发'],
    [1882,'上海街头亮起电灯'],
    [1894,'甲午战争爆发'],
    [1895,'《马关条约》签订'],
    [1898,'戊戌变法开始'],
    [1898,'谭嗣同不肯走'],
    [1899,'王懿荣辨认甲骨文字'],
    [1900,'八国联军攻入北京'],
    [1905,'清廷宣布废除科举'],
    [1910,'伍连德赶赴哈尔滨'],
    [1911,'辛亥革命 · 武昌起义'],
    [1912,'清帝退位'],
    [1918,'《狂人日记》问世'],
    [1919,'五四运动'],
    [1925,'朱自清写《背影》'],
    [1931,'九一八事变'],
    [1934,'长征开始'],
    [1934,'半条被子'],
    [1937,'卢沟桥事变'],
    [1938,'三所大学共用一个校名'],
    [1945,'南京受降'],
    [1946,'西南联大在昆明告别'],
    [1949,'开国大典'],
    [1950,'婚姻法施行'],
    [1955,'万隆会议'],
    [1955,'钱学森的求助信'],
    [1960,'从北坡登上珠峰'],
    [1970,'东方红一号升空'],
    [1971,'屠呦呦重读葛洪的药方'],
    [1972,'尼克松访华'],
    [1973,'杂交水稻育种取得突破'],
    [1974,'秦始皇陵兵马俑重见天日'],
    [1976,'唐山大地震'],
    [1977,'恢复高考'],
    [1994,'一条专线连上互联网'],
    [1997,'香港回归'],
    [1998,'多条大河迎来洪水'],
    [2003,'杨利伟飞向太空'],
    [2007,'嫦娥一号升空'],
    [2008,'汶川大地震'],
    [2016,'墨子号升空'],
    [2019,'月球背面传回近照'],
    [2020,'月壤抵达内蒙古'],
    [2021,'天问一号在火星着陆'],
    [2024,'月背样品第一次回到地球'],
]
const events={}
for(const [year,title] of selected){
    const row=china[year]?.find(e=>e.zh[1]===title)
    if(!row)throw Error('Missing selection: '+year+' '+title)
    ;(events[year]??=[]).push(row)
}
for(const [year,items] of Object.entries(international))
    events[year]=[...(events[year]??[]),...items.map(e=>({...e,world:true}))]
for(const [year,items] of Object.entries(world))
    events[year]=[...(events[year]??[]),...items]

// Compare only known Gregorian dates. Keep historical calendar labels intact.
function order(row){
    const m=/^(\d+)月(?:(\d+)日)?$/.exec(row.zh[0])
    return m?Number(m[1])*100+Number(m[2]||0):1300
}
for(const items of Object.values(events))items.sort((a,b)=>order(a)-order(b))

const periods=[...chinesePeriods,...globalPeriods]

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
