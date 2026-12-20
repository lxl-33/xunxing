// From the repo root run node scripts/render-sakura.cjs, then
// node scripts/render-terrain-previews.cjs sakura. Requires ImageMagick.
const {execFileSync}=require('node:child_process')
const {writeFileSync}=require('node:fs')
const width=8192,height=1024,horizon=512,shore=630
const raw=['-depth','8','rgba:-']
const pixels=Buffer.alloc(width*height*4)
function smooth(v){
    const t=Math.max(0,Math.min(1,v))
    return t*t*(3-2*t)
}

// The water is rendered in the shader. Use its unused texture space to
// double vertical detail on land, with equal angular scale above the horizon
// and the renderer's 3:4 vertical compression below it.
function bank(name,start,w,bottom,scale,left,right){
    const src=execFileSync('convert',['artwork/terrain/sakura/'+name+'.png',...raw],{maxBuffer:8<<20})
    if(src.length%(4*w)||bottom+1>=src.length/(4*w))throw Error('Invalid source dimensions: '+name)
    for(let y=shore-1;y>=0;y--){
        const sy=bottom-((shore-1-y)+Math.min(shore-1-y,shore-horizon)/3)/scale
        if(sy<0)break
        const row=Math.floor(sy),t=sy-row
        // Follow the uneven banks instead of dissolving across whole trees.
        const drift=9*Math.sin(y*.043)+5*Math.cos(y*.156)+3*Math.sin(y*.46)
        // Tuck the bridge rocks behind the moored boat without trimming branches.
        const edge=left+(name==='bridge'?190*smooth((y-380)/150):0)
        for(let x=0;x<w;x++){
            const i=4*(row*w+x),j=4*(y*width+(start+x+width)%width)
            const sample=k=>src[i+k]*(1-t)+src[i+k+w*4]*t
            const mask=smooth((x-edge+drift)/32)*smooth((w-1-x-right-drift)/32)
            const a=smooth((sample(3)-42)/172)*mask
            if(!a)continue
            const b=pixels[j+3]/255*(1-a)
            for(let k=0;k<3;k++)pixels[j+k]=Math.round((sample(k)*a+pixels[j+k]*b)/(a+b))
            pixels[j+3]=Math.round(255*(a+b))
        }
    }
}
// Distant slopes first, then the foreground banks and the weeping cherry.
bank('gate',-1083,2166,722,.89,48,44)
bank('fuji',605,2492,692,.89,-20,24)
bank('bridge',2590,2492,721,.84,-20,54)
bank('onsen',4560,2492,721,.90,-20,26)
bank('weeping-cherry',6720,1050,504,1.05,111,91)
for(let x=0;x<width;x++){
    if(pixels[4*(horizon*width+x)+3]<250)throw Error('Uncovered horizon at '+x)
}
// Extend the quay through the transition to the animated reflection.
for(let y=shore;y<shore+8;y++)pixels.copyWithin(y*width*4,(shore-1)*width*4,shore*width*4)
for(let i=horizon*width*4+3;i<pixels.length;i+=4)pixels[i]=255
for(const size of [8192,4096]){
    const resize=size===width?[]:['-filter','Box','-resize',size+'x1024!']
    const webp=execFileSync('convert',['-size','8192x1024',...raw,...resize,'-quality','97','webp:-'],{input:pixels,maxBuffer:4<<20})
    writeFileSync('web/assets/terrain/'+(size===width?'sakura-8k':'sakura')+'.webp',webp)
}
