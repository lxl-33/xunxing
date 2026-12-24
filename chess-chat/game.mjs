import { Chess } from 'chess.js'

export { Chess }
export const piece = { p: '兵', n: '马', b: '象', r: '车', q: '后', k: '王' }
const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const side = color => color === 'w' ? '白方' : '黑方'
const center = square => /^[de][45]$/.test(square)
const castle = move => move.isKingsideCastle() || move.isQueensideCastle()

export function outcome(game) {
  if (game.isCheckmate()) return game.turn() === 'w' ? '黑方胜 · 将死' : '白方胜 · 将死'
  if (game.isStalemate()) return '和棋 · 逼和'
  if (game.isInsufficientMaterial()) return '和棋 · 子力不足'
  if (game.isThreefoldRepetition()) return '和棋 · 三次重复'
  if (game.isDrawByFiftyMoves()) return '和棋 · 五十回合'
  return ''
}

// Reward development, count the best immediate recapture and avoid mate in one.
export function choose(game, random = Math.random) {
  if (game.isGameOver()) return null
  let best, high = -Infinity
  for (const move of game.moves({ verbose: true })) {
    if (move.san.endsWith('#')) return move
    let score = (value[move.captured] || 0) + (value[move.promotion] || 1) - 1
    if (castle(move)) score += 0.85
    if (center(move.to)) score += 0.46
    if (move.san.endsWith('+')) score += 0.17
    if ('nb'.includes(move.piece) && /[18]$/.test(move.from)) score += 0.38
    if (move.piece === 'n' && /^[cf][36]$/.test(move.to)) score += 0.18
    if (move.piece === 'q' && game.moveNumber() < 6) score -= 0.35
    game.move(move)
    let risk = 0
    for (const reply of game.moves({ verbose: true })) {
      if (reply.san.endsWith('#')) { risk = 100; break }
      if (!reply.captured && !reply.promotion) continue
      const gain = (value[reply.captured] || 0) + (value[reply.promotion] || 1) - 1
      const trade = game.isAttacked(reply.to, move.color) ? value[reply.piece] : 0
      risk = Math.max(risk, gain - trade)
    }
    game.undo()
    score += random() * 0.32 - risk
    if (score > high) { high = score; best = move }
  }
  return best
}

export function describe(m) {
  if (castle(m)) return m.isKingsideCastle() ? '做了短易位' : '做了长易位'
  const capture = m.isEnPassant() ? '，吃了过路兵' : m.captured ? '，吃掉了' + piece[m.captured] : ''
  const upgrade = m.promotion ? '，升变成' + piece[m.promotion] : ''
  return '把' + piece[m.piece] + '从 ' + m.from + ' 走到 ' + m.to + capture + upgrade
}

export function hint(game, human) {
  const end = outcome(game)
  if (end) return end + '。想再来一盘吗？'
  if (game.turn() !== human) return '等我落子再看看，这样给你的提示才算数。'
  const move = choose(game, () => 0)
  let why = '走之前，再看看对方能攻击哪些格子。'
  if (move.san.endsWith('#')) why = '这步能直接将死我的王。'
  else if (game.inCheck()) why = '这样就能解除将军。'
  else if (castle(move)) why = '这样能把王藏到兵的后面，还能让车出动。'
  else if (move.captured) why = '先看看我能不能吃回来。'
  else if (center(move.to)) why = '占住中心，其他子就有了更多活动空间。'
  else if (move.piece === 'n' && /^[cf][36]$/.test(move.to)) why = '马在这里可以控制中心格。'
  else if (move.san.endsWith('+')) why = '这步能将军，我得先应将。'
  return '可以试试 ' + move.san + '，' + describe(move) + '。' + why
}

export function comment(game, m, human) {
  const mine = m.color !== human
  const end = outcome(game)
  if (end) {
    if (!game.isCheckmate()) return end + '。咱们握手言和！'
    return mine ? '将死！这盘我赢了。要悔一步看看别的走法吗？' : '将死！你赢了，我的王一步也逃不掉。'
  }
  if (game.inCheck()) return mine ? m.san + '，将军！你可以试试吃掉将军的子、挡住攻击，或者移王。' : '将军！让我看看怎么救王。'
  if (m.promotion) return (mine ? '我的' : '你的') + '兵走到了底线，变成了' + piece[m.promotion] + '！'
  if (castle(m)) return (mine ? '我' : '你') + describe(m) + '，王和车一起动，真省事。'
  if (m.isEnPassant()) return '吃过路兵！这种机会只有紧接着的这一步才有。'
  if (m.captured) return mine ? '我用' + piece[m.piece] + '吃掉了你在 ' + m.to + ' 的' + piece[m.captured] + '。你打算吃回来吗？' :
    '啊，我的' + piece[m.captured] + '！你这步 ' + m.san + ' 我记住了。'
  if (!mine && game.moveNumber() === 1) {
    if (m.san === 'e4') return '王兵开局！这步 e4 给你的后和白格象都腾出了路。'
    if (m.san === 'd4') return '后兵开局啊。d4 的兵有后保护，站得挺稳。'
    return m.san + ' 开局。你是想先出子，还是等我来抢中心？'
  }
  if (!mine && game.moveNumber() === 2 && human === 'b') return '你用 ' + m.san + ' 应战。接下来咱们看看谁先控制中心。'
  if (mine && game.moveNumber() === 2 && human === 'w') return '我走 ' + m.san + '。轮到你了，想听建议就问我。'
  if (mine && game.moveNumber() % 4 === 0) return '我刚' + describe(m) + '。你猜我下一步想去哪儿？'
  return ''
}

