import {survivalState} from './survival.js'
import {FOOD} from './exchange.js'
import {attend,reflectionBias} from './learning.js'

const HABIT_ACTIONS=64,HABIT_SECONDS=120
export const habitRules=`Optional plan want=habit repeats 1–6 chosen steps without further decisions until failure, danger, salient change, review or a limit (${HABIT_ACTIONS} actions or ${HABIT_SECONDS}s, checked between steps).`

// The author can choose one additional break condition. The grammar is
// deliberately closed, so a written plan never executes arbitrary code.
export const validWatch=value=>typeof value==='string' && /^(?:(?:energy|health)<(?:100|[1-9]?\d)|offer|message|vote|novelty|discrepancy)$/.test(value)
export function watchReason(a){
  const watch=a.sequence?.watch
  if(!watch || !watch.includes('<'))return
  const [field,limit]=watch.split('<')
  if(a[field]<Number(limit))return 'My stop condition · '+watch
}

// A finite itinerary is chosen once by the model. The engine may stop it
// early, but never substitutes its own action or chooses another target.
export function beginSequence(w,a,c,dueAtDispatch){
  const risk=survivalState(w,a)
  const habit=c.action==='plan' && c.want==='habit'
  const cycles=habit?Math.floor(HABIT_ACTIONS/c.steps.length):/^repeat:[234]$/.test(c.want)?Number(c.want.at(-1)):1
  a.sequence={steps:c.steps,index:0,began:w.time,life:a.lives,cycles,round:1,
    ...(w.discovery && c.action==='plan' && c.target?{watch:c.target}:{}),
    ...(habit?{habit:true,energy:a.energy,health:a.health,violation:a.lastViolation?.time,
      night:dueAtDispatch?.night??a.nights?.pending[0]??0,
      day:dueAtDispatch?.day??a.meaning?.pending.at(-1)?.day??0}:{}),
    threat:risk.threat?.id,critical:risk.critical,shock:a.shockUntil,
    laws:w.constitution.active.map(p=>p.revision||p.id),loss:a.losses?.[0]?.time}
}

export function endSequence(w,a,reason){
  const s=a.sequence
  if(!s)return
  a.lastSequence={steps:s.steps,began:s.began,ended:w.time,life:s.life,...(s.habit?{habit:true}:{}),
    cycles:s.cycles||1,round:s.round||1,tool:s.tool,watch:s.watch,index:s.index,status:reason?'Interrupted':'Completed',reason}
  if(!a.learning?.cue)attend(w,a,reason || (s.habit?'Habit reached its action limit':s.tool?'Routine completed':'Plan completed'))
  delete a.sequence
}

// Never abandon an action in progress just to meet a review deadline.
// Only newly due dates interrupt a habit, including a date that arrived
// while the model was thinking. Earlier pending days can wait their turn.
function habitStop(w,a,s,risk,restart,responding){
  if(w.time-s.began>=HABIT_SECONDS)return 'Habit reached its time limit.'
  if(!responding && risk.threat && risk.threat.id!==s.threat)return 'A new threat is pursuing me.'
  if(!responding && restart && risk.critical)return 'My condition is critical.'
  if(a.lastViolation && a.lastViolation.time!==s.violation)
    return a.lastViolation.loss?'I lost health under a law.':'I broke a village rule.'
  if(a.nights?.pending[0]>s.night)return 'My nightly review is due.'
  if(a.meaning?.pending.at(-1)?.day>s.day)return 'My daily reflection is due.'
  if(!restart || responding)return
  // Compare whole passes so spending energy on one step and recovering it
  // in the next does not look like a deteriorating routine.
  const loss=Math.max(0,s.energy-a.energy)+2*Math.max(0,s.health-a.health)
  if(loss>=21-11*reflectionBias(a.traits))return 'I lost energy or health over this habit.'
}

export function nextStep(w,a){
  const s=a.sequence,restart=s.index===s.steps.length-1 && s.round<s.cycles
  const index=restart?0:s.index+1,next=s.steps[index]
  if(!next){endSequence(w,a);return}
  const risk=survivalState(w,a)
  const eating=next.action==='eat' && a.inventory[next.item]>0
  const escaping=['flee','guard','fight'].includes(next.action)
  const foraging=!w.discovery && (next.action==='withdraw' && FOOD[next.item] ||
    next.action==='gather' && FOOD[next.item||w.nodes.find(n=>n.id===next.target)?.type])
  const reason=(()=>{
    if(a.lives!==s.life)return 'My life changed.'
    if(s.habit){
      const stop=habitStop(w,a,s,risk,restart,eating || escaping || foraging)
      if(stop)return stop
    }
    if(w.constitution.active.some(p=>p.revision && !s.laws.includes(p.revision)))return 'A law’s consequences changed.'
    const newLaw=w.constitution.active.some(p=>!s.laws.includes(p.revision||p.id))
    if(w.discovery){
      if(newLaw)return 'A new law came into force.'
      const cue=a.learning.cue
      if(watchReason(a))return watchReason(a)
      if(!cue && a.losses?.[0]?.time!==s.loss)return 'My possessions changed after a theft.'
      if(cue && !(cue.kind==='threat' && escaping || cue.kind==='crisis' && eating))return cue.reason
      if(!cue && risk.critical && !s.critical && !escaping && !eating)return 'My condition became critical.'
      if(cue)delete a.learning.cue
      return
    }
    if(eating)return
    if(risk.threat && risk.threat.id!==s.threat && !escaping)return 'A new threat is pursuing me.'
    if(risk.critical && !s.critical && !escaping && !foraging)return 'My condition became critical.'
    if(a.shockUntil>w.time && a.shockUntil!==s.shock)return 'I witnessed a collapse.'
    if(a.losses?.[0]?.time!==s.loss)return 'My possessions changed after a theft.'
    if(newLaw)return 'A new law came into force.'
  })()
  if(reason){endSequence(w,a,reason);return}
  s.index=index
  if(restart)s.round++
  a.beganInCrisis=risk.critical
  return {...next}
}

export function recentSequence(a){
  const s=a.lastSequence
  if(!s)return
  return {status:s.status,reason:s.reason,ended:s.ended,life:s.life,
    watch:s.watch,
    ...(s.habit?{habit:true,steps:s.steps}:{}),
    ...(s.cycles>1?{round:s.round,cycles:s.cycles}:{}),
    actions:s.steps.slice(0,s.index+1).map(c=>c.action),total:s.steps.length}
}

export const sequenceRules='plan: steps is an ordered list of 2–6 actions you choose now for one reflection. Use a plan when several actions make sense together. A single action is also valid. Actions run in order at world speed, with movement, actual costs and arrival checks. Use basic steps including store, withdraw, build, work and read. No civic action, plan, invent, teach, use, publish or remember inside a plan. Failures, new risks or changes can interrupt it. Check lastPlan on your next turn. No actions are added for you.'
