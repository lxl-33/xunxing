// Run from the repository root, followed by render-terrain-previews.cjs yangtze.
// The panoramic bank ends at row 528; the river and shingle are shaded live.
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
// The 2172 px paintings overlap by 124 px. Match the silhouette heights
// across that overlap before blending the cliffs to keep the sky clean.
const banks=[
    ['pavilion',700,.49],
    ['falls',711,.62],
    ['kuimen',717,.61],
    ['harbour',708,.54],
].map(([name,bottom,scale])=>{
    const src=read(name)
    if(src.length!==2172*724*4)throw Error('Invalid bank: '+name)
    const tops=Array.from({length:2172},(_,x)=>{
        let y=0
        while(y<bottom&&src[4*(2172*y+x)+3]<146)y++
        return y
    })
    return {src,tops,bottom,scale}
})
function sample(bank,x,h,k){
    const y=bank.bottom-(bank.bottom-bank.tops[x])*h
    const i=4*(Math.floor(y)*2172+x)+k
    return bank.src[i]+(bank.src[i+2172*4]-bank.src[i])*(y%1)
}
for(let x=0;x<width;x++){
    const col=(x+1086)%width,sector=Math.floor(col/2048),u=col%2048
    const a=banks[sector],b=banks[(sector+3)%4],v=u+2048,t=smooth(u/123)
    const span=(a.bottom-a.tops[u])*a.scale*t+(u<124?(b.bottom-b.tops[v])*b.scale*(1-t):0)
    for(let y=shore-1;y>=shore-1-span;y--){
        const h=(shore-1-y)/span,i=4*(width*y+x)
        const mix=u<124?smooth((u-37+14*Math.sin(y*.035)+6*Math.sin(y*.12))/50):1
        for(let k=0;k<3;k++)pixels[i+k]=Math.round(sample(a,u,h,k)*mix+(mix<1?sample(b,v,h,k)*(1-mix):0))
        pixels[i+3]=Math.round(255*smooth((1-h)*span+.3))
    }
}
for(let y=shore;y<568;y++){
    const mirror=shore-1-Math.min(y-shore,40)
    pixels.copyWithin(y*width*4,mirror*width*4,(mirror+1)*width*4)
}
// Underwater texels need only be opaque. Shading is in world space.
for(let i=4*568*width+3;i<pixels.length;i+=4)pixels[i]=255
// Ferry at 164 degrees. Its hull, light trail and mirror plane share the
// same angular coordinates in waterAt and riverSurface.
const ferry=read('ferry','-resize','220x63!')
for(let y=0;y<59;y++)for(let x=0;x<220;x++){
    const i=4*(y*220+x),j=4*((499+y)*width+3630+x)
    for(let k=0;k<3;k++)pixels[j+k]=Math.round(pixels[j+k]+(ferry[i+k]-pixels[j+k])*ferry[i+3]/255)
}
for(const size of [8192,4096]){
    const resize=size===width?[]:['-filter','Box','-resize',size+'x1024!']
    const webp=execFileSync('convert',['-size','8192x1024',...raw,...resize,'-quality','97','webp:-'],{input:pixels,maxBuffer:4<<20})
    writeFileSync('web/assets/terrain/'+(size===width?'yangtze-8k':'yangtze')+'.webp',webp)
}
