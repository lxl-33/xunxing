import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {constellationMap} from '../web/assets/js/boundaries.js'
import {plateOutline} from '../web/assets/js/plate-outline.js'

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
// Adjacent plates can overlap along their transparent margins in all-art mode.
art.set('Leo',{left:80,right:300,top:220,bottom:400})
art.set('UMa',{left:20,right:360,top:0,bottom:210})
art.set('Hya',{left:20,right:360,top:410,bottom:700})
assert.ok(place(),'retain a label outside the figure when its neighbours overlap')

// The visible outline leaves a pocket above the shoulder, well inside
// the transparent corners of a rotated plate.
art.clear()
const body={left:80,right:300,top:326,bottom:400}
const head={left:248,right:300,top:220,bottom:340}
art.set('Leo',{left:80,right:300,top:220,bottom:400,parts:[body,head]})
const near=place()
assert.ok(Math.hypot(near.x-180,near.y-300)<38,'use the clear pocket instead of the outer image edge')
const displaced=place([{x:near.x,y:near.y,width:12,height:12}])
assert.ok(displaced&&Math.hypot(displaced.x-near.x,displaced.y-near.y)>=16)
for(const b of [body,head])for(const p of [near,displaced]){
    assert.ok(p.x+21<=b.left||p.x-21>=b.right||p.y+9<=b.top||p.y-9>=b.bottom)
}

// A single opaque cell moves with the image. Reprojection must not read the
// bitmap again, even when the plate rotates or changes scale.
let reads=0
globalThis.document={createElement:()=>({
    getContext(){return {
        clearRect(){},drawImage(){},
        getImageData:(_,__,w,h)=>{
            reads++
            const data=new Uint8ClampedArray(4*w*h)
            data[4*(w*h/4+w/2)+3]=255
            return {data}
        }
    }}
})}
const img={complete:false,naturalWidth:0}
const rotated=[[100,100,1],[100,196,1],[4,100,1]]
const box={}
plateOutline(box,img,rotated)
assert.equal(box.parts,undefined,'keep the full bounds until the artwork loads')
Object.assign(img,{complete:true,naturalWidth:512})
plateOutline(box,img,rotated)
assert.deepEqual(box.parts,[{left:74,right:76,top:148,bottom:150}])
const tilted={}
plateOutline(tilted,img,[[0,0,1],[96,0,2],[0,96,1]])
assert.equal(tilted.parts[0].left,32)
assert.ok(tilted.parts[0].top<16&&tilted.parts[0].bottom>16)
assert.equal(reads,1)
console.log('Constellation silhouettes, projection, star clearance, hit boxes, crowding and hidden names passed')
