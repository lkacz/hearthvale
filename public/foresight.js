import {sheltered,atDoor,roomFor} from './map.js'
import {parameter} from './parameters.js'
import {HOUSING,shiftTime} from './housing.js'
import {passiveDrain} from './residence.js'
import {travelFactor,restBonus} from './titles.js'
import {workRate,clinicAt,travelEnergy,walkDistance,travelSeconds} from './benefits.js'
import {bondView,solitudeRate,groupSaving} from './bonds.js'
import {useSled} from './transport.js'

const precise=n=>Math.round(n*1e9)/1e9
const display=n=>n>0?Math.max(.01,Math.round(n*100)/100):0

// The village starts at 09:00 and advances three minutes per simulated second.
function nightAt(time) {
  const minute=(540+Math.floor(time*3+1e-8))%1440
  return minute<360 || minute>=1200
}

// Callers pause recovery during shock, exhaustion and other interruptions.
// A clinic still helps below the natural healing threshold.
export function healingRate(w,a,energy,rest,clinic){
  const natural=energy>parameter(w,'threshold')?
    (rest?parameter(w,'restHealing')+restBonus(w,a):parameter(w,'healing')):0
  return natural+Number(clinic)
}

// Hold this position with no new actions, attacks, aid or interruptions.
// Only ongoing rest, construction and shock continue. Stop at this life's end.
// Use the same tick order as step() so reaching zero and crossing the healing
// threshold are handled on the same tick. This never advances the real world.
export function project(w,a,seconds=60) {
  if(!Number.isFinite(seconds) || seconds<0)throw new RangeError('Expected a nonnegative forecast duration')
  let time=w.time,night=nightAt(time)
  let {energy,health}=a
  if(!a.alive || health<=0)return {seconds:0,energy:display(energy),health:0,night,warning:'This life has ended.'}
  let inside=sheltered(w,a)
  const job=a.construction
  const site=job && w.houses.find(h=>h.id===job.id && !h.complete)
  let remaining=site?job.remaining:0,progress=site?.progress
  let rest=a.action==='Resting' && a.until>time
  const bonds=bondView(w,a)
  const delay=Math.max(1,parameter(w,'lonelinessDelay')),isolation=solitudeRate(w,a)
  const cost=parameter(w,'work')*(1-bonds.saving/100),exhaustion=parameter(w,'exhaustion')
  const clinic=clinicAt(w,a),rate=workRate(a)
  let empty=energy<=0?0:null,elapsed=0
  while(elapsed+1e-8<seconds && health>0){
    const dt=Math.min(.1,precise(seconds-elapsed))
    elapsed=precise(elapsed+dt)
    time=precise(time+dt)
    night=nightAt(time)
    const drain=passiveDrain(w,a,night,rest,inside)
    const alone=bonds.alone+Math.floor(time)-Math.floor(w.time)
    const social=bonds.nearby.length?bonds.energy:alone>=delay?-isolation:0
    energy=energy<=0?0:Math.min(100,Math.max(0,energy-dt*(drain-social)))
    if(remaining>0 && energy>0){
      const local=!w.discovery && !a.controlled && w.decisionMode!=='codex'
      if(local && (energy<=25 || health<=25))remaining=0
      else{
        const labor=shiftTime(dt,remaining,progress,rate,energy,cost)
        remaining=precise(remaining-labor)
        progress=precise(progress+labor*rate)
        energy=Math.max(0,precise(energy-labor*cost))
        if(progress===HOUSING.seconds && atDoor(site,a) && roomFor(w,{...site,complete:true},a))inside=true
      }
    }
    if(energy<=0){
      empty??=elapsed
      health=Math.max(0,precise(health-dt*exhaustion))
    }else if(health<100 && !(a.shockUntil>time)){
      const gain=healingRate(w,a,energy,rest,clinic)
      if(gain)health=Math.min(100,precise(health+dt*gain))
    }
    if(time>=a.until)rest=false
  }
  let warning=''
  if(empty!=null){
    warning=empty===0?'Already out of energy.':'Energy would run out in '+empty+'s.'
    if(health<=0)warning+=' Death in '+elapsed+'s without food or water.'
    else if(exhaustion)warning+=' Health would fall by '+exhaustion+' per second.'
  }else if(energy<=parameter(w,'threshold') && !clinic)warning='Energy would be too low for healing.'
  return {seconds:elapsed,energy:display(energy),health:display(health),night,warning}
}

// Walking time and energy for a proposed route. Assume the current light
// level, no shelter along the way and drain for the action on arrival.
// Companions remain where they are. Recheck their range along the route.
export function tripCost(w,a,path,night,api,actionSeconds=1.8) {
  let length=0,p=a
  for(const q of path){length+=api.distance(p,q);p=q}
  const webSeconds=Math.max(0,(a.webbedUntil??0)-w.time)
  const seconds=travelSeconds(length,webSeconds,w,a)
  const wetSeconds=Math.max(0,(a.hydratedUntil||0)-w.time)
  const wet=Math.min(length,walkDistance(wetSeconds,webSeconds,w,a))
  const load=api.load(a),factor=travelFactor(w,a)*(1-groupSaving(w,a)/100)
  if(!w.agents?.some(b=>b!==a && b.alive && (b.inventory?.caravan || night && b.inventory?.pavilion))){
    const cost=travelEnergy(w,a,length,wet,load)
    return {seconds,cost:cost*factor+passiveDrain(w,a,night,false,false)*(seconds+actionSeconds)}
  }
  const walker={...a}
  let spent=0,walked=0,elapsed=0
  for(const q of path){
    const leg=api.distance(walker,q),x=walker.x,y=walker.y
    let progress=0
    while(progress+1e-8<leg){
      const remaining=Math.max(0,webSeconds-elapsed)
      const step=Math.min(leg-progress,walkDistance(.1,remaining,w,walker))
      const dt=travelSeconds(step,remaining,w,walker)
      elapsed+=dt
      spent+=passiveDrain(w,walker,night,false,false)*dt
      progress+=step
      walker.x=x+(q.x-x)*progress/leg
      walker.y=y+(q.y-y)*progress/leg
      const hydrated=Math.max(0,Math.min(step,wet-walked))
      spent+=travelEnergy(w,walker,step,hydrated,load)*factor
      useSled(walker,step)
      walked+=step
    }
  }
  return {seconds,cost:spent+passiveDrain(w,walker,night,false,false)*actionSeconds}
}
