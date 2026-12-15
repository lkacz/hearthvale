import {solids,intersects,crossesHouse} from './map.js'
import {chunk} from './frontier.js'
import {closeTrial} from './learning.js'
import {decisionWait} from './waiting.js'

export const SIGHT=240
export const SHOCK_LOSS=8
export const SHOCK_SECONDS=6
export const EXHAUSTION_PER_SECOND=4

// Rivers and ponds stop walkers but not sight.
export function canSee(w,a,b) {
  if(a===b || !a.alive)return false
  const dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy
  if(d2>SIGHT*SIGHT)return false
  if(!d2)return true
  if(crossesHouse(w,a,b))return false
  const x0=Math.floor(Math.min(a.x,b.x)/512),x1=Math.floor(Math.max(a.x,b.x)/512)
  const y0=Math.floor(Math.min(a.y,b.y)/512),y1=Math.floor(Math.max(a.y,b.y)/512)
  if(x1>=0 && y1>=0 && x0<3 && y0<2 && solids.some(box=>intersects(a,dx,dy,box)))return false
  for(let i=x0;i<=x1;i++)for(let j=y0;j<=y1;j++){
    if(i>=0 && i<3 && j>=0 && j<2)continue
    for(const f of chunk(w.seed,i,j).features){
      if(f.kind==='pool')continue
      const t=Math.max(0,Math.min(1,((f.x-a.x)*dx+(f.y-a.y)*dy)/d2))
      if((a.x+dx*t-f.x)**2+(a.y+dy*t-f.y)**2<f.r*f.r)return false
    }
  }
  return true
}

export function dyingInSight(w,a) {
  return w.agents.filter(b=>b.alive && b.energy<=0 && canSee(w,a,b))
}

export function recovered(w,a,api) {
  if(!a.distress || a.energy<=0)return
  delete a.distress
  api.event(w,a,'relief',a.name+' regained energy and stopped losing health to exhaustion.')
  api.observation(w,a,w.discovery?'I have energy again. My health is '+Number(a.health.toFixed(2))+'.':
    a.shockUntil>w.time?'I have energy again. The shock is still keeping me from healing.':
    a.energy>35?'My energy is above 35 and my health can recover again.':
    'I have energy again. My health has stopped falling, but it won’t recover until my energy is above 35.')
}

function shock(w,a,patient,api) {
  const loss=Math.min(a.health,SHOCK_LOSS)
  a.health-=loss
  // Combine simultaneous reactions for the overhead indicator. The event log
  // and memory keep a separate named record of every person witnessed.
  if(a.shockUntil!==w.time+SHOCK_SECONDS){
    a.shockLoss=0
    a.shockSources=[]
  }
  a.shockSources.push(patient.id)
  a.shockLoss+=loss
  a.shockFrom=patient.id
  a.shockUntil=w.time+SHOCK_SECONDS
  const sight=patient.alive?'dying':'die'
  const amount=Number(loss.toFixed(2))
  api.event(w,a,'shock',a.name+' saw '+patient.name+' '+sight+' and lost '+amount+' health to shock.',patient)
  api.observation(w,a,'I saw '+patient.name+' '+sight+'. The shock cost me '+amount+' health.'+
    (a.health>0 && !w.discovery?' I need a few seconds before I can heal.':''))
}

// Process new witnesses as a group before resolving fatal shock. Two people
// collapsing at once see each other regardless of the order of the roster.
// An immediate shock death cannot trigger a second wave in a crowd.
export function distressTick(w,api) {
  const fatal=[]
  for(const a of w.agents){
    if(a.alive){
      if(a.energy>0) {
        if(a.distress)recovered(w,a,api)
        continue
      }
      if(!a.distress){
        a.distress={since:w.time,witnesses:[]}
        closeTrial(w,a,'I collapsed.')
        a.queue=[]
        delete a.restJournal
        api.activity(w,a,'Collapsed',0)
        a.ready=!w.discovery || !a.sequence
        api.event(w,a,'distress',a.name+' collapsed and is dying of exhaustion.')
        api.observation(w,a,w.discovery?'I collapsed at zero energy. I’m in pain.':
          'I’m in pain and too weak to walk. I’m losing '+EXHAUSTION_PER_SECOND+' health every second until I regain energy.')
      }
    }else if(!a.finalSighting)continue
    const seen=a.distress?.witnesses || []
    for(const witness of w.agents){
      if(witness.health<=0 || decisionWait(witness) || seen.includes(witness.id) || !canSee(w,witness,a))continue
      seen.push(witness.id)
      shock(w,witness,a,api)
      if(witness.health===0)fatal.push(witness)
    }
    if(!a.alive){
      delete a.finalSighting
      delete a.distress
    }
  }
  for(const a of fatal)api.die(w,a,'shock')
}
