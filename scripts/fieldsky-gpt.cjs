const path=require('node:path')
const {createInterface}=require('node:readline/promises')
const {skyTools,client,provider,run}=require('./sky-model.cjs')

// Preserve the original Responses helper for existing integrations.
function ask(prompt,execute,model,request){
    return run(prompt,execute,{model,responses:true,request:request??provider({OPENAI_MODEL:model,OPENAI_API_KEY:process.env.OPENAI_API_KEY}).request})
}

async function desktop(headless=false,persistTours=false){
    const {chromium}=require('playwright-core')
    const env={...process.env}
    for(const key of ['OPENAI_API_KEY','DEEPSEEK_API_KEY','SKY_API_KEY','SKY_TOKEN'])delete env[key]
    const browser=await chromium.launch({channel:'chrome',headless,env})
    try{
        const page=await browser.newPage({locale:'zh-CN'})
        if(persistTours)await require('./tour-store.cjs').attachTourStore(page)
        const root=path.resolve(__dirname,'../web/assets')
        await page.route('**/*',route=>{
            const url=new URL(route.request().url())
            if(url.origin==='https://api.open-meteo.com'&&url.pathname==='/v1/forecast')return route.continue()
            if(url.origin!=='https://fieldsky.local')return route.abort()
            return route.fulfill({path:path.join(root,url.pathname)}).catch(()=>route.abort())
        })
        await page.goto('https://fieldsky.local/index.html')
        return {page,close:()=>browser.close()}
    }catch(error){await browser.close();throw error}
}

async function android(){
    const {_android}=require('playwright-core')
    const devices=await _android.devices({omitDriverInstall:true})
    const serial=process.env.ANDROID_SERIAL
    const device=serial?devices.find(d=>d.serial()===serial):devices.length===1?devices[0]:null
    const close=()=>Promise.all(devices.map(d=>d.close()))
    try{
        if(!device)throw Error('请连接一台已授权的 ADB 设备，或指定 ANDROID_SERIAL')
        const webview=await device.webView({pkg:'org.fieldsky.app'},{timeout:10000})
        const page=await webview.page()
        if(page.url()!=='https://appassets.androidplatform.net/index.html')throw Error('星图页面地址不符')
        return {page,close}
    }catch(error){await close();throw error}
}

async function connect(page){
    await page.waitForFunction(()=>typeof window.fieldSkyTool==='function',null,{timeout:15000})
        .catch(()=>{throw Error('星图尚未就绪，请检查版本和 features.skyTools.enabled')})
    return (name,args)=>page.evaluate(([name,args])=>document.hidden?
        {error:'page_hidden'}:window.fieldSkyTool(name,args),[name,args])
}

async function main(){
    const offline=process.argv.includes('--offline')
    const send=offline?null:client()
    const session=await (process.argv.includes('--android')?android():desktop(false,true))
    const terminal=createInterface({input:process.stdin,output:process.stdout})
    session.page.once('close',()=>terminal.close())
    try{
        const execute=await connect(session.page)
        console.log(offline?'输入 JSON 数组 [工具名, 参数]，/quit 退出':'输入星图指令，/new 新对话，/quit 退出')
        for await(const line of terminal){
            if(line.trim()==='/quit')break
            if(send&&line.trim()==='/new'){send.clear();console.log('已开启新对话');continue}
            if(!line.trim())continue
            try{
                if(offline){
                    const [name,args]=JSON.parse(line)
                    console.log(await execute(name,args))
                }else console.log(await send(line,execute))
            }catch(error){console.error(error.message)}
        }
    }finally{terminal.close();await session.close()}
}
module.exports={skyTools,ask,connect,desktop,android}
if(require.main===module)main().catch(error=>{console.error(error.message);process.exitCode=1})
