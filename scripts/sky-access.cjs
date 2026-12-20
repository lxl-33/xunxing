// Single-process gateway. No client-supplied forwarding headers are trusted.
// Caddy overwrites X-Sky-IP with the directly connected client's address.
const {createHash,createHmac,createPublicKey,randomBytes,verify}=require('node:crypto')
const {isIP}=require('node:net')
const {DatabaseSync}=require('node:sqlite')

const hour=3600,day=24*hour,skew=300
const defaults={
    DEVICE_MINUTE:8, DEVICE_DAY:50, IP_MINUTE:40, IP_DAY:100, IP_NEW_KEYS_HOUR:20,
    SITE_MINUTE:150, SITE_DAY:5000, MODEL_MINUTE:100, MODEL_DAY:2000, OUTPUT_TOKENS:2048
}
class Denied extends Error{
    constructor(status,code,seconds){
        super(code)
        this.status=status
        this.retryAfter=seconds
    }
}
function reject(code='unauthorized'){throw new Denied(401,code)}
function limit(code,seconds){throw new Denied(429,code,Math.max(1,Math.ceil(seconds)))}

function signed(headers,raw,now){
    const key=headers['x-sky-key'],sig=headers['x-sky-signature'],device=headers['x-sky-device']
    const stamp=headers['x-sky-time'],nonce=headers['x-sky-nonce']
    if(!/^[0-9]{10}$/.test(stamp)||!/^[a-f0-9]{32}$/.test(nonce)||!/^[a-f0-9]{64}$/.test(device)||
        !/^[A-Za-z0-9+/]{122}==$/.test(key)||!/^[A-Za-z0-9+/]{88,96}={0,2}$/.test(sig))reject()
    if(Math.abs(now-Number(stamp))>skew)reject('clock_skew')
    const der=Buffer.from(key,'base64')
    const prefix=Buffer.from('POST\n/v1/sky\n'+stamp+'\n'+nonce+'\n'+device+'\n')
    try{
        const pub=createPublicKey({key:der,type:'spki',format:'der'})
        if(pub.asymmetricKeyType!=='ec'||pub.asymmetricKeyDetails.namedCurve!=='prime256v1'||
            !pub.export({type:'spki',format:'der'}).equals(der)||
            !verify('sha256',Buffer.concat([prefix,raw]),pub,Buffer.from(sig,'base64')))reject()
    }catch{reject()}
    return {key:createHash('sha256').update(der).digest('hex'),device,nonce}
}

function network(req){
    const address=req.headers['x-sky-ip']||req.socket.remoteAddress
    if(isIP(address)===4)return address
    if(isIP(address)!==6)reject()
    // One network allowance per /64, including compressed IPv6 addresses.
    const canonical=new URL('http://['+address+']/').hostname.slice(1,-1)
    const [left,right]=canonical.split('::')
    const start=left?left.split(':'):[]
    const end=right?right.split(':'):[]
    return start.concat(Array(8-start.length-end.length).fill('0'),end).slice(0,4).join(':')
}

