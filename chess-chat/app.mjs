import { Chess, piece, choose, outcome, reply, comment, localQuestion } from './game.mjs'
import { figure, fox, sticker, icon } from './art.mjs'

const byId = id => document.getElementById(id)
const board = byId('board'), messages = byId('messages'), dialog = byId('dialog')
const input = byId('question'), auto = byId('auto')
const useModel = document.documentElement.dataset.model === 'local'
if (useModel) input.placeholder = '和阿栗聊聊 · 本机 AI'
let pending
let game, human, flipped, memory, selected, timer, history, lastHint

for (const button of document.querySelectorAll('[data-icon]')) {
  button.insertAdjacentHTML('afterbegin', icon(button.dataset.icon))
}
byId('logo').innerHTML = figure('n', 'w')

function showChat(open) {
  byId('conversation').hidden = !open
  byId('record').hidden = open
  byId('chat').setAttribute('aria-pressed', open)
  byId('log').setAttribute('aria-pressed', !open)
  const target = open ? messages : byId('moves')
  target.scrollTop = target.scrollHeight
}
byId('chat').onclick = () => showChat(true)
byId('log').onclick = () => showChat(false)

function say(text, me = false, welcome = false) {
  if (!text) return
  const el = document.createElement('div')
  el.className = me ? 'message me' : 'message'
  if (!me) {
    const now = new Date().toTimeString().slice(0,5)
    el.innerHTML = '<div class="byline"><span class="avatar">' + fox + '</span>阿栗<time>' + now + '</time></div>'
  }
  const bubble = document.createElement('p')
  bubble.textContent = text
  el.append(bubble)
  if (welcome) el.insertAdjacentHTML('beforeend', sticker)
  messages.append(el)
  messages.scrollTop = messages.scrollHeight
  return bubble
}

// Keep game commands deterministic. Free conversation runs independently of moves.
async function chatWithModel(fallback) {
  const turns = Array.from(messages.children).slice(-10).map(el => ({
    role:el.classList.contains('me') ? 'user' : 'assistant',
    content:el.querySelector('p').textContent.slice(0,600)
  }))
  const bubble = say('阿栗正在想…首次加载模型可能需要几分钟。')
  const controller = new AbortController()
  pending = controller
  input.disabled = true
  try {
    const response = await fetch('/chat', {
      method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,
      body:JSON.stringify({turns, color:human, fen:game.fen(), moves:history.slice(-16).map(m=>m.san).join(' ')})
    })
    if (!response.ok) throw new Error('unavailable')
    bubble.textContent = (await response.json()).answer
  } catch {
    bubble.textContent = '本机模型暂时不可用。' + fallback
  } finally {
    if (pending === controller) {
      pending = null
      input.disabled = false
      messages.scrollTop = messages.scrollHeight
    }
  }
}

function ask(text) {
  if (!text.trim()) return
  showChat(true)
  say(text.trim(), true)
  const answer = reply(game, human, text, memory)
  auto.checked = !memory.quiet
  if (useModel && !pending && !localQuestion(text.trim())) {
    chatWithModel(answer)
    return
  }
  say(answer)
  if (/提示|建议|怎么走|下一步/.test(text) && game.turn() === human && !game.isGameOver()) {
    const move = choose(game, () => 0)
    if (answer.includes(move.san + '，')) {
      lastHint = move
      drawBoard()
    }
  }
}
auto.onchange = () => { memory.quiet = !auto.checked }
byId('compose').onsubmit = e => {
  e.preventDefault()
  ask(input.value)
  input.value = ''
  byId('send').disabled = true
  input.focus()
}
input.oninput = () => { byId('send').disabled = !input.value.trim() }
for (const btn of document.querySelectorAll('.prompts button')) btn.onclick = () => ask(btn.textContent)
byId('hint').onclick = () => {
  ask('给个提示')
  if (matchMedia('(max-width:850px)').matches) messages.scrollIntoView({ block:'nearest' })
}

function player(id, color, end) {
  const me = human === color
  const status = end ? (me ? end : '') : game.turn() !== color ? '' :
    (game.inCheck() ? '将军 · ' : '') + (me ? '轮到你了' : '思考中…')
  byId(id).innerHTML = '<span class="avatar">' + (me ? icon('user') : fox) + '</span>' +
    (me ? '我' : '阿栗') + '<span class="color ' + color + '">' + (color === 'w' ? '白方' : '黑方') +
    '</span>' + (status ? '<span role="status" class="status' + (end ? ' end' : '') + '">' + status + '</span>' : '')
}

