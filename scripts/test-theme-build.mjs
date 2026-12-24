import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,rmSync,copyFileSync,readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'

const run=promisify(execFile)
const root=mkdtempSync(join(tmpdir(),'xunxing-build-'))
const output=join(root,'packedThemes')
try{
    for(const theme of ['glass','moonlight']){
        const dir=join(root,'assets/themes',theme)
        mkdirSync(dir,{recursive:true})
        writeFileSync(join(dir,'theme.json'),JSON.stringify({plates:[{image:'Gem.png'}]}))
        writeFileSync(join(dir,'Gem.png'),'original')
    }
    const converter=join(root,'convert')
    writeFileSync(converter,`#!/bin/sh
for last do :; done
case "$last" in */packedThemes/*) echo "temporary image in Gradle output" >&2; exit 9;; esac
printf x > "$last"
`,{mode:0o755})
    const pack=tool=>run(process.execPath,['scripts/pack-sky-themes.mjs',tool,join(root,'assets'),output])
    await pack(converter)
    const image=join(output,'themes/moonlight/Gem.png.webp')
    assert.equal(readFileSync(image,'utf8'),'x')
    await assert.rejects(pack('/bin/false'))
    assert.equal(readFileSync(image,'utf8'),'x')
    assert.deepEqual(readdirSync(root).sort(),['assets','convert','packedThemes'])
    if(await run('flock',['--version']).then(()=>true,()=>false)){
        copyFileSync('dev',join(root,'dev'))
        writeFileSync(join(root,'gradlew'),`#!/bin/sh
mkdir active || exit 7
sleep 0.2
rmdir active
`,{mode:0o755})
        await Promise.all([1,2].map(()=>run('bash',[join(root,'dev'),'build'])))
        assert(!existsSync(join(root,'active')))
    }
    console.log('Isolated theme conversion, failure recovery and serialized builds passed')
}finally{rmSync(root,{recursive:true,force:true})}
