import {cottageAt,roomFor} from './map.js'
import {visible} from './visibility.js'

// Evaluate the actual pack on each step. Passing equipment to a neighbour
// transfers its effect immediately, even during a long journey or a shift.
export const transport={caravan:.3,wagon:.4,cart:.5,hoist:.5,crane:.5,chariot:.6,pavilion:.6}
const priority=Object.keys(transport).sort((a,b)=>transport[a]-transport[b])
export const vehicle=a=>priority.find(k=>a.inventory?.[k]>0)
export const workRate=a=>a.inventory?.crane>0?2:1
export function clinicAt(w,a){
  if(!w.workshops)return false
  const h=cottageAt(w,a)
  return !!(h && w.workshops[h.id||'s1']?.clinic && roomFor(w,h,a))
}

export const inCompany=(w,a,b)=>a.id!==b.id && b.alive && b.health>0 &&
  (b.x-a.x)**2+(b.y-a.y)**2<=85**2 && visible(w,a,b)

// A web slows the first part of the interval by a quarter.
export const walkDistance=(seconds,webSeconds)=>46*seconds-11.5*Math.min(seconds,webSeconds)

// Shared by motion and the trip estimate. Split the exact distance at the
// end of a sled's life and at the end of hydration, even within a tick.
export function travelEnergy(w,a,length,wet,load){
  const sled=Math.min(length,a.sledRemaining||0)
  const rig=vehicle(a)
  const loaded=1+load*.08
  const cost=rig ? transport[rig]*(length-.5*wet) :
    .75*(sled-.5*Math.min(sled,wet))+loaded*(length-sled-.5*Math.max(0,wet-sled))
  const company=w.agents?.some(b=>b.inventory?.caravan>0 && inCompany(w,a,b))
  return .032*cost*(company ? .75 : 1)
}

export function serveMeal(w,a,item,api){
  const healing=item==='tonic'?70:item==='balsam'?35:0
  if(healing && a.health<100 && a.health>0){
    const gain=Math.min(100-a.health,healing)
    a.health+=gain
    api.observation(w,a,'My health rose by '+Number(gain.toFixed(2))+' after '+item+'.')
  }
  if(item!=='feast')return
  let count=0
  for(const b of w.agents){
    if(b.energy>=100 || !inCompany(w,a,b))continue
    const gain=Math.min(100-b.energy,25)
    b.energy+=gain
    api.recovered(w,b,api)
    api.observation(w,b,'I gained '+Number(gain.toFixed(2))+' energy at a feast with '+a.name+'.')
    count++
  }
  if(count)api.observation(w,a,'My feast restored energy for '+count+' '+(count===1?'person':'people')+'.')
}
