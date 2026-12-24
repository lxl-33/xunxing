const {openSync,closeSync,fstatSync,constants}=require('node:fs')
const {DatabaseSync}=require('node:sqlite')

function chatLog(env=process.env,clock=()=>Math.floor(Date.now()/1000)){
    const file=env.SKY_CHAT_DB
    if(!file)return null
    const days=Number(env.SKY_CHAT_RETENTION_DAYS??30)
    if(!Number.isSafeInteger(days)||days<1)throw Error('Invalid SKY_CHAT_RETENTION_DAYS')

    // Keep transcripts private even outside the systemd unit's restrictive umask.
    if(file!==':memory:'){
        const fd=openSync(file,constants.O_RDWR|constants.O_CREAT|constants.O_NOFOLLOW,0o600)
        try{
            const stat=fstatSync(fd)
            if(!stat.isFile()||(stat.mode&0o077))throw Error('SKY_CHAT_DB must be a private file (0600)')
        }finally{closeSync(fd)}
    }
    const db=new DatabaseSync(file)
    try{
        db.exec(`
            PRAGMA journal_mode=WAL;
            PRAGMA secure_delete=ON;
            CREATE TABLE IF NOT EXISTS chat_turns (
                id INTEGER PRIMARY KEY,
                created_at INTEGER NOT NULL,
                persona TEXT NOT NULL,
                question TEXT NOT NULL,
                answer TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS chat_time ON chat_turns(created_at);
        `)
        const insert=db.prepare('INSERT INTO chat_turns(created_at,persona,question,answer) VALUES(?,?,?,?)')
        const purge=db.prepare('DELETE FROM chat_turns WHERE created_at<=?')
        const cleanup=()=>purge.run(clock()-days*86400)
        cleanup()
        const timer=setInterval(()=>{
            try{cleanup()}catch{console.error('FieldSky chat log cleanup failed')}
        },3600000).unref()
        return {
            record(persona,question,answer){insert.run(clock(),persona,question,answer)},
            close(){clearInterval(timer);db.close()}
        }
    }catch(error){db.close();throw error}
}
module.exports={chatLog}

// Local administrative access only. Escape control characters in untrusted text.
if(require.main===module){
    const file=process.argv[2],limit=Number(process.argv[3]??20)
    if(!file||!Number.isSafeInteger(limit)||limit<1||limit>1000)
        throw Error('用法：node scripts/sky-chat-log.cjs 数据库路径 [条数 1–1000]')
    const db=new DatabaseSync(file,{readOnly:true})
    try{
        const rows=db.prepare(`SELECT id, datetime(created_at,'unixepoch','+8 hours') AS beijing_time,
            persona, question, answer FROM chat_turns ORDER BY id DESC LIMIT ?`)
        for(const row of rows.iterate(limit))console.log(JSON.stringify(row))
    }finally{db.close()}
}
