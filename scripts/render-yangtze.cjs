// Run from the repository root, followed by render-terrain-previews.cjs yangtze.
// The upper half holds the bank. The skiff uses spare space under the waterline.
const {execFileSync}=require('node:child_process')
const {writeFileSync}=require('node:fs')
const width=8192,height=1024,shore=528
const raw=['-depth','8','rgba:-']
const pixels=Buffer.alloc(width*height*4)
function smooth(v){
    const t=Math.max(0,Math.min(1,v))
    return t*t*(3-2*t)
}
function read(name,...args){
    return execFileSync('convert',['artwork/terrain/yangtze/'+name+'.png',...args,...raw],{maxBuffer:8<<20})
}
// Leave the actual sky visible between branches. The source masks have faint
// coloured fringes and paper flecks, especially over the pale distant hills.
const banks=[
    ['hills',.35],
    ['willows',.38],
    ['chibi',.63],
    ['hamlet',.43],
].map(([name,scale])=>{
    const src=read(name)
    if(src.length!==2172*724*4)throw Error('Invalid bank: '+name)
    for(let i=0;i<src.length;i+=4){
        const r=src[i],g=src[i+1],b=src[i+2]
        const fringe=Math.max(r,g,b)-Math.min(r,g,b)>64||Math.min(r,g,b)>223
        src[i+3]=fringe?0:Math.round(255*smooth((src[i+3]-45)/160))
    }
    const tops=Array.from({length:2172},(_,x)=>{
        let y=0
        while(y<720&&src[4*(2172*y+x)+3]<158)y++
        return y
    })
    return {src,tops,scale}
})
// Keep the ink contours intact except where two paintings overlap by 124 px.
// There, align the two ridge lines before blending to avoid ghost outlines.
function paint(bank,x,y,weight,sum){
    const i=4*(Math.floor(y)*2172+x)
    for(const j of [i,i+4*2172]){
        const alpha=weight*(j===i?1-y%1:y%1)*bank.src[j+3]
        for(let k=0;k<3;k++)sum[k]+=alpha*bank.src[j+k]
        sum[3]+=alpha
    }
}
for(let x=0;x<width;x++){
    const col=(x+1086)%width,sector=Math.floor(col/2048),u=col%2048
    const a=banks[sector],b=banks[(sector+3)%4],v=u+2048,t=smooth(u/123)
    const left=(722-a.tops[u])*a.scale,right=u<124?(722-b.tops[v])*b.scale:0
    // The river opens beyond the projecting cliff. Lower both receding
    // ridges into the haze, keeping the brushwork of the foreground pines.
    const channel=smooth((x-3860)/330)*(1-smooth((x-4340)/880))
    const span=Math.max(19,(left*t+right*(1-t))*(1-.66*channel))
    for(let y=shore-1;y>=shore-1-span;y--){
        const h=(shore-1-y)/span,i=4*(width*y+x)
        const sum=[0,0,0,0]
        paint(a,u,722-left*h/a.scale,t,sum)
        if(t<1)paint(b,v,722-right*h/b.scale,1-t,sum)
        if(sum[3])for(let k=0;k<3;k++){
            const ink=sum[k]/sum[3]
            pixels[i+k]=Math.round(ink+(181+8*k-ink)*channel*.55)
        }
        pixels[i+3]=y>=512?255:Math.round(sum[3])
    }
}
// Use a separate alpha mask for the small boat and its broken reflection.
// Coordinates in riverSurface are in 8K texels, identical after the 4K resize.
const boat=read('skiff','-resize','512x171!')
const sails=execFileSync('convert',['-background','none','artwork/terrain/yangtze/sails.svg',...raw])
for(let y=0;y<171;y++)boat.copy(pixels,4*((608+y)*width+512),4*y*512,4*(y+1)*512)
for(let y=0;y<256;y++)sails.copy(pixels,4*((608+y)*width+1536),4*y*512,4*(y+1)*512)
for(const size of [8192,4096]){
    const resize=size===width?[]:['-filter','Box','-resize',size+'x1024!']
    const webp=execFileSync('convert',['-size','8192x1024',...raw,...resize,'-quality','97','webp:-'],{input:pixels,maxBuffer:4<<20})
    writeFileSync('web/assets/terrain/'+(size===width?'yangtze-8k':'yangtze')+'.webp',webp)
}
