import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {drawStarLines,lineReveal} from '../web/assets/js/line-reveal.js'
import {parse} from '../web/assets/js/vendor/smol-toml/index.js'
import {importPreferences} from '../web/assets/js/preferences.js'

const asset=name=>readFileSync(new URL('../web/assets/'+name,import.meta.url),'utf8')
const catalog=JSON.parse(asset('catalog.json'))
const config=parse(asset('fieldsky.config.toml'))
const step=config.features.centerLines.stepMs
assert.equal(config.features.centerLines.initial,true)
assert.equal(config.features.lines.initial,false)
assert.ok(step>0)
const cap=config.features.centerLines.maxDurationMs
const reveal=lineReveal(catalog,step,cap)
const canonical=edges=>edges.map(([a,b])=>[Math.min(a,b),Math.max(a,b)].join(':')).sort()
let now=0,total=0,longest=0
for(const [id,[start,count]] of Object.entries(catalog.groups)){
    const first=reveal(id,now)
    const edges=catalog.lines.slice(start,start+count)
    assert.equal(first.progress,0)
    assert.deepEqual(first.stars,new Set(edges.flat().map(n=>'HIP '+n)))
    assert.deepEqual(canonical(first.layers.flat()),canonical(edges),id)
    const duration=Math.min(cap,first.layers.length*step)
    longest=Math.max(duration,longest)
    for(let i=0;i<first.layers.length;i++){
        const frame=reveal(id,now+(i+.5)*duration/first.layers.length)
        assert.ok(frame.active&&Math.abs(frame.progress-i-.5)<1e-8)
        assert.ok(frame.layers[i].length)
    }
    now+=duration
    const done=reveal(id,now)
    assert.equal(done.progress,first.layers.length)
    assert.equal(done.active,false)
    assert.deepEqual(reveal(id,now+=1000),done)
    total+=count
}
assert.equal(total,catalog.lines.length)
assert.equal(longest,cap)
const all=reveal(undefined,now)
assert.deepEqual(all.layers,[catalog.lines])
assert.equal(all.active,false)
assert.equal(reveal('Cyg',now).progress,0)
assert.equal(lineReveal(catalog,0)('Cyg',now).active,false)
assert.equal(lineReveal(catalog,step,0)('Cyg',now).active,false)
assert.equal(reveal('unknown',now).progress,0)
// Reversed edges, branches, a cycle and a detached pair start from their own centers.
const graph={groups:{test:[0,7]},lines:[[2,1],[1,3],[4,1],[2,3],[5,4],[6,3],[7,8]]}
const sample=lineReveal(graph)('test',0)
assert.deepEqual(sample.layers,[[[1,2],[1,3],[1,4],[7,8]],[[2,3],[4,5],[3,6]]])
assert.equal(reveal('Cyg',now).progress,0)
console.log('Longest reveal:',longest,'ms')
importPreferences(config,{lines:true,centerLines:false})
assert.equal(config.features.centerLines.initial,false)
assert.equal(config.features.lines.initial,true)
console.log(Object.keys(catalog.groups).length,'constellations,',total,'segments passed')

// The fade stays anchored to the stars as the leading edge advances.
const fade=config.features.constellations.lineFadePx
assert.equal(fade,12)
const points=new Map([['HIP 1',{x:0,y:0}],['HIP 2',{x:100,y:0}],['HIP 3',{x:0,y:10}]])
const gradients=[],ends=[],strokes=[]
const pen={
    beginPath(){},moveTo(){},lineTo(x,y){ends.push([x,y])},
    stroke(){strokes.push(this.strokeStyle)},
    createLinearGradient(...axis){
        const stops=[]
        gradients.push({axis,stops})
        return {addColorStop(t,color){stops.push([t,color])}}
    }
}
drawStarLines(pen,points,[[1,2],[1,1],[1,4]],'#91bdcd',fade,120,.5)
assert.deepEqual(ends,[[50,0]])
assert.deepEqual(gradients,[{axis:[0,0,100,0],stops:[
    [.03,'#91bdcd00'],[.12,'#91bdcd'],[.88,'#91bdcd'],[.97,'#91bdcd00']
]}])
// A short pair still has a full-strength middle. Reject the projection seam.
drawStarLines(pen,points,[[1,3],[1,2]],'#efcf91aa',fade,100)
assert.deepEqual(ends.at(-1),[0,10])
assert.deepEqual(gradients[1].stops,[
    [.1,'#efcf9100'],[.4,'#efcf91aa'],[.6,'#efcf91aa'],[.9,'#efcf9100']
])
drawStarLines(pen,points,[[1,2],[1,3]],'#91bdcd',0,Infinity)
assert.equal(gradients.length,2)
assert.equal(strokes.length,3)
assert.equal(strokes.at(-1),'#91bdcd')
