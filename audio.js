import moveUrl from './move.mp3'
import captureUrl from './capture.mp3'
import checkUrl from './check.mp3'
import mateUrl from './checkmate.mp3'
import castleUrl from './castle.wav'

let ctx
function recording(url,offset=0){
  const bytes=fetch(url).then(res=>res.arrayBuffer()).catch(()=>null)
  return {bytes,offset}
}
const clips={
  move:recording(moveUrl,0.37),
  capture:recording(captureUrl,0.49),
  check:recording(checkUrl,0.58),
  mate:recording(mateUrl,0.41),
  castle:recording(castleUrl)
}
const sounds=new Map()
// A brief impact excites several damped wooden resonances.
function impact(capture){
  const rate=ctx.sampleRate
  const buffer=ctx.createBuffer(1,Math.ceil(rate*.17),rate)
  const samples=buffer.getChannelData(0)
  const modes=[[460,.4,32],[805,.22,50],[1330,.19,73],[2210,.13,110],[3290,.06,140]]
  function hit(delay, pitch, volume){
    for(let i=Math.floor(delay*rate);i<samples.length;i++){
      const t=i/rate-delay
      let signal=(Math.random()-.5)*1.2*Math.exp(-410*t)
      for(const [freq,gain,decay] of modes) signal+=gain*Math.sin(2*Math.PI*freq*pitch*t)*Math.exp(-decay*t)
      samples[i]+=volume*signal*Math.min(1,Math.max(0,t*3000))
    }
  }
  if(capture)hit(0,1.34,.32)
  hit(capture?.034:0,capture?.74:.94,.59)
  hit(capture?.042:.008,.61,.21)
  return buffer
}
export function unlock(){
  if(!window.AudioContext)return
  ctx??=new AudioContext()
  if(ctx.state==='suspended')ctx.resume()
  for(const clip of Object.values(clips)){
    clip.sample??=clip.bytes.then(bytes=>bytes && ctx.decodeAudioData(bytes)).catch(()=>null)
  }
}
export async function click(move){
  unlock()
  if(!ctx)return
  const capture=!!move?.captured
  const suffix=move?.san.at(-1)
  const castle=move?.isKingsideCastle() || move?.isQueensideCastle()
  const clip=suffix==='#' ? clips.mate : suffix==='+' ? clips.check :
    castle ? clips.castle : capture ? clips.capture : clips.move
  const sample=await clip.sample
  if(!sample && !sounds.has(capture)) sounds.set(capture,impact(capture))
  const src=ctx.createBufferSource()
  src.buffer=sample || sounds.get(capture)
  src.connect(ctx.destination)
  // Skip the recording's quiet lead-in without cutting into the attack.
  src.start(0, sample ? clip.offset : 0)
}
