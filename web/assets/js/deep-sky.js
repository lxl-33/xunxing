const caldwell = (n) => 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-caldwell-catalog/caldwell-' + n + '/';
const clouds = 'https://www.esa.int/ESA_Multimedia/Images/2015/09/The_Magellanic_Clouds_and_an_interstellar_filament';
// Approximate J2000 centres in degrees. The field frames the object and its
// landmarks on a phone. It is not the angular size of the object.
const objects = [
    {
        id: 'M45', ra: 56.75, dec: 24.1167, mag: 1.6, field: 3.4, constellation: 'Tau',
        kind: 'cluster', type: ['疏散星团', 'Open cluster'], names: ['昴星团', 'Pleiades'],
        aliases: ['七姐妹星', '七姐妹', '七姐妹星团', '七姊妹星团', '昴宿星团', 'Seven Sisters', 'The Pleiades', 'Melotte 22'],
        distance: ['445 光年', '445 ly'], highlight: ['七姐妹星', 'Seven Sisters'],
        intro: ['顺着猎户座腰带三星，朝橙红色的毕宿五望去，再往前看。那一小簇像迷你勺子的蓝白星，就是常说的七姐妹星。', 'Follow Orion’s Belt past orange Aldebaran. Look for a tiny dipper of blue-white stars. These are the Seven Sisters.'],
        heading: ['你能数到几颗？', 'How many can you count?'],
        body: ['先用肉眼数一遍，再换双筒镜。刚才挤成一团的微光会分成许多颗星。希腊神话给了其中七颗星姐妹的名字，星团里还有上百颗成员。照片中淡蓝色的薄雾，是附近尘埃散射的星光。', 'Count with the naked eye, then use binoculars to split the faint glow into many points. Seven stars bear the names of sisters from Greek mythology. Hundreds more belong to the cluster. Nearby dust scatters their light into the blue haze in the photograph.'],
        guide: { zh: '七姐妹', en: 'Seven Sisters', ids: ['HIP 17702', 'HIP 17608', 'HIP 17499', 'HIP 17489', 'HIP 17531', 'HIP 17579', 'HIP 17573'] },
        related: 'M1', photo: 'b11', credit: 'ESO/S. Brunier'
    }, {
        id: 'M78', ra: 86.6908, dec: .0792, mag: 8, field: 6.5, constellation: 'Ori',
        kind: 'nebula', type: ['反射星云', 'Reflection nebula'], names: ['M78 星云', 'Messier 78'],
        aliases: ['NGC 2068', 'M78反射星云', 'M-78', 'Nebula M78', 'M78 Nebula', '奥特曼的故乡', '奥特曼的家乡', '奥特曼故乡', '奥特曼的家', '光之国', 'Ultraman', 'Land of Light'],
        distance: ['1600 光年', '1,600 ly'], highlight: ['参宿一', 'Alnitak'],
        intro: ['从猎户座腰带东端的参宿一向东北移约 2.5°。用小望远镜找一团微光。《奥特曼》把虚构的光之国安在了这片星云里。', 'Look 2.5° northeast of Alnitak at the eastern end of Orion’s Belt with a small telescope. In the Ultraman stories this nebula is home to the fictional Land of Light.'],
        heading: ['奥特曼的故乡在哪里？', 'Where is Ultraman from?'],
        body: ['星图标出了故事里借用的真实天体。选个没有月光的夜晚，试着找出雾中的两颗亮星。照片里，它们身边的尘埃把星光散射到我们眼里，照出一片蓝色的雾。', 'The chart marks the real M78 in Orion. On a moonless night, try to pick out two stars in the mist. Look at the dust around them in the photo. It scatters their light toward us, revealing a blue haze.'],
        related: 'M42', photo: 'eso1105a', credit: 'ESO/Igor Chekalin'
    }, {
        id: 'M31', ra: 10.6846, dec: 41.2679, mag: 3.1, field: 7, constellation: 'And',
        kind: 'galaxy', type: ['旋涡星系', 'Spiral galaxy'], names: ['仙女座星系', 'Andromeda Galaxy'],
        aliases: ['仙女星系', '仙女座大星系', '仙女座大星云', '仙女大星云', 'NGC 224', 'Andromeda Nebula'],
        distance: ['250 万光年', '2.5 million ly'], highlight: ['仙女座', 'Andromeda'],
        intro: ['从仙女座的奎宿九往仙后座方向，沿两颗较暗的星找过去。在远离灯光的夜里，肉眼就有机会看到一小片椭圆形的微光。', 'From Mirach in Andromeda, follow two fainter stars toward Cassiopeia. Under dark skies the unaided eye can pick out a soft oval glow.'],
        heading: ['为什么照片里的星系大得多？', 'Where does the galaxy end?'],
        body: ['肉眼最先认出的是明亮的中心。换用低倍双筒镜，把视线稍稍移开，看看两端能伸出多远。长曝光照片还能记录更暗的外围，整个星系在天上横跨好几个月亮的宽度。', 'The bright centre catches your eye first. Look slightly to one side through low-power binoculars to trace the fainter edges. Long exposures reveal an outer disk several full Moons wide.'],
        related: 'M33', photo: 'heic1112f', credit: 'ESA/Hubble & Digitized Sky Survey 2. Acknowledgment: Davide De Martin (ESA/Hubble)'
    }, {
        id: 'M42', ra: 83.8213, dec: -5.3903, mag: 4, field: 5, constellation: 'Ori',
        kind: 'nebula', type: ['发射星云', 'Emission nebula'], names: ['猎户座大星云', 'Orion Nebula'],
        aliases: ['猎户座星云', '猎户星云', '猎户大星云', 'NGC 1976', 'Great Orion Nebula', 'Great Nebula in Orion'],
        distance: ['1500 光年', '1,500 ly'], highlight: ['猎户座腰带', 'Orion’s Belt'],
        intro: ['找到猎户座腰带下方垂着的短剑。中间那颗看起来有点模糊的“星”，在双筒镜里会散开成一片发亮的云。', 'Find the short sword hanging from Orion’s Belt. Its fuzzy middle “star” opens into a luminous cloud in binoculars.'],
        heading: ['云心的四颗星', 'Four stars at the heart'],
        body: ['用小望远镜看星云最亮的地方，试着分出排成梯形的四颗星。它们发出的紫外线使周围气体发光。更深处，新的恒星还在尘埃中形成。', 'Look for four stars in a trapezoid in the brightest part of the nebula. Their ultraviolet light makes the surrounding gas glow. Deeper inside, more stars are forming in the dust.'],
        related: 'M78', photo: 'heic0601a', credit: 'NASA, ESA, M. Robberto (Space Telescope Science Institute/ESA) and the Hubble Space Telescope Orion Treasury Project Team'
    }, {
        id: 'M7', ra: 268.475, dec: -34.8167, mag: 3.3, field: 5, constellation: 'Sco',
        kind: 'cluster', type: ['疏散星团', 'Open cluster'], names: ['托勒密星团', 'Ptolemy’s Cluster'],
        aliases: ['NGC 6475', "Ptolemy's Cluster", 'Ptolemy Cluster'],
        distance: ['980 光年', '980 ly'], highlight: ['天蝎座', 'Scorpius'],
        intro: ['顺着天蝎座弯曲的尾巴找到尾针，再朝东看。低空足够通透时，肉眼可见的浅色斑点在双筒镜里会变成一群亮星。', 'Follow the curl of Scorpius to its stinger, then look east. With a clear view down to the horizon, binoculars turn a pale patch into a scattering of bright stars.'],
        heading: ['给蝎尾留出空间', 'A wide field for the stinger'],
        body: ['在北半球中纬度，盛夏入夜后找一处南方开阔的地方。试着降低倍率，让星团和身后密密的银河星野一起进入视野。', 'From mid-northern latitudes, find a clear southern horizon on a midsummer evening. Use low power to frame the cluster against the crowded star fields of the Milky Way.'],
        related: 'M8', photo: 'eso1406a', credit: 'ESO'
    }, {
        id: 'M13', ra: 250.4227, dec: 36.4603, mag: 5.8, field: 4, constellation: 'Her',
        kind: 'cluster', type: ['球状星团', 'Globular cluster'], names: ['武仙座球状星团', 'Hercules Cluster'],
        aliases: ['武仙座大星团', '武仙座大球状星团', '武仙球状星团', 'NGC 6205', 'Great Globular Cluster in Hercules', 'Hercules Globular Cluster'],
        distance: ['2.5 万光年', '25,000 ly'], highlight: ['武仙座', 'Hercules'],
        intro: ['找到武仙座中央歪斜的四边形，在西边那条边上，从北端走约三分之一。双筒镜里会出现一颗边缘模糊的小光球。', 'Find the Keystone of Hercules. Sweep a third of the way down its western edge from the north. In binoculars, look for a fuzzy ball of light.'],
        heading: ['从边缘开始数', 'Start at the edges'],
        body: ['用口径较大的望远镜先看外圈，那里更容易分出单颗星。再往中心看，十多万颗恒星挤在一个球状星团里，越往里越难数清。', 'With a larger telescope, try resolving stars around the rim. More than a hundred thousand stars share this cluster, and their light blends together toward the crowded centre.'],
        related: 'M45', photo: 'opo0840a', credit: 'NASA, ESA, and the Hubble Heritage Team (STScI/AURA)'
    }, {
        id: 'M1', ra: 83.6332, dec: 22.0145, mag: 8.4, field: 4, constellation: 'Tau',
        kind: 'nebula', type: ['超新星遗迹', 'Supernova remnant'], names: ['蟹状星云', 'Crab Nebula'],
        aliases: ['螃蟹星云', 'NGC 1952', '天关客星'],
        distance: ['6500 光年', '6,500 ly'], highlight: ['天关', 'Zeta Tauri'],
        intro: ['找到金牛座南边牛角尖上的天关，向西北挪约一度。在无月的夜里，用望远镜寻找一小片椭圆形的灰光。', 'Start at Zeta Tauri, the southern horn of Taurus. Move about a degree northwest and look through a telescope for a small grey oval on a moonless night.'],
        heading: ['一颗客星留下的光', 'After a guest star faded'],
        body: ['公元 1054 年，中国天文学家记录到一颗突然出现的客星。那次超新星爆发抛出的物质仍在向外扩张。照片里纵横交错的细丝，就是今天还能看到的遗迹。', 'In 1054 Chinese astronomers recorded a new “guest star”. Material hurled outward by that supernova is still expanding. Its tangled filaments are visible in the photograph.'],
        related: 'M45', photo: 'heic0515a', credit: 'NASA, ESA and Allison Loll/Jeff Hester (Arizona State University). Acknowledgement: Davide De Martin (ESA/Hubble)'
    }, {
        id: 'M8', ra: 270.9042, dec: -24.3867, mag: 6, field: 5, constellation: 'Sgr',
        kind: 'nebula', type: ['发射星云', 'Emission nebula'], names: ['礁湖星云', 'Lagoon Nebula'],
        aliases: ['泻湖星云', 'NGC 6523'],
        distance: ['5200 光年', '5,200 ly'], highlight: ['茶壶', 'Teapot'],
        intro: ['在人马座找出茶壶形的星群。沿壶嘴往西北扫过银河，用双筒镜找一片夹着亮星的薄雾。', 'Find the Teapot in Sagittarius. Sweep northwest from its spout along the Milky Way with binoculars. Look for mist threaded with stars.'],
        heading: ['谁在发光？', 'What lights the lagoon?'],
        body: ['在望远镜里，试着分清星点和背景的雾光。星云里有一个年轻的疏散星团。炽热恒星发出的紫外线使气体电离，气体随之发光。', 'Separate the points of starlight from the luminous haze in a telescope. A young open cluster lies inside the nebula. Ultraviolet light from hot stars ionizes the surrounding gas, making it glow.'],
        related: 'M16', photo: 'eso1403a', credit: 'ESO/VPHAS+ team'
    }, {
        id: 'M16', ra: 274.7, dec: -13.7833, mag: 6, field: 4, constellation: 'Ser',
        kind: 'nebula', type: ['星云与星团', 'Nebula and cluster'], names: ['鹰状星云', 'Eagle Nebula'],
        aliases: ['老鹰星云', '天鹰星云', '创生之柱', '创造之柱', 'Pillars of Creation', 'NGC 6611', 'IC 4703'],
        distance: ['7000 光年', '7,000 ly'], highlight: ['巨蛇座', 'Serpens'],
        intro: ['从人马座的茶壶向北，沿银河移到巨蛇座尾部。小望远镜里先找到一群年轻的星，围绕它们的云气要暗得多。', 'Sweep north from the Teapot to the tail of Serpens. The young cluster shows up first in a small telescope. The surrounding cloud is much fainter.'],
        heading: ['在照片里找创生之柱', 'Find the Pillars of Creation'],
        body: ['看看照片中央，几根深色的气体和尘埃柱伸入亮云中。它们只是鹰状星云的一小部分。卡片上的星等描述的是星团，分辨这些暗柱要困难得多。', 'In the centre of the photograph, dark pillars of dust and gas reach into the glow. They occupy a small part of the Eagle Nebula. The listed magnitude refers to the star cluster. The pillars are much harder to see.'],
        related: 'M8', photo: 'eso0926a', credit: 'ESO'
    }, {
        id: 'M57', ra: 283.3965, dec: 33.0287, mag: 8.8, field: 4, constellation: 'Lyr',
        kind: 'nebula', type: ['行星状星云', 'Planetary nebula'], names: ['环状星云', 'Ring Nebula'],
        aliases: ['天琴座环状星云', '戒指星云', 'NGC 6720'],
        distance: ['2000 光年', '2,000 ly'], highlight: ['织女星', 'Vega'],
        intro: ['从织女星找到天琴座的小平行四边形。在远离织女星的那条短边上，靠近两颗星的中点，试着用望远镜找一枚小烟圈。', 'From Vega, find the small parallelogram of Lyra. Aim a telescope near the midpoint of the short side farthest from Vega and look for a tiny smoke ring.'],
        heading: ['星星吹出的环', 'A ring shed by a star'],
        body: ['低倍下，这个小环很像一颗失焦的星。适当提高倍率，留意中间是否比边缘暗。你看到的是一颗衰老恒星抛出的气体，从地球看去像一枚环。', 'At low power it can look like an out-of-focus star. Increase the power and check whether the centre looks darker than the rim. Gas shed by an ageing star appears ring-shaped from Earth.'],
        related: 'M13', photo: 'heic1310a', credit: 'NASA, ESA, and C. Robert O’Dell (Vanderbilt University).'
    }, {
        id: 'M33', ra: 23.4626, dec: 30.6602, mag: 5.7, field: 5, constellation: 'Tri',
        kind: 'galaxy', type: ['旋涡星系', 'Spiral galaxy'], names: ['三角座星系', 'Triangulum Galaxy'],
        aliases: ['三角星系', '三角座大星系', 'NGC 598'],
        distance: ['300 万光年', '3 million ly'], highlight: ['奎宿九', 'Mirach'],
        intro: ['从仙女座星系沿着奎宿九的方向，越过这颗星再走近似的距离。用低倍双筒镜，在暗空里找一片很淡、很宽的光。', 'Go from the Andromeda Galaxy to Mirach and continue about the same distance again. Under dark skies, look through wide-field binoculars for a broad, faint glow.'],
        heading: ['总亮度会骗人', 'A faint spread of light'],
        body: ['这片星光摊在很大的天区里，附近一点灯光就容易把它淹没。等眼睛适应黑暗，再把视线稍稍移向一旁，试试能否看清它的轮廓。', 'The light spreads over a large patch of sky, so even a little skyglow can hide it. Let your eyes adapt to the dark, then look just to one side to trace its outline.'],
        related: 'M31', photo: 'heic1901f', credit: 'ESO/Digitized Sky Survey 2. Acknowledgement: Davide De Martin'
    }, {
        id: 'M51', ra: 202.4682, dec: 47.1947, mag: 8.4, field: 6, constellation: 'CVn',
        kind: 'galaxy', type: ['旋涡星系', 'Spiral galaxy'], names: ['涡状星系', 'Whirlpool Galaxy'],
        aliases: ['漩涡星系', '旋涡星系M51', '猎犬座涡状星系', 'NGC 5194', 'M51a'],
        distance: ['3100 万光年', '31 million ly'], highlight: ['摇光', 'Alkaid'],
        intro: ['从北斗斗柄末端的摇光向西南移约 3.5°，就到了猎犬座。用望远镜找两团挨在一起、大小不同的微光。', 'Move about 3.5° southwest from Alkaid at the tip of the Big Dipper’s handle into Canes Venatici. Look for two unequal patches of light in a telescope.'],
        heading: ['两团光如何相连？', 'How are the two patches linked?'],
        body: ['大的一团是几乎正对我们的涡状星系，小的是它的伴星系。沿照片中的一条旋臂向外看，它仿佛一直伸向较小的邻居。要用眼睛分辨旋臂，需要很暗的天空和较大口径的望远镜。', 'The larger patch is the nearly face-on Whirlpool Galaxy. Follow one spiral arm in the photograph as it appears to reach toward its smaller companion. Seeing the arms by eye takes dark skies and a larger telescope.'],
        related: 'M31', photo: 'heic0506a', credit: 'NASA, ESA, S. Beckwith (STScI), and The Hubble Heritage Team (STScI/AURA)'
    }, {
        id: 'M44', ra: 130.1, dec: 19.6667, mag: 3.7, field: 5, constellation: 'Cnc',
        kind: 'cluster', type: ['疏散星团', 'Open cluster'], names: ['蜂巢星团', 'Beehive Cluster'],
        aliases: ['鬼宿星团', '鬼星团', '积尸气', '蜂窝星团', 'Praesepe', 'The Beehive', 'NGC 2632'],
        distance: ['600 光年', '600 ly'], highlight: ['巨蟹座', 'Cancer'],
        intro: ['从双子座的北河三望向狮子座的轩辕十四，在两者之间的巨蟹座里找一团淡雾。举起双筒镜，雾里会冒出一群星。', 'Look between Pollux and Regulus for a misty patch in Cancer. Lift a pair of binoculars and watch the mist break into stars.'],
        heading: ['换一副眼睛数星星', 'A second look at the haze'],
        body: ['先把双筒镜架稳，沿着几颗最亮的星慢慢往外数。再放下镜子，看看那些微弱的星光如何重新融成一团。低倍率能把这座蜂巢完整地装进视野。', 'Steady the binoculars and count outwards from the brightest stars. Lower them and see how the fainter pinpoints merge back into a glow. Low power keeps the whole Beehive in view.'],
        related: 'M45', photo: 'noao-m44bash', credit: 'KPNO/NOIRLab/NSF/AURA/Tom Bash and John Fox/Adam Block'
    }, {
        id: 'M11', ra: 282.775, dec: -6.2667, mag: 6.3, field: 3, constellation: 'Sct',
        kind: 'cluster', type: ['疏散星团', 'Open cluster'], names: ['野鸭星团', 'Wild Duck Cluster'],
        aliases: ['野鸭群星团', 'NGC 6705'],
        distance: ['6200 光年', '6,200 ly'], highlight: ['盾牌座', 'Scutum'],
        intro: ['沿银河从天鹰座向西南扫到盾牌座。双筒镜里有一小团浓密的星光，换用望远镜，试着从中认出一个 V 字。', 'Sweep southwest along the Milky Way from Aquila into Scutum. Look for a compact glow in binoculars, then try to trace a V through a telescope.'],
        heading: ['哪几颗星在领飞？', 'Leading the flock'],
        body: ['这个名字来自几颗亮星的排列，像一群野鸭列队飞过。把视线从亮星之间移向外围，会发现许多更暗的成员，让整个星团看起来比那个小小的 V 字大得多。', 'A few of the brighter stars suggest a flock of ducks in flight. Let your eye wander beyond them and the many fainter members extend well past the little V.'],
        related: 'M7', photo: 'eso1430a', credit: 'ESO'
    }, {
        id: 'NGC 5139', ra: 201.697, dec: -47.4795, mag: 3.7, field: 4, constellation: 'Cen',
        source: caldwell(80), kind: 'cluster', type: ['球状星团', 'Globular cluster'], names: ['半人马座欧米伽星团', 'Omega Centauri'],
        aliases: ['欧米伽星团', '半人马座ω', '半人马座奥米伽', '半人马座球状星团', 'ω Centauri', 'Omega Cen', 'C80', 'Caldwell 80'],
        distance: ['1.7 万光年', '17,000 ly'], highlight: ['半人马座', 'Centaurus'],
        intro: ['在南半球的暗夜，从南十字座向东北望向半人马座，找一颗像是没有对准焦的星。用双筒镜看，它会变成一颗光球。', 'On a dark southern night, look northeast of the Southern Cross in Centaurus for what resembles an out-of-focus star. Binoculars reveal a ball of light.'],
        heading: ['一颗星的名字，千万颗星的光', 'One name for millions of stars'],
        body: ['欧米伽原是给这一个光点的希腊字母编号。把目光移向照片的边缘，那里能分辨出一颗颗星。越往中心，它们挤得越密。这个星团里约有一千万颗恒星。', 'The Greek letter Omega once labelled a single point of light. Look at the rim of the photograph, where you can pick out individual stars, then work inward as the crowd thickens. The cluster holds about ten million stars.'],
        related: 'NGC 104', photo: 'eso0844a', credit: 'ESO'
    }, {
        id: 'NGC 104', ra: 6.0236, dec: -72.0813, mag: 4, field: 7, constellation: 'Tuc',
        source: caldwell(106), kind: 'cluster', type: ['球状星团', 'Globular cluster'], names: ['杜鹃座47星团', '47 Tucanae'],
        aliases: ['杜鹃座47', '杜鹃座四十七', '杜鹃座球状星团', '47 Tuc', 'C106', 'Caldwell 106'],
        distance: ['1.67 万光年', '16,700 ly'], highlight: ['小麦哲伦星云', 'Small Magellanic Cloud'],
        intro: ['从南半球看，先找到小麦哲伦星云。沿它的西缘用双筒镜慢慢扫过，留意一颗比周围星点更蓬松的圆球。', 'From the Southern Hemisphere, sweep the western edge of the Small Magellanic Cloud with binoculars. Look for a round glow softer than the surrounding stars.'],
        heading: ['同在镜中，相隔多远？', 'Neighbours in the eyepiece'],
        body: ['这一大一小两团光很容易放进同一个视野。小小的光球属于银河系，远处那片铺得更开的光却来自另一个星系，距离超过它的十倍。', 'Both patches of light can fit in one binocular field. The compact ball belongs to our Milky Way. The wider glow comes from a separate galaxy more than ten times farther away.'],
        related: 'SMC', photo: 'eso1302a', credit: 'ESO/M.-R. Cioni/VISTA Magellanic Cloud survey. Acknowledgment: Cambridge Astronomical Survey Unit'
    }, {
        id: 'M81', ra: 148.8882, dec: 69.0653, mag: 6.9, field: 3, constellation: 'UMa',
        kind: 'galaxy', type: ['旋涡星系', 'Spiral galaxy'], names: ['波德星系', 'Bode’s Galaxy'],
        aliases: ['波得星系', '波特星系', '博德星系', "Bode's Galaxy", 'Bode Galaxy', 'NGC 3031'],
        distance: ['1160 万光年', '11.6 million ly'], highlight: ['天枢', 'Dubhe'],
        intro: ['沿北斗斗身的对角线，从天玑指向天枢，再延长约一倍。用低倍望远镜找一对光斑，其中较圆、较亮的一团就是 M81。', 'Draw a diagonal across the Big Dipper’s bowl from Phecda to Dubhe and continue about the same distance. At low power, look for the rounder, brighter of two smudges.'],
        heading: ['把两座星系放进同一视野', 'Two galaxies in one field'],
        body: ['向北挪一点，细长的雪茄星系 M82 就在旁边。它们在天空中相隔约 0.6°，比满月的直径稍大。先对比两者的轮廓，再放大看 M81 明亮的核心。', 'Just north lies the slender Cigar Galaxy, M82. Their centres are about 0.6° apart, a little more than the width of the full Moon. Compare their outlines before zooming in on the bright core of M81.'],
        related: 'M82', photo: 'heic0710a', credit: 'NASA, ESA and the Hubble Heritage Team (STScI/AURA). Acknowledgment: A. Zezas and J. Huchra (Harvard-Smithsonian Center for Astrophysics)'
    }, {
        id: 'M82', ra: 148.9675, dec: 69.6802, mag: 8.4, field: 3, constellation: 'UMa',
        kind: 'galaxy', type: ['星暴星系', 'Starburst galaxy'], names: ['雪茄星系', 'Cigar Galaxy'],
        aliases: ['雪茄状星系', 'NGC 3034'],
        distance: ['1200 万光年', '12 million ly'], highlight: ['波德星系', 'Bode’s Galaxy'],
        intro: ['把大熊座的波德星系放在低倍视野中，在它以北约半度找一条细长的光痕。它的外形很像一支雪茄。', 'Centre Bode’s Galaxy in Ursa Major at low power. Look just over half a degree north for a slender streak of light shaped like a cigar.'],
        heading: ['红色的气流从哪里来？', 'A wind from the centre'],
        body: ['照片里，红色的丝缕从星系中央向两侧伸出。这里正密集地诞生新星。大质量恒星吹出的风和超新星爆发一起，把气体推到星系盘之外。', 'Red filaments stream out on either side of the centre in this photograph. Stars are forming rapidly here. Winds from massive stars and supernova explosions drive gas out of the disk.'],
        related: 'M81', photo: 'heic0604a', credit: 'NASA, ESA and the Hubble Heritage Team (STScI/AURA). Acknowledgment: J. Gallagher (University of Wisconsin), M. Mountain (STScI) and P. Puxley (NSF).'
    }, {
        id: 'M101', ra: 210.802, dec: 54.3487, mag: 7.9, field: 5, constellation: 'UMa',
        kind: 'galaxy', type: ['旋涡星系', 'Spiral galaxy'], names: ['风车星系', 'Pinwheel Galaxy'],
        aliases: ['大风车星系', '大熊座风车星系', 'NGC 5457'],
        distance: ['2500 万光年', '25 million ly'], highlight: ['开阳', 'Mizar'],
        intro: ['用北斗斗柄末端的开阳和摇光作底边，在靠近北极星的一侧想象一个近似等边三角形。用望远镜在顶点附近寻找一片淡光。', 'Use Mizar and Alkaid at the end of the Big Dipper’s handle as the base of a nearly equilateral triangle. Search near its tip on the Polaris side with a telescope.'],
        heading: ['风车的叶片', 'Tracing the arms'],
        body: ['这座星系的盘面几乎正对着我们。沿照片中一条旋臂往外看，途中会遇到许多亮斑，那些地方有新星正在诞生。目视时先试着看见中央最亮的一片。', 'The disk faces us almost squarely. Follow one arm outwards in the photograph and look for the bright knots where stars are forming. At the eyepiece, try to pick up the brighter centre first.'],
        related: 'M51', photo: 'heic0602a', credit: 'Image: European Space Agency & NASA. Acknowledgements: Project Investigators for the original Hubble data: K.D. Kuntz (GSFC), F. Bresolin (University of Hawaii), J. Trauger (JPL), J. Mould (NOAO), and Y.-H. Chu (University of Illinois, Urbana). Image processing: Davide De Martin (ESA/Hubble). CFHT image: Canada-France-Hawaii Telescope/J.-C. Cuillandre/Coelum. NOAO image: George Jacoby, Bruce Bohannan, Mark Hanna/NOAO/AURA/NSF'
    }, {
        id: 'M104', ra: 189.9976, dec: -11.6231, mag: 8, field: 3, constellation: 'Vir',
        kind: 'galaxy', type: ['侧视星系', 'Edge-on galaxy'], names: ['草帽星系', 'Sombrero Galaxy'],
        aliases: ['墨西哥草帽星系', '宽边帽星系', '草帽状星系', 'NGC 4594'],
        distance: ['2800 万光年', '28 million ly'], highlight: ['角宿一', 'Spica'],
        intro: ['从室女座最亮的角宿一往西移约 11°，相当于伸直手臂时一拳的宽度。用望远镜找一个两头尖、中央鼓起的光斑。', 'Move about 11° west from Spica in Virgo, roughly a fist at arm’s length. Look through a telescope for a glow with tapered tips and a rounded middle.'],
        heading: ['帽檐上的一道暗线', 'A line across the brim'],
        body: ['我们从接近侧面的方向望向这座星系。明亮的中央隆起像帽顶，环绕它的尘埃挡住了后方的星光，沿着帽檐画出一道暗线。', 'We see this galaxy nearly edge-on. Its bright central bulge forms the crown of the hat. A ring of dust blocks the light behind it and draws a dark line across the brim.'],
        related: 'M64', photo: 'opo0328a', credit: 'NASA/ESA and The Hubble Heritage Team (STScI/AURA)'
    }, {
        id: 'M87', ra: 187.7059, dec: 12.3911, mag: 9.6, field: 4, constellation: 'Vir',
        kind: 'galaxy', type: ['巨椭圆星系', 'Giant elliptical galaxy'], names: ['室女座A星系', 'Virgo A'],
        aliases: ['室女A', '室女座A', '室女座星系团中心星系', 'M87星系', 'M87黑洞', 'M87*', 'NGC 4486'],
        distance: ['5400 万光年', '54 million ly'], highlight: ['室女座星系团', 'Virgo Cluster'],
        intro: ['从狮子座尾巴的五帝座一向东，在室女座星系团里找一团中心更亮的圆光。这里也是人类首次拍到黑洞阴影的地方。', 'Look east of Denebola in Leo for a round glow with a brighter centre in the Virgo Cluster. This galaxy hosts the first black hole whose shadow was imaged.'],
        heading: ['照片中的细线', 'A thread of light'],
        body: ['这张可见光照片里，星系中心伸出一道细细的喷流。它来自中央黑洞附近。事件视界望远镜用射电波看到的那枚亮环，尺度比眼前这幅画面小得多。', 'A narrow jet emerges from near the central black hole in this visible-light image. The bright ring seen in radio waves by the Event Horizon Telescope occupies a far smaller patch of sky.'],
        related: 'M104', photo: 'eso1907b', credit: 'ESO'
    }, {
        id: 'M64', ra: 194.1828, dec: 21.6834, mag: 9.8, field: 3, constellation: 'Com',
        kind: 'galaxy', type: ['旋涡星系', 'Spiral galaxy'], names: ['黑眼星系', 'Black Eye Galaxy'],
        aliases: ['黑眼睛星系', '睡美人星系', '黑眼圈星系', 'Sleeping Beauty Galaxy', 'Blackeye Galaxy', 'NGC 4826'],
        distance: ['1700 万光年', '17 million ly'], highlight: ['后发座', 'Coma Berenices'],
        intro: ['在牧夫座大角星以西的后发座，用望远镜寻找一团中心明亮的椭圆光斑。光斑一侧那道弯曲的黑影需要更好的观测条件。', 'In Coma Berenices, west of Arcturus, look through a telescope for an oval glow with a bright centre. The curved dark mark on one side is more elusive.'],
        heading: ['黑眼圈里有什么？', 'What makes the black eye?'],
        body: ['照片里的黑色弧线紧贴明亮的星系核心。那一带有浓密的尘埃，遮住了后方恒星发出的可见光。在它的边缘，还能看到一簇簇年轻的蓝星。', 'The dark arc hugs the bright nucleus. Dense dust here hides the visible light of stars behind it. Look along its edge for groups of young blue stars.'],
        related: 'M104', photo: 'opo0404a', credit: 'NASA/ESA and The Hubble Heritage Team (AURA/STScI)'
    }, {
        id: 'LMC', ra: 80.8942, dec: -69.7561, mag: .9, field: 16, constellation: 'Dor',
        source: clouds, kind: 'galaxy', type: ['矮星系', 'Dwarf galaxy'], names: ['大麦哲伦星云', 'Large Magellanic Cloud'],
        aliases: ['大麦哲伦云', '大麦哲伦星系', '大麦云'],
        distance: ['16 万光年', '160,000 ly'], highlight: ['剑鱼座', 'Dorado'],
        intro: ['在南半球无月的夜里，远离银河最亮的部分，寻找一片横跨剑鱼座和山案座的乳白色微光。先用肉眼看全貌，再拿起双筒镜。', 'On a moonless southern night, look away from the brightest part of the Milky Way for a milky patch spanning Dorado and Mensa. Take it in with the naked eye before reaching for binoculars.'],
        heading: ['云里藏着一座星系', 'A galaxy in a cloud'],
        body: ['名字里虽有“星云”，这片光却来自银河系附近的一座矮星系。看这张近红外照片，试着沿着最密集的星光描出一道长棒，再找找棒两端的稀疏星群。', 'This cloud is a nearby dwarf galaxy. In this near-infrared view, trace the long bar where stars crowd together, then look for looser groups of stars at either end.'],
        related: 'SMC', photo: 'eso1914a', credit: 'ESO/VMC Survey'
    }, {
        id: 'SMC', ra: 13.1583, dec: -72.8003, mag: 2.7, field: 10, constellation: 'Tuc',
        source: clouds, kind: 'galaxy', type: ['矮星系', 'Dwarf galaxy'], names: ['小麦哲伦星云', 'Small Magellanic Cloud'],
        aliases: ['小麦哲伦云', '小麦哲伦星系', 'NGC 292'],
        distance: ['20 万光年', '200,000 ly'], highlight: ['杜鹃座', 'Tucana'],
        intro: ['在南天的杜鹃座里找一小片不随风飘动的淡光。它比大麦哲伦星云小，也更暗，等眼睛适应黑暗后再找更容易。', 'In the southern constellation of Tucana, look for a pale cloud that stays still in the wind. It is smaller and dimmer than the Large Magellanic Cloud. Give your eyes time to adjust.'],
        heading: ['西边还有一颗小光球', 'A small globe to the west'],
        body: ['用双筒镜扫向这座矮星系的西缘，看看能否找到杜鹃座47星团。光球和淡云在天空中挨得很近，星团却比星系近了约十八万光年。', 'Sweep binoculars along the western edge of this dwarf galaxy to find the star cluster 47 Tucanae. They look close together, yet light from the little globe travels about 180,000 fewer light-years.'],
        related: 'NGC 104', photo: 'eso1714a', credit: 'ESO/VISTA VMC'
    }, {
        id: 'M20', ra: 270.5958, dec: -23.03, mag: 6.3, field: 4, constellation: 'Sgr',
        kind: 'nebula', type: ['弥漫星云', 'Diffuse nebula'], names: ['三叶星云', 'Trifid Nebula'],
        aliases: ['三裂星云', '三瓣星云', 'NGC 6514'],
        distance: ['5000 光年', '5,000 ly'], highlight: ['礁湖星云', 'Lagoon Nebula'],
        intro: ['在人马座的银河里找到礁湖星云，向北挪约 1.4°，找一小团更暗的光。用低倍广角目镜，有机会把两片星云一起收入眼底。', 'Find the Lagoon Nebula in Sagittarius and move about 1.4° north to a fainter patch. A low-power, wide-field eyepiece can frame both nebulae together.'],
        heading: ['谁把花瓣分开了？', 'What divides the petals?'],
        body: ['顺着照片中红色区域的暗纹看，几条尘埃带把发光的气体分成了三瓣。红光来自被年轻恒星照亮的氢气，旁边的蓝光则是尘埃散射的星光。', 'Follow the dark lanes of dust that split the red glow into three lobes. Hydrogen lit by young stars gives off the red light. Dust nearby scatters blue starlight.'],
        related: 'M8', photo: 'eso0930b', credit: 'ESO'
    }, {
        id: 'M27', ra: 299.9014, dec: 22.7211, mag: 7.5, field: 4, constellation: 'Vul',
        kind: 'nebula', type: ['行星状星云', 'Planetary nebula'], names: ['哑铃星云', 'Dumbbell Nebula'],
        aliases: ['双锥星云', 'NGC 6853'],
        distance: ['1200 光年', '1,200 ly'], highlight: ['夏季大三角', 'Summer Triangle'],
        intro: ['在夏季大三角里，从牛郎星朝天津四望去。越过天箭座，在狐狸座用望远镜寻找一团中间略窄、两头较宽的光。', 'Inside the Summer Triangle, look from Altair towards Deneb. Just beyond Sagitta in Vulpecula, use a telescope to find a glow with a pinched waist and two broad ends.'],
        heading: ['一颗恒星留下的哑铃', 'A dumbbell left by a star'],
        body: ['先看照片里最亮的两瓣，再看它们之间更淡的外缘。中央的恒星曾经把外层气体抛向太空，如今留下的炽热星核仍在照亮这些气体。', 'Start with the two bright lobes, then trace the fainter rim between them. The central star once shed its outer layers into space. Its hot exposed core still lights up the gas.'],
        related: 'M57', photo: 'eso9846a', credit: 'ESO/I. Appenzeller, W. Seifert, O. Stahl, M. Zamani'
    }, {
        id: 'M17', ra: 275.1083, dec: -16.1767, mag: 6, field: 6, constellation: 'Sgr',
        kind: 'nebula', type: ['发射星云', 'Emission nebula'], names: ['欧米伽星云', 'Omega Nebula'],
        aliases: ['天鹅星云', '欧米茄星云', '马蹄星云', 'Swan Nebula', 'Horseshoe Nebula', 'NGC 6618'],
        distance: ['5500 光年', '5,500 ly'], highlight: ['鹰状星云', 'Eagle Nebula'],
        intro: ['从鹰状星云向南约 2.5°，在人马座一带用望远镜找一道明亮的短条。试着看清一端弯回去的小钩。', 'Move about 2.5° south from the Eagle Nebula into Sagittarius. Look through a telescope for a bright bar and try to make out the hook that curves back at one end.'],
        heading: ['天鹅的脖子在哪里？', 'Can you see the swan?'],
        body: ['把亮条看作浮在水面的身体，弯钩就像天鹅的长颈。照片显示，在目镜里能辨认的轮廓以外，还铺着大片被年轻恒星照亮的气体。', 'Imagine the bar as a body floating on water and the hook as the swan’s long neck. The photograph reveals glowing gas lit by young stars far beyond the outline visible through the eyepiece.'],
        related: 'M16', photo: 'eso1119a', credit: 'ESO/INAF-VST/OmegaCAM. Acknowledgement: OmegaCen/Astro-WISE/Kapteyn Institute'
    }, {
        id: 'NGC 7293', ra: 337.4107, dec: -20.8372, mag: 7.3, field: 4, constellation: 'Aqr',
        source: caldwell(63), kind: 'nebula', type: ['行星状星云', 'Planetary nebula'], names: ['螺旋星云', 'Helix Nebula'],
        aliases: ['螺旋状星云', '上帝之眼', '上帝的眼睛', '神之眼', 'Eye of God', 'C63', 'Caldwell 63'],
        distance: ['650 光年', '650 ly'], highlight: ['北落师门', 'Fomalhaut'],
        intro: ['从北落师门向西北移约一拳的距离，在宝瓶座里用低倍望远镜寻找一片很淡的圆光。选没有月光、远离灯火的夜晚。', 'Look about a fist northwest of Fomalhaut in Aquarius. Use low power to search for a faint round glow on a moonless night away from city lights.'],
        heading: ['为什么看起来像一只眼睛？', 'Why does it look like an eye?'],
        body: ['从我们的方向看去，层层气体围成一圈明亮的环，里面的光淡得多。看向“瞳孔”中央，那颗小小的白矮星正是抛出这些气体的恒星留下的星核。', 'From our viewpoint the layers of gas form a bright ring around a much fainter centre. Look into the pupil for a tiny white dwarf, the exposed core of the star that shed the gas.'],
        related: 'M57', photo: 'eso0907a', credit: 'ESO'
    }, {
        id: 'B33', ra: 85.2458, dec: -2.4583, mag: null, field: 3, constellation: 'Ori',
        source: 'https://science.nasa.gov/image-article/apod-2022-december-29-horsehead-and-flame/',
        kind: 'nebula', type: ['暗星云', 'Dark nebula'], names: ['马头星云', 'Horsehead Nebula'],
        aliases: ['马首星云', '巴纳德33', 'Barnard 33', 'Horse Head Nebula'],
        distance: ['1500 光年', '1,500 ly'], highlight: ['参宿一', 'Alnitak'],
        intro: ['找到猎户座腰带东端的参宿一。马头就在它以南约半度，差不多隔着一个满月的宽度。这个暗影很难目视，先在照片里认一认。', 'Find Alnitak at the eastern end of Orion’s Belt. The Horsehead is about half a degree south, one full Moon away. This shadow is hard to see at the eyepiece, so try the photograph first.'],
        heading: ['在红光里找剪影', 'A silhouette against red light'],
        body: ['沿着红色背景的边缘找马鼻和鬃毛。浓密的尘埃遮住了后方发光星云 IC 434 的光，才显出马头的轮廓。这里看的是遮光形成的暗影，因此卡片没有列出视星等。', 'Trace the nose and mane against the red glow of IC 434. Dense dust blocks light from that nebula behind it. We see the Horsehead in silhouette, so no apparent magnitude is listed here.'],
        related: 'M78', photo: 'eso0202a', credit: 'ESO'
    }, {
        id: 'NGC 3372', ra: 161.28, dec: -59.6846, mag: 4.8, field: 6, constellation: 'Car',
        source: caldwell(92), kind: 'nebula', type: ['发射星云', 'Emission nebula'], names: ['船底座大星云', 'Carina Nebula'],
        aliases: ['海山二星云', '船底座星云', '船底座η星云', 'Eta Carinae Nebula', 'C92', 'Caldwell 92'],
        distance: ['7500 光年', '7,500 ly'], highlight: ['南十字座', 'Southern Cross'],
        intro: ['在南半球，沿着银河从南十字座往西扫。在船底座，一大片亮雾在暗夜里用肉眼就能看见。双筒镜能帮你找出亮雾间的暗道。', 'From southern skies, sweep west along the Milky Way from the Southern Cross. Under dark skies the bright haze in Carina is visible to the naked eye. Binoculars reveal dark lanes across it.'],
        heading: ['沿着尘埃带找海山二', 'Through the dust to Eta Carinae'],
        body: ['照片里，弯曲的尘埃带把明亮的气体隔成几片。在星云最亮的区域附近，藏着海山二。这个由两颗大质量恒星组成的系统，正不断向周围吹出强劲的星风。', 'Curving dust lanes divide the glowing gas into patches. Near the brightest part of the nebula lies Eta Carinae, a pair of massive stars blowing powerful winds into their surroundings.'],
        related: 'M42', photo: 'eso0905a', credit: 'ESO'
    }
];
const colors = { cluster: '#90d8e2', nebula: '#eab3ca', galaxy: '#e9cb92' };
export function deepSkyCatalog(patterns) {
    const entries = {};
    const targets = objects.map(o => {
        const constellation = patterns.find(s => s[0] === o.constellation);
        const aliases = [...o.aliases, ...o.type];
        if (/^M\d+$/.test(o.id))
            aliases.push('Messier ' + o.id.slice(1), '梅西耶' + o.id.slice(1));
        // The chart uses a finite numeric slot for fixed targets. Keep the
        // catalogue value separate so a dark silhouette has no reported magnitude.
        const target = [o.id, o.ra, o.dec, o.mag ?? 0, ...o.names, null, aliases];
        target.deepSky = { kind: o.kind, fitFov: o.field, magnitude: o.mag };
        function copy(i) {
            return {
                subtitle: o.type[i] + '  ·  ' + constellation[i === 0 ? 4 : 5],
                intro: o.intro[i], highlights: [o.highlight[i]],
                facts: [[i ? 'Magnitude' : '视星等', o.mag?.toFixed(1) ?? '—'], [i ? 'Distance ≈' : '约距地球', o.distance[i]], [i ? 'Catalogue' : '星表编号', o.id]],
                sections: [[o.heading[i], o.body[i]]]
            };
        }
        entries[o.id] = { zh: copy(0), en: copy(1), guide: o.guide, related: o.related, accent: colors[o.kind],
            source: o.source ?? 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-' + o.id.slice(1) + '/',
            photo: { src: 'deep-sky/' + o.photo + '.jpg', credit: o.credit } };
        return target;
    });
    return { targets, entries };
}
// Use a chart symbol until the image resolves. Keep names clear of the subject.
export function drawDeepSky(ctx, star, x, y, w, h, name, font, selected, occupied, extent = 0) {
    const kind = star.deepSky.kind;
    const color = selected ? '#f4d69a' : colors[kind];
    const boxes = [{ x, y, width: 18 }];
    occupied.push(boxes[0]);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = '#021121';
    ctx.shadowBlur = 3;
    if (!extent) {
        ctx.beginPath();
        if (kind === 'galaxy')
            ctx.ellipse(x, y, 9, 4, -.55, 0, Math.PI * 2);
        else if (kind === 'cluster') {
            ctx.setLineDash([2, 3]);
            ctx.arc(x, y, 8, 0, Math.PI * 2);
        }
        else
            ctx.rect(x - 6, y - 6, 12, 12);
        ctx.stroke();
        ctx.setLineDash([]);
    }
    if (name) {
        ctx.font = '500 12px ' + font;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const width = ctx.measureText(name).width;
        const offset = width / 2 + Math.max(14, extent + 6), vertical = Math.max(22, extent + 14);
        for (const [dx, dy] of [[offset, 0], [-offset, 0], [0, -vertical], [0, vertical]]) {
            const cx = x + dx, cy = y + dy;
            if (cx < width / 2 + 4 || cx > w - width / 2 - 4 || cy < 10 || cy > h - 10)
                continue;
            if (occupied.some(b => Math.abs(b.y - cy) < 18 && Math.abs(b.x - cx) < (width + b.width) / 2 + 4))
                continue;
            ctx.lineWidth = 3;
            ctx.strokeStyle = 'rgba(4,10,19,.85)';
            ctx.strokeText(name, cx, cy);
            ctx.fillStyle = color;
            ctx.fillText(name, cx, cy);
            const box = { x: cx, y: cy, width };
            boxes.push(box);
            occupied.push(box);
            break;
        }
    }
    ctx.restore();
    return boxes;
}
