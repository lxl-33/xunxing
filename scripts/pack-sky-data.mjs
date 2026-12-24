// Rearrange only Android build copies so ZIP can compress neighbouring
// samples and repeated record fields without changing their precision.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {basename,join,resolve} from 'node:path'
import {blockRows,dataChecksum} from '../web/assets/js/packed-data.js'

const [assets,output]=process.argv.slice(2)
assert(basename(output)==='packedData'&&resolve(output)!==resolve(assets))
await mkdir(join(output,'sky'),{recursive:true})

function columns(rows,start,stride){
    assert(start<=rows.length&&(rows.length-start)%stride===0)
    const result=Buffer.from(rows)
    for(let p=start;p<rows.length;p+=blockRows*stride){
        const end=Math.min(rows.length,p+blockRows*stride)
        let index=p
        for(let column=0;column<stride;column++){
            for(let i=p+column;i<end;i+=stride)result[index++]=rows[i]
        }
    }
    return result
}

function physics(src){
    assert.equal(src.toString('ascii',0,4),'FSP1')
    const start=12+src.readUInt32LE(4)
    assert.equal(start+16*src.readUInt32LE(8),src.length)
    return columns(src,start,16)
}

function faint(src){
    assert.equal(src.toString('ascii',0,4),'FSZ3')
    const rows=Buffer.from(src),start=4+648*2
    let input=4,output=start
    for(let i=0;i<648;i++){
        const count=src.readUInt16LE(input),size=count*14
        input+=2
        assert(input+size<=src.length)
        rows.writeUInt16LE(count,4+i*2)
        src.copy(rows,output,input,input+size)
        input+=size
        output+=size
    }
    assert.equal(input,src.length)
    return columns(rows,start,14)
}

function relief(src){
    assert.equal(src.length,1440*1440)
    const out=Buffer.from(src)
    for(let i=1;i<src.length;i++)out[i]=src[i]-src[i-1]
    return out
}

for(const [name,magic,pack] of [['physics','FSP2',physics],['faint','FSZ4',faint],['lunar-relief','FSL1',relief]]){
    const file=join('sky',name+'.bin'),src=await readFile(join(assets,file))
    const header=Buffer.alloc(8)
    header.write(magic)
    header.writeUInt32BE(dataChecksum(src),4)
    await writeFile(join(output,file),Buffer.concat([header,pack(src)]))
}
