// Run directly for the build transformation, optionally pass a built APK to
// verify that Gradle included the same files at the original asset URLs.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {deflateRawSync} from 'node:zlib'
import {skyBytes} from '../web/assets/js/packed-data.js'
import {faintLayer} from '../web/assets/js/zoom-stars.js'
import {physicsIndex} from '../web/assets/js/star-physics.js'

const dir=mkdtempSync(join(tmpdir(),'sky-data-')),output=join(dir,'packedData')
const apk=process.argv[2]
const buffer=bytes=>Uint8Array.from(bytes).buffer
try{
    execFileSync(process.execPath,['scripts/pack-sky-data.mjs','web/assets',output],{stdio:'inherit'})
    if(apk)execFileSync('unzip',['-q',apk,'assets/sky/*.bin','-d',dir],{stdio:'inherit'})
    for(const [file,magic] of [['physics','FSP2'],['faint','FSZ4'],['lunar-relief','FSL1']]){
        const path='sky/'+file+'.bin',raw=readFileSync(join('web/assets',path)),packed=readFileSync(join(output,path))
        assert.equal(packed.toString('ascii',0,4),magic)
        if(apk){
            const entry=readFileSync(join(dir,'assets',path))
            assert.ok(entry.equals(packed),path+' missing or stale in APK')
        }
        const saved=deflateRawSync(raw).length-deflateRawSync(packed).length
        assert.ok(saved>0,path)
        for(const bytes of [raw,packed]){
            const input=buffer(bytes),decoded=skyBytes(input)
            assert.equal(decoded.buffer,input)
            assert.ok(raw.equals(decoded),path+' must round-trip byte for byte')
        }
        for(const index of [4,packed.length>>1,packed.length-1]){
            const corrupt=buffer(packed)
            new Uint8Array(corrupt)[index]^=1
            assert.throws(()=>skyBytes(corrupt),/Damaged packed sky data/)
        }
        assert.throws(()=>skyBytes(buffer(packed.subarray(0,-1))))
        if(file==='physics'){
            const lookup=physicsIndex(buffer(packed))
            assert.equal(lookup('HIP 32349').lightYears,8.6)
            assert.equal(lookup('Gaia 2965695877329800960').lightYears,2360)
        }else if(file==='faint'){
            const draw=faintLayer(buffer(packed))
            assert.equal(draw.total,124912)
            const key=2965695877329800960n
            assert.deepEqual(draw.find(key),faintLayer(buffer(raw)).find(key))
            const invalid=Buffer.from(packed)
            invalid.writeUInt16LE(65535,12)
            assert.throws(()=>faintLayer(buffer(invalid)),/Invalid packed star tile/)
        }
        console.log(path,'verified, DEFLATE saves',saved,'bytes')
    }
    for(const magic of ['FSZ1','FSZ2']){
        const empty=Buffer.alloc(4+2*648)
        empty.write(magic)
        assert.equal(faintLayer(buffer(empty)).total,0)
    }
}finally{rmSync(dir,{recursive:true,force:true})}
