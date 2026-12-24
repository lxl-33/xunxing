// Personal workstation only. Never expose the setup listener through a proxy.
const http=require('node:http')
const fs=require('node:fs')
const path=require('node:path')
const {randomBytes}=require('node:crypto')
const {provider}=require('./sky-model.cjs')
const {createServer}=require('./sky-server.cjs')

const dir=path.join(process.env.XDG_CONFIG_HOME||path.join(require('node:os').homedir(),'.config'),'xunxing')
const file=path.join(dir,'local-ai.json')
const root=fs.realpathSync(path.join(__dirname,'../web/assets'))
const host='127.0.0.1'
const ui=Number(process.env.SKY_UI_PORT||8788)
const api=Number(process.env.SKY_PORT||8787)
const origin='http://'+host+':'+ui
fs.mkdirSync(dir,{recursive:true,mode:0o700})
const legacy=path.join(dir,'..','fieldsky','local-ai.json')
if(!fs.existsSync(file)&&fs.existsSync(legacy)){
    fs.copyFileSync(legacy,file,fs.constants.COPYFILE_EXCL)
    fs.chmodSync(file,0o600)
}
let saved=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null
const token=saved?.SKY_TOKEN||randomBytes(32).toString('hex')
let gateway=saved?createServer(token,provider(saved)):null

function update(body){
    const {type,model,key,base}=body
    if(!['openai','deepseek','chat'].includes(type)||typeof model!=='string'||!model.trim()||
        typeof key!=='string'||!key.trim()||typeof base!=='string')throw Error('invalid settings')
    const settings={SKY_PROVIDER:type,SKY_MODEL:model.trim(),SKY_API_KEY:key.trim(),
        SKY_BASE_URL:type==='chat'?base.trim():'',SKY_TOKEN:token}
    const next=createServer(token,provider(settings))
    const tmp=file+'.'+randomBytes(8).toString('hex')
    fs.writeFileSync(tmp,JSON.stringify(settings),{flag:'wx',mode:0o600})
    fs.renameSync(tmp,file)
    gateway?.emit('close')
    gateway=next
    saved=settings
}

function route(req,res){
    if(!gateway)return res.writeHead(503).end()
    gateway.emit('request',req,res)
}
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript',
    '.json':'application/json','.toml':'text/plain','.png':'image/png','.webp':'image/webp',
    '.gif':'image/gif','.svg':'image/svg+xml','.mp3':'audio/mpeg','.wasm':'application/wasm'}
const setup=http.createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'self'; base-uri 'none'; form-action 'self'")
    if(req.headers.host!==host+':'+ui)return res.writeHead(403).end()
    try{
        if(req.method==='POST'){
            if(req.headers.origin!==origin||req.headers['content-type']!=='application/json')
                return res.writeHead(403).end()
            if(req.url==='/step'){
                req.headers.authorization='Bearer '+token
                req.url='/v1/sky'
                return route(req,res)
            }
            if(req.url==='/save'){
                const chunks=[]
                let size=0
                for await(const chunk of req){
                    size+=chunk.length
                    if(size>8192)return res.writeHead(413).end()
                    chunks.push(chunk)
                }
                update(JSON.parse(Buffer.concat(chunks).toString()))
                return res.writeHead(204).end()
            }
        }
        if(req.method!=='GET')return res.writeHead(404).end()
        if(req.url==='/status'){
            const info=saved?{type:saved.SKY_PROVIDER,model:saved.SKY_MODEL,base:saved.SKY_BASE_URL}:null
            return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(info))
        }
        let asset
        if(req.url==='/'||req.url==='/local.js'){
            res.setHeader('X-Frame-Options','DENY')
            asset=path.join(__dirname,req.url==='/'?'sky-local.html':'sky-local.js')
        }else{
            const name=decodeURIComponent(new URL(req.url,origin).pathname)
            if(!name.startsWith('/sky/'))return res.writeHead(404).end()
            asset=fs.realpathSync(path.join(root,name.slice(5)))
            if(!asset.startsWith(root+path.sep)||!fs.statSync(asset).isFile())return res.writeHead(404).end()
        }
        res.setHeader('Content-Type',mime[path.extname(asset)]||'application/octet-stream')
        fs.createReadStream(asset).on('error',()=>res.destroy()).pipe(res)
    }catch{res.writeHead(req.method==='GET'?404:400).end()}
})
http.createServer(route).listen(api,host,()=>setup.listen(ui,host,()=>console.log('Xunxing local '+origin)))
