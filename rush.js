import {Chess} from 'chess.js'

let puzzles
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
    this.deck=puzzles.slice()
    for(let i=this.deck.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1))
      ;[this.deck[i],this.deck[j]]=[this.deck[j],this.deck[i]]
    }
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
    const [id,fen,line,rating,themes]=this.deck.pop()
    this.id=id
    this.rating=rating
    this.themes=themes.split(' ').filter(t=>!['short','long','veryLong','oneMove','crushing','advantage'].includes(t)).slice(0,3).map(t=>t.replace(/[A-Z]/g,c=>' '+c.toLowerCase())).join(' · ')
    this.game=new Chess(fen)
    this.line=line.split(' ')
    this.last=this.game.move(this.line.shift())
    const preview=new Chess(this.game.fen())
    this.solution=this.line.map(m=>preview.move(m).san).join(' ')
    this.feedback=''
    this.busy=false
    this.arrow=null
  }
  miss(){
    this.feedback='miss'
    this.streak=0
    this.misses.push({id:this.id,rating:this.rating,solution:this.solution})
    this.arrow=this.line[0]
  }
  attempt(move){
    if(this.feedback || this.busy || Date.now()>=this.deadline)return
    const played=this.game.move(move)
    if(played.lan!==this.line[0] && !this.game.isCheckmate()){
      this.game.undo()
      this.miss()
      return
    }
    this.last=played
    this.line.shift()
    if(!this.line.length || this.game.isCheckmate()){
      this.feedback='solved'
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
