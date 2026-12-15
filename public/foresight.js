import {sheltered,atDoor,roomFor} from './map.js'
import {EXHAUSTION_PER_SECOND} from './distress.js'
import {HOUSING} from './housing.js'
import {passiveDrain} from './residence.js'
import {travelFactor,restBonus} from './titles.js'

const precise=n=>Math.round(n*1e9)/1e9
const display=n=>n>0?Math.max(.01,Math.round(n*100)/100):0

// The village starts at 09:00 and advances three minutes per simulated second.
function nightAt(time) {
  const minute=(540+Math.floor(time*3+1e-8))%1440
  return minute<360 || minute>=1200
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
  const restHealing=rest ? 2+restBonus(w,a) : 0
  let empty=energy<=0?0:null,elapsed=0
  while(elapsed+1e-8<seconds && health>0){
    const dt=Math.min(.1,precise(seconds-elapsed))
    elapsed=precise(elapsed+dt)
    time=precise(time+dt)
    night=nightAt(time)
    const drain=passiveDrain(w,a,night,rest,inside)
    energy=Math.max(0,energy-dt*drain)
    if(remaining>0 && energy>0){
      const local=!a.controlled && w.decisionMode!=='codex'
      if(local && (energy<=25 || health<=25))remaining=0
      else{
        const labor=Math.min(dt,remaining,HOUSING.seconds-progress,energy/HOUSING.cost)
        remaining=precise(remaining-labor)
        progress=precise(progress+labor)
        energy=Math.max(0,precise(energy-labor*HOUSING.cost))
        if(progress===HOUSING.seconds && atDoor(site,a) && roomFor(w,{...site,complete:true},a))inside=true
      }
    }
    if(energy<=0){
      empty??=elapsed
      health=Math.max(0,precise(health-dt*EXHAUSTION_PER_SECOND))
    }else if(energy>35 && health<100 && !(a.shockUntil>time)){
      health=Math.min(100,precise(health+dt*(rest?restHealing:1)))
    }
    if(time>=a.until)rest=false
  }
  let warning=''
  if(empty!=null){
    warning=empty===0?'Already out of energy.':'Energy would run out in '+empty+'s.'
    warning+=health<=0?' Death in '+elapsed+'s without food or water.':' Health would fall by '+EXHAUSTION_PER_SECOND+' per second.'
  }else if(energy<=35)warning='Energy would be too low for healing.'
  return {seconds:elapsed,energy:display(energy),health:display(health),night,warning}
}

// Walking time and energy for a proposed route. Assume the current light
// level, no shelter along the way and 1.8 seconds of drain for harvesting.
export function tripCost(w,a,path,night,api) {
  let length=0,p=a
  for(const q of path){length+=api.distance(p,q);p=q}
  const slow=Math.min(length,Math.max(0,(a.webbedUntil??0)-w.time)*34.5)
  const seconds=slow/34.5+(length-slow)/46
  const wetSeconds=Math.max(0,a.hydratedUntil-w.time)
  const wet=Math.min(length,wetSeconds*46-Math.min(slow/34.5,wetSeconds)*11.5)
  const sled=Math.min(length,a.sledRemaining)
  const carried=1+api.load(a)*.08
  const cost=a.inventory?.cart>0?.016*(length-.5*wet):
    .032*(.75*(sled-.5*Math.min(sled,wet))+carried*(length-sled-.5*Math.max(0,wet-sled)))
  return {seconds,cost:cost*travelFactor(w,a)+passiveDrain(w,a,night,false,false)*(seconds+1.8)}
}
