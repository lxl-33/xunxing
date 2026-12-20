import assert from 'node:assert/strict'
import {zodiacalField} from '../web/assets/js/zodiacal-light.js'
import {solarDirections} from '../web/assets/js/solar.js'
import {localFrame} from '../web/assets/js/sky.js'
import {landscape} from '../web/assets/js/landscape.js'
import {galacticAxes} from '../web/assets/js/galaxy.js'

for(const lat of [-60,0,35,89]){
    const frame=localFrame({lat,lon:115},Date.UTC(2026,5,21))
    const axes=galacticAxes(frame)
    for(const a of axes)for(const b of axes){
        const dot=a.reduce((sum,k,i)=>sum+k*b[i],0)
        assert.ok(Math.abs(dot-Number(a===b))<.00002)
    }
    for(const fixed of [true,false]){
        const centre=frame(266.405,-28.9362)
        const ray=landscape(centre,64,390,820,fixed).ray(195,410)
        assert.ok(Math.abs(centre.alt-ray.alt)<1e-8&&Math.abs(centre.az-ray.az)<1e-8)
    }
}

// At Chengdu the spring evening cone slopes up in the west. The autumn
// morning cone is on the opposite horizon. Neither should light the ground.
const site={lat:30.5728,lon:104.0668}
for(const [time,az] of [['2026-03-19T20:35',277],['2026-09-10T05:25',78]]){
    const ms=Date.parse(time+'+08:00'),frame=localFrame(site,ms)
    const sky=solarDirections(site,ms),sun=sky.get('Sun')
    const glow=zodiacalField(frame,sun,sky.get('Moon'))
    const peak=glow({az,alt:8})
    assert.ok(peak>.7&&glow({az,alt:35})<peak*.25)
    assert.ok(glow({az:az+24,alt:8})<peak*.05)
    assert.equal(glow({az:az+180,alt:8}),0)
    assert.equal(glow({az,alt:-1}),0)
    const fullMoon=zodiacalField(frame,sun,{az:sun.az+180,alt:-sun.alt})
    assert.ok(fullMoon({az,alt:8})<peak*.3)
    const daylight=zodiacalField(frame,{az,alt:15})
    assert.equal(daylight({az,alt:8}),0)
}
console.log('Galactic axes, projection, zodiacal cone direction, horizon, daylight and moonlight passed')
