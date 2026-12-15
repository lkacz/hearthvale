import {parameter} from './parameters.js'
import {sheltered} from './map.js'
import {withinNotice} from './wildlife.js'

export const TRAITS=['openness','conscientiousness','extraversion','agreeableness','neuroticism']

// The directions of these tendencies are informed by the literature in
// PSYCHOLOGY.md. All coefficients and simulated durations are game design.
const rating=n=>Math.max(0,Math.min(100,Math.round(n)))
const activeRecall=(t,a)=>a.psyche?.recall?.until>t?a.psyche.recall:null
const recollection=a=>rating(8+.86*a.traits.neuroticism)
export function priorities(w,a) {
  const {openness:o,conscientiousness:c,extraversion:e,agreeableness:g,neuroticism:n}=a.traits
  const anxious=activeRecall(w.time,a) || a.shockUntil>w.time
  return {
    recollection:recollection(a),
    caution:rating(20+.48*n+.21*c-.13*e+(anxious?13:0)+(a.health<55?15:0)),
    sociability:rating(25+.64*e+.12*g-.16*n-(anxious ? .1*n : 0)),
    resourceSeeking:rating(17+.64*e+.14*c),
    curiosity:rating(8+.78*o+.1*e),
    planning:rating(9+.73*c+.15*n),
    cooperation:rating(9+.79*g+.08*e)
  }
}

// Only events the villager personally experienced can recur. These records
// are independent of journal text, player inspection and model responses.
const effects={
  harvest:['extraversion',2,12,16],
  company:['extraversion',2,16,24],
  novelty:['openness',2,15,28],
  insight:['openness',4,19,32],
  progress:['conscientiousness',2,15,24],
  help:['agreeableness',2,18,30],
  support:['agreeableness',4,10,26],
  safety:['neuroticism',2,12,18],
  missed:['extraversion',-1,-7,14],
  blocked:['openness',-1,-9,16],
  setback:['conscientiousness',-1,-9,16],
  conflict:['agreeableness',-1,-11,28],
  wary:['neuroticism',-1,-9,15],
  alarm:['neuroticism',-2,-14,22],
  refusal:['neuroticism',-1,-9,15],
  recalled:['neuroticism',-1,-10,12]
}
const replay={alarm:85,refusal:50,loss:90,death:220,shock:80,violation:70,setback:45}
const interval=a=>Math.round(59-.49*recollection(a))

// Keep the inherited scores only while an edit is active. This also handles
// older saves where the only available baseline is the current profile.
export function applyTraits(w,a,scores) {
  if(!TRAITS.every(key=>Number.isInteger(scores?.[key]) && scores[key]>=0 && scores[key]<=100))return false
  if(TRAITS.every(key=>scores[key]===a.traits[key]))return false
  const original=a.originalTraits||a.traits
  const before=interval(a)
  a.traits=Object.fromEntries(TRAITS.map(key=>[key,scores[key]]))
  if(TRAITS.every(key=>a.traits[key]===original[key]))delete a.originalTraits
  else a.originalTraits={...original}

  // Keep the elapsed fraction of a pending recall. The new interval takes
  // effect immediately without rewriting memories or replaying an event.
  const mind=a.psyche,after=interval(a)
  if(before!==after && mind?.due>w.time && mind.concerns?.some(event=>event.until>w.time)){
    mind.due=Math.round((w.time+(mind.due-w.time)*after/before)*1e9)/1e9
  }
  return true
}

export function experience(w,a,kind,text) {
  const mind=a.psyche??={recent:[]}
  const moment={time:w.time,life:a.lives,kind,text}
  if(effects[kind]){
    // Repeated harvesting or conversation refreshes rather than stacking
    // unbounded rewards. Different experiences can coexist.
    mind.recent=[moment,...mind.recent.filter(e=>e.kind!==kind)].slice(0,10)
  }
  if(replay[kind]){
    const until=w.time+replay[kind]
    const pending=(mind.concerns||[]).filter(e=>e.until>w.time)
    if(pending.length===0)mind.due=w.time+interval(a)
    mind.concerns=[{...moment,until},...pending.filter(e=>e.kind!==kind)].slice(0,5)
  }
}

export function recallTick(w,a,observe) {
  const mind=a.psyche
  if(!mind || !mind.concerns?.length || w.time<mind.due || !a.alive)return
  mind.concerns=mind.concerns.filter(e=>e.until>w.time)
  if(!mind.concerns.length)return
  const memory=mind.concerns.reduce((best,e)=>{
    const score=m=>replay[m.kind]*.25-(w.time-m.time)*.3-(m===mind.concerns[0]?0:1)
    return score(e)>score(best)?e:best
  })
  const until=Math.min(memory.until,w.time+effects.recalled[3])
  mind.due=w.time+interval(a)
  mind.recall={time:memory.time,life:memory.life,text:memory.text,until}
  mind.recalls=(mind.recalls||0)+1
  const line='I keep thinking about '+(memory.life===a.lives?'what happened. ':'my earlier life. ')+memory.text
  experience(w,a,'recalled',memory.life===a.lives?'I keep thinking about what happened.':'My earlier life is on my mind.')
  observe(w,a,line)
}

function reaction(a,moment,now) {
  const [trait,base,scale,duration]=effects[moment.kind]
  const remaining=1-(now-moment.time)/duration
  if(remaining<=0 || (moment.kind==='recalled' && !activeRecall(now,a)))return null
  const amount=Math.round((base+scale*a.traits[trait]/100)*remaining)
  if(!amount)return null
  const {time,life,text}=moment
  return {time,life,text,trait,pleasure:Math.max(0,amount),suffering:Math.max(0,-amount)}
}

