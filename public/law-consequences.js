import {roster} from './roster.js'
import {applyEffect,normalizeConsequences,hasEffect,effectText} from './law-effects.js'
import {decisionWait} from './waiting.js'
import {LAW_MOOD_SECONDS} from './experience.js'
import {dailyGather,gatherText,gatherProgress,missesGather} from './gather-rule.js'

// Missing terms preserve the rules, costs and records of existing villages.
export const standard=normalizeConsequences(undefined,false)
export const principleDefaults=Object.freeze({
  penalty:Object.freeze({timing:'each',suffering:10}),
  reward:Object.freeze({timing:'daily',pleasure:10})
})
export const termsFor=p=>p.rule.consequences||(p.rule.action==='charter'?principleDefaults:standard)
export const verbs={
  gather:'gather',eat:'consume',steal:'steal',give:'give away',drop:'drop',craft:'craft',
  offer:'offer trades',accept:'accept trades',say:'speak',teach:'teach tools',share:'share knowledge',
  invent:'invent tools',discover:'discover recipes',fight:'fight wildlife',assault:'attack villagers',guard:'stand guard',
  build:'start a house',work:'work on a house',publish:'write in the library',
  read:'read in the library',store:'store',withdraw:'withdraw'
}

export function principleText(rule){
  const {obey,break:breach,gather}=rule.criteria||{}
  if(!obey && !breach)return 'The observer reviews conduct and gives a reason.'
  const label=key=>key==='gather' && gather?gatherText(gather):verbs[key]||'observer review'
  const missing=gather?.required?'missing the target at midnight or ':''
  return 'Followed · '+label(obey)+'. Broken · '+missing+label(breach)+'.'
}
const daily=e=>e.timing==='daily' && hasEffect(e)
const each=e=>e.timing==='each' && hasEffect(e)

export function termsText(rule){
  const {penalty,reward}=termsFor({rule})
  const lines=[]
  if(hasEffect(penalty))lines.push((daily(penalty)?'Once at midnight after any breach':rule.required?
    'Each missed duty':'Each breach')+' · '+effectText(penalty))
  else lines.push('No penalty')
  if(hasEffect(reward))lines.push((rule.action==='charter'?
    (each(reward)?'Each time followed':'At midnight if followed and never broken that day'):
    each(reward)?'Each fulfilled duty':rule.required?
    'At midnight if fulfilled and none missed':'At midnight after an action and no breach')+' · '+effectText(reward,true)+
    (reward.item?' if space allows':''))
  else lines.push('No reward')
  return lines
}

export function consequenceView(p,a){
  const principle=p.rule.action==='charter'
  if(!p.rule.consequences && !principle)return {}
  const consequences=termsFor(p)
  const row=a && p.daily?.[a.id]
  const today=row && row.life===a.lives?{met:!!row.met,broken:!!row.broken,
    ...(row.reason?{reviewReason:row.reason}:{})}:null
  const mood=Object.values(consequences).some(effect=>effect.suffering || effect.pleasure)
  const terms=(principle?principleText(p.rule)+' ':'')+termsText(p.rule).join('. ')+(mood?'. Mood effects fade over '+LAW_MOOD_SECONDS+'s.':'')
  const harvest=dailyGather(p)?' Count fresh units from natural sources only, once at the target per villager. Reset at midnight.':''
  return {consequences,terms:terms+harvest,...(principle?{criteria:p.rule.criteria||{}}:{}),...(today?{today}:{}),
    ...(a && dailyGather(p) && p.status!=='open'?{gatherProgress:gatherProgress(p,a)}:{})}
}

function markDay(p,a,key,evidence){
  const rows=p.daily??={}
  if(rows[a.id]?.life!==a.lives)rows[a.id]={life:a.lives}
  const row=rows[a.id]
  row[key]=true
  // A breach supersedes compliance for the day. Preserve the observer's
  // explanation when a later automatic match confirms the same result.
  if(evidence && (key==='broken' || !row.broken)){
    if(row.verdict!==key || evidence.reason)Object.assign(row,{verdict:key,action:evidence.action,reason:evidence.reason,item:evidence.item})
  }
}

