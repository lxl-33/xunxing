#!/usr/bin/env bash
# Check WebGL 1 repeat textures and their north-facing wraps with ImageMagick.
set -euo pipefail
cd "$(dirname "$0")/.."
for image in web/assets/terrain/{yangtze,yangtze-8k,cabin,sahara,sahara-8k,sakura,sakura-8k}.webp; do
    echo "Checking $image"
    width=4096 height=1024 horizon=512
    if [[ "$image" == *-8k.webp ]]; then width=8192; fi
    if [[ "$image" == *sahara-8k.webp ]]; then height=2048; fi
    if [[ "$image" == *sahara*.webp || "$image" == *cabin.webp ]]; then horizon=$((height/4)); fi
    test "$(identify -format '%wx%h' "$image")" = "${width}x${height}"
    convert "$image" -depth 8 rgba:- | IMAGE="$image" HORIZON="$horizon" WIDTH="$width" HEIGHT="$height" node --input-type=module -e '
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
const width=Number(process.env.WIDTH)
const height=Number(process.env.HEIGHT)
const horizon=Number(process.env.HORIZON)
const pixels=readFileSync(0)
const at=(x,y)=>4*(width*y+x)
assert.equal(pixels.length,width*height*4)
for(let x=0;x<width;x++){
    assert.equal(pixels[at(x,0)+3],0,"sky must be transparent")
    assert.equal(pixels[at(x,horizon)+3],255,"ground must cover the horizon")
}
if(process.env.IMAGE.includes("sakura")){
    // Leave sky above the northwest cherry and check for a rounded crown.
    const tops=[]
    for(let x=Math.round(width*301/360);x<width*330/360;x++){
        let y=0
        while(y<horizon&&pixels[at(x,y)+3]<128)y++
        tops.push(y)
    }
    const peak=Math.min(...tops)
    assert.ok(peak>20&&peak<220,"missing or clipped weeping cherry")
    assert.ok(tops[0]>peak+40&&tops.at(-1)>peak+40,"flat cherry crown")
}
let delta=0
for(let y=0;y<height;y++){
    const a=at(0,y),b=at(width-1,y)
    // Ignore RGB values under transparent sky, but catch a step in the skyline itself.
    delta+=Math.abs(pixels[a+3]-pixels[b+3])
    for(let c=0;c<3;c++)delta+=Math.abs(pixels[a+c]*pixels[a+3]-pixels[b+c]*pixels[b+3])/255
}
assert.ok(delta/(height*4)<5,"visible discontinuity at north")
'
done
