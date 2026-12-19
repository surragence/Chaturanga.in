import '@fontsource-variable/nunito-sans'
import {Chess, DEFAULT_POSITION} from 'chess.js'
import {search, evaluate, grades, grade} from './engine.js'
import {click,unlock} from './audio.js'
import {Rush,loadPuzzles,records} from './rush.js'
import {newClock,remaining,expired,advance} from './clock.js'

const icons = import.meta.glob('/node_modules/lucide-static/icons/{users,zap,settings,volume-2,volume-x,flag,lightbulb,list-ordered,chart-no-axes-combined,chevrons-left,chevrons-right,chevron-left,chevron-right,undo-2,plus,x,infinity,bot,user-round}.svg',{eager:true,query:'?raw',import:'default'})
const icon = name => icons[`/node_modules/lucide-static/icons/${name}.svg`]
const $ = s=>document.querySelector(s)
const $$ = s=>[...document.querySelectorAll(s)]
$$('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)))
const board = $('#board'), content = $('#content'), dialog = $('dialog')
let game = new Chess(), moves = [], cursor = 0, selected, hint, review = false, result = ''
let human = 'w', flipped = false, level = 'Medium', sound = true, dots = true
let version = 0, analysis = [], error = '', room, rush, timer
let clock=null, clockTimer
const levels = {Easy:0,Medium:4,Hard:10}
const piece = id => `<svg class="piece" viewBox="0 0 40 40"><use href="/standard.svg#${id}"/></svg>`
const end = ()=>cursor === moves.length
const playable = ()=>!review && !result && end() && game.turn() === human &&
  (!room || room.joined && !room.sending && room.ready) &&
  (!rush || !rush.busy && !rush.feedback && !rush.done && Date.now()<rush.deadline)
document.addEventListener('pointerdown',()=>{if(sound)unlock()},{once:true})
function beep(move){
  if(sound)click(move)
}
function badge(name){
  const [symbol,color]=grades[name]
  return `<i style="background:${color}">${symbol}</i>`
}
function timeoutResult(side){
  const opponent=side==='w'?'b':'w'
  const pieces=game.board().flat().filter(p=>p?.color===opponent && p.type!=='k')
  if(!pieces.length)return 'Draw · Time vs. insufficient material'
  return side!==human?'Time up · You win!':`Time up · ${room?'Friend':'Computer'} wins`
}
function tick(){
  if(!clock)return
  const now=Date.now()
  const flagged=expired(clock,now)
  if(flagged && !room && !result){
    result=timeoutResult(flagged)
    advance(clock,false,true,now)
    version++
    clearInterval(clockTimer)
    if(dialog.open && $('#modal [data-promote]'))dialog.close()
    go(moves.length)
    return
  }
  for(const el of $$('[data-clock]')){
    const ms=remaining(clock,el.dataset.clock,now)
    const seconds=Math.ceil(ms/1000)
    const text=ms<10000?`0:0${(Math.floor(ms/100)/10).toFixed(1)}`:
      `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`
    if(el.textContent!==text)el.textContent=text
    el.classList.toggle('low',ms<10000)
  }
}
function setClock(value){
  clearInterval(clockTimer)
  clock=value
  if(clock?.active)clockTimer=setInterval(tick,100)
}
function players(){
  $$('.player').forEach((row,index)=>{
    const side = index === +flipped ? 'b':'w', user = side === human
    const captured = moves.slice(0,cursor).filter(m=>m.color===side && m.captured)
    const active = !result && (clock?clock.active===side:end() && game.turn()===side)
    const name=user?'You':room?'Friend':rush?'Puzzle':'Computer'
    const tag=room?(side==='w'?'White':'Black'):rush?`${rush.rating}`:level
    row.innerHTML=`<div class="avatar ${user?'user':''}">${icon(user||room?'user-round':rush?'zap':'bot')}</div>
      <div><strong>${name}</strong> ${user&&!room?'':`<small>${tag}</small>`}
      <div class="captures">${captured.map(m=>piece((side==='w'?'b':'w')+m.captured)).join('')}</div></div>
      <div class="clock ${active?'active':''}" ${clock?`data-clock="${side}"`:''}>${rush?(user?`<span data-time>${rush.clock}</span>`:`#${rush.number}`):clock?'':icon('infinity')}</div>`
  })
  if(clock)tick()
}
function drawBoard(){
  const last = rush?.last || moves[cursor-1]
  const position = end()?game:new Chess(last?.after || DEFAULT_POSITION)
  const targets = selected?position.moves({square:selected,verbose:true}).map(m=>m.to):[]
  const item = review && analysis[cursor-1]
  let html=''
  for(let i=0;i<64;i++){
    const j=flipped?63-i:i, rank=8-Math.floor(j/8), file='abcdefgh'[j%8], sq=file+rank
    const p=position.get(sq)
    const classes = [(rank+j%8)%2?'dark':'light',sq===selected?'selected':'',
      last && [last.from,last.to].includes(sq)?'last':'',
      p?.type==='k' && p.color===position.turn() && position.inCheck()?'check':'',
      dots && targets.includes(sq)?p?'target capture':'target':'']
    html+=`<button aria-label="${sq}${p?' '+p.color+p.type:''}" data-sq="${sq}" class="${classes.join(' ')}">
      ${i%8===0?`<span class="rank">${rank}</span>`:''}${i>=56?`<span class="file">${file}</span>`:''}
      ${p?piece(p.color+p.type):''}${item && sq===last.to?badge(item.name):''}</button>`
  }
  const arrow=rush?rush.arrow:review?item?.best:hint
  if(arrow){
    const coords = s=>[('abcdefgh'.indexOf(s[0])+.5)*100,(8.5-s[1])*100].map(x=>flipped?800-x:x)
    const [x,y]=coords(arrow),[a,b]=coords(arrow.slice(2))
    const angle=Math.atan2(b-y,a-x)*180/Math.PI, len=Math.hypot(a-x,b-y)
    html+=`<svg class="arrow" viewBox="0 0 800 800"><g transform="translate(${x} ${y}) rotate(${angle})"><path d="M0 -10H${len-40}v-16L${len} 0l-40 26V10H0Z"/></g></svg>`
  }
  board.innerHTML=html
  players()
}
const illustration=`<svg class="art" viewBox="0 0 180 124" fill="none" stroke-linecap="round" stroke-linejoin="round">
 <ellipse cx="90" cy="105" rx="76" ry="9" fill="#151615"/>
 <g stroke="#818a76" stroke-width="2.6" fill="#363c32">
 <path d="M30 94q11-12 8-26a12 12 0 1 1 10 0q-3 14 8 26zM33 72h20M28 94h30l3 8H25z"/>
 <path d="M117 94q8-15 6-29l-7-8V42h9v8h8v-8h9v8h8v-8h8v15l-7 8q-2 14 6 29zM123 65h28M116 94h42l3 8h-48z"/>
 </g>
 <g stroke="#adcb8b" stroke-width="3" fill="#49593e">
 <path d="M64 91c2-15 21-20 21-39l-15 14-13-9 15-25 8-10 11-7-1 10q34 8 26 66z"/>
 <path d="M97 34q16 12 11 45M64 91h52l5 12H59zM78 40l-3 3"/>
 </g><path fill="#acca86" d="M41 19q1 10 10 11-9 1-10 11-2-10-11-11 9-1 11-11M131 8q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8M14 59l4 5-4 5-4-5z"/></svg>`
function history(){
  return `<div class="history">${moves.map((m,i)=>`${i%2?'':`<span>${i/2+1}.</span>`}
    <button class="${cursor===i+1?'current':''}" data-step="${i+1}">${m.san}${review && analysis[i]?badge(analysis[i].name):''}</button>`).join('')}</div>`
}
const timeline=$('#timeline'), slider=$('#timeline input'), meter=$('#evaluation')
const scoreAt=n=>n?analysis[n-1]?.score:analysis[0]?.before
function scoreText(score){
  if(score==null)return '…'
  const sign=score<0?'−':score>0?'+':''
  if(Math.abs(score)>9000)return sign+(Math.abs(score)===10000?'#':`M${10000-Math.abs(score)}`)
  return sign+(Math.abs(score)/100).toFixed(1)
}
// Compress large advantages while keeping close positions readable.
const whiteShare=score=>score==null?50:50+50*Math.tanh(score/500)
function positionLabel(n){
  const move=moves[n-1],entry=analysis[n-1]
  const label=n?`${Math.ceil(n/2)}${n%2?'.':'…'} ${move.san}`:'Start'
  return `${label} · ${entry?entry.name+' · ':''}${scoreText(scoreAt(n))}`
}
function drawEvaluation(){
  const visible=review && moves.length>0
  meter.hidden=timeline.hidden=!visible
  document.body.classList.toggle('reviewing',visible)
  if(!visible)return
  const score=scoreAt(cursor)
  meter.classList.toggle('flipped',flipped)
  meter.classList.toggle('blackAhead',score<0)
  meter.firstElementChild.style.height=`${whiteShare(score)}%`
  meter.lastElementChild.textContent=scoreText(score)
  meter.setAttribute('aria-label',`Evaluation: ${positionLabel(cursor)}`)
  slider.value=cursor
  slider.setAttribute('aria-valuetext',positionLabel(cursor))
  $('.playhead').style.left=`${100*cursor/moves.length}%`
  if(timeline.dataset.version===`${version}:${analysis.length}`)return
  timeline.dataset.version=`${version}:${analysis.length}`
  slider.max=moves.length
  slider.value=cursor
  const x=n=>100*n/moves.length
  const y=n=>94-.88*whiteShare(scoreAt(n))
  const points=analysis.map((entry,i)=>`${10*x(i+1)},${y(i+1)}`).join(' ')
  const stop=10*x(analysis.length)
  $('.plot svg').innerHTML=`<rect width="${stop}" height="100" fill="#4a4948"/>
    <polygon points="0,100 0,${y(0)} ${points} ${stop},100" fill="#fafaf8"/>
    <path d="M0 50H1000" stroke="#999" stroke-opacity=".65" stroke-width="2"/>`
  $('.markers').innerHTML=analysis.map(({name},i)=>{
    if(['Good','Excellent','Best'].includes(name) && i+1!==moves.length)return ''
    return `<span style="left:${x(i+1)}%;top:${y(i+1)}%;background:${grades[name][1]}"></span>`
  }).join('')
  const opponent=room?'Friend':'Computer'
  $('.sides span:first-child').textContent=human==='w'?'You':opponent
  $('.sides span:last-child').textContent=human==='b'?'You':opponent
}
slider.oninput=()=>replay(slider.valueAsNumber)
slider.onpointermove=e=>{
  const bounds=slider.getBoundingClientRect()
  const n=Math.round(moves.length*Math.max(0,Math.min(1,(e.clientX-bounds.left)/bounds.width)))
  const tip=$('.plot output')
  tip.textContent=positionLabel(n)
  tip.hidden=false
  tip.style.left=`${Math.max(0,Math.min(bounds.width-tip.offsetWidth,e.clientX-bounds.left-tip.offsetWidth/2))}px`
}
slider.onpointerleave=slider.onpointercancel=()=>$('.plot output').hidden=true
function report(){
  if(!moves.length) return `<div class="empty"><h2>Game Review</h2><p>Play a move to start your analysis.</p>
    <div class="grades">${Object.keys(grades).map(n=>`<div>${badge(n)}${n}</div>`).join('')}</div></div>`
  const entry=analysis[cursor-1], move=moves[cursor-1]
  let info=cursor?'Analyzing move…':'Starting position'
  if(entry){
    const {name,score,line,loss}=entry
    const evaluation=Math.abs(score)>9000?`${score>0?'White':'Black'} mates`:`${score>0?'+':''}${(score/100).toFixed(2)}`
    const reason=name==='Brilliant'?'A strong move that offers material without losing your position.':
      name==='Great'?'This finds a forced mate.':name==='Best'?'The engine’s first choice.':
      loss>=9000?(score*(move.color==='w'?1:-1)<-9000?'This allows a forced mate.':'This misses a forced mate.'):`Evaluation loss: ${(loss/100).toFixed(2)} pawns.`
    info=`<h3>${badge(name)} ${move.san} · ${name}<small>${evaluation}</small></h3>
      <p>${reason}</p><strong>Best: ${line[0]}</strong><p>${line.join('  ')}</p>`
  }
  return `<div class="report"><div class="progress">${analysis.length<moves.length?`Analyzing ${analysis.length}/${moves.length}`:'Review complete'} · Stockfish 19</div>${info}</div>${history()}`
}
function render(){
  drawBoard()
  drawEvaluation()
  document.body.classList.toggle('rushing',!!rush)
  document.body.classList.toggle('online',!!room)
  if(rush){renderRush();return}
  $('#review').disabled=!!(room || clock) && !result
  $('#play').classList.toggle('active',!review)
  $('#review').classList.toggle('active',review)
  const status=result || (!end()?'Move history':room&&!room.joined?'Waiting for your friend…':game.turn()!==human?room?'Friend’s turn':'Computer thinking…':game.inCheck()?'You’re in check':'Your move')
  content.innerHTML=(review?report():moves.length?`<div class="status">${status}</div>${history()}`:
    `<div class="empty">${illustration}<h2>${status}</h2><p>${result?'Start a new game to play again.':game.turn()===human?'Make a move to begin the game.':'Waiting for the first move.'}</p></div>`)
  if(room && !moves.length && !result){
    $('.empty p').textContent=room.joined?'Connected · Play a move to begin.':'Share your invitation to start playing.'
    if(!room.joined) $('.empty').insertAdjacentHTML('beforeend','<button class="link" id="invite">Show invite link</button>')
  }
  if(error) content.insertAdjacentHTML('afterbegin',`<p class="error">${error}</p>`)
  const current=$('.current')
  if(current) current.parentElement.scrollTop=current.offsetTop-current.parentElement.clientHeight/2
  $$('.steps button').forEach((el,i)=>el.disabled=i<2?!cursor:end())
  $('#undo').disabled=!!room || !!clock || review || !!result || !moves.some(m=>m.color===human)
  $('#hint').disabled=!!room || !playable()
  $('#resign').disabled=review || !!result
}
function go(n){
  cursor=Math.min(moves.length,Math.max(0,n))
  selected=hint=null
  render()
}
function replay(n){
  const previous=cursor
  go(n)
  if(cursor!==previous)beep(moves[cursor-1] || moves[0])
}
content.onclick=e=>{
  if(e.target.id==='invite')showInvite()
  if(rush){rushAction(e.target.id);return}
  const btn=e.target.closest('[data-step]')
  if(btn) replay(+btn.dataset.step)
}
$$('.steps button').forEach((btn,i)=>btn.onclick=()=>replay([0,cursor-1,cursor+1,moves.length][i]))
document.onkeydown=e=>{
  if(dialog.open || rush || e.target===slider)return
  if(e.key==='ArrowLeft')replay(cursor-1)
  if(e.key==='ArrowRight')replay(cursor+1)
}
function finish(){
  if(game.isCheckmate()) return game.turn()===human?`Checkmate · ${room?'Friend':'Computer'} wins`:'Checkmate · You win!'
  if(game.isStalemate())return 'Draw · Stalemate'
  if(game.isThreefoldRepetition())return 'Draw · Repetition'
  if(game.isInsufficientMaterial())return 'Draw · Insufficient material'
  if(game.isDraw())return 'Draw · Fifty moves'
  return ''
}
function commit(input){
  if(rush){attempt(input);return}
  if(result)return
  if(room){
    const lan=input.from+input.to+(input.promotion||'')
    selected=null
    sync('move',lan)
    return
  }
  const now=Date.now()
  if(expired(clock,now)){tick();return}
  const move=game.move(input)
  moves.push(move)
  result=finish()
  advance(clock,true,!!result,now)
  if(result)clearInterval(clockTimer)
  beep(move)
  go(moves.length)
  if(!result && game.turn()!==human) computer()
}
async function computer(){
  const id=version
  try{
    const [reply]=await Promise.all([search(game.fen(),levels[level]),new Promise(r=>setTimeout(r,650))])
    if(id===version && !review && !result)commit(reply.move)
  }catch{error='Could not load the engine. Reload to retry.';render()}
}
function choose(sq){
  if(!playable() || !sq)return
  if(game.get(sq)?.color===human){
    selected=selected===sq?null:sq
    hint=null
  }else if(selected){
    const move=game.moves({square:selected,verbose:true}).find(m=>m.to===sq)
    if(move?.promotion){
      modal('Promote pawn',`<div class="choices">${['q','r','b','n'].map(p=>`<button data-promote="${p}">${piece(human+p)}</button>`).join('')}</div>`)
      $$('[data-promote]').forEach(b=>b.onclick=()=>{dialog.close();commit({from:selected,to:sq,promotion:b.dataset.promote})})
      return
    }
    if(move){commit(move);return}
    selected=null
  }
  drawBoard()
}
let drag
const square=e=>document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-sq]')?.dataset.sq
board.onpointerdown=e=>{
  if(!playable() || e.button!==0)return
  const from=square(e)
  drag={from,x:e.clientX,y:e.clientY}
  board.setPointerCapture(e.pointerId)
}
board.onpointermove=e=>{
  if(!drag || game.get(drag.from)?.color!==human)return
  if(!drag.piece && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5){
    selected=drag.from;hint=null;drawBoard()
    drag.piece=$(`[data-sq="${selected}"] svg`)
    drag.piece.classList.add('drag')
  }
  if(drag.piece)drag.piece.style.transform=`translate(${e.clientX-drag.x}px,${e.clientY-drag.y}px)`
}
board.onpointerup=e=>{
  if(!drag)return
  const to=square(e)
  if(drag.piece && (!to || to===drag.from))drawBoard()
  else choose(to)
  drag=null
}
board.onpointercancel=()=>{drag=null;drawBoard()}
board.onclick=e=>{if(!e.detail)choose(e.target.closest('button')?.dataset.sq)}
$('#hint').onclick=async()=>{
  const id=version, fen=game.fen()
  try{
    const best=await evaluate(fen)
    if(id===version && playable() && fen===game.fen()){hint=best.move;selected=null;drawBoard()}
  }catch{error='Engine unavailable';render()}
}
$('#undo').onclick=()=>{
  version++
  do{moves.pop();game.undo()}while(moves.length && game.turn()!==human)
  analysis.length=Math.min(moves.length,analysis.length)
  go(moves.length)
}
$('#review').onclick=async()=>{
  if(review)return
  review=true
  const id=++version
  replay(cursor || Math.min(1,moves.length))
  try{
    while(id===version && analysis.length<moves.length){
      const i=analysis.length
      const entry=await grade(moves[i],i===moves.length-1 && game.isDraw())
      if(id!==version)return
      analysis.push(entry)
      render()
    }
  }catch{error='Analysis unavailable. Reload to retry.';render()}
}
$('#play').onclick=()=>{
  if(review){
    review=false;version++
    if(!room && !result && game.turn()!==human)computer()
  }
  go(moves.length)
}
function modal(title,body){
  $('#modal').innerHTML=`<h2>${title}</h2>${body}`
  dialog.showModal()
}
$('#close').onclick=()=>dialog.close()
$('#resign').onclick=()=>{
  modal('Resign game?',`<p>${room?'Your friend':'The computer'} will win this game.</p><button class="primary">Resign</button>`)
  $('#modal button').onclick=()=>{
    if(result){dialog.close();return}
    if(room){dialog.close();sync('resign');return}
    advance(clock,false,true)
    clearInterval(clockTimer)
    dialog.close();version++;result='Resigned · Computer wins';go(moves.length)
  }
}
function timePicker(){
  return `<fieldset class="timePicker"><legend>Time control</legend>
    <div class="presets">${['3+2','5+3','10+5','15+10','Unlimited','Custom'].map(value=>
      `<label><input type="radio" name="pace" value="${value}" ${value==='Unlimited'?'checked':''}><span>${value}</span></label>`).join('')}</div>
    <div class="customTime">
      <label>Minutes<input type="number" id="minutes" min="1" max="180" value="10" required></label>
      <label>Increment (sec)<input type="number" id="increment" min="0" max="120" value="5" required></label>
    </div>
    <p>Minutes per player + seconds added after each move.</p></fieldset>`
}
function readControl(){
  const pace=$('[name=pace]:checked').value
  if(pace==='Unlimited')return null
  if(pace==='Custom'){
    for(const field of $$('.customTime input'))if(!field.reportValidity())return
    return {minutes:$('#minutes').valueAsNumber,increment:$('#increment').valueAsNumber}
  }
  const [minutes,increment]=pace.split('+').map(Number)
  return {minutes,increment}
}
const paceLabel=c=>c?`${c.minutes}+${c.increment}`:'Unlimited'
$('#new').onclick=()=>{
  modal('New Game',`<label>Difficulty<select>${Object.keys(levels).map(l=>`<option ${l===level?'selected':''}>${l}</option>`).join('')}</select></label>
    <label>Play as<select><option value="w">White</option><option value="b">Black</option><option value="random">Random</option></select></label>
    ${timePicker()}<button class="primary">Start Game</button>`)
  $('#modal button').onclick=()=>{
    const control=readControl()
    if(control===undefined)return
    resetMode()
    setClock(newClock(control))
    const [difficulty,side]=$$('select')
    human=side.value==='random'?(Math.random()<.5?'w':'b'):side.value
    flipped=human==='b';level=difficulty.value
    game=new Chess();moves=[];analysis=[];review=false;result=error=''
    dialog.close();go(0)
    if(human==='b')computer()
  }
}
const themes=['Meadow','Walnut','Glacier','Lagoon','Clay','Iris','Slate','Rose','Midnight']
try{
  const saved=localStorage.getItem('boardTheme')
  if(themes.includes(saved))board.dataset.theme=saved
}catch{}
$('#settings').onclick=()=>{
  const current=board.dataset.theme || themes[0]
  modal('Settings',`<fieldset class="themes"><legend>Board theme</legend>
    ${themes.map(name=>`<label data-theme="${name}">
      <input type="radio" name="theme" value="${name}" ${name===current?'checked':''}>
      <span aria-hidden="true"></span>${name}
    </label>`).join('')}
    </fieldset>
    <label>Show legal moves<input type="checkbox" ${dots?'checked':''}></label>
    <label>Flip board<input type="checkbox" ${flipped?'checked':''}></label>
    <p>Analysis by <a href="https://github.com/nmrugg/stockfish.js" target="_blank">Stockfish.js 19</a> · GPLv3. Move ratings are estimates. Brilliant rewards a sound material sacrifice.</p>
    <p>Pieces: Cburnett & Rfc1394, adapted by shaack · <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a></p>`)
  $('.themes').onchange=e=>{
    board.dataset.theme=e.target.value
    try{localStorage.setItem('boardTheme',e.target.value)}catch{}
  }
  const [legal,flip]=$$('#modal input[type=checkbox]')
  legal.onchange=()=>{dots=legal.checked;drawBoard()}
  flip.onchange=()=>{flipped=flip.checked;drawBoard();drawEvaluation()}
}
function soundIcon(){$('#sound').innerHTML=icon(sound?'volume-2':'volume-x')}
const appearance=$('#appearance')
function updateAppearance(){
  const day=document.documentElement.classList.contains('day')
  appearance.setAttribute('aria-checked',String(day))
  appearance.title=day?'Switch to night mode':'Switch to day mode'
  $('meta[name="theme-color"]').content=day?'#fffefa':'#1e201d'
}
appearance.onclick=()=>{
  const day=document.documentElement.classList.toggle('day')
  updateAppearance()
  try{localStorage.setItem('appearance',day?'day':'night')}catch{}
}
updateAppearance()
$('#sound').onclick=()=>{sound=!sound;soundIcon();beep()}

