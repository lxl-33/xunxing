// Local MCP stdio server. Only JSON-RPC messages go to stdout.
const {createInterface}=require('node:readline')
const {skyTools,connect,desktop,android}=require('./fieldsky-gpt.cjs')
const tools=skyTools.map(({name,description,parameters})=>({name,description,inputSchema:parameters}))
const versions=['2025-11-25','2025-06-18','2025-03-26','2024-11-05']

async function serve(open){
    const lines=createInterface({input:process.stdin,crlfDelay:Infinity})
    const send=message=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',...message})+'\n')
    const error=(id,code,message)=>send({id,error:{code,message}})
    let session,execute,ready=false
    try{
        for await(const line of lines){
            let msg
            try{msg=JSON.parse(line)}catch{error(null,-32700,'Parse error');continue}
            if(!msg||msg.jsonrpc!=='2.0'||typeof msg.method!=='string'){
                error(null,-32600,'Invalid request')
                continue
            }
            const {id,method,params}=msg
            if(id===undefined)continue
            const reply=result=>send({id,result})
            if(method==='initialize'){
                ready=true
                reply({protocolVersion:versions.includes(params?.protocolVersion)?params.protocolVersion:versions[0],
                    capabilities:{tools:{}},serverInfo:{name:'fieldsky',version:'1.0.0'}})
            }else if(method==='ping')reply({})
            else if(!ready)error(id,-32002,'Initialize first')
            else if(method==='tools/list')reply({tools})
            else if(method==='tools/call'){
                if(!tools.some(tool=>tool.name===params?.name)){
                    error(id,-32602,'Unknown tool')
                    continue
                }
                try{
                    if(!execute){
                        session=await open()
                        execute=await connect(session.page)
                    }
                    const result=await execute(params.name,params.arguments??{})
                    reply({content:[{type:'text',text:JSON.stringify(result)}],isError:!!result.error})
                }catch{
                    await session?.close().catch(()=>{})
                    session=execute=undefined
                    reply({content:[{type:'text',text:'FieldSky unavailable. Check the foreground app and ADB connection.'}],isError:true})
                }
            }else error(id,-32601,'Method not found')
        }
    }finally{await session?.close()}
}
if(require.main===module)serve(process.argv.includes('--android')?android:()=>desktop(process.argv.includes('--headless'),true))
    .catch(error=>{console.error(error.message);process.exitCode=1})
