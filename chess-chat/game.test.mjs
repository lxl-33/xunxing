import {test} from 'node:test'
import assert from 'node:assert/strict'
import { Chess, choose, reply, comment, outcome, hint, localQuestion } from './game.mjs'

function position(...moves) {
  const game = new Chess()
  for (const m of moves) game.move(m)
  return game
}

test('names, questions and opt-out are scoped to one game', () => {
  const g = new Chess(), memory = {}
  assert.match(reply(g,'w','我叫什么',memory), /还没/)
  reply(g,'w','我叫小林',memory)
  assert.match(reply(g,'w','我叫什么',memory), /小林/)
  reply(g,'w','安静',memory)
  assert.equal(memory.quiet,true)
  assert.match(reply(g,'w','局势如何',memory),/子力相当/)
  reply(g,'w','继续点评',memory)
  assert.equal(memory.quiet,false)
  assert.match(reply(g,'w','我叫什么',{}), /还没/)
})

test('suggestions preserve the board, turn and history', () => {
  const game = position('e4','e5','Nf3','Nc6')
  const before = game.pgn(), fen = game.fen()
  const move = choose(game, () => 0)
  assert.ok(game.moves().includes(move.san))
  assert.ok(hint(game,'w').includes(move.san))
  assert.match(hint(game,'b'),/等我/)
  assert.equal(game.pgn(),before)
  assert.equal(game.fen(),fen)
})

test('mate in one, terminal position and draws', () => {
  const g = position('f3','e5','g4')
  const m = choose(g)
  assert.equal(m.san,'Qh4#')
  g.move(m)
  assert.match(comment(g,m,'w'),/我赢/)
  assert.match(comment(g,m,'b'),/你赢/)
  assert.equal(choose(g),null)
  assert.match(outcome(g),/黑方胜/)
  const draw = position('Nf3','Nf6','Ng1','Ng8','Nf3','Nf6','Ng1','Ng8')
  assert.match(outcome(draw),/三次重复/)
  assert.equal(choose(draw),null)
})

test('comments use actual captures, castling, check and material', () => {
  const g = position('e4','d5')
  const m = g.move('exd5')
  assert.match(comment(g,m,'w'),/我的兵/)
  assert.match(reply(g,'w','局面'),/你.*多 1 分/)
  assert.match(reply(g,'w','上一步'),/白方.*d5/)
  const c = position('e4','e5','Nf3','Nc6','Bc4','Bc5')
  assert.match(comment(c,c.move('O-O'),'w'),/短易位/)
  const check = position('e4','d5')
  assert.match(comment(check,check.move('Bb5+'),'w'),/将军/)
  const ep = position('e4','a5','e5','d5')
  assert.match(comment(ep,ep.move('exd6'),'w'),/过路兵/)
  const promo = new Chess('8/1P6/7k/8/8/8/4K3/8 w - - 0 1')
  assert.match(comment(promo,promo.move('b8=Q'),'w'),/变成了后/)
})

test('piece questions and ordinary moves are distinct', () => {
  const g = new Chess()
  assert.match(reply(g,'w','马怎么走'),/跳/)
  assert.match(reply(g,'w','怎么走'),/试试/)
  assert.match(reply(g,'w','刚才走了什么'),/还没落子/)
  assert.throws(() => g.move('e5'))
  assert.equal(g.history().length,0)
})

test('free conversation is not intercepted by name recall', () => {
  const question = '还记得我给小猫织的东西是什么颜色的吗？'
  assert.equal(localQuestion(question),false)
  assert.doesNotMatch(reply(new Chess(),'w',question),/小林/)
  assert.equal(localQuestion('还记得我吗？'),true)
  assert.equal(localQuestion('上一步走了什么？'),true)
})
