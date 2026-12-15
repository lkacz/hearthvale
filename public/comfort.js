import {WELL} from './map.js'

export const BOOK_SECONDS=45,EXPLORATION_SECONDS=60
const fromWell=(x,y)=>Math.hypot(x-WELL.x,y-WELL.y)
const aboveMiddle=score=>Math.max(0,(score-50)/50)
const points=(amount,scale)=>scale>0?Math.max(1,Math.round(amount*scale)):0

// Fictional game effects. Each trait contributes independently, so an
// outgoing reader can still enjoy a book through openness alone.
export function bookBenefits({openness,extraversion}){
  const quiet=aboveMiddle(100-extraversion),open=aboveMiddle(openness)
  return {energy:points(5,quiet)+points(5,open),pleasure:points(9,quiet)+points(9,open)}
}

export function enjoyPage(w,a){
  if(!a.alive || a.health<=0)return {energy:0,pleasure:0}
  const {energy,pleasure}=bookBenefits(a.traits)
  if(!pleasure)return {energy:0,pleasure:0}
  const before=a.energy
  a.energy=Math.min(100,before+energy)
  a.bookComfort={time:w.time,life:a.lives,pleasure}
  return {energy:Number((a.energy-before).toFixed(9)),pleasure}
}

export function travelBenefits(traits,distance){
  const scale=aboveMiddle(traits.openness)*distance/(700+distance)
  return {pleasure:points(32,scale),relief:points(24,scale)}
}

export const farthestDistance=a=>a.exploration?.farthest??fromWell(a.x,a.y)
function remaining(w,a,effect,seconds){
  if(!effect || effect.life!==a.lives)return 0
  return Math.max(0,(effect.strength??1)-(w.time-effect.time)/seconds)
}

// Called only for a successful walking segment, before changing x and y.
// Start at the larger of the last record and the current position. A spawn,
// load, or crowd adjustment cannot in itself earn an exploration benefit.
export function walked(w,a,x,y){
  const start=fromWell(a.x,a.y)
  const record=a.exploration??={farthest:start}
  const before=Math.max(start,record.farthest)
  record.farthest=before
  const extra=fromWell(x,y)-before
  if(extra<=0)return
  record.farthest=before+extra
  record.extension=(record.extension||0)+extra
  if(a.traits.openness<=50)return
  // Charge over 40 new radial pixels. A tiny step past a previous record
  // earns only its share, without refreshing the entire fading effect.
  record.strength=Math.min(1,remaining(w,a,record,EXPLORATION_SECONDS)+extra/40)
  record.time=w.time
  record.life=a.lives
}

export function comfort(w,a){
  const book=remaining(w,a,a.bookComfort,BOOK_SECONDS)
  const travel=remaining(w,a,a.exploration,EXPLORATION_SECONDS)
  const peak=travel?travelBenefits(a.traits,a.exploration.farthest):null
  return {
    reading:book?Math.round(a.bookComfort.pleasure*book):0,
    exploring:peak?Math.round(peak.pleasure*travel):0,
    relief:peak?Math.round(peak.relief*travel):0
  }
}
