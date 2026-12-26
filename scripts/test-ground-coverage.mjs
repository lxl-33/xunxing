import assert from 'node:assert/strict'
import {groundRows,motionResolution} from '../web/assets/js/terrain.js'
import {landscape} from '../web/assets/js/landscape.js'
import {focalLength,rad} from '../web/assets/js/sky.js'

const quality=motionResolution(.65)
for(const t of [0,16,48,64,80,96,128])assert.equal(quality(t,true),1)
assert.equal(quality(160,true),.65)
assert.equal(quality(176,true),.65)
assert.equal(quality(335,false),.65)
assert.equal(quality(336,false),1)
assert.equal(quality(999,true),1)
const disabled=motionResolution(1)
for(const t of [0,60,120,180])assert.equal(disabled(t,true),1)

// Check the excluded strip against the inverse sky projection, including
// the overscan texels, a level river and views extending past the zenith.
let samples=0
for(const fixed of [true,false])for(const [w,h] of [[411,923],[960,420],[390,1700],[540,540]]){
    for(const fov of [.001,15,64,110])for(let alt=-90;alt<=90;alt+=3){
        const focal=focalLength(fov,w,h,fixed)
        const scale=Math.min(2,1920/Math.max(w,h))
        const width=Math.round(w*scale),height=Math.round(h*scale)
        const rows=groundRows(alt,focal,w,h,width,height,fixed)
        assert.ok(Number.isInteger(rows)&&rows>=0&&rows<=height+2)
        if(alt===81&&fov===15)assert.equal(rows,0)
        if(rows===height+2)continue
        const {ray}=landscape({az:0,alt},fov,w,h,fixed)
        for(let i=0;i<=12;i++)for(let j=0;j<=12;j++){
            const x=((width+2)*i/12-1)*w/width
            const y=((height+2-rows)*j/12-1)*h/height
            assert.ok(ray(x,y).alt*rad>.393)
            if(fixed)assert.ok(2*Math.tan(alt*rad/2)+(h/2-y)/focal>.393)
            samples++
        }
    }
}
const rows=groundRows(14,focalLength(64,411,923,true),411,923,822,1846,true)
assert.ok(rows>0&&rows<1848*.65)
console.log(samples,'sky samples passed, default foreground rows',rows,'of 1848')
