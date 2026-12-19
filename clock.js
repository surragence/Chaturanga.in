export function validControl(control){
  return Number.isInteger(control?.minutes) && control.minutes>=1 && control.minutes<=180 &&
    Number.isInteger(control.increment) && control.increment>=0 && control.increment<=120
}

export function newClock(control,now=Date.now()){
  if(!control)return null
  const base=control.minutes*60000
  return {w:base,b:base,increment:control.increment*1000,active:'w',since:now}
}

export function remaining(clock,side,now=Date.now()){
  const elapsed=clock.active===side?Math.max(0,now-clock.since):0
  return Math.max(0,clock[side]-elapsed)
}

export function expired(clock,now=Date.now()){
  return clock?.active && !remaining(clock,clock.active,now) ? clock.active : null
}

export function advance(clock,moved,finished,now=Date.now()){
  if(!clock?.active)return
  const side=clock.active
  clock[side]=remaining(clock,side,now)+(moved?clock.increment:0)
  clock.active=finished?null:side==='w'?'b':'w'
  clock.since=now
}