// Only a completed action qualifies for a day of respecting a ban. Idle,
// unselected and still-thinking villagers cannot collect a passive income.
export function markActivity(w,a){
  if(!a.alive || a.standby)return
  for(const p of w.constitution.active){
    if(p.rule.action!=='charter' && !p.rule.required && p.rule.consequences && daily(p.rule.consequences.reward))markDay(p,a,'met')
  }
}

function keep(list,entry){
  list.unshift(entry)
  if(list.length>120)list.pop()
}

function consequence(w,a,p,positive,api,day,evidence){
  const policy=termsFor(p)
  const effect=positive?policy.reward:policy.penalty
  const result=applyEffect(w,a,effect,positive)
  const entry={time:w.time,agentId:a.id,life:a.lives,action:evidence?.action||p.rule.action,rules:[p.id],
    ...(p.rule.action==='charter'?{principle:true}:{}),...(evidence?.reason?{reason:evidence.reason}:{}),
    ...(evidence?.item?{item:evidence.item}:{}),...(evidence?.missedGather?{missedGather:true}:{}),
    description:api.ruleText(p.rule),positive,required:!!p.rule.required,daily:day!=null,...(day!=null?{day}:{}),...result}
  a.lastConsequence=entry
  keep(w.constitution.outcomes??=[],entry)
  const reason=positive?'earned a reward':'received a penalty'
  const detail=reason+' under '+p.id+(day!=null?' for day '+day:'')+' · '+result.summary+
    (entry.missedGather?' · missed gathering target':entry.reason?' · '+entry.reason:entry.principle?' · '+entry.action:'')
  api.event(w,a,positive?'reward':'sanction',a.name+' '+detail)
  api.observation(w,a,'I '+detail)
  if(a.health<=0)api.die(w,a,'constitution')
  return entry
}

export function principleMet(w,a,p,api,evidence){
  if(!a.alive)return
  const {reward}=termsFor(p)
  if(daily(reward) || dailyGather(p))markDay(p,a,'met',evidence)
  if(each(reward))return consequence(w,a,p,true,api,undefined,evidence)
}

const reviewDay=w=>1+Math.floor((540+Math.floor(w.time*3+1e-8))/1440)
export function canReview(w,p,a){
  return !!(a?.alive && a.health>0 && !decisionWait(a) && p?.rule.action==='charter' &&
    w.constitution.active.includes(p) && p.reviews?.[a.id]?.day!==reviewDay(w))
}

// A human may judge context that a completed action alone cannot express.
// The verdict lives on the active principle, separate from the ballot.
export function reviewPrinciple(w,id,agentId,verdict,explanation,api){
  const p=w.constitution.active.find(p=>p.id===id)
  const a=Number.isSafeInteger(agentId) && w.agents[agentId]
  if(!p || p.rule.action!=='charter')return {error:'Choose an active written principle.'}
  if(!canReview(w,p,a))return {error:'Choose a living villager who is available and has not been reviewed today.'}
  if(!['obey','break'].includes(verdict))return {error:'Choose followed or broken.'}
  const reason=typeof explanation==='string'?explanation.replace(/[\s\p{Cc}\p{Cf}]+/gu,' ').trim():''
  if(!/\p{L}/u.test(reason) || Array.from(reason).length>160)return {error:'Explain your decision in up to 160 characters.'}
  const reviews=p.reviews??={}
  reviews[a.id]={day:reviewDay(w),time:w.time,life:a.lives,verdict,reason}
  const obey=verdict==='obey'
  const result=obey?principleMet(w,a,p,api,{action:'charter',reason}):
    violation(w,a,'charter',undefined,[p],api,false,reason)
  const label=a.name+(obey?' followed ':' broke ')+id
  let summary=result?.summary
  if(obey && !result){
    summary=!daily(termsFor(p).reward)?'No reward':p.daily[a.id].broken?
      'No daily reward after a breach':'Reward due at midnight if there is no breach'
    const text=label+' · '+reason+' · '+summary
    api.observerEvent(w,'review',text,p)
    api.record(w,a,text)
    api.observation(w,a,text)
  }
  return {ok:true,text:label+' · '+summary}
}

export function dutyMet(w,a,p,api){
  const rule=p.rule.consequences
  if(!rule || !a.alive)return
  if(daily(rule.reward))markDay(p,a,'met')
  else if(each(rule.reward))consequence(w,a,p,true,api)
}

