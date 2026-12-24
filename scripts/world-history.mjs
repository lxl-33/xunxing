// Dated milestones and sustained changes are separate collections. Years use
// astronomical numbering. Imprecise dates stay imprecise in both languages.
export const events={},periods=[]
function add(year,md,title,lead,headline,summary,source){
    const m=Math.floor(md/100),d=md%100
    const zh=m?m+'月'+(d?d+'日':''):year+'年'
    const en=m?'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[m-1]+(d?' '+d:''):String(year)
    ;(events[year]??=[]).push({zh:[zh,title,lead],en:[en,headline,summary],source,world:true})
}
function era(from,to,zh,en,source){
    periods.push({from,to,zh,en,source,world:true})
}
const met='https://www.metmuseum.org/'
const whc=id=>'https://whc.unesco.org/en/list/'+id+'/'
const nasa='https://science.nasa.gov/mission/'
const planets='https://science.nasa.gov/earth/earth-observatory/planetary-motion/'
const rights='https://www.un.org/en/node/26804'
const wire='https://guides.loc.gov/telecommunications-industry/history'
const darwin='https://www.darwinproject.ac.uk/letters/darwins-life-letters/darwin-letters-1858-1859-origin'
const ww1='https://www.theworldwar.org/learn/about-wwi/key-dates'
const ww2='https://encyclopedia.ushmm.org/content/en/article/world-war-ii-key-dates'
const who='https://www.who.int/campaigns/75-years-of-improving-public-health/milestones'
const orbit='https://www.un.org/en/observances/human-spaceflight-day'
const voyager=nasa+'voyager/voyager-2/'
const shuttle='https://www.nasa.gov/history/space-shuttle-history-resources/'
const station='https://www.nasa.gov/international-space-station/space-station-facts-and-figures/'
const genome='https://www.genome.gov/human-genome-project'
const web='https://home.cern/science/computing/the-birth-of-the-web'
const climate='https://unfccc.int/process/the-convention/history-of-the-convention'
const esa='https://www.esa.int/articles/about-us/who-we-are/history/key-dates-1960-2026'
const ligo='https://www.ligo.caltech.edu/news/ligo20160211'
const paris='https://unfccc.int/process-and-meetings/the-paris-agreement'
const webb=nasa+'webb/webb-mission-timeline/'
const hubble=nasa+'hubble/overview/hubble-timeline/hubble-science-timeline-full-text/'
const trade=met+'essays/the-manila-galleon-trade-1565-1815'
const anti='https://guides.loc.gov/finding-antislavery-ancestors/timeline'
const independent='https://www.un.org/en/chronicle/article/independence-long-term-stability-united-nations-efforts-africa'
const crossings='https://www.unhcr.org/5683d0b56.html'



const vaccines='https://www.who.int/news-room/spotlight/history-of-vaccination/a-brief-history-of-vaccination'

