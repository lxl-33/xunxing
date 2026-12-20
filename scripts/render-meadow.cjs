// Bake four views to the horizon and a planar grass material for the near field.
// Run from the repo root, then run node scripts/render-terrain-previews.cjs cabin.
const {execFileSync}=require('node:child_process')
const {writeFileSync}=require('node:fs')
const width=8192,height=1024,horizon=512,panel=2172,overlap=panel-width/4
const pixels=Buffer.alloc(width*height*4)
const raw=['-depth','8','rgba:-']
function read(name,...options){
    return execFileSync('convert',['artwork/terrain/meadow/'+name+'.png',...options,...raw],{maxBuffer:8<<20})
}
function save(name,w,h,data,...options){
    const result=execFileSync('convert',['-size',w+'x'+h,...raw,...options,'-quality','96','webp:-'],{input:data,maxBuffer:8<<20})
    writeFileSync('web/assets/terrain/'+name+'.webp',result)
}
function smooth(v){
    const t=Math.max(0,Math.min(1,v))
    return t*t*(3-2*t)
}
function sector(name,bearing,level){
    const src=read(name)
    if(src.length!==panel*724*4)throw Error('Unexpected dimensions for '+name)
    const ridge=new Int16Array(panel)
    for(let x=0;x<panel;x++){
        let y=0
        while(y<level&&src[4*(y*panel+x)+3]<135)y++
        ridge[x]=y
    }
    for(let x=0;x<panel;x++){
        const column=(bearing*width/360+x-panel/2+width)%width
        const edge=Math.min(x,panel-1-x)
        const weight=smooth(edge/(overlap-1))
        // Interpolate both panels onto the same distant ridge in the overlap.
        // Keep the actual outlines of branches, manes and rooflines.
        const hills=name==='camp'||(name==='horses'?(x<790||x>1000):
            name==='cabin'?(x<700||x>1950||x>918&&x<1350):(x<310||x>898))
        let peak=ridge[x]
        if(hills){
            let sum=0
            for(let dx=-10;dx<=10;dx++)sum+=(11-Math.abs(dx))*ridge[Math.max(0,Math.min(panel-1,x+dx))]
            peak=sum/121+.64*Math.sin(x*.38)+.29*Math.sin(x*.98)
        }
        const join=1-smooth((edge-overlap)/160)
        const shift=(peak-level+86-5*Math.sin(column*.019)-1.4*Math.sin(column*.071))*join
        for(let y=0;y<800;y++){
            const d=y-horizon
            const sy=level+(d<0?d:Math.min(114,d)*4/3+Math.max(d-114,0)*.82)+shift*(1-smooth((d+48)/133))
            if(sy<peak-2)continue
            const row=Math.min(721,Math.max(hills?ridge[x]:0,Math.floor(sy))),t=sy%1
            const i=4*(row*panel+x),j=4*(y*width+column)
            const sample=k=>src[i+k]*(1-t)+src[i+4*panel+k]*t
            const a=hills?smooth((sy-peak+1)/2):smooth((sample(3)-53)/157)
            if(a===0)continue
            const f=pixels[j+3]?weight:1
            for(let k=0;k<3;k++)pixels[j+k]=Math.round(f*sample(k)+(1-f)*pixels[j+k])
            pixels[j+3]=Math.max(pixels[j+3],Math.round(255*a))
        }
    }
}
sector('horses',0,420)
sector('valley',90,407)
sector('cabin',180,434)
sector('camp',270,407)
// The near-field shader fully replaces rows below 795. Keep them opaque.
for(let i=4*horizon*width+3;i<pixels.length;i+=4)pixels[i]=255
save('cabin-8k',width,height,pixels)
save('cabin',width,height,pixels,'-filter','Box','-resize','4096x1024!')

// Crossfade overlapping strips on both axes instead of mirroring the blades.
const size=1024,blend=128,side=size+blend
const field=read('grass','-resize',side+'x'+side+'!')
const tile=Buffer.alloc(size*size*4)
for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const fx=smooth(x/blend),fy=smooth(y/blend)
    for(let k=0;k<4;k++){
        function row(v){
            const i=4*(v*side+x)+k
            return fx===1?field[i]:field[i]*fx+field[i+4*size]*(1-fx)
        }
        tile[4*(y*size+x)+k]=Math.round(fy===1?row(y):row(y)*fy+row(y+size)*(1-fy))
    }
}
save('meadow',size,size,tile)
