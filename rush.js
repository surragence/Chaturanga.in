import {Chess} from 'chess.js'

let puzzles
function shuffle(items){
  for(let i=items.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[items[i],items[j]]=[items[j],items[i]]
  }
  return items
}
export const dailyKey = () => `rush:${new Date().toLocaleDateString('en-CA')}`
export function records(){
  try{return JSON.parse(localStorage.getItem(dailyKey())) || {}}catch{return {}}
}
export async function loadPuzzles(){
  if(!puzzles) puzzles=await (await fetch('/puzzles.json')).json()
}
export class Rush {
  constructor(minutes){
    this.minutes=minutes
    this.deadline=Date.now()+minutes*60000
    // Lichess lines start with the opponent's setup move.
    const groups=[[],[],[]]
    for(const puzzle of puzzles)groups[puzzle[2].split(' ').length/2-1]?.push(puzzle)
    groups.forEach(shuffle)
    this.deck=[]
    while(groups.some(group=>group.length)){
      this.deck.push(...shuffle(groups.filter(group=>group.length).map(group=>group.pop())))
    }
    this.number=0
    this.solved=0
    this.misses=[]
    this.streak=0
    this.longest=0
    this.next()
  }
  get clock(){
    const seconds=Math.max(0,Math.ceil((this.deadline-Date.now())/1000))
    return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`
  }
  next(){
    this.puzzle=this.deck.shift()
    this.number++
    this.missed=false
    this.retry()
  }
  retry(){
    const [id,fen,line,rating,themes]=this.puzzle
    this.id=id
    this.rating=rating
    this.themes=themes.split(' ').filter(t=>!['short','long','veryLong','oneMove','crushing','advantage'].includes(t)).slice(0,3).map(t=>t.replace(/[A-Z]/g,c=>' '+c.toLowerCase())).join(' · ')
    this.game=new Chess(fen)
    this.line=line.split(' ')
    this.last=this.game.move(this.line.shift())
    this.length=Math.ceil(this.line.length/2)
    const preview=new Chess(this.game.fen())
    this.solution=this.line.map(m=>preview.move(m).san).join(' ')
    this.feedback=''
    this.busy=false
    this.arrow=null
  }
  miss(){
    if(this.missed)return
    this.missed=true
    this.streak=0
    this.misses.push({id:this.id,rating:this.rating,solution:this.solution})
  }
  reveal(){
    this.miss()
    this.retry()
    this.feedback='solution'
    this.arrow=this.line[0]
  }
  attempt(move){
    if(this.feedback || this.busy || Date.now()>=this.deadline)return
    const played=this.game.move(move)
    this.last=played
    if(played.lan!==this.line[0] && !this.game.isCheckmate()){
      this.miss()
      this.feedback='miss'
      return
    }
    this.line.shift()
    if(!this.line.length || this.game.isCheckmate()){
      this.feedback='solved'
      if(this.missed)return
      this.solved++
      this.longest=Math.max(this.longest,++this.streak)
      try{
        const scores=records()
        scores[this.minutes]=Math.max(scores[this.minutes]||0,this.solved)
        localStorage.setItem(dailyKey(),JSON.stringify(scores))
      }catch{}
    }else this.busy=true
  }
  reply(){
    this.last=this.game.move(this.line.shift())
    this.busy=false
  }
}