function drawBoard() {
  const recent = lastHint || history.at(-1)
  const legal = selected ? game.moves({ square:selected, verbose:true }) : []
  const check = game.inCheck()
  const focused = document.activeElement?.dataset.square
  const cells = []
  for (let i=0; i<64; i++) {
    const index = flipped ? 63-i : i
    const square = 'abcdefgh'[index%8] + (8-Math.floor(index/8))
    const p = game.get(square)
    const classes = ['square',game.squareColor(square)]
    if (recent && [recent.from, recent.to].includes(square)) classes.push('recent')
    if (p) classes.push('occupied')
    if (p?.type === 'k' && p.color === game.turn() && check) classes.push('checked')
    if (selected === square) classes.push('selected')
    if (legal.some(move => move.to === square)) classes.push('legal')
    const name = p ? (p.color === 'w' ? '白' : '黑') + piece[p.type] : '空格'
    const rank = i%8 === 0 ? '<span class="rank">'+square[1]+'</span>' : ''
    const file = i>=56 ? '<span class="file">'+square[0]+'</span>' : ''
    cells.push('<button class="'+classes.join(' ')+'" data-square="'+square+'" aria-label="'+square+' '+name+'">'+rank+file+(p ? figure(p.type,p.color) : '')+'</button>')
  }
  board.innerHTML = cells.join('')
  if (focused) board.querySelector('[data-square="'+focused+'"]').focus({preventScroll:true})
}

function render() {
  drawBoard()
  const end = outcome(game)
  player('top', flipped ? 'w' : 'b', end)
  player('bottom', flipped ? 'b' : 'w', end)
  byId('undo').disabled = !history.some(m => m.color === human)
  byId('hint').disabled = game.turn() !== human || !!end
  const moves = byId('moves')
  moves.innerHTML = history.length ? '' : '<div class="empty">落子后，这里会显示双方的走法。</div>'
  for (let i=0; i<history.length; i+=2) {
    moves.insertAdjacentHTML('beforeend', '<div class="row"><span>'+(i/2+1)+'</span><span>'+history[i].san+'</span><span>'+(history[i+1]?.san || '…')+'</span></div>')
  }
  moves.scrollTop = moves.scrollHeight
}

function computer() {
  if (game.turn() === human || game.isGameOver()) return
  timer = setTimeout(() => {
    const move = choose(game)
    if (move) play(move)
  }, 650)
}
function play(move) {
  const m = game.move(move)
  history.push(m)
  selected = lastHint = null
  render()
  if (auto.checked) say(comment(game,m,human))
  computer()
}

function openDialog(title, text, actions = []) {
  byId('title').textContent = title
  const content = byId('content')
  content.textContent = text
  for (const [label, action] of actions) {
    const button = document.createElement('button')
    button.innerHTML = label
    button.onclick = () => { dialog.close(); action() }
    content.append(button)
  }
  dialog.showModal()
}

function select(square) {
  if (game.turn() !== human || game.isGameOver()) return
  lastHint = null
  const choices = selected ? game.moves({square:selected,verbose:true}).filter(m => m.to === square) : []
  if (choices.length > 1) {
    openDialog('选择升变棋子', '你的兵走到了底线。', choices.map(m =>
      [figure(m.promotion,human)+piece[m.promotion], () => play(m)]))
  } else if (choices.length) play(choices[0])
  else {
    selected = selected !== square && game.get(square)?.color === human ? square : null
    drawBoard()
  }
}
board.onclick = e => {
  const square = e.target.closest('[data-square]')?.dataset.square
  if (square) select(square)
}
byId('flip').onclick = () => { flipped = !flipped; render() }
byId('undo').onclick = () => {
  clearTimeout(timer)
  do {
    game.undo()
    history.pop()
  } while (game.turn() !== human && history.length)
  selected = lastHint = null
  render()
  if (auto.checked) say('好，我们退回到你上次落子之前。')
}
byId('help').onclick = () => openDialog('怎么玩', '白方先行。点自己的棋子，再点标有圆点或圆环的目标格。易位时把王向车移动两格。悔棋会退到你上次走棋之前。阿栗可以陪你聊天，可以问“马怎么走”“刚才走了什么”，或说“我叫小林”。关闭自动点评后，阿栗只在你提问时回答。三次重复或五十回合规则满足时自动判和。')
byId('new').onclick = () => openDialog('新对局', '选择执棋颜色，开始后会清空本局棋谱和聊天。', [
  [figure('k','w')+'我执白 · 先手', () => start('w')],
  [figure('k','b')+'我执黑 · 后手', () => start('b')]
])

function start(color) {
  clearTimeout(timer)
  pending?.abort()
  pending = null
  input.disabled = false
  human = color
  flipped = human === 'b'
  selected = lastHint = null
  game = new Chess()
  history = []
  memory = {quiet:!auto.checked}
  messages.replaceChildren()
  input.value = ''
  byId('send').disabled = true
  showChat(true)
  render()
  if (auto.checked) say('你好，我是阿栗！' + (color === 'w' ? '你执白先走' : '这回我执白先走') + '，咱们边下边聊。想听建议，随时问我就好。', false, true)
  computer()
}
start('w')