function resetMode(){
  clearInterval(timer)
  setClock(null)
  version++
  room=rush=drag=selected=hint=null
  game=new Chess()
  moves=[];analysis=[];review=false;result=error='';cursor=0
  window.history.replaceState(null,'',location.pathname)
}

async function request(body){
  const res=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(body),signal:AbortSignal.timeout(10000)})
  const data=await res.json()
  if(!res.ok)throw Object.assign(new Error(data.error),{status:res.status})
  return data
}
async function sync(action='state',move){
  const current=room
  if(!current || current.sending || result)return
  if(action==='state' && current.polling)return
  const revision=++current.revision
  current.polling=true
  current.sending=action!=='state'
  try{
    const state=await request({id:current.id,key:current.key,action,move,ply:moves.length})
    if(current!==room || revision!==current.revision)return
    const update=!room.ready || !!error || state.joined!==room.joined || state.moves || state.resigned || state.flagged
    room.ready=true
    room.joined=state.joined
    if(state.clock){
      state.clock.since+=Date.now()-state.now
      if(state.flagged)advance(state.clock,false,true)
      setClock(state.clock)
    }
    error=''
    if(!update)return
    const follow=end()
    for(const lan of state.moves?.slice(moves.length) || [])moves.push(game.move(lan))
    if(state.moves?.length)beep(moves.at(-1))
    result=state.flagged?timeoutResult(state.flagged):state.resigned?(state.resigned===human?'You resigned':'Friend resigned · You win!'):finish()
    if(result)clearInterval(timer)
    if(dialog.open && $('#inviteUrl') && room.joined)dialog.close()
    go(follow?moves.length:cursor)
  }catch(e){
    if(current!==room || revision!==current.revision)return
    error=e.status?e.message:'Connection lost. Reconnecting…'
    if([403,404].includes(e.status))clearInterval(timer)
    render()
  }finally{
    if(revision===current.revision)current.sending=current.polling=false
  }
}
function enterRoom(data,side){
  resetMode()
  human=side;flipped=human==='b'
  room={...data,joined:side==='b',revision:0}
  if(data.control)setClock({...newClock(data.control),active:null})
  sessionStorage.setItem('room:'+data.id,JSON.stringify({data,side}))
  window.history.replaceState(null,'',`#game/${data.id}`)
  render()
  sync()
  timer=setInterval(()=>sync(),1300)
}
function showInvite(){
  const base=room.url || location.origin
  const local=/^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(base)
  modal('Invite a friend',`<p>${paceLabel(room.control)} · You play White. Your friend joins as Black.</p>
    <input id="inviteUrl" readonly aria-label="Invitation link">
    <p>${local?'Local link only. Run npm run share for an internet link.':'Send this private link to one friend. Games expire after 6 hours of inactivity.'}</p>
    <button class="primary">Copy link</button>`)
  const field=$('#inviteUrl')
  field.value=`${base}/#join/${room.id}/${room.invite}`
  field.onclick=()=>field.select()
  $('#modal button').onclick=async e=>{
    const btn=e.currentTarget
    field.select()
    try{await navigator.clipboard.writeText(field.value);btn.textContent='Copied!'}
    catch{btn.textContent='Select and copy the link'}
  }
}
function inviteDialog(id,invite){
  modal('Play a Friend',`<p>${id?'Checking invitation…':'You play White. Timed games start when your friend joins.'}</p>
    ${id?'':timePicker()}
    <button class="primary">${id?'Join game':'Create invite link'}</button>`)
  const button=$('#modal button')
  if(id){
    button.disabled=true
    request({action:'preview',id,invite}).then(({control})=>{
      if(!button.isConnected)return
      $('#modal p').textContent=`${paceLabel(control)} · You play Black.${control?' The clock starts when you join.':''}`
      button.disabled=false
    }).catch(e=>{
      if(button.isConnected)$('#modal p').textContent=e.status?e.message:'Could not check invitation. Reload to retry.'
    })
  }
  button.onclick=async()=>{
    const control=id?null:readControl()
    if(control===undefined)return
    button.disabled=true
    try{
      const data=await request(id?{action:'join',id,invite}:{action:'create',control})
      if(!button.isConnected || !dialog.open)return
      dialog.close()
      enterRoom(data,id?'b':'w')
      if(!id)showInvite()
    }catch(e){
      button.disabled=false
      $('#modal p').textContent=e.status?e.message:'Server unavailable. Try again.'
    }
  }
}
$('#friend').onclick=()=>room && !room.joined && !result?showInvite():inviteDialog()

