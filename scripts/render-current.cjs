// Run node scripts/render-current.cjs from the repository root (ImageMagick).
// One 9 m square of the river, with the current flowing along +x. In the shader
// sample (world - velocity * seconds) / 9 with REPEAT on both axes. RG - .5
// is the height gradient along increasing UV. B is height, with crests above .75.
const {execFileSync}=require('node:child_process')
const {writeFileSync}=require('node:fs')
const size=1024,mask=size-1,count=size*size,tau=2*Math.PI
let seed=0x2865c873
function random(){
    seed^=seed<<13
    seed^=seed>>>17
    seed^=seed<<5
    return (seed>>>0)/4294967296
}

// Separable, unscaled inverse FFT. Integer frequencies give a periodic field
// without edge blending or reflected patches, including at the four corners.
const cos=Float64Array.from({length:size/2},(_,i)=>Math.cos(tau*i/size))
const sin=Float64Array.from({length:size/2},(_,i)=>Math.sin(tau*i/size))
function transform(real,imag,start,step){
    for(let i=1,j=0;i<size;i++){
        let bit=size>>1
        while(j&bit){j^=bit;bit>>=1}
        j^=bit
        if(i>=j)continue
        const a=start+i*step,b=start+j*step
        const r=real[a],s=imag[a]
        real[a]=real[b];imag[a]=imag[b]
        real[b]=r;imag[b]=s
    }
    for(let length=2;length<=size;length*=2){
        for(let i=0;i<size;i+=length){
            for(let j=0;j<length/2;j++){
                const a=start+(i+j)*step,b=a+length/2*step,k=j*size/length
                const r=cos[k]*real[b]-sin[k]*imag[b]
                const s=sin[k]*real[b]+cos[k]*imag[b]
                real[b]=real[a]-r;imag[b]=imag[a]-s
                real[a]+=r;imag[a]+=s
            }
        }
    }
}
function rms(a){
    let sum=0
    for(const v of a)sum+=v*v
    return Math.sqrt(sum/count)
}
function waves(low,high,direction){
    const real=new Float64Array(count),imag=new Float64Array(count)
    for(let i=0;i<count;i++){
        const x=((i%size+size/2)&mask)-size/2,y=((Math.floor(i/size)+size/2)&mask)-size/2
        const k=Math.sqrt(x*x+y*y)
        if(k===0||k>=size/2)continue
        // Directional k^-4 height spectrum, tapered at both ends. Independent
        // Gaussian Fourier coefficients make the two output fields uncorrelated.
        const power=direction(x/k,y/k)*Math.exp(-((low/k)**4)-(k/high)**2)/k**4
        const phase=tau*random(),amplitude=Math.sqrt(-2*power*Math.log(random()))
        real[i]=amplitude*Math.cos(phase)
        imag[i]=amplitude*Math.sin(phase)
    }
    for(let i=0;i<size;i++)transform(real,imag,i*size,1)
    for(let i=0;i<size;i++)transform(real,imag,i,size)
    for(const field of [real,imag]){
        const scale=1/rms(field)
        for(let i=0;i<count;i++)field[i]*=scale
    }
    return [real,imag]
}

// Long oblique swells intersect a second train of shorter ripples. Gusts
// roughen groups of crests, leaving small, smoother pools in the troughs.
const [swell,gust]=waves(7,38,(x,y)=>.03+1.4*(.47*x+.883*y)**22+.81*(.82*x-.572*y)**16)
const [ripple]=waves(32,192,(x,y)=>.06+(.76*x-.65*y)**12+.85*(.22*x+.975*y)**14+.52*(.98*x+.199*y)**10)
const height=new Float64Array(count)
for(let i=0;i<count;i++){
    const z=swell[i],gain=1+.31*Math.tanh(gust[i])+.17*Math.tanh(z)
    height[i]=z+.085*(z*z-1)+.21*gain*ripple[i]
}
const dx=new Float64Array(count),dy=new Float64Array(count)
for(let i=0;i<count;i++){
    const row=i&~mask
    dx[i]=height[row+((i+1)&mask)]-height[row+((i-1)&mask)]
    dy[i]=height[(i+size)%count]-height[(i-size+count)%count]
}
const pixels=Buffer.alloc(count*3)
const slopeScale=.14/Math.sqrt((rms(dx)**2+rms(dy)**2)/2)
const heightScale=.16/rms(height)
function pack(v){
    return Math.round(255*Math.max(0,Math.min(1,.5+v)))
}
for(let i=0;i<count;i++){
    pixels[i*3]=pack(dx[i]*slopeScale)
    pixels[i*3+1]=pack(dy[i]*slopeScale)
    pixels[i*3+2]=pack(height[i]*heightScale)
}
// Lossy WebP subsamples chroma, corrupting neighbouring slopes and heights.
const webp=execFileSync('convert',['-size',size+'x'+size,'-depth','8','rgb:-',
    '-define','webp:lossless=true','webp:-'],{input:pixels,maxBuffer:4<<20})
writeFileSync('web/assets/terrain/current.webp',webp)