const nameQuestion = /我叫什么|记得我(?:的名字|吗|[？?。！!]|$)/
export function localQuestion(text) {
  return nameQuestion.test(text) ||
    /提示|建议|怎么走|下一步|安静|别说|闭嘴|少说|点评|多说|^(?:我叫|叫我)|局势|局面|形势|子力|上一步|刚才走|轮到|过路兵|易位|谁走|重开|重新开局|再来一盘/.test(text)
}

const rules = {
  马: '马走“日”字，沿一个方向走两格，再垂直走一格。它能跳过其他棋子。',
  兵: '兵往前走一格，第一次可以走两格。它斜向前吃子，到底线就能升变。',
  车: '车沿横线或竖线走任意格，路上不能越过其他子。',
  象: '象沿斜线走，不能越子。每只象一辈子只走一种颜色的格子。',
  后: '后可以沿横线、竖线或斜线走任意格，但不能越子。',
  王: '王可以往任意方向走一格，落点不能被对方攻击。'
}
export function reply(game, human, text, memory = {}) {
  const q = text.trim().toLowerCase()
  const last = game.history({ verbose: true }).at(-1)
  const end = outcome(game)
  if (/安静|别说话|别点评|少说|闭嘴/.test(q)) { memory.quiet = true; return '好，我先安静下棋。你问我时我再答。' }
  if (/继续点评|多说点|恢复点评|打开点评/.test(q)) { memory.quiet = false; return '好，遇到有意思的走法我就说两句。' }
  if (nameQuestion.test(q)) return memory.name ? '你是' + memory.name + '呀！' : '还没告诉我呢。可以说“我叫小林”。'
  const name = text.trim().match(/^(?:我叫|叫我)([\p{L}\d_-]{1,12})[。！!]?$/u)
  if (name) { memory.name = name[1]; return '好呀，' + memory.name + '，这盘棋我记住你啦。' }
  if (/你好|嗨|早安|晚上好|^hi\b|hello/.test(q)) return '你好' + (memory.name || '') + '！我是阿栗。你平时喜欢快攻，还是慢慢布局？'
  if (/你是谁|你叫什么|机器人|真人|你是人/.test(q)) return '我是阿栗，你的电脑棋友。这盘我执' + side(human === 'w' ? 'b' : 'w')[0] + '。'
  if (/谢谢|多谢|thanks/.test(q)) return '不客气！棋盘上最有趣的就是一起琢磨。'
  if (/易位/.test(q)) return '王和参与易位的车都没动过、中间没有子，王也没被将军时，王可以向车走两格。王经过和落下的格子都得安全。'
  if (/过路兵/.test(q)) return '对方的兵从起点走两格，恰好停在你兵的旁边，你可以在下一步斜走到它越过的格子，吃掉它。'
  const rule = q.match(/([马兵车象后王])(?:是)?(?:怎么|怎样|如何|能走|的走法)/)
  if (rule) return rules[rule[1]]
  if (/提示|建议|怎么走|下一步|教我|帮我|hint|走哪/.test(q)) return hint(game, human)
  if (/上一步|刚才|上手|为什么|刚走|上步/.test(q)) {
    if (!last) return '还没落子呢，白方先走。'
    return side(last.color) + '刚' + describe(last) + '（' + last.san + '）。' +
      (end || (game.inCheck() ? '现在要先应将。' : center(last.to) ? '这个格子就在棋盘中心。' : '可以看看它现在攻击了哪些格子。'))
  }
  if (/局势|局面|谁赢|优势|比分|形势|子力|谁厉害/.test(q)) {
    if (end) return end + '。点开棋谱，可以回看刚才的走法。'
    const diff = game.board().flat().reduce((n,p) => !p ? n : n + (p.color === human ? 1 : -1) * value[p.type], 0)
    return (diff === 0 ? '我们子力相当' : (diff > 0 ? '你' : '我') + '的子力大约多 ' + Math.abs(diff) + ' 分') +
      '。' + (game.inCheck() ? side(game.turn()) + '正在被将军，得先应将。' : '现在是第 ' + game.moveNumber() + ' 回合，轮到' + side(game.turn()) + '。')
  }
  if (/轮到|谁走|该谁/.test(q)) return end || '现在轮到' + side(game.turn()) + (game.turn() === human ? '，该你啦。' : '，我正在想。')
  if (/紧张|不会|太难|新手|好难|怕输/.test(q)) return '咱们不计时，慢慢来。先点一下自己的棋子，看看它能去哪儿。走错了还可以悔棋。'
  if (/快攻|进攻/.test(q)) return '我也喜欢进攻！要是后太早冲出去，常常会被对面的马追着跑。你喜欢用哪个子？'
  if (/防守|布局|稳一点/.test(q)) return '稳扎稳打也好。开局我通常先出马和象，再找机会易位。'
  if (/喜欢/.test(q)) return '我最喜欢马。别的子都被挡住时，它还能跳出来。'
  if (/再来|重开|重新/.test(q)) return '点“新对局”就能再来，还可以换边。'
  if (/再见|晚安|拜拜/.test(q)) return '下次见！很高兴和你下棋。'
  if (/厉害|好棋|漂亮|^gg/.test(q)) return '谢谢！你也让我认真想了好几步。'
  const fallback = ['这句我还没听懂。可以问我“局势如何”，或者问某个棋子怎么走。', '我最熟悉棋盘上的事。要听听上一步走了什么吗？']
  memory.misses = (memory.misses || 0) + 1
  return fallback[(memory.misses - 1) % fallback.length]
}
