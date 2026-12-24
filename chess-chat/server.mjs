import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

const model = process.env.CHESS_MODEL || 'gemma3:4b'

export async function complete({turns, color, fen, moves}, request = fetch) {
  if (!['w','b'].includes(color) || typeof fen !== 'string' || fen.length > 128 ||
    typeof moves !== 'string' || moves.length > 256 || !Array.isArray(turns) ||
    !turns.length || turns.length > 10 || turns.at(-1)?.role !== 'user' ||
    !turns.every(t => ['user','assistant'].includes(t?.role) && typeof t.content === 'string' && t.content.length <= 600)) {
    throw new TypeError('invalid chat')
  }
  const system = '你叫阿栗，是与用户下国际象棋的电脑棋友。用简体中文直接接住对方的话，友善、幽默，最多两句，不重复问候。不必把闲聊引向下棋。不虚构落子、胜负，不能替人操作。' +
    '用户执' + (color === 'w' ? '白' : '黑') + '。当前 FEN 为 ' + fen + '。最近走法为 ' + (moves || '尚未开始') + '。'
  const response = await request('http://127.0.0.1:11434/api/chat', {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(180000),
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify({
      model, stream:false, think:false, options:{num_ctx:2048, num_predict:120, temperature:0.65},
      messages:[{role:'system',content:system}, ...turns.map(({role,content}) => ({role,content}))]
    })
  })
  if (!response.ok) throw new Error('Ollama unavailable')
  const text = (await response.json()).message?.content?.trim()
  if (!text) throw new Error('Empty reply')
  return text.slice(0,600)
}

export function localServer(html, generate = complete) {
  let busy = false
  return createServer(async (req,res) => {
    function send(code,data='',type='text/plain') {
      res.writeHead(code, {'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
        'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'})
      res.end(data)
    }
    const host = '127.0.0.1:' + req.socket.localPort
    if (req.headers.host !== host) return send(403)
    if (req.url === '/' && req.method === 'GET') {
      return send(200, html.replace('<html lang="zh-CN">','<html lang="zh-CN" data-model="local">'),'text/html')
    }
    if (req.url !== '/chat' || req.method !== 'POST') return send(404)
    if (req.headers.origin !== 'http://' + host || req.headers['content-type'] !== 'application/json') return send(403)
    let body = ''
    req.setEncoding('utf8')
    try {
      for await (const chunk of req) {
        body += chunk
        if (body.length > 16000) return send(413)
      }
    } catch { return send(400) }
    if (busy) return send(429)
    busy = true
    try {
      const answer = await generate(JSON.parse(body))
      send(200,JSON.stringify({answer}),'application/json')
    } catch (err) {
      send(err instanceof SyntaxError || err.message === 'invalid chat' ? 400 : 503)
    } finally { busy = false }
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const html = await readFile(new URL('./build/棋叙.html',import.meta.url),'utf8')
  const server = localServer(html)
  server.listen(18791,'127.0.0.1',() => console.log('棋叙 · ' + model + '  http://127.0.0.1:18791/'))
}
