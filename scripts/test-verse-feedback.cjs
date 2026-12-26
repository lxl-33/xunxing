const assert=require('node:assert/strict')
const {mkdtempSync,rmSync}=require('node:fs')
const {tmpdir}=require('node:os')
const {join}=require('node:path')
const {once}=require('node:events')
const {DatabaseSync}=require('node:sqlite')
const {createServer}=require('./sky-server.cjs')
const {feedbackLog}=require('./verse-feedback-log.cjs')

async function test(){
    const dir=mkdtempSync(join(tmpdir(),'xunxing-feedback-'))
    const file=join(dir,'feedback.sqlite')
    const feedback=feedbackLog({SKY_FEEDBACK_DB:file,SKY_FEEDBACK_RETENTION_DAYS:'90'})
    const server=createServer('x'.repeat(48),{},null,null,feedback)
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    const base='http://127.0.0.1:'+server.address().port
    try{
        const post=body=>fetch(base+'/v1/verse-feedback',{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(body)})
        assert.equal((await fetch(base+'/v1/verse-feedback',{method:'OPTIONS'})).status,204)
        assert.equal((await post({key:'verse|one',reaction:'dislike',language:'zh'})).status,204)
        assert.equal((await post({key:'verse|one',reaction:'like',language:'zh'})).status,204)
        assert.equal((await post({key:'verse|one',reaction:'clear',language:'zh'})).status,204)
        assert.equal((await post({key:'verse|one',reaction:'bad',language:'zh'})).status,400)
        server.close()
        await once(server,'close')
        const db=new DatabaseSync(file)
        try{
            const rows=[...db.prepare('SELECT verse_key,reaction,language FROM verse_feedback ORDER BY id').iterate()].map(row=>({...row}))
            assert.deepEqual(rows,[
                {verse_key:'verse|one',reaction:'dislike',language:'zh'},
                {verse_key:'verse|one',reaction:'like',language:'zh'},
                {verse_key:'verse|one',reaction:'clear',language:'zh'}
            ])
        }finally{db.close()}
        console.log('Verse feedback endpoint and private SQLite log passed')
    }finally{
        if(server.listening)server.close()
        rmSync(dir,{recursive:true,force:true})
    }
}
test().catch(error=>{console.error(error);process.exitCode=1})