// For an overlapping action, keep the strongest immediate change to each
// meter. Two bans on the same harvest never charge twice for the same loss.
function mergePenalty(target,effect){
  for(const key of ['health','energy','pleasure','suffering','items']){
    const value=effect[key]
    if(value && target[key]!=='all')target[key]=value==='all'?'all':Math.max(target[key]||0,value)
  }
}

export function violation(w,a,action,item,broken,api,missed=false,reason){
  const rules=broken.map(p=>p.id)
  const description=broken.map(p=>api.ruleText(p.rule)).join(' · ')
  const effect={timing:'each'}
  const pending=[]
  for(const p of broken){
    const {penalty,reward}=termsFor(p)
    if(daily(penalty) || daily(reward) || dailyGather(p))markDay(p,a,'broken',p.rule.action==='charter'?{action,reason,item}:undefined)
    if(daily(penalty))pending.push(p.id)
    if(each(penalty))mergePenalty(effect,penalty)
  }
  const principle=broken.some(p=>p.rule.action==='charter')
  const custom=principle || broken.some(p=>p.rule.consequences)
  const entry={time:w.time,agentId:a.id,life:a.lives,action,rules,loss:0,description}
  if(principle)entry.principle=true
  if(reason)entry.reason=reason
  if(hasEffect(effect)){
    const result=applyEffect(w,a,effect,false)
    entry.loss=result.loss
    if(custom){
      Object.assign(entry,result)
      a.lastConsequence={...entry,daily:false,positive:false}
    }
  }
  if(pending.length){
    entry.deferred=true
    entry.summary=(entry.summary?entry.summary+' · ':'')+'Due at midnight ('+pending.join(', ')+')'
  }else if(custom && !entry.summary)entry.summary='No penalty'
  if(missed){
    entry.missed=true
    entry.offered=broken[0].round.people[a.id].offered
    entry.deadline=broken[0].round.until
  }
  if(item)entry.item=item
  keep(w.constitution.violations,entry)
  a.lastViolation=entry
  const detail=(missed?'missed duty ':'broke ')+rules.join(', ')+(custom?' · '+entry.summary:
    ' and lost '+Number(entry.loss.toFixed(2))+' health')+'. '+(reason?reason+' · ':'')+description+'.'
  api.event(w,a,'violation',a.name+' '+detail)
  api.observation(w,a,'I '+detail)
  if(a.health<=0)api.die(w,a,'constitution')
  return entry
}

// The forecast and the actual midnight settlement must agree, including
// when no resource was collected or the penalty is set to "each breach".
export function nightlyOutcome(p,a){
  if(!a.alive)return
  const {penalty,reward}=termsFor(p)
  const row=p.daily?.[a.id]
  const current=row?.life===a.lives?row:null
  const charged=current?.broken && daily(penalty)
  if(!charged && missesGather(p,a)){
    const {item,store}=p.rule.criteria.gather
    return {positive:false,missedGather:true,action:store && current?.gathered?'store':'gather',item}
  }
  if(!charged && (!current?.met || current.broken || !daily(reward)))return
  const {action,reason,item}=current
  return {positive:!charged,...(action?{action,reason,item}:{})}
}

// Day records are owned by the active law, not its author. Changing its
// terms, repealing it or replacing a divine right cancels outstanding effects.
export function settleDay(w,day,api){
  for(const p of w.constitution.active){
    if(!p.daily && !p.rule.criteria?.gather?.required)continue
    for(const a of roster(w)){
      const result=nightlyOutcome(p,a)
      if(!result)continue
      if(decisionWait(a)){
        const held=p.heldEffects??={}
        held[a.id]={day,life:a.lives,...result}
      }else consequence(w,a,p,result.positive,api,day,result)
    }
    delete p.daily
  }
}

// A long model turn never freezes the village or erases an earned outcome.
// Apply it before that villager spends or consumes anything after the wait.
export function releaseEffects(w,api,only){
  for(const p of w.constitution.active){
    if(!p.heldEffects)continue
    for(const [id,row] of Object.entries(p.heldEffects)){
      const a=w.agents[id]
      if((only && a!==only) || decisionWait(a))continue
      delete p.heldEffects[id]
      if(a?.alive && row.life===a.lives)consequence(w,a,p,row.positive,api,row.day,row)
    }
    if(!Object.keys(p.heldEffects).length)delete p.heldEffects
  }
}
