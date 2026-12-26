const {openSync,closeSync,fstatSync,constants}=require('node:fs')
const {DatabaseSync}=require('node:sqlite')

function feedbackLog(env=process.env,clock=()=>Math.floor(Date.now()/1000)){
    const file=env.SKY_FEEDBACK_DB
    if(!file)return null
    const days=Number(env.SKY_FEEDBACK_RETENTION_DAYS??90)
    if(!Number.isSafeInteger(days)||days<1)throw Error('Invalid SKY_FEEDBACK_RETENTION_DAYS')
    if(file!==':memory:'){
        const fd=openSync(file,constants.O_RDWR|constants.O_CREAT|constants.O_NOFOLLOW,0o600)
        try{
            const stat=fstatSync(fd)
            if(!stat.isFile()||(stat.mode&0o077))throw Error('SKY_FEEDBACK_DB must be a private file (0600)')
        }finally{closeSync(fd)}
    }
    const db=new DatabaseSync(file)
    try{
        db.exec(`
            PRAGMA journal_mode=WAL;
            PRAGMA secure_delete=ON;
            CREATE TABLE IF NOT EXISTS verse_feedback (
                id INTEGER PRIMARY KEY,
                created_at INTEGER NOT NULL,
                verse_key TEXT NOT NULL,
                reaction TEXT NOT NULL CHECK(reaction IN ('like','dislike','clear')),
                language TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS verse_feedback_time ON verse_feedback(created_at);
            CREATE INDEX IF NOT EXISTS verse_feedback_reaction ON verse_feedback(reaction,created_at);
        `)
        const insert=db.prepare('INSERT INTO verse_feedback(created_at,verse_key,reaction,language) VALUES(?,?,?,?)')
        const purge=db.prepare('DELETE FROM verse_feedback WHERE created_at<=?')
        const cleanup=()=>purge.run(clock()-days*86400)
        cleanup()
        const timer=setInterval(()=>{
            try{cleanup()}catch{console.error('Xunxing verse feedback cleanup failed')}
        },3600000).unref()
        return {
            record(key,reaction,language){insert.run(clock(),key,reaction,language)},
            close(){clearInterval(timer);db.close()}
        }
    }catch(error){db.close();throw error}
}
module.exports={feedbackLog}

if(require.main===module){
    const file=process.argv[2],limit=Number(process.argv[3]??100)
    if(!file||!Number.isSafeInteger(limit)||limit<1||limit>10000)
        throw Error('用法：node scripts/verse-feedback-log.cjs 数据库路径 [条数 1–10000]')
    const db=new DatabaseSync(file,{readOnly:true})
    try{
        const rows=db.prepare(`SELECT id,datetime(created_at,'unixepoch','+8 hours') AS beijing_time,
            verse_key,reaction,language FROM verse_feedback ORDER BY id DESC LIMIT ?`)
        for(const row of rows.iterate(limit))console.log(JSON.stringify(row))
    }finally{db.close()}
}