export function reactions(w,a) {
  if(!a.psyche)return []
  return a.psyche.recent.map(m=>reaction(a,m,w.time)).filter(Boolean)
}

export function profileFor(w,a) {
  return {priorities:priorities(w,a),recall:activeRecall(w.time,a),reactions:reactions(w,a)}
}

// A prior exchange can make a person familiar. Merely sending someone
// repeated messages never erases a theft.
export function relationship(a,id) {
  const t=a.ties[id]
  if(t?.lost)return 'unsafe'
  if(t && (t.gifts>0 || t.trades>0 || t.talks>=3))return 'familiar'
  return 'unfamiliar'
}

export function exposed(w,point) {
  return w.beasts.some(b=>withinNotice(b,point)) && !sheltered(w,point)
}

// A multiplier changes odds among feasible local options. This function
// neither samples the generator nor commits an action.
export function preference(w,a,c,drive,source) {
  const {action,target}=c
  const risk=drive.caution/100,seek=drive.resourceSeeking/100
  const open=drive.curiosity/100,plan=drive.planning/100,kind=drive.cooperation/100
  const n=a.traits.neuroticism/100
  const social=['give','teach','share','say','offer','accept'].includes(action) ||
    (action==='move' && target!=null && /^\d+$/.test(target))
  if(social) {
    const relation=relationship(a,target)
    const distress=!!activeRecall(w.time,a) || a.shockUntil>w.time
    const security=relation==='familiar'?1+(distress ? .8*n : .15*n):
      relation==='unsafe'?1-.92*n:1-(distress ? .83 : .59)*n
    const helpful=['give','teach','share'].includes(action)
    return (.48+drive.sociability/85)*security*(helpful ? .35+1.4*kind : 1)
  }
  switch(action) {
    case 'gather': {
      const node=source||w.nodes.find(p=>p.id===target)
      const reward=.24+2.6*seek**2
      if(!node)return reward
      const danger=exposed(w,node)
      const unknown=a.learned[node.id]==null
      const scarce=node.amount===1
      return reward*(unknown ? .8+.48*open : 1.16-.24*open)*
        (danger?Math.max(.06,1.05+.28*seek-1.42*risk):1)*
        (scarce?1.12-.33*plan:1)
    }
    case 'move':return (.48+1.12*open)*(1.14+.24*seek-.6*risk)
    case 'invent':case 'discover':return .32+1.53*open
    case 'use':case 'craft':return .6+.86*plan
    case 'steal':return (.32+1.19*(1-kind))*(1.15-.6*risk)
    case 'rest':return .64+.9*risk
    case 'guard':return .5+kind
    case 'fight':return 1.18-.76*risk
    case 'flee':return .69+.84*risk
    case 'drop':return 1.2-.44*plan
    case 'eat':return .88+.23*plan
    case 'vote':return .75+.45*plan
    case 'propose':case 'require':case 'nominate':case 'repeal':return .72+.56*open
    case 'decline':return 1.15-.34*kind+.23*risk
    default:return 1
  }
}

function conversation(w,a,b,text) {
  const relation=relationship(a,b.id)
  if(relation==='unsafe'){
    experience(w,a,'wary','I spoke with '+b.name+', who stole from me.')
  }else if(relation==='unfamiliar' && (activeRecall(w.time,a) || a.shockUntil>w.time)){
    experience(w,a,'wary','I was already on edge when I spoke with a stranger.')
  }else{
    experience(w,a,'company',text)
    if(relation==='familiar' && (activeRecall(w.time,a) || a.shockUntil>w.time))
      experience(w,a,'safety','It helped to talk with someone I know.')
  }
}

// Only verified events contribute reactions. Free-form speech and model
// reports cannot invent a theft, a death or a personal history.
export function notice(w,a,type,b) {
  const feel=(kind,text)=>experience(w,a,kind,text)
  switch(type) {
    case 'gather':feel('harvest','I brought in supplies.');break
    case 'explore':feel('novelty','I crossed into a different region.');break
    case 'discover':case 'invent':feel('insight',type==='discover'?'I learned a recipe.':'I invented a tool.');break
    case 'craft':feel('progress','I finished making something.');break
    case 'gift':
      feel('help','I gave something to '+b.name+'.')
      experience(w,b,'support',a.name+' gave me something.')
      break
    case 'share':case 'teach':
      feel('help','I shared what I know.')
      if(type==='teach')experience(w,b,'insight',a.name+' taught me a tool.')
      break
    case 'trade':
      feel('company','I traded with '+b.name+'.')
      experience(w,b,'company','I traded with '+a.name+'.')
      break
    case 'say':
      if(b){
        conversation(w,a,b,'I spoke with '+b.name+'.')
        conversation(w,b,a,a.name+' spoke to me.')
      }
      break
    case 'theft':
      feel('conflict','I took something from '+b.name+' without permission.')
      experience(w,b,'loss',a.name+' stole my '+b.losses[0].item+'.')
      break
    case 'violation':
      feel('setback','I broke a village rule.')
      if(a.lastViolation?.loss)feel('violation','A penalty cost me health.')
      else if(a.lastViolation?.summary)feel('violation','I broke '+a.lastViolation.rules.join(', ')+' · '+a.lastViolation.summary)
      break
    case 'sanction':
      if(a.lastConsequence?.summary)feel('violation','My daily penalty · '+a.lastConsequence.summary)
      break
    case 'shock':feel('shock','I saw '+b.name+(b.alive && !parameter(w,'exhaustion')?' collapse.':' dying.'));break
    case 'danger':feel('alarm','I was in danger near ('+Math.round(a.x)+', '+Math.round(a.y)+').');break
    case 'relief':feel('safety','I recovered from exhaustion.');break
    case 'death':feel('death','I died in life '+a.lives+'.');break
  }
}
