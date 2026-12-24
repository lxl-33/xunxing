import test from 'node:test'
import assert from 'node:assert/strict'
import { complete,localServer } from './server.mjs'
import { Chess } from './game.mjs'

const query = {
  color:'b', fen:new Chess().fen(), moves:'', turns:[
    {role:'user',content:'你好'}, {role:'assistant',content:'你好呀'}, {role:'user',content:'讲个故事吧'}
  ]
}

test('sends history and board only to local Ollama',async () => {
  const answer = await complete(query, async (url,options) => {
    assert.equal(url,'http://127.0.0.1:11434/api/chat')
    const body = JSON.parse(options.body)
    assert.deepEqual(body.messages.slice(1),query.turns)
    assert.match(body.messages[0].content,/用户执黑/)
    assert.ok(body.messages[0].content.includes(query.fen))
    return Response.json({message:{content:' 一只小狐狸。 '}})
  })
  assert.equal(answer,'一只小狐狸。')
})

test('malformed histories and missing model replies fail cleanly', async () => {
  for (const turns of [[],[{role:'system',content:'x'}],Array(11).fill(query.turns[0])]) {
    await assert.rejects(complete({...query,turns}),/invalid chat/)
  }
  await assert.rejects(complete(query, async () => Response.json({})), /Empty reply/)
  await assert.rejects(complete(query, async () => new Response('',{status:500})), /unavailable/)
})

test('server checks origin, size, busy state and upstream failure', async t => {
  let finish
  const server = localServer('<html lang="zh-CN">', async data => {
    if (data.fail) throw new Error('unavailable')
    if (data.wait) await new Promise(resolve => { finish = resolve })
    return 'ok'
  })
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve))
  t.after(() => server.close())
  const origin = 'http://127.0.0.1:'+server.address().port
  const post = (data, from=origin) => fetch(origin+'/chat', {
    method:'POST', headers:{'Content-Type':'application/json',Origin:from}, body:JSON.stringify(data)
  })
  assert.match(await (await fetch(origin)).text(),/data-model="local"/)
  assert.equal((await post({},'https://example.org')).status,403)
  assert.equal((await post('x'.repeat(17000))).status,413)
  assert.equal((await post({fail:true})).status,503)
  const first = post({wait:true})
  for (let i=0; i<100 && !finish; i++) await new Promise(resolve => setTimeout(resolve,5))
  assert.equal((await post({})).status,429)
  finish()
  assert.deepEqual(await (await first).json(),{answer:'ok'})
})
