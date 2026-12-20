// Ordered by the edges of the Winter Hexagon, then by distance from the Sun.
// https://hk.space.museum/tc/web/spm/resources/teachers-corner/starry-sky-of-the-four-seasons.html
// https://science.nasa.gov/solar-system/planets/
export type TourStop={target:string,intro:string}
export type SavedTour={id:string,title:string,stops:TourStop[]}
export type Itinerary={title:string,stops:TourStop[],overview?:string}
type Route={zh:string,en:string,aliases:string[],stops:[string,string,string][],overview?:[string,string]}
const winter:Route={
    zh:'冬季大钻石',en:'Winter Hexagon',
    aliases:['冬季六边形','冬季大六边形','冬季大椭圆','冬季钻石','Winter Diamond','Winter Circle'],
    stops:[
        ['HIP 37826','先看金线连起的六颗亮星，像不像一颗大钻石？找到双子座的北河三，沿金线往南看，下一角就是小犬座的南河三。',
            'Trace the six stars joined by gold lines. Find Pollux in Gemini, then follow the edge south to Procyon in Canis Minor.'],
        ['HIP 37279','正中这颗是小犬座的南河三。沿金线再往南看，最亮的那颗就是天狼星。它们和猎户座的参宿四组成了冬季大三角。',
            'Procyon in Canis Minor is in the center. Follow the line south to Sirius, the brightest star. Together with Betelgeuse they form the Winter Triangle.'],
        ['HIP 32349','再向南，找到夜空中最亮的恒星。大犬座的天狼星是钻石最南端的一角，从这里开始，我们要折回北边了。',
            'Look farther south for the brightest star in the night sky. Sirius in Canis Major marks the southern tip. From here we turn north.'],
        ['HIP 24436','看猎户座腰带的两侧。猎人脚边蓝白色的参宿七，正好和肩头橙红色的参宿四斜斜相对。',
            'Look across Orion’s Belt. Blue-white Rigel at the hunter’s foot lies diagonally opposite orange-red Betelgeuse at his shoulder.'],
        ['HIP 21421','找一组排成 V 字的星。顺着其中一边看过去，橙红的毕宿五就像金牛的一只眼睛。',
            'Trace the V of stars in Taurus. Orange Aldebaran marks one eye of the bull at the tip of one arm.'],
        ['HIP 24608','我们到了御夫座。五车二是这六颗星里最靠北的一颗。试着把它连回起点北河三，再看一眼全景。',
            'Capella in Auriga is the northernmost of the six. Trace the last edge back to Pollux to complete the hexagon.']
    ],
    overview:['沿金线从北河三绕一圈。六个角各属于一个星座，围在里面的那颗橙红色亮星是猎户座的参宿四。',
        'Follow the gold line from Pollux. Each corner belongs to a different constellation. The red-orange star inside is Betelgeuse in Orion.']
}
const planets:Route={
    zh:'五大行星',en:'Five bright planets',aliases:['五颗行星','太阳系行星','行星之旅','行星游览','Planet tour'],
    stops:[
        ['Mercury','水星绕太阳一圈只要 88 个地球日。它在天空中总离太阳不远，傍晚找它时，一定要等太阳完全落下。',
            'Mercury orbits the Sun in just 88 Earth days. It stays close to the Sun in our sky. For an evening sighting, wait until after sunset.'],
        ['Venus','清晨的启明星和傍晚的长庚星，其实都是金星。隔几个月用望远镜再看，它也会像月亮一样变换盈亏。',
            'The morning star and the evening star are both Venus. Through a telescope, its phases change over months, much like the Moon’s.'],
        ['Mars','肉眼看火星，先留意它的橙红色。火星尘土里的含铁矿物氧化生锈，给这颗行星染上了红色。',
            'Look for the reddish tint of Mars. Iron minerals in the dust on its surface have oxidized, giving the planet its rusty color.'],
        ['Jupiter','用小望远镜看木星，两侧常有几颗小光点排成一线。隔一晚再看，四颗伽利略卫星就会换个队形。',
            'A small telescope often shows tiny lights in a line beside Jupiter. Look again the next night to see how its four Galilean moons have moved.'],
        ['Saturn','肉眼看土星只是一点光。望远镜里连成一片的光环，其实由无数绕着土星运行的冰粒和碎块组成。',
            'Saturn looks like a point of light to the eye. The rings a telescope reveals are made of countless pieces of ice and rock orbiting the planet.']
    ]
}
const routes={'winter-hexagon':winter,planets}
export type RouteId=keyof typeof routes
const ids=Object.keys(routes) as RouteId[]
const normalize=(name:string)=>name.toLowerCase().replace(/\s/g,'')
export function findTours(query:string,zh:boolean){
    const q=normalize(query)
    if(q.length<2)return []
    return ids.flatMap(route=>{
        const r=routes[route]
        return [r.zh,r.en,...r.aliases,'星际游览','sky tour'].some(s=>normalize(s).includes(q))
            ?[{route,title:zh?r.zh:r.en,count:r.stops.length}]:[]
    })
}
export function itinerary(route:RouteId,zh:boolean):Itinerary{
    const r=routes[route]
    return {title:zh?r.zh:r.en,overview:r.overview?.[zh?0:1],
        stops:r.stops.map(([target,cn,en])=>({target,intro:zh?cn:en}))}
}

export function builtinRoute(name:string){
    const key=normalize(name)
    return ids.find(id=>{
        const r=routes[id]
        return [id,r.zh,r.en,...r.aliases].some(alias=>normalize(alias)===key)
    })
}

// Only match a standalone request. Leave extra constraints to the model.
export function tourCommand(prompt:string,lookup?:(title:string)=>string|undefined){
    const text=normalize(prompt).replace(/[。！!？?]+$/,'')
    const name=text.match(/^(?:请[，,]?)?(?:我想|我要|帮我|带我去?|给我|我们来)?(?:找找|找到|找|看看|看|游览|游历|寻找|参观)(?:一下|下)?(.+)$/)?.[1]
        ??text.match(/^(?:请问[，,]?)?(.+)在(?:哪里|哪儿|哪|何处)$/)?.[1]
    return name?builtinRoute(name)??lookup?.(name):undefined
}
