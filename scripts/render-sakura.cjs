// Bake the 360° lakeside village, then run render-terrain-previews.cjs sakura.
// All coordinates here are in the terrain renderer's cylindrical projection.
const {chromium}=require('playwright-core')
const {writeFileSync}=require('node:fs')

function village(){
    const canvas=document.createElement('canvas')
    const w=canvas.width=4096,h=canvas.height=1024,shore=315
    const c=canvas.getContext('2d')
    const tau=2*Math.PI
    let seed=331
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
    const pick=list=>list[Math.floor(rand()*list.length)]
    const rect=(x,y,a,b,color)=>{c.fillStyle=color;c.fillRect(x,y,a,b)}
    function oval(x,y,a,b,color,angle=0){
        c.fillStyle=color
        c.beginPath()
        c.ellipse(x,y,a,b,angle,0,tau)
        c.fill()
    }
    function path(d,color,width=0){
        const p=new Path2D(d)
        if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke(p)}
        else{c.fillStyle=color;c.fill(p)}
    }
    function gradient(y,bottom,...colors){
        const g=c.createLinearGradient(0,y,0,bottom)
        colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
        return g
    }
    // Replay overhanging objects with the same random sequence at north.
    function place(x,y,size,paint){
        const start=seed
        for(const offset of [0,...(x<260?[w]:x>w-260?[-w]:[])]){
            seed=start
            c.save()
            c.translate(x+offset,y)
            c.scale(size,size)
            paint()
            c.restore()
        }
    }
    function glow(x,y,r){
        const g=c.createRadialGradient(x,y,0,x,y,r)
        g.addColorStop(0,'#fff5bde8')
        g.addColorStop(.28,'#ffb56573')
        g.addColorStop(1,'#ff825700')
        rect(x-r,y-r,2*r,2*r,g)
    }
    function lantern(x,y){
        glow(x,y,17)
        oval(x,y,4.6,6,'#ff9e64')
        oval(x,y,3.4,5.5,'#ffe4a0')
        rect(x-2.8,y-6,5.6,1.3,'#934051')
        rect(x-2.8,y+5,5.6,1.4,'#934051')
        rect(x-.6,y+6,1.2,4,'#fb7864')
    }
    // A cluster is shaded as one crown before painting the petal edges.
    function crown(x,y,r){
        const colors=['#9b4877','#c95c88','#f585ac','#ffb7cb','#ffe1de']
        oval(x,y,r*.93,r*.57,colors[1])
        for(let i=0;i<85;i++){
            const angle=rand()*tau,dist=Math.sqrt(rand())
            const dx=Math.cos(angle)*dist,dy=Math.sin(angle)*dist
            const a=x+dx*r,b=y+dy*r*.61,s=(.07+rand()*.17)*r
            const tone=Math.max(0,Math.min(3,Math.floor(2.05-dy*1.65+dx*.45+rand()*.8)))
            oval(a,b,s,s*.84,colors[tone])
            for(let j=0;j<6;j++){
                const t=tau*rand(),u=s*rand()
                oval(a+Math.cos(t)*u,b+Math.sin(t)*u-.32*s,s*.32,s*.22,colors[tone+1],t)
            }
        }
    }
    function cherry(){
        const bark='#542b50'
        path('M-12 1Q0-35 -9-63L-24-99 -11-98Q-3-72 3-79L29-122 34-116Q0-64 10-30L14 1Z',bark)
        path('M-4-3Q4-42-6-67L-12-74Q3-59 4-40L1-3Z','#945064')
        const flowers=[]
        function limb(x,y,angle,length,depth){
            const a=x+Math.sin(angle)*length,b=y-Math.cos(angle)*length
            path('M'+x+' '+y+' Q'+(x+(a-x)*.3)+' '+(y+(b-y)*.7)+' '+a+' '+b,bark,depth*2.5)
            if(depth>1)for(const dir of [-1,1])limb(a,b,angle+dir*(.3+rand()*.65),length*(.58+.28*rand()),depth-1)
            else flowers.push([a,b,17+rand()*21])
        }
        for(const angle of [-1.22,-.72,-.17,.54,1.23])limb(0,-65,angle,37+rand()*15,3)
        for(const [a,b,r] of flowers.sort((a,b)=>b[1]-a[1]))crown(a,b,r)
    }
    function windowPane(x,y,width,height){
        const on=rand()<.71
        rect(x-1,y-1,width+2,height+2,'#553752')
        rect(x,y,width,height,on?'#ffd68a':'#744f73')
        if(on)glow(x+width*.5,y+height*.5,width*1.45)
        rect(x+width*.5-.5,y,1,height,'#995361')
        rect(x,y+height*.45,width,1,'#995361')
        rect(x-2,y+height,width+4,1.5,'#ffc5a6')
    }
    function cottage(){
        const roof=pick(['#743c60','#ab4763','#633957','#884d7d'])
        const wall=pick(['#e58d9e','#ffbfbb','#c78fab','#f2b79e','#e0adca'])
        const top=-48-Math.floor(rand()*19)
        rect(-32,top,64,-top,wall)
        rect(14,top,18,-top,'#64395570')
        rect(16,top-20,7,20,'#944e64')
        rect(15,top-21,9,3,'#ffc8bd')
        c.save()
        c.translate(0,top)
        path('M-37 2L-13-25H16L38 2Z',roof)
        for(let j=1;j<=4;j++)rect(-13-j*4.5,-25+j*5,29+j*8.7,1,'#ffacc459')
        path('M-33 2L-13-21 7 2Z',wall)
        path('M-37 4L-13-23 10 3','#ffe0d3',3)
        path('M-38 1L-13-27 12 1','#5b3156',3)
        oval(-13,-6,4.7,4.7,'#693a50')
        oval(-13,-6,3.5,3.5,'#ffe4a3')
        for(const x of [-25,-8,17])windowPane(x,8,9,12)
        c.restore()
        windowPane(-24,-22,25,18)
        windowPane(11,-23,12,22)
        for(let i=0;i<9;i++){
            const color=i%2?'#fff1da':'#e7637d'
            rect(-29+i*4,-31,4,6,color)
            oval(-27+i*4,-25,2.1,2.2,color)
        }
        rect(-33,-2,67,3,'#59324f')
    }
    function tower(){
        rect(-14,-113,28,113,'#d4909f')
        rect(7,-113,7,113,'#995977')
        for(const y of [-112,-76,-47])rect(-17,y,34,4,'#733852')
        path('M-21-112Q-3-130 0-156Q4-130 21-112Z','#6d3a68')
        oval(0,-155,2.8,2.8,'#ffce84')
        oval(0,-94,11,11,'#68304b')
        oval(0,-94,9,9,'#ffe19f')
        path('M0-102V-94L6-91','#844457',1.6)
        for(const x of [-9,2])windowPane(x,-66,6,14)
    }
    function bridge(){
        path('M-115 2Q0-77 115 2H80Q0-46-80 2Z','#55244b')
        path('M-115 1Q0-83 115 1','#eb668b',7)
        path('M-115-3Q0-87 115-3','#ffe3ba',2)
        for(let x=-108;x<=108;x+=12){
            const y=-42+42*(x/115)**2
            rect(x-1.4,y-18,2.8,18,'#a6385c')
            if(x%36===0){
                rect(x-2,y-30,4,13,'#733655')
                lantern(x,y-32)
            }
        }
        path('M-114-16Q0-100 114-16','#bc4266',3.8)
        path('M-114-18Q0-102 114-18','#ffc3ab',1.5)
    }
    // Layered foothills and a snow line behind the southern waterfront.
    for(let layer=0;layer<3;layer++){
        const color=['#c694ba','#976e9f','#73547f'][layer]
        for(let x=0;x<w;x++){
            const a=x*tau/w
            const y=Math.round(202+layer*18+13*Math.sin(9*a+layer)+6*Math.cos(21*a-layer)+3*Math.sin(53*a+layer)+1.4*Math.cos(94*a))
            rect(x,y,1,shore-y,color)
        }
    }
    place(1950,234,.92,()=>{
        path('M-176 0Q-62-39-15-92L15-92Q60-45 172 0Z','#ac79a2')
        path('M-15-92L15-92Q31-74 58-56L23-68 34-54 7-70 3-61-6-76-37-52-24-69-57-54Z','#ffe1e6')
    })
    for(let x=0;x<w;x+=16)place(x,269,.33+rand()*.3,cottage)
    for(let x=0;x<w;x+=25)place(x,278,.32+rand()*.24,cherry)
    for(const x of [2142,575,3484])place(x,292,1,tower)
    for(let x=0;x<w;x+=64)place(x,301,.86+.26*rand(),cottage)
    rect(0,300,w,16,'#643951')
    rect(0,300,w,3,'#d58398')
    for(let x=0;x<w;x+=128){
        place(x+rand()*30,305,.42+rand()*.24,cherry)
        place(x+76,303,.9,()=>{
            rect(-1.5,-36,3,36,'#543451')
            lantern(0,-36)
        })
    }
    for(const x of [220,1300,2030,3090])place(x,shore,1,bridge)
    for(const x of [40,459,772,920,1130,1480,1690,1776,2330,2460,2710,2900,3260,3690,3930]){
        place(x,shore,1.04+rand()*.25,()=>{
            cherry()
            path('M-46-90Q0-62 48-91','#763853',1.4)
            for(const x of [-32,0,32])lantern(x,-70-x*x*.006)
        })
    }
    // Distort the painted shoreline, keeping the reflection continuous at north.
    rect(0,shore,w,h-shore,gradient(shore,h,'#c580a9','#905580','#573763','#38264f','#302044'))
    for(let y=0;y<255;y++){
        const dx=Math.round((rand()-.5)*(5+y*.17))
        const src=shore-1-Math.round(y*.72+rand()*y*.1)
        c.globalAlpha=.75*(1-y/255)**1.6
        c.drawImage(canvas,0,src,w,1,dx,shore+y,w,1)
        if(dx)c.drawImage(canvas,0,src,w,1,dx+(dx<0?w:-w),shore+y,w,1)
    }
    c.globalAlpha=1
    for(let i=0;i<13000;i++){
        const x=rand()*w,y=rand()**1.8*540
        c.globalAlpha=(1-y/540)*(.1+rand()*.4)
        oval(x,shore+y,2+rand()*12,.3+rand()*.65,pick(['#ffb4c6','#eeb9fa','#622f60','#592b61']))
    }
    for(let i=0;i<2600;i++){
        const x=rand()*w,y=rand()*455
        c.globalAlpha=.85*(1-y/480)
        oval(x,shore+y,1.6+y*.01,.7+y*.004,pick(['#ffd1d9','#ff93aa','#f693b2']),rand()-.5)
    }
    c.globalAlpha=1
    return canvas.toDataURL('image/webp',.94).split(',')[1]
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome'})
    try{
        const page=await browser.newPage()
        const data=await page.evaluate(village)
        writeFileSync('web/assets/terrain/sakura.webp',Buffer.from(data,'base64'))
    }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