add(1215,600,'英王接受《大宪章》','英格兰贵族迫使约翰王接受条款，国王行使权力也要受法律约束。','Magna Carta','English barons forced King John to accept legal limits on royal power.','https://www.parliament.uk/magnacarta/')
add(1492,1000,'船队抵达加勒比海','哥伦布率船队横渡大西洋，登上了原住民世代生活的岛屿。','A fleet reaches the Caribbean','Columbus crossed the Atlantic and landed on islands inhabited for generations.','https://www.loc.gov/exhibits/1492/america.html')
add(1543,0,'地球也绕着太阳转','哥白尼的《天体运行论》出版，把地球放进了绕太阳运行的行星之列。','Earth joins the planets','Copernicus published his account of Earth and the other planets orbiting the Sun.',planets)
add(1609,0,'月亮上也有山谷','伽利略把望远镜对准月球，从明暗交界处的阴影看出了高低起伏。','Mountains on the Moon','Through his telescope Galileo saw shadows that revealed an uneven lunar surface.',planets)
add(1610,100,'木星旁的光点换了位置','伽利略逐夜记录木星旁的亮点，发现有四颗卫星绕着木星转。','Four moons for Jupiter','Night after night Galileo tracked four points of light circling Jupiter.','https://science.nasa.gov/solar-system/galileos-observations-of-the-moon-jupiter-venus-and-the-sun/')
add(1665,0,'跳蚤占了整张纸','胡克出版《显微图谱》，把显微镜下跳蚤身上的硬刺画得清清楚楚。','A flea fills the page','Robert Hooke’s Micrographia showed readers the bristles of a flea in extraordinary detail.','https://royalsociety.org/about-us/who-we-are/history/')
add(1687,0,'落地的物体与天上的月亮','牛顿出版《自然哲学的数学原理》，用同一套引力定律解释落体和天体运动。','One law for Earth and sky','Newton’s Principia connected falling bodies and planetary orbits through universal gravitation.',planets)
add(1776,704,'北美十三个殖民地宣布独立','大陆会议通过《独立宣言》，宣布与英国分离。','A declaration of independence','The Continental Congress adopted a declaration separating thirteen colonies from Britain.',rights)
add(1789,800,'法国通过《人权宣言》','法国国民制宪会议把自由和平等写进了这份宣言。','Rights declared in France','The French National Assembly enshrined liberty and equality in a declaration of rights.',rights)
add(1796,0,'牛痘能预防天花吗？','英国医生詹纳用牛痘做接种试验，为预防天花找到了新办法。','A vaccine against smallpox','Edward Jenner tested whether cowpox could protect people from smallpox.',vaccines)
add(1844,524,'电线送信','莫尔斯在华盛顿发出一串电码，巴尔的摩的接收机把它记了下来。','A message by wire','Morse sent a coded message from Washington to a receiver in Baltimore.',wire)
add(1858,701,'达尔文和华莱士提出自然选择','达尔文和华莱士各自想到自然选择，两人的研究在伦敦同场宣读。','Two paths to natural selection','Darwin and Wallace independently reached the idea. Their work was presented together in London.',darwin)
add(1859,1100,'《物种起源》出版','达尔文借人们挑选种鸽的经验，解释自然选择如何改变物种。','On the Origin of Species','Darwin used familiar examples of selective breeding to explain natural selection.',darwin)
add(1863,101,'《解放奴隶宣言》生效','林肯宣布，仍在叛乱的南方地区被奴役的人从此自由。','The Emancipation Proclamation','Lincoln declared enslaved people free in designated areas still in rebellion.',anti)
add(1865,1200,'美国废除奴隶制','美国宪法第十三修正案获批准，禁止奴隶制，保留了刑事处罚例外。','Slavery abolished in the US','The Thirteenth Amendment abolished slavery, with an exception for punishment after conviction.',anti)
add(1876,0,'电线里传来人声','贝尔用电话把自己的声音传到了另一间屋子。','A voice on the wire','Alexander Graham Bell spoke into a telephone and was heard in another room.',wire)
add(1901,1200,'无线电信号跨过大西洋','马可尼报告说，他在纽芬兰听到了英国发来的三个短音。','A signal across the Atlantic','Marconi reported hearing three short signals in Newfoundland from a transmitter in England.','https://www.nobelprize.org/uploads/2018/06/marconi-lecture.pdf')
add(1903,1217,'飞机靠自己的动力离地','莱特兄弟在北卡罗来纳试飞，奥维尔驾驶飞机在空中飞了十二秒。','Twelve seconds in the air','Orville Wright piloted the brothers’ powered aircraft for twelve seconds in North Carolina.','https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/wright-brothers-aircraft/')
add(1914,728,'第一次世界大战爆发','奥匈帝国向塞尔维亚宣战，几周之内欧洲多国卷入战争。','World War I begins','Austria-Hungary declared war on Serbia. Within weeks much of Europe was at war.',ww1)
add(1916,701,'索姆河战役打响','英法军队向德军阵地发起进攻，战斗持续到十一月。','The Battle of the Somme','British and French troops attacked German positions. The fighting lasted into November.',ww1)
add(1918,0,'流感大流行','一种甲型流感病毒在全球传播，许多年轻人也病得很重。','A flu pandemic','An influenza A virus spread around the world, hitting young adults unusually hard.','https://archive.cdc.gov/www_cdc_gov/flu/pandemic-resources/1918-pandemic-h1n1.html')
add(1918,1111,'西线停火','停战协定生效，第一次世界大战西线的炮声在上午十一时停了下来。','The guns fall silent','The armistice took effect on the Western Front at eleven in the morning.',ww1)
add(1924,0,'仙女座大星云在银河系之外','哈勃用一颗亮度周期变化的恒星估算距离，发现仙女座大星云本身就是一座星系。','A galaxy beyond our own','A pulsating star helped Edwin Hubble show that Andromeda lay far beyond the Milky Way.','https://science.nasa.gov/missions/hubble/anniversary-of-edwin-hubbles-great-discovery/')
add(1928,0,'霉菌旁的一圈空白','弗莱明发现，培养皿里长出霉菌的地方，周围的细菌消失了。','A clear ring around a mould','Alexander Fleming noticed that bacteria failed to grow around a mould in a culture dish.','https://www.nobelprize.org/uploads/2020/01/Studentworksheet_SustainableDevelopment_SavingLives.pdf')
add(1929,0,'越远的星系，退得越快','哈勃把星系的距离和退行速度画在一起，给宇宙膨胀提供了观测证据。','An expanding universe','Hubble plotted galaxy distances against recession speeds, revealing a pattern of expansion.','https://science.nasa.gov/missions/hubble/hubble-completes-eight-year-effort-to-measure-expanding-universe/')
add(1939,901,'德国入侵波兰','德国军队越过波兰边境，两天后英法对德国宣战。','Germany invades Poland','Britain and France declared war on Germany two days after the invasion.',ww2)
add(1941,1207,'珍珠港遭袭','日军袭击夏威夷的珍珠港，美国次日对日宣战。','Pearl Harbor attacked','Japan attacked Pearl Harbor in Hawaii. The United States declared war on Japan the next day.',ww2)
add(1944,606,'诺曼底登陆','盟军越过英吉利海峡，在法国北部海滩开辟了新的战线。','D-Day','Allied forces crossed the English Channel and landed on the beaches of Normandy.',ww2)
add(1945,902,'第二次世界大战结束','日本代表在东京湾的「密苏里」号上签署投降书。','World War II ends','Japanese representatives signed the surrender aboard USS Missouri in Tokyo Bay.',ww2)
add(1948,407,'世界卫生组织成立','组织法正式生效，后来每年的这一天成为世界卫生日。','The World Health Organization begins','Its constitution took effect on a date now observed as World Health Day.',who)
add(1949,500,'柏林封锁解除','持续近一年的封锁结束，西柏林重新有了通往外界的陆路。','The Berlin blockade ends','Land routes to West Berlin reopened after nearly a year of blockade.','https://history.state.gov/milestones/1945-1952/berlin-airlift')
add(1956,700,'苏伊士运河危机','埃及宣布将运河公司收归国有，几个月后战火烧到运河沿岸。','The Suez Crisis','Egypt nationalized the canal company. Fighting reached the waterway a few months later.','https://history.state.gov/milestones/1953-1960/suez')
add(1957,1004,'人造卫星第一次绕地球飞行','苏联发射第一颗人造地球卫星，地面用无线电能听见它的信号。','The first artificial satellite','Sputnik 1 entered orbit, sending radio pulses back to Earth.',orbit)
add(1958,0,'地球外面有辐射带','「探险者一号」带回的数据帮助科学家发现了环绕地球的范艾伦辐射带。','Radiation belts around Earth','Data from Explorer 1 helped scientists discover the Van Allen radiation belts.',nasa+'explorer-1/about/')
add(1960,1200,'联合国通过非殖民化宣言','联合国大会要求结束殖民统治，确认各民族有权决定自己的前途。','A declaration on decolonization','The UN General Assembly called for an end to colonial rule and affirmed self-determination.',independent)
add(1961,412,'人第一次飞出地球','加加林乘「东方一号」绕地球一圈，成为首位进入太空的人。','The first human in space','Yuri Gagarin circled Earth aboard Vostok 1.',orbit)
add(1963,616,'第一位飞入太空的女性','捷列什科娃乘「东方六号」升空，进入绕地球飞行的轨道。','The first woman in space','Valentina Tereshkova entered Earth orbit aboard Vostok 6.',orbit)
add(1967,0,'追踪天花的最后藏身处','世界卫生组织加强全球灭天花行动，寻找病例，给可能接触病毒的人接种疫苗。','Closing in on smallpox','WHO stepped up the search for cases and vaccination of people at risk.',vaccines)
add(1969,700,'月面留下人类的脚印','阿姆斯特朗和奥尔德林走下登月舱，在静海采集岩石和月壤。','Footprints on the Moon','Neil Armstrong and Buzz Aldrin collected rocks and soil in the Sea of Tranquility.',orbit)
add(1971,0,'一次接种预防三种病','麻疹、腮腺炎和风疹疫苗合在了一起，孩子们可以少挨两针。','Three vaccines in one','The combined MMR vaccine protected children against measles, mumps and rubella in one shot.',vaccines)
add(1975,717,'美苏飞船在太空对接','「阿波罗」与「联盟」对接后，两国航天员在舱门口握手。','A handshake in orbit','American and Soviet crews met in the hatchway after Apollo docked with Soyuz.',orbit)
add(1976,720,'火星地面传回照片','「海盗一号」在火星平原着陆，拍下了脚边的石块和沙土。','A view from the surface of Mars','Viking 1 touched down and photographed the rocky ground around its feet.',nasa+'viking/')
add(1977,800,'「旅行者二号」启程','这艘飞船离开地球，后来依次飞过木星、土星、天王星和海王星。','Voyager 2 sets out','The spacecraft would visit Jupiter, Saturn, Uranus and Neptune in turn.',voyager)
add(1980,500,'天花被消灭','世界卫生大会宣布全球消灭天花，曾经夺去无数生命的疾病停止了自然传播。','Smallpox eradicated','The World Health Assembly confirmed the end of naturally occurring smallpox.',who)
add(1981,412,'航天飞机首次升空','「哥伦比亚」号像火箭一样升空，两天后像飞机一样滑翔着陆。','The first shuttle flight','Columbia launched like a rocket and glided back to a runway two days later.',shuttle)
add(1983,0,'艾滋病的病原体浮出水面','研究人员分离出一种病毒，后来它有了一个广为人知的名字，HIV。','A virus isolated','Researchers isolated the virus later named HIV.',who)
add(1986,100,'第一次近看天王星','「旅行者二号」飞过天王星，拍到了此前不为人知的卫星和光环。','Uranus up close','Voyager 2 flew past Uranus and revealed previously unknown moons and rings.',voyager)
add(1986,300,'飞船钻进哈雷彗星的尘埃','「乔托」号穿过彗发，拍下哈雷彗星暗黑的彗核。','A close look at Halley','Giotto braved the dust around Halley’s Comet to photograph its dark nucleus.','https://blogs.esa.int/rosetta/2014/03/13/on-this-day-in-1986-giotto-flew-by-halley/')
add(1987,900,'各国联手保护臭氧层','《蒙特利尔议定书》议定逐步限制会破坏臭氧层的化学品。','Protecting the ozone layer','The Montreal Protocol set limits on chemicals that damage the ozone layer.','https://ozone.unep.org/treaties/montreal-protocol')
add(1988,0,'全球向小儿麻痹症宣战','各国在世界卫生大会上决定共同消灭脊髓灰质炎。','A push to eradicate polio','Countries agreed at the World Health Assembly to work together to eradicate polio.',who)
add(1989,800,'海王星的蓝色风暴','「旅行者二号」近距离拍到了海王星大气里的大暗斑。','A storm on Neptune','Voyager 2 photographed the Great Dark Spot swirling in Neptune’s atmosphere.',voyager)
add(1990,0,'第一台网站服务器运转起来','在欧洲核子研究中心，一台电脑同时充当了万维网服务器和开发工具。','The first web server','At CERN, Tim Berners-Lee got a browser and the first web server working.',web)
add(1990,400,'哈勃望远镜升空','「发现」号把望远镜送到地球大气层上方，从此它能在轨道上仰望深空。','Hubble reaches orbit','Discovery carried the space telescope above the blur of Earth’s atmosphere.',hubble)
add(1992,0,'气候变化有了全球公约','各国通过《联合国气候变化框架公约》，约定合作应对全球变暖。','A global climate convention','Countries adopted a framework for working together on climate change.',climate)
add(1993,430,'万维网技术向公众开放','欧洲核子研究中心把万维网软件放入公有领域，任何人都可以使用。','The Web opens up','CERN put its World Wide Web software in the public domain.',web)
add(1993,1200,'宇航员给哈勃配眼镜','航天员在轨安装矫正光学装置，原本模糊的星点变得清晰。','A clearer view for Hubble','Astronauts installed corrective optics in orbit to bring starlight into focus.',nasa+'hubble/observatory/missions-to-hubble/servicing-mission-1/')
add(1995,1200,'哈勃凝视一小片暗夜','望远镜对着一块看似空白的天区拍了十天，画面里浮现出成千上万个星系。','The Hubble Deep Field','Ten days of exposures revealed thousands of galaxies in a seemingly empty patch of sky.',hubble)
add(1997,704,'带轮子的探测器登上火星','「火星探路者」着陆。同行的「旅居者」号随后开上火星地面。','Wheels on Mars','Mars Pathfinder landed, carrying Sojourner, the first rover to explore the Martian surface.',nasa+'mars-pathfinder/')
add(1997,1200,'《京都议定书》通过','在日本京都，发达国家就削减温室气体排放的约束性目标达成协议。','The Kyoto Protocol','Negotiators in Kyoto agreed on binding emissions targets for developed countries.',climate)
add(1998,1100,'国际空间站开始在轨组装','第一个舱段「曙光」号升空，人类开始在太空里拼装一座实验室。','Building a laboratory in orbit','The launch of Zarya marked the start of International Space Station assembly.',station)
add(2000,1102,'国际空间站迎来首批长住居民','三名航天员进驻，从此空间站上一直有人生活。','A permanent crew in orbit','Three crew members moved in, beginning continuous human occupation of the station.',station)
add(2001,808,'采集太阳风的飞船出发','「创世纪号」要在太空中收集来自太阳的粒子，送回地球供人研究。','Sampling the solar wind','Genesis launched to collect particles from the Sun and bring them back to Earth.',nasa+'genesis/')
add(2002,101,'欧元纸币和硬币开始流通','十二个欧洲国家的居民从这天起可以用同一种现金买东西。','Euro cash arrives','People in twelve European countries could now pay with the same notes and coins.','https://www.ecb.europa.eu/euro/changeover/2002/html/index.en.html')
add(2003,400,'人类基因组计划完成','国际团队公布完成版的人类基因组序列，当时仍有少数难读的空白。','The Human Genome Project concludes','Researchers completed a human reference sequence, with a few difficult gaps still to fill.',genome)
add(2004,100,'两辆火星车先后着陆','「勇气号」和「机遇号」在火星两侧寻找水曾经流过的证据。','Two rovers reach Mars','Spirit and Opportunity landed on opposite sides of Mars to look for traces of past water.', 'https://science.nasa.gov/3d-resources/mars-exploration-rover-spirit-and-opportunity/')
add(2005,114,'「惠更斯」号落在土卫六','探测器撑着降落伞穿过橙色浓雾，拍下河道般的纹路和地面上的冰砾。','Huygens lands on Titan','Descending by parachute through the haze, the probe photographed channels and icy pebbles.','https://www.esa.int/Science_Exploration/Space_Science/Cassini-Huygens/Europe_reaches_new_frontier_Huygens_lands_on_Titan')
add(2005,216,'《京都议定书》生效','离京都会议过去七年多，首批有约束力的温室气体减排目标有了法律效力。','The Kyoto Protocol takes effect','More than seven years after adoption, the treaty on limiting emissions entered into force.',climate)
add(2006,800,'冥王星归入矮行星','国际天文学联合会通过新的行星定义，太阳系的行星从九颗变成八颗。','Pluto becomes a dwarf planet','A new definition left the Solar System with eight planets.','https://science.nasa.gov/dwarf-planets/pluto/facts/')
add(2008,910,'第一束质子跑完地下圆环','欧洲核子研究中心让一束质子首次绕大型强子对撞机跑完一整圈。','A first lap underground','A beam of protons made its first full circuit of CERN’s Large Hadron Collider.','https://home.cern/first-beam-in-the-lhc-accelerating-science')
add(2009,500,'两架太空望远镜同箭升空','「赫歇尔」要看冷尘埃里的新星，「普朗克」要测量早期宇宙留下的微光。','Two telescopes share a rocket','Herschel would look for stars in cold dust, Planck for the afterglow of the early universe.',esa)
add(2010,330,'地下的质子迎面相撞','大型强子对撞机首次实现七万亿电子伏的质子碰撞。','A new energy frontier','Two beams of protons collided at seven trillion electronvolts at CERN.','https://home.cern/lhc-research-programme-gets-underway/')
add(2011,721,'最后一架航天飞机返航','「亚特兰蒂斯」号着陆，美国航天飞机三十年间共飞行了一百三十五次。','The final shuttle landing','Atlantis returned to Earth, closing a thirty-year programme of 135 flights.',shuttle)
add(2012,704,'希格斯粒子露出踪迹','欧洲核子研究中心的两组实验同时报告发现一种符合预期的新粒子。','A new particle at CERN','Two experiments reported a particle consistent with the long-sought Higgs boson.','https://home.cern/cern-experiments-observe-particle-consistent-with-long-sought-higgs-boson/')
add(2013,321,'「普朗克」公布宇宙童年照','这张全天图用细微的温差，描出了宇宙诞生约三十八万年时的模样。','A map of the infant universe','Planck mapped tiny temperature differences in light from when the universe was about 380,000 years old.','https://www.esa.int/es/articles/about-us/directorates/science/planck/planck-reveals-an-almost-perfect-universe')
add(2014,1112,'人类的探测器首次落上彗星','「菲莱」脱离「罗塞塔」后落到彗星表面，又弹了起来。','A first landing on a comet','Philae separated from Rosetta, touched down on a comet and bounced.','https://www.esa.int/articles/about-us/directorates/science/rosetta/philae-s-extraordinary-comet-landing-relived')
add(2015,714,'伊朗核协议在维也纳达成','伊朗与六国及欧盟谈妥了限制核活动和解除相关制裁的安排。','Iran nuclear deal reached','The agreement linked limits on nuclear activities to sanctions relief.','https://main.un.org/securitycouncil/en/content/2231/background')
add(2015,1005,'屠呦呦获诺贝尔生理学或医学奖','屠呦呦因发现青蒿素获奖，这种药挽救了许多疟疾患者的生命。','A Nobel Prize for Tu Youyou','Her discovery of artemisinin helped save lives threatened by malaria.','https://www.nobelprize.org/uploads/2018/06/press-29.pdf')
add(2015,1212,'《巴黎协定》通过','各方同意把全球升温控制在远低于 2°C 的水平，并努力限制在 1.5°C。','The Paris Agreement','Countries agreed to keep warming well below 2°C and aim for 1.5°C.',paris)
add(2015,1230,'逾百万人渡海抵达欧洲','联合国难民署统计，年内已有超过一百万难民和移民从海上到达欧洲。','A million sea crossings','UNHCR recorded over a million refugees and migrants arriving in Europe by sea that year.',crossings)
add(2016,211,'人类首次直接探测到引力波','研究团队公布了前一年收到的信号，来自两个黑洞合并时激起的时空涟漪。','Gravitational waves announced','Researchers reported a signal recorded the previous year from two merging black holes.',ligo)
add(2017,817,'引力波和闪光来自同一片天空','两颗中子星合并，地球上的探测器和太空中的望远镜先后收到了信号。','A collision seen and heard','Detectors caught gravitational waves and a flash of gamma rays from two merging neutron stars.','https://www.ligo.caltech.edu/news/ligo20171016')
add(2018,505,'「洞察号」飞向火星','无人着陆器带着地震仪升空，要从火星的震动听出内部的结构。','InSight sets off for Mars','The lander carried a seismometer to probe the interior of Mars.',nasa+'insight/')
add(2018,607,'火星古湖床中发现有机分子','「好奇号」钻取的泥岩中含有有机分子。它们从何而来，仍没有答案。','Organic molecules on Mars','NASA reported organics in ancient lake-bed mudstone drilled by Curiosity.','https://www.nasa.gov/news-release/nasa-finds-ancient-organic-material-mysterious-methane-on-mars/')
add(2018,706,'中美贸易摩擦升级','美国开始对约三百四十亿美元的中国商品加征关税。','US–China trade tensions escalate','The US began collecting extra tariffs on about $34 billion in imports from China.','https://www.ustr.gov/about-us/policy-offices/press-office/press-releases/2018/june/ustr-issues-tariffs-chinese-products')
add(2019,410,'第一张黑洞照片公布','分布在世界各地的射电望远镜共同拍出了 M87 星系中心黑洞的暗影。','The first image of a black hole','Radio telescopes around the world revealed the shadow of the black hole in M87.','https://www.eso.org/public/news/eso1907/')
add(2020,311,'新冠疫情席卷全球','世界卫生组织宣布，新冠疫情已具有全球大流行的特征。','A global pandemic','WHO characterized COVID-19 as a pandemic.','https://www.who.int/emergencies/diseases/novel-coronavirus-2019/events-as-they-happen')
add(2021,1225,'韦布太空望远镜升空','为了装进火箭，六米多宽的主镜折起了两翼。','Webb leaves Earth','The telescope launched with the wings of its giant mirror folded to fit the rocket.',webb)
add(2022,700,'韦布首批全彩图像公布','一小片天空中，遥远星系的光被前方星系团的引力拉成了弧线。','Webb’s first colour images','In the first deep field, the gravity of a galaxy cluster stretched distant galaxies into arcs.',nasa+'webb/webbs-first-images/')
add(2022,926,'飞船撞偏小行星的轨道','DART 主动撞上小行星的卫星，缩短了它绕主星一圈的时间。','An asteroid deflected','The DART spacecraft struck a small asteroid moon and shortened its orbital period.',nasa+'dart/')
add(2023,701,'「欧几里得」升空','这架望远镜要测绘星系在宇宙中的分布，寻找暗物质和暗能量的线索。','Euclid lifts off','The telescope set out to map galaxies in search of clues to dark matter and dark energy.','https://www.esa.int/Science_Exploration/Space_Science/Euclid/ESA_s_Euclid_lifts_off_on_quest_to_unravel_the_cosmic_mystery_of_dark_matter_and_dark_energy')
add(2024,1007,'「赫拉」飞向一颗被撞过的小行星','两年前人类用飞船撞偏了一颗小行星的轨道，如今要去近看撞击现场。','Hera sets out to inspect an impact','The spacecraft set off to examine an asteroid moon whose orbit was changed by a collision experiment.','https://www.esa.int/Newsroom/Press_Releases/Planetary_defence_mission_Hera_heading_for_deflected_asteroid')
add(2025,611,'人类第一次看清太阳南极','欧洲空间局公布「太阳轨道器」从太阳赤道下方拍到的南极影像。','A first view of the Sun’s south pole','ESA released images taken by Solar Orbiter from below the Sun’s equator.','https://www.esa.int/media/solar-orbiter-gets-world-first-views-of-the-sun-s-south-pole')

