type Label=[date:string,title:string,lead:string]
type Story={zh:Label,en:Label,source:string,world?:boolean}
export type History={
    events:Record<number,Story[]>
    periods?:(Story&{from:number,to:number})[]
}

export function yearLabel(year:number,zh:boolean){
    if(year<=0)return zh?'公元前 '+(1-year)+' 年':(1-year)+' BCE'
    return zh?(year<1000?'公元 ':'')+year+' 年':year+(year<1000?' CE':'')
}

export function annualRecords(data:History,year:number){
    return (data.events[year]??[]).slice(0,5)
}

export function annualEvents(data:History,year:number,zh:boolean){
    return annualRecords(data,year).map(e=>e[zh?'zh':'en'])
}

// Prefer a specific undertaking over a dynasty-wide account. Never borrow a dated
// event from a neighbouring year or present the background as a same-year record.
export function eraRecords(data:History,year:number){
    const matches=(data.periods??[]).filter(e=>e.from<=year&&year<=e.to)
        .sort((a,b)=>(a.to-a.from)-(b.to-b.from))
    // If both are available, give a local and a global view of the same era.
    const first=matches[0]
    if(!first)return []
    const second=matches.find(e=>!!e.world!==!!first.world)??matches[1]
    return second?[first,second]:[first]
}

export function eraStories(data:History,year:number,zh:boolean){
    return eraRecords(data,year).map(e=>e[zh?'zh':'en'])
}
