import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadConfig} from '../web/assets/js/config.js'
import {tourLibrary} from '../web/assets/js/tour-library.js'

const defaults=readFileSync('web/assets/xunxing.config.toml','utf8')
const data=new Map()
globalThis.window={}
globalThis.fetch=async url=>{
    assert.equal(url,'xunxing.config.toml')
    return new Response(defaults)
}
globalThis.localStorage={
    getItem:key=>data.get(key)??null,
    setItem:(key,value)=>data.set(key,value),
    removeItem:key=>data.delete(key)
}
data.set('fieldsky.config.toml',defaults.replace('language = "auto"','language = "en"'))
data.set('fieldsky.state.toml','version = 1')
assert.equal((await loadConfig()).language,'en')
assert.equal(data.get('xunxing.state.toml'),'version = 1')
data.set('xunxing.config.toml',defaults)
assert.equal((await loadConfig()).language,'auto')
data.delete('xunxing.config.toml')
assert.equal((await loadConfig()).language,'auto')
data.set('fieldsky.tours.v1','[]')
await tourLibrary([],true,()=>{})
assert.equal(data.get('xunxing.tours.v1'),'[]')
data.set('fieldsky.tours.v1','broken')
await tourLibrary([],true,()=>{})
assert.equal(data.get('xunxing.tours.v1'),'[]')
console.log('Legacy preferences, state, tour import and new settings precedence passed')
