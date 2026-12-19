type Label=[date:string,title:string,lead:string]
type Eclipse=[mmdd:number,type:'A'|'T'|'P'|'H',durationOrNegativeMagnitude:number,latitude:number]
export type History={
    events:Record<number,{zh:Label,en:Label,source:string}[]>
    physics:Record<number,string[]>
    eclipses:Record<number,Eclipse[]>
}

export function yearLabel(year:number,zh:boolean){
    if(year<=0)return zh?'公元前 '+(1-year)+' 年':(1-year)+' BCE'
    return zh?(year<1000?'公元 ':'')+year+' 年':year+(year<1000?' CE':'')
}

export function annualEvents(data:History,year:number,zh:boolean){
    const rows:Label[]=(data.events[year]??[]).map(e=>e[zh?'zh':'en'])
    const winners=data.physics[year]
    if(winners)rows.push([String(year),zh?'诺贝尔物理学奖':'Nobel Prize in Physics',
        zh?winners.join('、')+' 获得这一年的物理学奖。':'Awarded to '+winners.join(', ')+'.'])
    if(rows.length>=3)return rows
    const types=zh?{A:'日环食',T:'日全食',P:'日偏食',H:'全环食'}:
        {A:'Annular solar eclipse',T:'Total solar eclipse',P:'Partial solar eclipse',H:'Hybrid solar eclipse'}
    const eclipses=data.eclipses[year]??[]
    for(const [md,type,value,lat] of eclipses){
        if(rows.length>=5)break
        const m=Math.floor(md/100),day=md%100
        const date=zh?m+'月'+day+'日':'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[m-1]+' '+day
        const seconds=value%60,minutes=Math.floor(value/60)
        const duration=(minutes?minutes+(zh?' 分 ':' min '):'')+seconds+(zh?' 秒':' s')
        const phase=type==='A'?(zh?'环食':'annularity'):(zh?'全食':'totality')
        const where=zh?(lat<0?'南纬':'北纬')+Math.abs(lat)+'°':Math.abs(lat)+'°'+(lat<0?'S':'N')
        const text=value<0?(zh?'食甚地点在'+where+'附近，食分约为 ':'Greatest eclipse near '+where+' reached magnitude ')+(-value).toFixed(3)+(zh?'。':'.'):
            zh?'在'+where+'附近的食甚地点，'+phase+'持续约 '+duration+'。':'At greatest eclipse near '+where+', '+phase+' lasted about '+duration+'.'
        rows.push([date,types[type],text])
    }
    return rows
}
