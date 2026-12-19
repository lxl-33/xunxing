// Bake a cylindrical sand sea. One turn spans 4096 pixels, horizon at row 256.
// Run from the repo root with playwright-core and Chrome, then render-terrain-previews.cjs.
const {chromium}=require('playwright-core')
const {writeFileSync}=require('node:fs')

function dunes(){
    const canvas=document.createElement('canvas')
    const w=canvas.width=4096,h=canvas.height=1024
    const ctx=canvas.getContext('2d')
    let seed=612
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
    const gradient=(x,y,end,colors)=>{
        const g=ctx.createLinearGradient(x,y,x,end)
        colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c))
        return g
    }
    // A low, unbroken ridge behind the individual dunes.
    ctx.fillStyle='#bc928c'
    ctx.fillRect(0,247,w,h)
    function range(count,offset,level,height,sun,shade){
        const step=w/count
        const hills=Array.from({length:count},()=>({
            dx:step*(rand()-.5)*.55,rise:height*(.53+rand()*.68),bend:rand()*.32+.14
        }))
        for(let i=-2;i<=count+1;i++){
            const {dx,rise,bend}=hills[(i+count)%count]
            const x=offset+step*i+dx,y=level-rise
            ctx.save()
            ctx.translate(x,y)
            ctx.scale(step,rise)
            // Windward shoulder, cornice, lee slope and the long low tail.
            ctx.beginPath()
            ctx.moveTo(-1.2,1.14)
            ctx.bezierCurveTo(-.62,.97,-.36,.21,0,0)
            ctx.bezierCurveTo(.14,.06,.31,.81,.86,1.05)
            ctx.lineTo(.86,6)
            ctx.lineTo(-1.2,6)
            ctx.closePath()
            ctx.fillStyle=gradient(0,0,1,sun)
            ctx.fill()
            ctx.clip()
            ctx.beginPath()
            ctx.moveTo(0,0)
            ctx.bezierCurveTo(-.12,.32,bend,.43,-.48,1.21)
            ctx.lineTo(1,1.32)
            ctx.lineTo(1,0)
            ctx.closePath()
            ctx.fillStyle=gradient(0,0,1,shade)
            ctx.fill()
            ctx.beginPath()
            ctx.moveTo(0,0)
            ctx.bezierCurveTo(-.12,.32,bend,.43,-.48,1.21)
            ctx.bezierCurveTo(bend+.015,.43,-.092,.32,0,0)
            ctx.fillStyle=gradient(0,0,.87,['#fff2ae','#ffc97c99','#ffe2a100'])
            ctx.fill()
            ctx.restore()
        }
    }
    range(59,19,250,16,['#edbd91','#c59888'],['#a68084','#c59888'])
    range(33,51,257,23,['#fac387','#ca8769'],['#82627a','#ca8769'])
    range(17,90,274,40,['#ffd697','#df8754','#c37252'],['#664e69','#99566a','#c37252'])
    range(11,91,311,77,['#ffe2a1','#ec9350','#c86642'],['#493952','#83425d','#c86642'])
    range(6,341,376,104,['#ffda8b','#e68745','#af5535'],['#403550','#753b50','#af5535'])
    range(4,72,501,146,['#ffd580','#da7738','#aa4d2f'],['#392d44','#6c3544','#aa4d2f'])
    // At the nadir, azimuth ceases to be defined. Fade to a common sand tone.
    ctx.fillStyle=gradient(0,410,730,['#b3623900','#b36239','#aa592e'])
    ctx.fillRect(0,410,w,h-410)
    const frame=ctx.getImageData(0,0,w,h),data=frame.data
    for(let x=0;x<w;x++){
        const az=x*2*Math.PI/w
        for(let y=210;y<h;y++){
            const i=(y*w+x)*4
            if(!data[i+3])continue
            const f=Math.max(0,Math.min(1,(y-283)/150,(h-y)/200))
            const phase=300*Math.log(y-192)+18*Math.sin(az*5+y*.005)+3*Math.cos(az*17-y*.02)
            const ripple=Math.sin(phase)+.36*Math.sin(phase*2+.8)
            const grain=(rand()-.5)*(3+f*14)
            const light=grain+f*ripple*(4+2*Math.cos(az*22+y*.034))
            for(let c=0;c<3;c++)data[i+c]+=light
        }
    }
    ctx.putImageData(frame,0,0)
    return canvas.toDataURL('image/webp',.87).split(',')[1]
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome'})
    try{
        const page=await browser.newPage()
        const data=await page.evaluate(dunes)
        writeFileSync('web/assets/terrain/sahara.webp',Buffer.from(data,'base64'))
    }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
