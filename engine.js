import {Chess} from 'chess.js'

const worker = new Worker('/stockfish-19-lite-single.js')
const send = message => worker.postMessage(message)
let resolveReady, rejectSearch
let queue = new Promise((resolve,reject) => {
  resolveReady = resolve
  rejectSearch = reject
})
worker.onerror = () => rejectSearch(new Error('Engine unavailable'))
worker.onmessage = ({data}) => { if(data === 'uciok') resolveReady() }
send('uci')

export function search(fen,level = 20) {
  const run = () => new Promise((resolve,reject) => {
    rejectSearch = reject
    let score, pv
    worker.onmessage = ({data}) => {
      const match = data.match(/multipv 1 score (cp|mate) (-?\d+).* pv (.*)/)
      if(match){
        score = match[1] === 'cp' ? +match[2] : Math.sign(+match[2])*(10000-Math.abs(+match[2]))
        pv = match[3].trim().split(' ')
      }
      if(data.startsWith('bestmove')) resolve({move:data.split(' ')[1],score,pv})
    }
    send(`setoption name Skill Level value ${level}`)
    send(`position fen ${fen}`)
    send(level === 20 ? 'go depth 13' : `go depth ${level+6}`)
  })
  queue = queue.then(run)
  return queue
}

const cache = new Map()
export function evaluate(fen){
  if(!cache.has(fen)) cache.set(fen,search(fen))
  return cache.get(fen)
}
export const grades = {
  Brilliant:['!!','#20b9ac'], Great:['!','#579bea'], Best:['★','#8bb453'],
  Excellent:['✓','#699c72'], Good:['+','#79938a'], Inaccuracy:['?!','#d5a738'],
  Mistake:['?','#e48137'], Blunder:['??','#df5051']
}
const value = {p:1,n:3,b:3,r:5,q:9,k:100}
function sacrifice(move,after){
  const offered = value[move.piece] - (value[move.captured] || 0)
  if(offered < 2 || move.piece === 'k') return false
  return after.moves({verbose:true}).some(reply=>{
    if(reply.to !== move.to) return false
    const next = new Chess(after.fen())
    next.move(reply)
    return offered - (next.isAttacked(move.to,move.color) ? value[reply.piece] : 0) >= 2
  })
}
function variation(fen,pv){
  const game = new Chess(fen)
  return pv.slice(0,5).map(uci=>game.move(uci).san)
}
export async function grade(move,draw){
  const after = new Chess(move.after)
  const best = await evaluate(move.before)
  const played = after.isCheckmate() ? 10000 : draw || after.isDraw() ? 0 : -(await evaluate(move.after)).score
  const exact = move.lan === best.move
  const loss = exact ? 0 : Math.max(0,best.score-played)
  let name = loss >= 250 ? 'Blunder' : loss >= 120 ? 'Mistake' : loss >= 60 ? 'Inaccuracy' :
    loss >= 30 ? 'Good' : exact ? 'Best' : 'Excellent'
  if(loss < 25 && played >= -50 && sacrifice(move,after)) name = 'Brilliant'
  else if(exact && played >= 9000 && !after.isCheckmate()) name = 'Great'
  const line = variation(move.before,best.pv)
  const sign=move.color==='w'?1:-1
  return {name,line,loss,score:played*sign,before:best.score*sign,best:best.move}
}
