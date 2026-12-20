// From the repo root: node scripts/render-sahara.cjs, then
// node scripts/render-terrain-previews.cjs sahara. Requires ImageMagick.
// The observer can turn but never translates. Bake the first visible surface
// of a 3D sand sea into a cylindrical buffer, leaving lighting to the GPU.
const {execFileSync}=require('node:child_process')
const {writeFileSync,mkdtempSync,unlinkSync,rmdirSync}=require('node:fs')
const dir=mkdtempSync(require('node:os').tmpdir()+'/sand-')
function encode(name,format,size,buffer){
    const path=dir+'/'+name+'.'+format
    writeFileSync(path,buffer)
    execFileSync('convert',['-size',size,'-depth','8',path,'-define','webp:lossless=true','web/assets/terrain/'+name+'.webp'])
    unlinkSync(path)
}
const {sin,cos,sqrt,atan,PI}=Math
const width=8192,height=2048,tau=2*PI
const pixels=Buffer.alloc(width*height*4)
// Keep sub-centimetre range precision for the near material. A coarse
// logarithmic distance alone makes projected grains swim across contours.
const range=Buffer.alloc(width*height/4*3)
const depthSum=new Float32Array(width*height/4)
const byte=x=>Math.min(255,Math.max(0,Math.round(x)))

// Crescent ridges have a long windward ramp and a steep, narrow slip face.
// Bend each crest along its length, breaking it up where it meets a cross dune.
function ridge(x,y,phase){
    const u=x+.42*sin(y+phase)+.13*sin(2.4*y-phase)+.06*sin(3.8*y+.7*x)
    const wave=sin(u+.30*cos(u))
    return (1-sqrt(.000015+1-wave))*(.84+.16*cos(y*1.6+phase))
}
function elevation(x,y){
    // Look down the crest into the basin to the south.
    const east=-.707107*x+.707107*y
    y=-.707107*x-.707107*y
    x=east-50
    const u=.79*x+.613*y,v=.79*y-.613*x
    // A long leeward sweep, cross dunes, and a taller second sea beyond
    // the basin. Keep the distant relief out of the observer's foreground.
    const basin=Math.min(1,Math.max(0,((x+50)**2+y*y-1600)/18700))
    const far=basin*basin*(3-2*basin)
    const bend=u+1.8*sin(.099*v+.5*sin(.073*u))
    return 13*ridge(bend/22+1.7,v/31,.7)
        +5*ridge((u-.46*v)/10-1.9,(v+.46*u)/14,2.3)
        +.85*ridge((u+.45*v)/4.1+.2,v/7,1.1)
        +.036*sin(v*.81+sin(u*1.27))
        +(far>0?far*(3.4+12.0*ridge((u+.53*v)/41+.4,(v-.53*u)/38,1.8)):0)
}
const cameraHeight=3.22
const eye=elevation(0,0)+cameraHeight
// Dense rays converge at the observer. Reuse near heights at 2 cm
// spacing instead of evaluating the full sand sea for every derivative.
const cache=new Float32Array(1201*1201)
for(let y=0;y<=1200;y++)for(let x=0;x<=1200;x++)cache[y*1201+x]=elevation((x-600)/50,(y-600)/50)
function sample(x,y){
    if(Math.max(Math.abs(x),Math.abs(y))>=12)return elevation(x,y)
    const u=x*50+600,v=y*50+600
    const a=Math.floor(u),b=Math.floor(v),k=b*1201+a
    return (1-v+b)*((1-u+a)*cache[k]+(u-a)*cache[k+1])
        +(v-b)*((1-u+a)*cache[k+1201]+(u-a)*cache[k+1202])
}
const slopes=Array.from({length:height},(_,i)=>Math.tan((511.5-i)*tau/(i<512?8192:6144)))
let top=height,bottom=0
for(let i=0;i<width;i++){
    const a=(i+.5)*tau/width,dx=sin(a),dy=cos(a)
    let row=height-1,last=0,z0=-cameraHeight,highest=0
    for(let r=.002;r<650;r+=.018+r*.0025){
        const z=sample(dx*r,dy*r)-eye+Math.max(0,r-360)*.046
        highest=Math.max(highest,z/r)
        while(row>=0&&z>=slopes[row]*r){
            const m=slopes[row]
            const d=last+(r-last)*(m*last-z0)/(z-z0-m*(r-last))
            const x=dx*d,y=dy*d,e=.035+d*.0005
            const k=4*(row*width+i)
            pixels[k]=byte(128+100*(sample(x-e,y)-sample(x+e,y))/(2*e))
            pixels[k+1]=byte(128+100*(sample(x,y-e)-sample(x,y+e))/(2*e))
            pixels[k+2]=byte(26*Math.log2(1+d))
            pixels[k+3]=255
            const index=(row>>1)*(width>>1)+(i>>1)
            depthSum[index]+=d
            // Curvature over a broad footprint separates a knife edge
            // gathering blown sand from a sheltered trough or smooth slope.
            if((row&1)&&(i&1)){
                const span=1.1+d*.009
                const laplace=4*sample(x,y)-sample(x+span,y)-sample(x-span,y)
                    -sample(x,y+span)-sample(x,y-span)
                range[index*3+2]=byte(128+135*laplace/span)
            }
            row--
        }
        last=r
        z0=z
    }
    // The last sampled height can fall anywhere within a horizon texel.
    const edge=512-atan(highest)*width/tau
    const k=(Math.floor(edge)*width+i)*4
    pixels.copy(pixels,k,k+4*width,k+4*width+3)
    pixels[k+3]=byte(255*(1+Math.floor(edge)-edge))
    top=Math.min(top,row+1)
    bottom=Math.max(bottom,row+1)
}
console.log({eye,top,bottom})
if(bottom>512||top<1)throw Error('Silhouette outside panorama')
encode('sahara-8k','rgba',width+'x'+height,pixels)
// Downsample geometry in data space. Transparent sky has no normal or
// depth and must not darken the first row of the fallback panorama.
const fallback=Buffer.alloc(width*height)
for(let y=0;y<height/2;y++)for(let x=0;x<width/2;x++){
    const i=y*width/2+x,k=8*(y*width+x),j=k+width*4
    const a=pixels[k+3],b=pixels[k+7],c=pixels[j+3],d=pixels[j+7]
    const total=a+b+c+d
    if(!total)continue
    for(let ch=0;ch<3;ch++)fallback[4*i+ch]=byte((a*pixels[k+ch]+b*pixels[k+4+ch]
        +c*pixels[j+ch]+d*pixels[j+4+ch])/total)
    fallback[4*i+3]=byte(total/4)
    // Reciprocal range retains sub-millimetre precision near the camera
    // without posterising the cast shadows beyond the first 64 metres.
    const metres=depthSum[i]/4
    const depth=Math.round(65535*metres/(metres+32))
    range[3*i]=depth>>8
    range[3*i+1]=depth&255
}
encode('sahara','rgba','4096x1024',fallback)
encode('sand-range','rgb','4096x1024',range)

// One texel per half metre. Shadow rays sample the same relief as the camera.
// R and B encode 16-bit elevation at millimetre precision.
const atlas=Buffer.alloc(1024*1024*3)
for(let i=0;i<1024*1024;i++){
    const u=((i%1024)+.5)/1024,v=((i>>10)+.5)/1024
    const height=Math.round(32768+1024*(elevation((u-.5)*512,(v-.5)*512)-eye))
    atlas[i*3]=height>>8
    atlas[i*3+2]=height&255
}
encode('dunes','rgb','1024x1024',atlas)
rmdirSync(dir)
