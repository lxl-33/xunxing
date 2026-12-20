import assert from 'node:assert/strict'
import {starStyle,starVisibility,starColor} from '../web/assets/js/star-style.js'

for(const contrast of [.5,1.4,2]){
    let previous=starStyle(-2,contrast,.9)
    for(let m=-1.5;m<=6;m+=.25){
        const normal=starStyle(m,contrast), bright=starStyle(m,contrast,.9)
        assert.equal(bright.radius,normal.radius)
        assert.equal(bright.glow,normal.glow)
        assert.equal(normal.radius,starStyle(m,1).radius)
        assert.ok(normal.radius<=1.1&&normal.alpha<=.82)
        assert.equal(normal.spikes,bright.spikes)
        assert.equal(normal.spikes>0,m<1.5)
        for(const key of ['alpha','glow']){
            assert.ok(bright[key]>=normal[key]&&bright[key]<=1)
        }
        for(const key of ['radius','alpha','glow','spikes'])assert.ok(bright[key]<=previous[key])
        previous=bright
    }
}
assert.ok(starStyle(4,1.4,.9).alpha>.75)
assert.equal(starStyle(4,1.4).glow,0)
assert.ok(starStyle(3,1.4).glow>0)
assert.equal(starStyle(3,1.4,0,false).glow,0)
assert.equal(starStyle(-1.46,1.4,0,false).spikes,0)
assert.ok(starStyle(0,1.4).radius<starStyle(0,1.4,0,false).radius)

assert.equal(starVisibility(0,1,true),1)
assert.equal(starVisibility(1,1,false),0)
assert.ok(starVisibility(1,1,true)>.8)
assert.equal(starVisibility(1,0,true),1)
const {readFileSync}=await import('node:fs')
const {stars}=JSON.parse(readFileSync('web/assets/catalog.json'))
assert.equal(stars.length,5013)
assert.equal(stars.filter(s=>s[6]===null).length,2)
const bv=id=>stars.find(s=>s[0]==='HIP '+id)[6]
assert.equal(bv(27989),1.85)
assert.equal(bv(24436),-.03)
assert.equal(bv(32349),0)
const rgb=(...args)=>starColor(...args).split(',').map(Number)
assert.ok(rgb(bv(27989))[0]>rgb(bv(27989))[2])
assert.ok(rgb(bv(24436))[0]<rgb(bv(24436))[2])
assert.ok(rgb(1.85,9,8)[2]<rgb(1.85,9,64)[2])
assert.ok(rgb(1.85,9,8)[2]>rgb(1.85,1,8)[2])
for(const v of [null,undefined,NaN,-1,8])assert.equal(starColor(v),'240,247,255')
assert.equal(starColor(1.85,1,16,0),'240,247,255')

// A retained Android configuration can still contain the original centred
// constellation and zoom defaults. Migrate them once, preserving custom values.
const {loadConfig}=await import('../web/assets/js/config.js')
const {parse,stringify}=await import('../web/assets/js/vendor/smol-toml/index.js')
const config=parse(readFileSync('web/assets/fieldsky.config.toml','utf8'))
globalThis.window={FieldSky:{}}
globalThis.fetch=async()=>({text:async()=>stringify(config)})
for(const [emphasis,growth,expectedEmphasis,expectedGrowth] of [[.9,.65,0,0],[.35,.4,.35,.4],[0,0,0,0]]){
    delete config.guide.pointSizes
    config.features.constellations.starEmphasis=emphasis
    config.features.zoomStars.pointGrowth=growth
    const settings=await loadConfig()
    assert.equal(settings.features.constellations.starEmphasis,expectedEmphasis)
    assert.equal(settings.features.zoomStars.pointGrowth,expectedGrowth)
    assert.ok(settings.guide.pointSizes)
}
config.guide.pointSizes='migrated'
config.features.constellations.starEmphasis=.9
config.features.zoomStars.pointGrowth=.65
const current=await loadConfig()
assert.equal(current.features.constellations.starEmphasis,.9)
assert.equal(current.features.zoomStars.pointGrowth,.65)
