import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadPlates} from '../web/assets/js/plates.js'
import {localFrame,screenProject} from '../web/assets/js/sky.js'
import {landscape} from '../web/assets/js/landscape.js'

// Pan past a tiny cross on the celestial sphere. Its arms must stay equally
// long and perpendicular even at the far edge of a tall or wide screen.
for(const [w,h] of [[411,923],[923,411]])for(const fov of [64,80,110]){
    const view={az:359.9,alt:0}
    const project=screenProject(view,0,fov,w,h,true)
    const {ray}=landscape(view,fov,w,h,true)
    assert.ok(Math.abs(ray(w/2+Math.min(w,h)/2,h/2).az-view.az-fov/2)<1e-8)
    assert.ok(project({az:view.az+180,alt:0}).depth<0)
    for(const [x,y] of [[w/2,h/2],[w/2,0],[0,h/2],[w*.95,h*.05],[w,0]]){
        const p=ray(x,y)
        const step=.0001,da=step/Math.cos(p.alt*Math.PI/180)
        const east=project({...p,az:p.az+da}),west=project({...p,az:p.az-da})
        const north=project({...p,alt:p.alt+step}),south=project({...p,alt:p.alt-step})
        const a=east.x-west.x,b=east.y-west.y,c=north.x-south.x,d=north.y-south.y
        const ratio=Math.hypot(a,b)/Math.hypot(c,d)
        assert.ok(Math.abs(ratio-1)<1e-6,`edge stretch at ${fov}°: ${ratio}`)
        assert.ok(Math.abs(a*c+b*d)<1e-6*(a*a+b*b))
    }
}

// At the default zoom, looking almost straight up used to bring the
// opposite horizon back into the top corners of a phone screen.
const high=landscape({az:180,alt:85},80,411,923,true)
for(const x of [0,205.5,411])assert.ok(high.ray(x,0).alt>0)

// Check that both projections invert the same rays across north and the poles.
for(const fixed of [true,false])for(const alt of [-90,-89,20,89,90])for(const fov of [64,80,110]){
    const view={az:359.9,alt}
    const project=screenProject(view,0,fov,411,923,fixed)
    const {ray}=landscape(view,fov,411,923,fixed)
    for(const x of [0,205.5,411])for(const y of [0,461.5,923]){
        const p=project(ray(x,y))
        assert.ok(p.depth>0&&Math.hypot(p.x-x,p.y-y)<1e-8)
    }
}

// Compare the per-frame basis against the full spherical solution for every
// catalogued star. Test both camera models around the north seam and poles.
const catalog=JSON.parse(readFileSync(new URL('../web/assets/catalog.json',import.meta.url)))
for(const fixed of [true,false])for(const lat of [-86,0,31,89]){
    const sky=localFrame({lat,lon:120},Date.UTC(2026,5,21,15))
    const project=screenProject({az:359.9,alt:lat},0,64,411,923,fixed)
    const fast=project.fromAxes([sky(0,0),sky(90,0),sky(0,90)])
    for(const [,ra,dec] of catalog.stars){
        const a=ra*Math.PI/180,d=dec*Math.PI/180
        const p=project(sky(ra,dec)),q=fast(Math.cos(a)*Math.cos(d),Math.sin(a)*Math.cos(d),Math.sin(d))
        assert.equal(p.depth>0,q.depth>0)
        if(p.x>=-50&&p.x<461&&p.y>=-50&&p.y<973)assert(Math.hypot(p.x-q.x,p.y-q.y)<1e-7)
    }
}

