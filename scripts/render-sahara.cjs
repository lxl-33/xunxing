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
const {sin,cos,sqrt,atan2,PI}=Math
const width=4096,height=1024,tau=2*PI
const pixels=Buffer.alloc(width*height*4)
const byte=x=>Math.min(255,Math.max(0,Math.round(x)))

// Crescent ridges have a long windward ramp and a steep, narrow slip face.
// Bend each crest along its length, breaking it up where it meets a cross dune.
function ridge(x,y,phase){
    const u=x+.42*sin(y+phase)+.13*sin(2.4*y-phase)+.06*sin(3.8*y+.7*x)
    const wave=sin(u+.39*cos(u))
    return (1-sqrt(.00004+1-wave))*(.84+.16*cos(y*1.6+phase))
}
function elevation(x,y){
    x-=50
    const u=.79*x+.613*y,v=.79*y-.613*x
    return 12*ridge(u/22+1.7,v/31,.7)
        +4.8*ridge((u-.46*v)/10-1.9,(v+.46*u)/14,2.3)
        +.72*ridge((u+.45*v)/4.1+.2,v/7,1.1)
        +.025*sin(v*.8+sin(u*1.4))
}
const eye=elevation(0,0)+4
const slopes=Array.from({length:height},(_,i)=>Math.tan((255.5-i)*tau/(i<256?4096:3072)))
let top=height,bottom=0
for(let i=0;i<width;i++){
    const a=(i+.5)*tau/width,dx=sin(a),dy=cos(a)
    let row=height-1,last=0,z0=-4
    for(let r=.002;r<650;r+=.018+r*.0025){
        const z=elevation(dx*r,dy*r)-eye+Math.max(0,r-360)*.046
        while(row>=0&&z>=slopes[row]*r){
            const m=slopes[row]
            const d=last+(r-last)*(m*last-z0)/(z-z0-m*(r-last))
            const x=dx*d,y=dy*d,e=.04+d*.0007
            const k=4*(row*width+i)
            pixels[k]=byte(128+100*(elevation(x-e,y)-elevation(x+e,y))/(2*e))
            pixels[k+1]=byte(128+100*(elevation(x,y-e)-elevation(x,y+e))/(2*e))
            pixels[k+2]=byte(26*Math.log2(1+d))
            pixels[k+3]=255
            row--
        }
        last=r
        z0=z
    }
    top=Math.min(top,row+1)
    bottom=Math.max(bottom,row+1)
}
console.log({eye,top,bottom})
if(bottom>256||top<1)throw Error('Silhouette outside panorama')
encode('sahara','rgba',width+'x'+height,pixels)

// One texel per half metre. Shadow rays sample the same relief as the camera.
const heights=Buffer.alloc(1024*1024)
for(let i=0;i<heights.length;i++)
    heights[i]=byte(128+6*(elevation(((i%1024)-511.5)/2,((i>>10)-511.5)/2)-eye))
encode('dunes','gray','1024x1024',heights)
rmdirSync(dir)
