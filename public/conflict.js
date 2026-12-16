import {parameter} from './parameters.js'
import {decisionWait} from './waiting.js'
import {noteAffinity,opinion} from './affinity.js'
import {experience} from './personality.js'
import {heardEvent} from './meaning.js'
import {prepareLearning,signal} from './learning.js'

export const conflictRange=75
const unit=n=>Math.min(1,Math.max(0,n))
const trait=(t,k)=>unit((t?.[k]??50)/100)
const round=n=>Math.round(n*1e9)/1e9
const present=a=>a?.alive && a.health>0 && a.energy>0 && !a.departed && !a.awaitingFirstRun && !decisionWait(a)

// A bounded preference for the demo's menu, not a population probability.
// Antagonism carries the largest weight. Neuroticism enters only in an
// adverse relationship. There is no separate extraversion multiplier.
export function aggressionRisk(traits,score=0,exposure=0){
  const antagonism=1-trait(traits,'agreeableness')
  const reaction=.12+.52*antagonism+.19*(1-trait(traits,'conscientiousness'))+.12*trait(traits,'neuroticism')
  const imitation=unit(exposure)*(.13+.14*antagonism)
  return unit((unit(-score/100)*reaction+imitation)*(1-.85*unit(score/100)))
}

// Store the witness's own opinion at the time. Making amends later cannot
// rewrite this memory. Live trait edits and settings affect present feelings.
function witnessFeeling(traits,liking){
  const care=trait(traits,'agreeableness')
  return 3+6*care+5*trait(traits,'neuroticism')+7*unit(liking/100)-
    15*(1-care)*unit(-liking/100)
}
const cooldown=(w,a)=>a.conflict?.last==null?0:
  Math.max(0,round(a.conflict.last+parameter(w,'assaultCooldown')-w.time))

export function conflictView(w,a){
  const recent=a.conflict?.recent||[]
  let exposure=0,pleasure=0,suffering=0
  for(const entry of recent){
    const age=w.time-entry.time
    if(entry.role!=='witness' || entry.life!==a.lives || age<0 || age>=120)continue
    exposure+=.35*(1-age/120)
    if(age>=40)continue
    const distress=witnessFeeling(a.traits,entry.liking)
    const weight=1-age/40
    suffering+=Math.max(0,distress)*weight
    pleasure+=Math.min(6,Math.max(0,-distress))*weight
  }
  if(exposure)exposure=unit(exposure*parameter(w,'witnessInfluence')/100)
  if(pleasure || suffering){
    const scale=parameter(w,'witnessMood')/100
    pleasure=Math.min(8,pleasure*scale)
    suffering=Math.min(30,suffering*scale)
  }
  return {exposure:round(exposure),pleasure:Math.round(pleasure),suffering:Math.round(suffering),
    cooldown:cooldown(w,a),recent}
}

// Compact first-hand evidence only. No private health of someone else,
// simulation coefficients, unseen reactions or global list of incidents.
export function conflictPerception(w,a){
  const {exposure,cooldown,recent}=conflictView(w,a)
  return {exposure,cooldown,recent:recent.slice(0,3).map(({time,role,actor,target,damage})=>
    ({time,role,actor,target,...(role==='victim'?{damage}:{})}))}
}

// Keep the warning visible even when the victim immediately sees a
// different incident. Do not carry it over into the next life.
export function recentAttack(w,a){
  return a.alive && a.conflict?.recent?.find(e=>e.role==='victim' && e.life===a.lives &&
    e.time<=w.time && w.time-e.time<6)
}

function remember(a,event,role,liking){
  const state=a.conflict??={recent:[]}
  if(role==='actor')state.last=event.time
  const row={...event,role,life:a.lives}
  if(role==='witness')row.liking=liking
  state.recent.unshift(row)
  if(state.recent.length>10)state.recent.pop()
}

export function conflictAction(w,a,c,api){
  if(c.action!=='assault')return null
  const fail=text=>api.reject(w,a,text)
  if(!parameter(w,'aggression'))return fail('Violence is disabled.')
  if(cooldown(w,a))return fail('I need time to calm down.')
  const cost=parameter(w,'assaultCost')
  if(!present(a) || a.energy<cost)return fail('I lack the energy for this conflict.')
  const b=api.other(w,a,String(c.target??''))
  if(!present(b) || a===b || api.distance(a,b)>conflictRange || !api.visible(w,a,b))
    return fail('No villager in reach.')

  // Capture sight before the health change. A lethal incident must be
  // observable too, and seeing only one participant is insufficient.
  const observers=w.agents.filter(p=>p!==a && p!==b && present(p) &&
    api.visible(w,p,a) && api.visible(w,p,b))
  const damage=Math.min(b.health,parameter(w,'assaultDamage'))
  const event={time:w.time,actor:a.id,target:b.id,damage}
  remember(a,event,'actor')
  remember(b,event,'victim')
  const outgoing=api.tie(a,b),incoming=api.tie(b,a)
  outgoing.attacks=(outgoing.attacks||0)+1
  incoming.attacked=(incoming.attacked||0)+1
  a.energy=round(a.energy-cost)
  b.health=round(b.health-damage)
  const log=a.name+' attacked '+b.name+' (−'+Number(damage.toFixed(2))+' HP).'
  api.event(w,a,'assault',log,b,undefined,{damage,witnesses:observers.length})
  const injury=a.name+' attacked me.'
  experience(w,a,'conflict','I attacked '+b.name+'.')
  experience(w,b,'alarm',injury)
  api.observation(w,b,injury)
  signal(w,b,'injury',injury)
  for(const p of observers){
    remember(p,event,'witness',opinion(w,p,b).score)
    noteAffinity(w,p,'witness',a)
    const seen='I saw '+a.name+' attack '+b.name+'.'
    heardEvent(w,p,'sawAssault',seen,a)
    api.record(w,p,seen)
    api.observation(w,p,seen)
    if(w.discovery){
      const list=prepareLearning(p).witnessed
      list.unshift({time:Math.floor(w.time),who:a.id,name:a.name,action:'assault',target:b.id})
      if(list.length>6)list.pop()
      signal(w,p,'threat',seen)
    }
  }
  if(!b.health)api.die(w,b,'assault')
  return api.activity(w,a,'Attacking '+b.name,2.4)
}
