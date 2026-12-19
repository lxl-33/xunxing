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
    }
];
const colors = { cluster: '#90d8e2', nebula: '#eab3ca', galaxy: '#e9cb92' };
export function deepSkyCatalog(patterns) {
    const entries = {};
    const targets = objects.map(o => {
        const constellation = patterns.find(s => s[0] === o.constellation);
        const aliases = [...o.aliases, 'Messier ' + o.id.slice(1), '梅西耶' + o.id.slice(1), ...o.type];
        const target = [o.id, o.ra, o.dec, o.mag, ...o.names, null, aliases];
        target.deepSky = { kind: o.kind, fitFov: o.field };
        function copy(i) {
            return {
                subtitle: o.type[i] + '  ·  ' + constellation[i === 0 ? 4 : 5],
                intro: o.intro[i], highlights: [o.highlight[i]],
                facts: [[i ? 'Magnitude' : '视星等', o.mag.toFixed(1)], [i ? 'Distance ≈' : '约距地球', o.distance[i]], [i ? 'Catalogue' : '星表编号', o.id]],
                sections: [[o.heading[i], o.body[i]]]
            };
        }
        entries[o.id] = { zh: copy(0), en: copy(1), guide: o.guide, related: o.related, accent: colors[o.kind],
            source: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-' + o.id.slice(1) + '/',
            photo: { src: 'deep-sky/' + o.photo + '.jpg', credit: o.credit } };
        return target;
    });
    return { targets, entries };
}
// These are chart symbols, independent of the star magnitude limit and lens.
// Keep their centres clear so the actual stars (especially M45) remain visible.
export function drawDeepSky(ctx, star, x, y, w, h, name, font, selected, occupied) {
    const kind = star.deepSky.kind;
    const color = selected ? '#f4d69a' : colors[kind];
    const boxes = [{ x, y, width: 18 }];
    occupied.push(boxes[0]);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = '#021121';
    ctx.shadowBlur = 3;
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
    if (name) {
        ctx.font = '500 12px ' + font;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const width = ctx.measureText(name).width;
        const offset = width / 2 + 14;
        for (const [dx, dy] of [[offset, 0], [-offset, 0], [0, -22], [0, 22]]) {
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