function accessControl(env=process.env,clock=()=>Math.floor(Date.now()/1000)){
    const caps={}
    for(const [name,fallback] of Object.entries(defaults)){
        const value=Number(env['SKY_'+name]??fallback)
        if(!Number.isSafeInteger(value)||value<1)throw Error('Invalid SKY_'+name)
        caps[name]=value
    }
    const db=new DatabaseSync(env.SKY_USAGE_DB)
    db.exec(`
        PRAGMA journal_mode=WAL;
        PRAGMA busy_timeout=2000;
        CREATE TABLE IF NOT EXISTS meta (id INTEGER PRIMARY KEY,salt BLOB NOT NULL);
        CREATE TABLE IF NOT EXISTS usage (scope TEXT,at INTEGER);
        CREATE INDEX IF NOT EXISTS by_scope ON usage(scope,at);
        CREATE INDEX IF NOT EXISTS by_time ON usage(at);
        CREATE TABLE IF NOT EXISTS seen (id TEXT PRIMARY KEY,at INTEGER);
        CREATE INDEX IF NOT EXISTS seen_time ON seen(at);
    `)
    db.prepare('INSERT OR IGNORE INTO meta VALUES(1,?)').run(randomBytes(32))
    const salt=db.prepare('SELECT salt FROM meta WHERE id=1').get().salt
    const tag=str=>createHmac('sha256',salt).update(str).digest('hex')
    const count=db.prepare('SELECT count(*) AS n,min(at) AS oldest FROM usage WHERE scope=? AND at>=?')
    const add=db.prepare('INSERT INTO usage VALUES(?,?)')
    const replay=db.prepare('INSERT OR IGNORE INTO seen VALUES(?,?)')
    const purge=db.prepare('DELETE FROM usage WHERE at<?')
    const expire=db.prepare('DELETE FROM seen WHERE at<?')
    let nextCleanup=0
    function reserve(now,fn){
        db.exec('BEGIN IMMEDIATE')
        try{
            if(now>=nextCleanup){
                purge.run(now-day)
                expire.run(now-2*skew)
            }
            fn()
            db.exec('COMMIT')
            if(now>=nextCleanup)nextCleanup=now+60
        }catch(e){db.exec('ROLLBACK');throw e}
    }
    function spend(scope,now,minute,daily,code){
        const midnight=now-(now+8*hour)%day
        if(count.get(scope,midnight).n>=daily)limit(code,midnight+day-now)
        const recent=count.get(scope,now-59)
        if(recent.n>=minute)limit('rate_limit',recent.oldest+60-now)
        add.run(scope,now)
    }

    // Bound unauthenticated work before reading a body or verifying a signature.
    const attempts=new Map()
    let window=-1,total=0
    function source(req){
        const now=clock(),minute=Math.floor(now/60)
        if(minute!==window){attempts.clear();total=0;window=minute}
        if(++total>1800)limit('busy',60-now%60)
        const ip=tag(network(req))
        const hits=(attempts.get(ip)||0)+1
        attempts.set(ip,hits)
        if(hits>180)limit('rate_limit',60-now%60)
        return ip
    }

    function identify(req,raw,ip,paired){
        const {key,device,nonce}=paired?{key:'paired',device:'paired'}:signed(req.headers,raw,clock())
        const install=tag('key:'+key),unit=tag('device:'+device)
        return {install,unit,ip,nonce,owner:install+unit}
    }
    function accept(who,first){
        const now=clock()
        reserve(now,()=>{
            if(who.nonce&&!replay.run(who.install+who.nonce,now).changes)reject()
            if(!first)return
            spend(who.unit,now,caps.DEVICE_MINUTE,caps.DEVICE_DAY,'daily_limit')
            spend(who.install,now,caps.DEVICE_MINUTE,caps.DEVICE_DAY,'daily_limit')
            spend('ip:'+who.ip,now,caps.IP_MINUTE,caps.IP_DAY,'service_limit')
            spend('site',now,caps.SITE_MINUTE,caps.SITE_DAY,'service_limit')
            if(who.nonce&&count.get(who.install,now-day).n===1){
                const scope='new:'+who.ip
                const recent=count.get(scope,now-hour+1)
                if(recent.n>=caps.IP_NEW_KEYS_HOUR)limit('rate_limit',recent.oldest+hour-now)
                add.run(scope,now)
            }
        })
    }
    function provider(config){
        return {...config,request(body){
            if(Buffer.byteLength(JSON.stringify(body))>98304)throw new Denied(413,'too_large')
            const now=clock()
            // Every provider round trip, including retries after tool results and
            // upstream failures, is charged before the network request starts.
            reserve(now,()=>spend('model',now,caps.MODEL_MINUTE,caps.MODEL_DAY,'service_limit'))
            const field=config.responses?'max_output_tokens':'max_tokens'
            return config.request({...body,[field]:caps.OUTPUT_TOKENS})
        }}
    }
    return {source,identify,accept,provider,close:()=>db.close()}
}
module.exports={accessControl,Denied}
