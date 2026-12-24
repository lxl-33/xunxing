import assert from 'node:assert/strict'
import {centerGrowth} from '../web/assets/js/zoom-stars.js'
import {starStyle,starVisibility,starColor} from '../web/assets/js/star-style.js'

// Keep the wide view and the periphery unchanged, including in landscape.
for(const [w,h] of [[400,800],[800,400]]){
    const growth=(fov,step=.65)=>centerGrowth(3,fov,56,1.55,step,w,h)
    assert.equal(growth(56),undefined)
    assert.equal(growth(14,0),undefined)
    const x=w/2,y=h/2,near=growth(14)
    assert.equal(near(2,x,y),1.3)
    assert.ok(near(6.1,x,y)<1e-12)
    assert.ok(near(2,x+50,y)>0&&near(2,x+50,y)<near(2,x,y))
    assert.equal(near(2,x,y+100),0)
    assert.equal(growth(.001)(9,x,y),3)
}

// Keep the bright end fixed, then taper the core through the Gaia boundary.
const radius=mag=>starStyle(mag,1.4).radius
for(const m of [-1.46,0,1,1.5]){
    const delta=6-m
    assert.equal(radius(m),.8+delta*(.02+.009*delta))
}
assert.ok(radius(3)>.85&&radius(3)<.87)
assert.ok(radius(0)-radius(3)>.38)
assert.ok(radius(3)-radius(6)>.19)
assert.ok(radius(6)>.65&&radius(6)<.66)
assert.ok(radius(6.01)<radius(6)&&radius(6)-radius(6.01)<.001)
assert.ok(radius(9)>.45&&radius(9)<.47)

for(const contrast of [.5,1.4,2]){
    let previous=starStyle(-2,contrast,.9)
    for(let m=-1.5;m<=9;m+=.25){
        const normal=starStyle(m,contrast), bright=starStyle(m,contrast,.9)
        assert.equal(bright.radius,normal.radius)
        assert.equal(normal.haloScale,.57+.38*10**(-.085*m))
        assert.equal(bright.haloScale,normal.haloScale)
        assert.equal(bright.glow,normal.glow)
        assert.equal(normal.radius,starStyle(m,1).radius)
        assert.ok(normal.radius<=1.5&&normal.alpha<=.82)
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
const defaultCenter=config.features.zoomStars.centerGrowth
assert.equal(defaultCenter,.65)
delete config.features.zoomStars.centerGrowth
delete config.guide.centerGrowth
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
    assert.equal(settings.features.zoomStars.centerGrowth,defaultCenter)
    assert.ok(settings.guide.centerGrowth)
}
config.guide.pointSizes='migrated'
config.features.constellations.starEmphasis=.9
config.features.zoomStars.pointGrowth=.65
config.features.zoomStars.centerGrowth=0
const current=await loadConfig()
assert.equal(current.features.zoomStars.centerGrowth,0)
assert.equal(current.features.constellations.starEmphasis,.9)
assert.equal(current.features.zoomStars.pointGrowth,.65)