// Culling must retain stars in the rectangular padding, including the corners
// and Float32 vectors at maximum zoom. The unculled projector is the oracle.
for(const fixed of [true,false])for(const fov of [.001,2,8,64,110]){
    for(const [w,h,alt] of [[411,923,89],[923,411,-63],[320,1220,0]]){
        const sky=localFrame({lat:31,lon:120},Date.UTC(2026,5,21,15))
        const view={az:359.9,alt}
        const fast=screenProject(view,0,fov,w,h,fixed).fromAxes([sky(0,0),sky(90,0),sky(0,90)])
        const within=fast.inField(50)
        let kept=0
        for(const [,ra,dec] of catalog.stars){
            const a=ra*Math.PI/180,d=dec*Math.PI/180
            const v=[Math.cos(a)*Math.cos(d),Math.sin(a)*Math.cos(d),Math.sin(d)]
            const p=fast(...v)
            if(within(...v))kept++
            else assert.ok(p.depth<=0||p.x< -50||p.y< -50||p.x>w+50||p.y>h+50)
        }
        if(fov<=8)assert.ok(kept<catalog.stars.length/10)
        const local=screenProject(view,0,fov,w,h,fixed).fromAxes([{az:0,alt:0},{az:90,alt:0},{az:0,alt:90}])
        const {ray}=landscape(view,fov,w,h,fixed)
        for(const x of [-50,w/2,w+50])for(const y of [-50,h/2,h+50]){
            const dir=ray(x,y),a=dir.az*Math.PI/180,d=dir.alt*Math.PI/180
            const v=new Float32Array([Math.cos(a)*Math.cos(d),Math.sin(a)*Math.cos(d),Math.sin(d)])
            assert.ok(local.inField(50)(...v))
        }
    }
}

// Count writes, including assigning the same value to an attribute twice.
let writes=0
const watch=obj=>new Proxy(obj,{set(target,key,value){
    writes++
    return Reflect.set(target,key,value)
}})
const images=[]
const layer=watch({hidden:true,append(image){images.push(image)}})
globalThis.document={createElement:()=>watch({style:watch({}),remove(){images.splice(images.indexOf(this),1)},removeAttribute(key){delete this[key]}})}
const stars=[['HIP 1',0,0],['HIP 2',12,0],['HIP 3',0,12]]
const anchors=[[1,0,0],[2,1,0],[3,0,1]]
const plates=[{id:'A',image:'a.webp',anchors},{id:'B',image:'b.webp',anchors,triangles:[[0,1,2]]}]
for(const id of ['C','D','E','F'])plates.push({id,image:id+'.webp',anchors})
globalThis.fetch=async()=>({json:async()=>({plates})})
const atlas=await loadPlates(layer,{stars},'test/theme.json')
const frame=localFrame({lat:33,lon:116},Date.UTC(2026,11,19))
const center=frame(5,5)
function draw(id,view=center,weight=1){
    const weights=new Map(id?[[id,weight]]:[])
    const args=[weights,frame,screenProject(view,0,64,411,923),view,411,923,64,true]
    atlas.draw(...args)
    writes=0
    atlas.draw(...args)
    assert.equal(writes,0,'a repeated draw must leave the DOM untouched')
}
assert.equal(images.length,0)
draw('A')
assert.equal(images[0].src,'test/a.webp')
assert.equal(images.length,1)
atlas.draw(new Map(),frame,screenProject(center,0,64,411,923),center,411,923,64,true,true)
assert.ok(layer.hidden&&images[0].hidden)
draw('A')
assert.equal(images.length,1)
draw('B',center,.5)
assert.ok(images[0].hidden&&!images[1].hidden&&!layer.hidden)
assert.equal(images[1].style.opacity,'0.5')
draw('B',{az:center.az+165,alt:-center.alt})
assert.ok(images.every(image=>image.hidden))
draw('A')
assert.ok(!images[0].hidden&&images[1].hidden)
for(const id of ['C','D','E','F'])draw(id)
assert.equal(images.length,4)
assert(!images.some(i=>i.src==='test/a.webp'))
draw('A')
assert.equal(images.length,4)
assert.equal(images.find(i=>!i.hidden).style.zIndex,'1')
draw('')
assert.ok(layer.hidden)
assert.equal(images.length,0)
console.log('Ray round trips, lazy plate loading, visibility and duplicate DOM writes passed')
