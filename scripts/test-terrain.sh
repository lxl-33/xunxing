#!/usr/bin/env bash
# Check WebGL 1 repeat textures and their north-facing wraps with ImageMagick.
set -euo pipefail
cd "$(dirname "$0")/.."
for image in web/assets/terrain/{yangtze,cabin,sahara,sakura}.webp; do
    echo "Checking $image"
    test "$(identify -format '%wx%h' "$image")" = 4096x1024
    convert "$image" -depth 8 rgba:- | node --input-type=module -e '
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
const pixels=readFileSync(0)
const at=(x,y)=>4*(4096*y+x)
assert.equal(pixels.length,4096*1024*4)
for(let x=0;x<4096;x++){
    assert.equal(pixels[at(x,0)+3],0,"sky must be transparent")
    assert.equal(pixels[at(x,256)+3],255,"ground must cover the horizon")
}
let delta=0
for(let y=0;y<1024;y++){
    const a=at(0,y),b=at(4095,y)
    // Ignore RGB values under transparent sky, but catch a step in the skyline itself.
    delta+=Math.abs(pixels[a+3]-pixels[b+3])
    for(let c=0;c<3;c++)delta+=Math.abs(pixels[a+c]*pixels[a+3]-pixels[b+c]*pixels[b+3])/255
}
assert.ok(delta/(1024*4)<5,"visible discontinuity at north")
'
done
