import {cottageAt,roomFor} from './map.js'
import {visible} from './visibility.js'
import {gear} from './materials.js'
import {parameter} from './parameters.js'
import {transport,vehicle,bestRig,bicycleSpeed,cyclingAfter} from './transport.js'
export {transport,vehicle,availableVehicles,bicycleSpeed} from './transport.js'

// Evaluate the actual pack on each step. Passing equipment to a neighbour
// transfers its effect immediately, even during a long journey or a shift.
export const workRate=a=>a.inventory?.crane>0?2:a.inventory?.toolbox>0?gear.toolbox.work:1
export function clinicAt(w,a){
  if(!w.workshops)return false
  const h=cottageAt(w,a)
  return !!(h && w.workshops[h.id||'s1']?.clinic && roomFor(w,h,a))
}

export const inCompany=(w,a,b)=>a.id!==b.id && b.alive && b.health>0 &&
  (b.x-a.x)**2+(b.y-a.y)**2<=85**2 && visible(w,a,b)

// A web slows the first part of the interval by a quarter.
export function walkDistance(seconds,webSeconds,w,a){
  const speed=parameter(w,'speed')
  const normal=speed*seconds-speed*.25*Math.min(seconds,webSeconds)
  return normal+(bicycleSpeed-1)*Math.max(0,normal-cyclingAfter(a))
}
export function travelSeconds(length,webSeconds,w,a){
  const foot=Math.min(length,cyclingAfter(a))
  const normal=(foot+(length-foot)/bicycleSpeed)/parameter(w,'speed')
  return normal+.25*Math.min(webSeconds,normal/.75)
}

// Shared by motion and the trip estimate. Split the exact distance at the
// end of a sled's life and at the end of hydration, even within a tick.
export function travelEnergy(w,a,length,wet,load){
  const rig=vehicle(a)
  const sled=rig==='sled'?Math.min(length,a.sledRemaining):0
  const loaded=a.inventory?.pendant ? 1-gear.pendant.travel/100 : a.inventory?.staff ? 1-gear.staff.travel/100 : 1+load*(parameter(w,'load')/100)
  const after=rig==='sled'?bestRig(a):rig
  const cost=Math.min(loaded,.75)*(sled-.5*Math.min(sled,wet))+
    (transport[after]??loaded)*(length-sled-.5*Math.max(0,wet-sled))
  const company=w.agents?.some(b=>b.inventory?.caravan>0 && inCompany(w,a,b))
  return parameter(w,'travel')/100*cost*(company ? .75 : 1)
}

export function serveMeal(w,a,item,api){
  const healing=item==='tonic'?70:item==='balsam'?35:gear[item]?.health||0
  if(gear[item]?.wet)a.hydratedUntil=Math.max(a.hydratedUntil||0,w.time+gear[item].wet)
  if(healing && a.health<100 && a.health>0){
    const gain=Math.min(100-a.health,healing)
    a.health+=gain
    api.observation(w,a,'My health rose by '+Number(gain.toFixed(2))+' after '+item+'.')
  }
  if(item!=='feast')return
  const recipients=[]
  let count=0
  for(const b of w.agents){
    if(b.energy>=100 || !inCompany(w,a,b))continue
    const gain=Math.min(100-b.energy,parameter(w,'nutrition')*25/100)
    if(gain>0)recipients.push(b.id)
    b.energy+=gain
    api.recovered(w,b,api)
    api.observation(w,b,'I gained '+Number(gain.toFixed(2))+' energy at a feast with '+a.name+'.')
    count++
  }
  if(count)api.observation(w,a,'My feast restored energy for '+count+' '+(count===1?'person':'people')+'.')
  return recipients
}
