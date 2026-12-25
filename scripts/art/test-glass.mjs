import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {triangleMatrix} from '../../web/assets/js/plates.js'
import {localFrame,screenProject} from '../../web/assets/js/sky.js'

const read=name=>JSON.parse(readFileSync('web/assets/'+name+'.json'))
const catalog=read('catalog')
const stars=new Map(catalog.stars.map(([name,r,d])=>[Number(name.slice(4)),[r,d]]))
const frame=localFrame({lat:30,lon:120},Date.UTC(2026,11,12))
for(const {id,anchors,triangles} of read('themes/glass/theme').plates){
    const [start,count]=catalog.groups[id]
    const ids=new Set(catalog.lines.slice(start,start+count).flat())
    assert.deepEqual(new Set(triangles.flat().map(i=>anchors[i][0]).filter(Boolean)),ids)
    const center=frame(...stars.get(anchors[0][0]))
    for(const fixed of [true,false])for(const offset of [0,12,-12]){
        const project=screenProject({...center,az:center.az+offset},0,50,1080,2400,fixed)
        for(const indices of triangles){
            const source=indices.map(i=>({x:anchors[i][1]*512,y:anchors[i][2]*512}))
            const dest=indices.map(i=>anchors[i][0]?project(frame(...stars.get(anchors[i][0]))):source[indices.indexOf(i)])
            const [a,b,c,d,e,f]=triangleMatrix(source,dest)
            source.forEach(({x,y},i)=>{
                assert.ok(Math.hypot(a*x+c*y+e-dest[i].x,b*x+d*y+f-dest[i].y)<1e-6)
            })
        }
    }
    console.log(id,ids.size,'stars aligned')
}
