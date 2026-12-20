// From the repo root run node scripts/render-sakura.cjs, then
// node scripts/render-terrain-previews.cjs sakura. Requires ImageMagick.
const {execFileSync}=require('node:child_process')
const {writeFileSync}=require('node:fs')
const width=8192,height=1024,shore=315
const raw=['-depth','8','rgba:-']
function read(name){
    const data=execFileSync('convert',['artwork/terrain/'+name+'.png',...raw],{maxBuffer:8<<20})
    if(data.length!==2172*724*4)throw Error('Expected a 2172 × 724 two-row atlas')
    return data
}
const town=read('sakura'),shrine=read('sakura-shrine')
const pixels=Buffer.alloc(width*height*4)
function smooth(v){
    const t=Math.max(0,Math.min(1,v))
    return t*t*(3-2*t)
}
// Four 90° sectors overlap by 124 pixels. Blend from the edge of the
// incoming hillside, keeping the distant bank opaque under the trees.
function bank(atlas,start,top,bottom,scale){
    for(let x=0;x<2172;x++){
        const column=(start+x)%width
        const edge=smooth(x/97)*smooth((2171-x)/97)
        const canopy=atlas===shrine&&top===0
        const crown=canopy&&x<950?12+Math.pow((x-417)/91,2)+4*Math.sin(x*.08)+2*Math.cos(x*.21):0
        for(let y=shore-1;y>=0;y--){
            const src=bottom-(shore-1-y)/scale
            if(src<top)break
            const i=4*(Math.floor(src)*2172+x),j=4*(y*width+column)
            const t=src%1
            const sample=k=>atlas[i+k]*(1-t)+atlas[i+k+2172*4]*t
            const a=smooth((sample(3)-48)/172)*(canopy?smooth((src-crown)/4):1)*edge
            const b=pixels[j+3]/255
            if(!a)continue
            for(let k=0;k<3;k++)pixels[j+k]=Math.round((sample(k)*a+pixels[j+k]*b)/(a+b))
            pixels[j+3]=Math.min(255,Math.round(255*(a+b)))
        }
    }
}
bank(town,1024,359,677,.58)
bank(shrine,3072,361,703,.56)
bank(town,5120,0,341,.92)
bank(shrine,7168,0,347,.58)
// Continue the bank under the first four rows of the shader's reflection.
for(let y=shore;y<shore+4;y++)pixels.copyWithin(y*width*4,(shore-1)*width*4,shore*width*4)
for(let i=256*width*4+3;i<pixels.length;i+=4)pixels[i]=255
for(const size of [8192,4096]){
    const resize=size===width?[]:['-filter','Box','-resize',size+'x1024!']
    const webp=execFileSync('convert',['-size','8192x1024',...raw,...resize,'-quality','96','webp:-'],{input:pixels,maxBuffer:4<<20})
    writeFileSync('web/assets/terrain/'+(size===width?'sakura-8k':'sakura')+'.webp',webp)
}
