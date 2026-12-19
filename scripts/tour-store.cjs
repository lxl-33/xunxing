// Desktop automation uses a fresh Chromium profile on each start. Only the
// local sky page can read/write this one data file, never a caller-supplied path.
const fs=require('node:fs')
const path=require('node:path')
const {homedir}=require('node:os')

async function attachTourStore(page){
    const dir=path.join(process.env.XDG_DATA_HOME||path.join(homedir(),'.local','share'),'xunxing')
    const file=path.join(dir,'tours.json')
    const read=()=>{
        try{return fs.readFileSync(file,'utf8')}
        catch(error){if(error.code==='ENOENT')return '[]';throw error}
    }
    await page.exposeBinding('fieldSkyTours',({frame},previous,next)=>{
        if(frame!==page.mainFrame()||frame.url()!=='https://fieldsky.local/index.html')throw Error('Unknown origin')
        if(previous===undefined)return read()
        if(typeof next!=='string'||!Array.isArray(JSON.parse(next)))throw Error('Invalid library')
        fs.mkdirSync(dir,{recursive:true,mode:0o700})
        // Exclusive creation holds the lock until the atomic rename. A stale
        // browser cannot overwrite a batch committed by another MCP session.
        const temp=file+'.tmp'
        const fd=fs.openSync(temp,'wx',0o600)
        let moved=false
        try{
            if(read()!==previous)return 'changed'
            fs.writeFileSync(fd,next)
            fs.renameSync(temp,file)
            moved=true
            return 'saved'
        }finally{
            fs.closeSync(fd)
            if(!moved)fs.rmSync(temp,{force:true})
        }
    })
}
module.exports={attachTourStore}
