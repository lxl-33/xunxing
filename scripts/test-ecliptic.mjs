import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {drawEcliptic} from '../web/assets/js/ecliptic.js'
import {solarDirections,eclipticTilt} from '../web/assets/js/solar.js'
import {localFrame,screenProject} from '../web/assets/js/sky.js'
import {fieldRadius} from '../web/assets/js/horizon.js'
import {loadConfig} from '../web/assets/js/config.js'
import {parse,stringify} from '../web/assets/js/vendor/smol-toml/index.js'

for(const fixed of [true,false])for(const fov of [.001,64,110])for(const lat of [-80,0,31,88]){
    for(const month of [2,5,8,11]){
        const site={lat,lon:120},ms=Date.UTC(2026,month,21,4)
        const frame=localFrame(site,ms),sun=solarDirections(site,ms).get('Sun')
        const w=390,h=820,radius=fieldRadius(fov,w,h,fixed)
        let points=[],previous
        const ctx={save(){},restore(){},beginPath(){},stroke(){},setLineDash(){},
            moveTo(x,y){previous={x,y}},
            lineTo(x,y){
                assert.ok(Math.hypot(previous.x-x,previous.y-y)<w*45/fov)
                points.push(previous,{x,y})
                previous={x,y}
            }}
        function draw(view){
            points=[]
            drawEcliptic(ctx,frame,screenProject(view,0,fov,w,h,fixed),view,ms,radius,w,fov)
        }
        draw(sun)
        assert.ok(points.some(p=>Math.hypot(p.x-w/2,p.y-h/2)<.01),'ecliptic must pass through Sun')
        draw(frame(270,90-eclipticTilt(ms)))
        if(radius<90)assert.equal(points.length,0)
        draw({az:359.99,alt:10})
    }
}
const config=parse(readFileSync('web/assets/fieldsky.config.toml','utf8'))
globalThis.window={FieldSky:{}}
globalThis.fetch=async()=>({text:async()=>stringify(config)})
assert.ok((await loadConfig()).features.ecliptic.initial)
config.features.ecliptic.initial=false
assert.equal((await loadConfig()).features.ecliptic.initial,false)
config.features.ecliptic.enabled=false
assert.equal((await loadConfig()).features.ecliptic.enabled,false)
delete config.features.ecliptic
assert.equal((await loadConfig()).features.ecliptic,undefined)
delete config.guide.ecliptic
config.layout.bottom=config.layout.bottom.filter(id=>id!=='ecliptic')
const upgraded=await loadConfig()
assert.ok(upgraded.features.ecliptic.initial)
assert.equal(upgraded.layout.bottom.filter(id=>id==='ecliptic').length,1)
console.log('Ecliptic projection, solar alignment, poles, zoom, legacy settings and opt-out passed')