function rushStart(){
  modal('Puzzle Rush',`<p>Mixed tactics · 1700–2000 Lichess puzzle rating</p>
    <div class="durations">${[10,15,30].map(m=>`<button data-min="${m}">${m} min<span>Best: ${records()[m]||0}</span></button>`).join('')}</div>
    <p>Find the best line in 1, 2 or 3 moves. First-try solves earn a point. Retry for practice while the clock runs. Best scores reset daily.</p>
    <p>Source: <a href="https://database.lichess.org/#puzzles" target="_blank">Lichess puzzles · CC0</a></p>`)
  $$('[data-min]').forEach(btn=>btn.onclick=async()=>{
    $$('[data-min]').forEach(b=>b.disabled=true)
    try{await loadPuzzles()}catch{$('#modal p').textContent='Could not load puzzles. Reopen to retry.';return}
    if(!dialog.open || !btn.isConnected)return
    const minutes=Number(btn.dataset.min)
    dialog.close();resetMode()
    rush=new Rush(minutes)
    showPuzzle()
    timer=setInterval(()=>{
      if(Date.now()>=rush.deadline)endRush()
      else $$('[data-time]').forEach(el=>el.textContent=rush.clock)
    },200)
  })
}
$('#rush').onclick=rushStart
function showPuzzle(playSound=true){
  game=rush.game
  human=game.turn()
  flipped=human==='b'
  drag=selected=null
  render()
  if(playSound)beep(rush.last)
}
function attempt(input){
  const session=rush
  if(!playable())return
  rush.attempt(input)
  selected=null
  beep(rush.last)
  if(rush.feedback==='miss'){
    drawBoard()
    setTimeout(()=>{
      if(session===rush && !rush.done && rush.feedback==='miss')render()
    },350)
    return
  }
  render()
  setTimeout(()=>{
    if(session!==rush || rush.done || Date.now()>=rush.deadline)return
    if(rush.busy){
      rush.reply();beep(rush.last);render()
    }else nextPuzzle()
  },rush.busy?380:950)
}
function nextPuzzle(){
  if(!rush.deck.length || Date.now()>=rush.deadline){endRush();return}
  rush.next()
  showPuzzle()
}
function endRush(){
  clearInterval(timer)
  rush.done=true
  rush.deadline=Date.now()
  selected=drag=null
  if(dialog.open)dialog.close()
  render()
}
function rushAction(id){
  if(id==='endRush')endRush()
  if(id==='again')rushStart()
  if(id==='back')$('#new').click()
  if(id==='retry' && rush.missed){
    rush.retry();showPuzzle()
  }
  if(id==='skip' && !rush.busy && (!rush.feedback || rush.feedback==='miss')){
    rush.reveal();showPuzzle(false)
  }
  if(id==='nextPuzzle')nextPuzzle()
}
function renderRush(){
  const {solved,misses,feedback,done,busy,solution,themes,minutes,longest}=rush
  const title=done?'Session complete':feedback==='miss'?'Wrong move':feedback==='solution'?'Solution':feedback?'Correct!':busy?'Good move…':`${human==='w'?'White':'Black'} to move`
  const retry=feedback==='miss'||feedback==='solution'
  content.innerHTML=`<div class="rushHead">${icon('zap')} Puzzle Rush <b>${done?`${minutes} min`:`<span data-time>${rush.clock}</span>`}</b></div>
    <div class="stats"><div>${solved}<p>Solved</p></div><div>${misses.length}<p>Missed</p></div><div>${done?longest:rush.streak}<p>${done?'Best streak':'Streak'}</p></div></div>
    <div class="tactic" role="status"><h2>${title}</h2>
    ${done?`<p>Today’s best: ${records()[minutes]||0} solved</p>
      ${misses.map(m=>`<p><a href="https://lichess.org/training/${m.id}" target="_blank">Review ${m.rating} ↗</a> · ${m.solution}</p>`).join('')}`:
      feedback==='miss'?`<p>${rush.last.san} wasn’t the best move.</p><button class="link" id="skip">Show solution</button>`:
      feedback?`<p>${solution}</p><p>${themes}</p>`:`<p>Rating ${rush.rating} · ${rush.length} ${rush.length===1?'move':'moves'}${rush.missed?' · Practice':''}</p>`}</div>
    <div class="rushButtons">${done?'<button id="back">Play computer</button><button class="primary" id="again">Play again</button>':
    `<button id="endRush">End rush</button>${retry?'<button id="nextPuzzle">Next puzzle</button><button id="retry" class="primary">Retry</button>':`<button id="skip" ${busy||feedback?'disabled':''}>Show solution</button>`}`}</div>`
}

soundIcon()
render()
const [route,id,invite]=location.hash.slice(1).split('/')
if(route==='join' || route==='game'){
  const saved=JSON.parse(sessionStorage.getItem('room:'+id)||'null')
  if(saved)enterRoom(saved.data,saved.side)
  else if(route==='join')inviteDialog(id,invite)
  else modal('Private game','<p>Open this game in the tab you originally used, or ask for a new invite.</p>')
}