era(-17999,-11999,['旧石器时代晚期','洞壁上的兽群','在今天西班牙北部的洞穴里，人们顺着岩壁的起伏，画下野牛和马。'],['Upper Palaeolithic','Herds on cave walls','In what is now northern Spain, painters used the curves of cave walls to give shape to bison and horses.'],whc(310))
era(-9599,-8199,['安纳托利亚','石柱上的野兽','在今天土耳其东南部，狩猎采集者竖起巨大的丁字形石柱，在上面雕刻野兽。'],['Anatolia','Animals in stone','Hunter-gatherers in what is now southeastern Türkiye carved wild animals on towering T-shaped pillars.'],whc(1572))
era(-7399,-6199,['安纳托利亚','紧挨着的泥砖房','恰塔霍裕克的居民把屋子一间挨一间地盖起来，从屋顶进出。'],['Anatolia','A town entered from above','At Çatalhöyük, people built houses wall to wall and entered through the roofs.'],whc(1405))
era(-3099,-2899,['两河流域','把大麦账记在泥上','在两河流域南部，书写者把代表谷物和数量的符号刻进湿泥板。'],['Mesopotamia','Barley accounts in clay','In southern Mesopotamia scribes pressed signs for grain and quantities into damp clay.'],met+'art/collection/search/327385')
era(-2648,-2150,['古埃及','尼罗河西岸的金字塔','古王国时期，法老在沙漠边缘为自己营造金字塔和相连的祭庙。'],['Old Kingdom Egypt','Pyramids by the Nile','Pharaohs built pyramids and adjoining temples along the desert edge west of the Nile.'],met+'toah/ht/02/afe.html')
era(-1549,-1069,['古埃及','山谷里的王陵','新王国的工匠在底比斯西岸凿出岩墓，把来世的旅途画在墓壁上。'],['New Kingdom Egypt','Tombs in the rock','West of Thebes, workers cut tombs into rock and painted journeys through the afterlife on their walls.'],met+'toah/ht/03/afe.html')
era(-479,-322,['古希腊','城邦为神建庙','在雅典等城邦，石匠和雕刻家把一段段神话搬上神庙。'],['Classical Greece','Stories carved in stone','Stonecutters and sculptors set scenes from myth on temples in Athens and other city-states.'],met+'toah/ht/04/eusb.html')
era(-26,393,['罗马帝国','从罗马城到各行省','道路把城市与边境驻军连在一起，商人、士兵和信使走在同一张路网上。'],['Roman Empire','Roads to the frontier','Merchants, soldiers and messengers shared a road network linking cities and frontier garrisons.'],met+'essays/the-roman-empire-27-b-c-393-a-d')
era(250,900,['玛雅文明','雨林里的蒂卡尔','在今天危地马拉的雨林中，玛雅人建起神庙、宫殿和宽阔的广场。'],['Maya lowlands','A city in the forest','Maya builders raised temples and palaces around broad plazas at Tikal in present-day Guatemala.'],whc(64))
era(330,1453,['东罗马帝国','海峡边的都城','君士坦丁堡扼守黑海通往地中海的水道，往来船只带来了各地的货物。'],['Byzantium','A capital on the strait','Ships brought goods from many lands to Constantinople, on the passage from the Black Sea to the Mediterranean.'],met+'essays/byzantium-ca-330-1453')
era(750,900,['西亚','把不同文字的星表放在一起','学者把希腊文、梵文和中古波斯文的天文著作译成阿拉伯文，比对前人的观测。'],['West Asia','Comparing skies','Scholars translated astronomical works from Greek, Sanskrit and Middle Persian into Arabic and compared earlier observations.'],met+'learn/educators/curriculum-resources/art-of-the-islamic-world/unit-four/astronomy-and-astrology')
era(900,1400,['伊斯兰世界','把星空刻在铜盘上','观测者转动星盘上的星图，用太阳或恒星的高度来推算时刻。'],['Islamic world','A sky of brass','Observers turned the star map of an astrolabe to tell time from the height of the Sun or a star.'],met+'learn/educators/curriculum-resources/art-of-the-islamic-world/unit-four/astronomy-and-astrology')
era(900,1430,['东南亚','吴哥城里的水路','在今天的柬埔寨，吴哥的居民修筑堤坝、水库和渠道，调配雨季留下的水。'],['Southeast Asia','Water for Angkor','At Angkor in present-day Cambodia, people built embankments, reservoirs and canals to manage the monsoon waters.'],whc(668))
era(1401,1600,['西非','撒哈拉南缘的读书人','商队往来的廷巴克图也是学术中心，学者在清真寺里讲学，书稿在城中流传。'],['West Africa','Books at the desert’s edge','Alongside the caravans at Timbuktu, scholars taught in mosques and manuscripts circulated through the city.'],whc(119))
era(1501,1850,['大西洋','被迫渡海的人们','贩奴船把数以百万计的非洲人强行运往美洲，许多家庭从此离散。'],['Atlantic world','Forced across the ocean','Slave ships carried millions of Africans to the Americas by force, separating families across an ocean.'],'https://guides.loc.gov/colonial-america-business-research/slave-trade')
era(1565,1815,['太平洋','白银去，丝瓷来','大帆船往返于墨西哥和菲律宾，美洲的白银换回了亚洲的丝绸和瓷器。'],['Pacific Ocean','Silver for silk','Galleons sailed between Mexico and the Philippines carrying American silver west and Asian silk and porcelain east.'],trade)
era(1750,1850,['英国','棉纱越纺越快','曼彻斯特一带的纺织作坊逐渐变成工厂，水力和蒸汽带动成排的纱锭。'],['Britain','Spinning on a new scale','Around Manchester, water and steam powered rows of spindles as textile production moved into factories.'],'https://www.scienceandindustrymuseum.org.uk/sites/default/files/2021-12/SIM_LargePrintBook_TextilesGallery_UpperLevel_Book1-compressed.pdf')
era(1844,1900,['电报时代','消息跑到了火车前面','电报线越架越远。人还在路上，报平安的电码就能先到家。'],['Telegraph era','Faster than a train','As telegraph networks grew, a traveller’s message could reach home long before the traveller.'],wire)
era(1876,1900,['美国','铁轨把工厂连成网','横跨大陆的铁路运走大批货物，远方的工厂和城市成了彼此的市场。'],['United States','A market joined by rail','Railways moved goods across the continent, connecting factories with customers in distant cities.'],'https://www.loc.gov/classroom-materials/united-states-history-primary-source-timeline/rise-of-industrial-america-1876-1900/overview/')
era(1914,1918,['第一次世界大战','战壕里的日子','欧洲西线的军队挖出连绵的战壕，许多士兵在泥水中熬过一个又一个冬天。'],['World War I','Life in the trenches','On the Western Front, soldiers spent winters in mud and water along vast lines of trenches.'],ww1)
era(1929,1939,['经济大萧条','工厂门外的求职者','美国经济陷入萧条，工厂停产，数以百万计的人失去了工作。'],['Great Depression','Looking for work','Factories closed across the United States and millions of people lost their jobs.'],'https://www.loc.gov/classroom-materials/united-states-history-primary-source-timeline/great-depression-and-world-war-ii-1929-1945/overview/')
era(1939,1945,['第二次世界大战','战火越过大洋','战争从欧洲和亚洲蔓延到北非与太平洋，数以百万计的人被迫离开家园。'],['World War II','War across oceans','Fighting spread across Europe, Asia, North Africa and the Pacific, driving millions from their homes.'],ww2)
era(1945,1970,['非洲','殖民地走向独立','非洲多地掀起独立运动。联合国大会的会场里，新国家的席位渐渐多了起来。'],['Africa','New nations take their seats','Independence movements swept across Africa. New nations took their seats at the United Nations.'],independent)
era(1952,1955,['疫苗试验','让孩子远离小儿麻痹症','索尔克团队研制脊髓灰质炎疫苗，超过一百万名儿童参加了大规模试验。'],['Vaccine trials','Protecting children from polio','Jonas Salk’s team developed a polio vaccine. More than a million children took part in a large trial.'],vaccines)
era(1957,1969,['太空竞赛','从卫星到登月舱','美苏争相把飞行器送上更远的航程，最初只能传回无线电信号的卫星之后，载人飞船也升空了。'],['Space race','From satellites to spacecraft','The Soviet Union and the US raced to fly farther, from satellites that sent radio signals to ships that carried people.'],orbit)
era(1967,1980,['全球防疫','围住最后的天花病例','防疫人员走村串户找病人，在病例周围接种疫苗，截断病毒传播的路径。'],['Global health','Surrounding smallpox','Health workers sought cases from village to village and vaccinated people around them to stop transmission.'],vaccines)
era(1977,1989,['太阳系探索','借行星的引力赶路','「旅行者二号」借巨行星的引力改变航向，一程接一程飞往更远的世界。'],['Solar System exploration','A lift from the planets','Voyager 2 used the gravity of one giant planet after another to redirect its flight to more distant worlds.'],voyager)
era(1981,2011,['航天飞机时代','从太空滑回跑道','美国航天飞机把人和设备送入轨道，返航时像滑翔机一样降落。'],['Space Shuttle era','Gliding home','The US shuttles carried crews and cargo into orbit and returned as gliders for runway landings.'],shuttle)
era(1990,2003,['人类基因组计划','一起读出人类的遗传密码','多国实验室分头读取 DNA 序列，把结果放进公开数据库，供世界各地的研究者使用。'],['Human Genome Project','Reading human DNA','Laboratories in several countries sequenced pieces of human DNA and shared the results in public databases.'],genome)
era(2001,2025,['国际空间站','地球上空一直有人','一批批航天员在轨道上交接班。他们绕地球一圈只用约九十分钟，一天能看见十几次日出。'],['International Space Station','A home above Earth','Crews took turns living in orbit. A circuit of Earth took about ninety minutes, with roughly sixteen sunrises a day.'],station)
era(2004,2014,['追逐彗星','用十年追上一颗彗星','「罗塞塔」号借地球和火星的引力改变航道，飞往绕太阳运行的彗星。'],['Comet chase','Ten years to catch a comet','Rosetta swung past Earth and Mars to change course on the way to a rendezvous with a comet.'],'https://www.esa.int/articles/about-us/directorates/science/rosetta/rosetta-factsheet')
era(2011,2015,['叙利亚内战','越过边境的家庭','战火迫使数百万人离开叙利亚，许多家庭在土耳其、黎巴嫩和约旦寻找栖身之地。'],['Syrian civil war','Families across borders','Millions fled Syria during the war. Many sought shelter in Türkiye, Lebanon and Jordan.'],'https://www.unhcr.org/news/stories/four-million-syrians-flee-war-and-persecution')
era(2020,2023,['新冠疫情','疫情改变日常生活','新冠病毒在全球传播，各地陆续采取防护措施，医院面对一波又一波的病人。'],['COVID-19','Daily life during a pandemic','As the virus spread, communities took precautions and hospitals faced successive waves of patients.'],'https://www.who.int/europe/emergencies/situations/covid-19')
