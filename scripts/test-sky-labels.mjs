import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {constellationMap} from '../web/assets/js/boundaries.js'

globalThis.fetch=async file=>({json:async()=>JSON.parse(readFileSync(new URL('../web/assets/'+file,import.meta.url)))})
const map=await constellationMap('zh')
const ctx={save(){},restore(){},measureText:()=>({width:42}),strokeText(){},
    fillText(name,x,y){assert.deepEqual(map.boxes.get('Leo'),{x,y,width:42})}}
const on=(_,enabled)=>Number(enabled)
const art=new Map([['Leo',{left:80,right:300,top:220,bottom:400}]])
function place(occupied=[],x=180,enabled=true){
    map.drawNames(ctx,()=>({}),()=>({x,y:300,depth:1}),390,820,occupied,false,on,enabled?new Set(['Leo']):undefined,art)
    return map.boxes.get('Leo')
}
const first=place()
assert.ok(first.y<210||first.y>410||first.x<55||first.x>325,'name covers the lion')
const moved=place([first])
assert.notDeepEqual(moved,first,'a star entering the previous slot must displace the label')
assert.equal(place([],180,false),undefined)
art.clear()
const point={x:180,y:300,width:10,height:10}
const plain=place([point])
assert.ok(Math.abs(plain.y-300)>=14||Math.abs(plain.x-180)>=30)
assert.equal(place([{x:195,y:410,width:390,height:820}]),undefined)
assert.equal(place([],900),undefined)
console.log('Constellation artwork, star clearance, hit boxes, crowding and hidden names passed')
// Adjacent plates can overlap along their transparent margins in all-art mode.
art.set('Leo',{left:80,right:300,top:220,bottom:400})
art.set('UMa',{left:20,right:360,top:0,bottom:210})
art.set('Hya',{left:20,right:360,top:410,bottom:700})
assert.ok(place(),'retain a label outside the figure when its neighbours overlap')
