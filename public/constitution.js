import {roster} from './roster.js'
import {FOOD,FORMULAS,RECIPES,STAPLES,MINERALS} from './exchange.js'
import {opinion} from './affinity.js'
import {hasEffect,normalizeConsequences} from './law-effects.js'
import {advancesGather,gatherCriteria,gatherMatches,gatherUnits,recordGather,risksGatherBreach} from './gather-rule.js'
import {consequenceView,termsText,termsFor,violation,standard,principleMet,principleDefaults,principleText,verbs} from './law-consequences.js'
export {consequenceView} from './law-consequences.js'
import {titleRule,titleText,titleSnapshot,titleVoterContext,titleRules,supply,supplies} from './titles.js'
import {dutyRule,dutyText,openRound,duties,dutyActions,advanceDuties,dutySnapshot,dutyInterests,
  dutyAssessment,complianceChoices,dutyRules} from './duties.js'
export {noteDutyChoice,fulfillDuty} from './duties.js'

// Ballots belong to identities, so rebirth cannot create a second vote.
// Villager IDs are consecutive, permanent, and never reassigned.
export const VOTING_SECONDS=120
export const PENALTY=standard.penalty.health
export const CIVIC_ACTIONS=['propose','vote','repeal','nominate','require']
const where={always:'',day:' by day',night:' at night',sheltered:' in shelter',outside:' outside shelter',
  last:'',healthy:' at full health'}
const goods=[...Object.keys(STAPLES),'wood','stone','crystal','fiber',...MINERALS,...Object.keys(RECIPES)]
const items={gather:goods,eat:Object.keys(FOOD),steal:goods,give:goods,drop:goods,store:goods,withdraw:goods,
  craft:['bread','sled',...Object.keys(RECIPES)]}
export const lawChoices={verbs,where,items,duties,supplies}

// Never infer a violation from keywords in a free-text clause.
function criteria(input={}){
  if(!input || typeof input!=='object' || Object.getPrototypeOf(input)!==Object.prototype)return null
  for(const [key,value] of Object.entries(input)){
    if(key==='gather')continue
    if(!['obey','break'].includes(key) || typeof value!=='string' || !Object.hasOwn(verbs,value))return null
  }
  if(input.obey && input.obey===input.break)return null
  if(Object.hasOwn(input,'gather')){
    const gather=gatherCriteria(input.gather,input.obey,input.break)
    if(!gather)return null
    // The original, unfiltered Gather action is still valid in older saves.
    if(gather.period==='each' && !gather.item){
      const {gather:unused,...original}=input
      return original
    }
    return {...input,gather}
  }
  return {...input}
}
const criteriaError='Choose different valid actions for following and breaking a principle, or leave them for review.'

export function prepareConstitution(w) {
  const book=w.constitution??={nextId:1,active:[],pending:[],history:[],violations:[]}
  book.titles??=[]
  return book
}

export function tally(p) {
  if(p.divine || p.amends)return {yes:0,no:0,needed:0}
  const values=Object.values(p.votes)
  const yes=values.filter(v=>v==='yes').length
  return {yes,no:values.length-yes,needed:Math.floor(p.electorate/2)+1}
}

export function ruleText(rule,discovery=false) {
  const {action,item,when='always'}=rule
  if(action==='title')return titleText(rule,discovery)
  if(action==='charter')return rule.text
  const wording=rule.text?rule.text+' · ':''
  if(rule.required)return wording+dutyText(rule)
  if(when==='last')return wording+'Leave the last '+(item?'unit of '+item:'unit')+' at each source'
  return wording+'Do not '+verbs[action]+(item?' '+item:'')+where[when]
}

function asRule(c) {
  const action=c.target,when=c.want??'always'
  if(!Object.hasOwn(verbs,action) || !Object.hasOwn(where,when))return
  if(when==='last' && action!=='gather')return
  if(c.item && (!Object.hasOwn(items,action) || !items[action].includes(c.item)))return
  return c.item?{action,when,item:c.item}:{action,when}
}

// Validating a specific ban must not disclose the catalogue of undiscovered
// products. A name can be public or experienced without knowing its recipe.
// Guesses in free text, requests and unsuccessful commands prove nothing.
function evidencedProduct(w,a,item){
  if(!w.discovery || !item || !Object.hasOwn(FORMULAS,item))return true
  const m=a.learning,book=w.constitution
  const handled=t=>t.gained?.[item] || t.lost?.[item] || t.carried?.includes(item)
  return a.inventory[item]>0 || a.recipes.includes(item) ||
    a.receipts?.some(r=>r.mine?.[item]) || a.losses?.some(l=>l.item===item) ||
    a.tips.some(t=>t.type===item) || m.places.some(p=>p.type===item) || m.witnessed.some(r=>r.item===item) ||
    m.observations.some(o=>o.kind==='storage' && (o.mine?.[item] || o.public?.[item])) ||
    m.recent.some(handled) || m.results.some(handled) || m.examples?.some(handled) ||
    w.offers.some(o=>o.to===a.id && o.until>w.time && (o.item===item || o.item==='recipe:'+item)) ||
    w.library.posts.some(p=>p.item===item) ||
    [book.active,book.pending,book.history].some(list=>list.some(p=>p.rule.item===item))
}
function conflicts(a,b){
  if(a.required && b.action==='charter')return a.action===b.criteria?.break
  if(b.required && a.action==='charter')return b.action===a.criteria?.break
  if(a.action!==b.action)return false
  if(a.action==='charter')return a.text.normalize('NFKC').toLowerCase()===b.text.normalize('NFKC').toLowerCase()
  if(a.required && b.required)return true
  if(a.required || b.required)return !a.item || !b.item || a.item===b.item
  return a.when===b.when && a.item===b.item
}
const sameProposal=(book,rule,except)=>book.active.some(p=>p!==except && conflicts(p.rule,rule)) ||
  book.pending.some(p=>!p.repeal && conflicts(p.rule,rule))
const isTitle=p=>p.rule.action==='title'
function title(p,discovery=false) {
  if(isTitle(p))return (p.repeal?'Recall '+p.repeal+' · ':'Elect ')+titleText(p.rule,discovery)
  return (p.repeal?'Repeal '+p.repeal+' · ':'')+ruleText(p.rule)
}
export const canVote=(p,a)=>!a.departed && !p.divine && p.status==='open' && Number.isInteger(a.id) && a.id>=0 &&
  (p.electors?p.electors.includes(a.id):a.id<p.electorate) && !Object.hasOwn(p.votes,a.id)

const clean=value=>typeof value==='string'?value.replace(/[\s\p{Cc}\p{Bidi_Control}]+/gu,' ').replace(/\p{Cs}/gu,'').trim():''
const containsText=s=>/[^\s\p{Default_Ignorable_Code_Point}]/u.test(s)
const justified=s=>/\p{L}/u.test(s) && !/^(yes|no|ok|none|null|n\/?a|abstain)\p{P}*$/iu.test(s)

function ballot(w,author,rule,reason,repeal=null){
  const book=w.constitution
  const observer=author==='observer'
  const p={id:'p'+book.nextId++,author,rule,reason,reasons:observer?{}:{[author]:reason},repeal,
    opened:w.time,until:w.time+VOTING_SECONDS,electorate:roster(w).length,votes:observer?{}:{[author]:'yes'},status:'open'}
  if(w.departedIds?.length)p.electors=roster(w).map(a=>a.id)
  book.pending.push(p)
  return p
}

function history(book,p){
  // Never save a mutable duty round in the public record.
  const {round,daily,heldEffects,reviews,...entry}=p
  book.history.unshift(entry)
  if(book.history.length>80)book.history.pop()
}

// Only the observer UI calls this API. A model command cannot set the
// author, change the procedure or transform an existing popular mandate.
export function observerLaw(w,input,api){
  const book=prepareConstitution(w)
  const {mode,kind,target,item,want,replace}=input||{}
  if(!['vote','divine'].includes(mode))return {error:'Choose a village vote or divine right.'}
  const old=replace!=null && book.active.find(p=>p.id===replace && p.divine)
  if(mode==='vote' && !roster(w).length)return {error:'Add a villager before opening a vote.'}
  if(replace!=null && (mode!=='divine' || !old))return {error:'Only a current divine law can be revised.'}
  const text=clean(input.text),reason=clean(input.reason)
  if(!containsText(text) || Array.from(text).length>480)return {error:'Write a clause of up to 480 characters.'}
  if(Array.from(reason).length>160 || (mode==='vote' && !justified(reason)))
    return {error:'Give a brief reason of up to 160 characters.'}
  const fields={target,item:item||undefined,want:want||undefined}
  if([target,item,want].some(v=>v!=null && typeof v!=='string'))
    return {error:'Use the available actions, goods and conditions.'}
  const rule=kind==='charter' && !target && !item && !want?{action:'charter'}:
    kind==='ban'?asRule(fields):kind==='duty'?dutyRule(fields):null
  if(!rule)return {error:'Choose a valid action and matching conditions.'}
  if(kind==='charter'){
    rule.criteria=criteria(input.criteria)
    if(!rule.criteria)return {error:criteriaError}
    rule.consequences=principleDefaults
  }else if(input.criteria!==undefined)return {error:criteriaError}
  if(input.consequences!==undefined){
    rule.consequences=normalizeConsequences(input.consequences,kind==='charter'||rule.required)
    if(!rule.consequences)return {error:'Check the amounts and timing of both consequences.'}
  }
  rule.text=text
  if(sameProposal(book,rule,old))return {error:'This would duplicate or conflict with an open or active rule.'}
  if(mode==='vote'){
    const entry=ballot(w,'observer',rule,reason)
    api?.observerEvent?.(w,'proposal','The observer proposed '+entry.id+' · '+ruleText(rule)+'.',entry)
    return {entry}
  }
  return decree(w,old,rule,reason,api)
}

export function revokeDivine(w,id,api){
  const old=prepareConstitution(w).active.find(p=>p.id===id && p.divine)
  if(!old)return {error:'Only a current divine law can be revoked.'}
  return decree(w,old,null,'',api)
}

// Setting terms does not confer divine status on a voted law. Keep the
// original ballot intact and record this separate observer decision.
export function setConsequences(w,id,input,api,checks){
  const book=prepareConstitution(w)
  const p=book.active.find(entry=>entry.id===id)
  if(!p)return {error:'Choose an active law.'}
  const principle=p.rule.action==='charter'
  const previous=p.rule.criteria||{}
  const next=checks===undefined?previous:criteria(checks)
  if(!next || (!principle && checks!==undefined))return {error:criteriaError}
  if(principle && next.break && next.break!==previous.break && sameProposal(book,{...p.rule,criteria:next},p))
    return {error:'An active or proposed duty requires this action. Choose a different breach.'}
  const consequences=normalizeConsequences(input,principle||p.rule.required)
  if(!consequences || input===undefined)return {error:'Choose valid amounts and timing.'}
  const before=termsFor(p)
  if(next.obey===previous.obey && next.break===previous.break &&
    JSON.stringify(next.gather)===JSON.stringify(previous.gather) &&
    ['penalty','reward'].every(key=>Object.keys(before[key]).length===Object.keys(consequences[key]).length &&
    Object.keys(before[key]).every(k=>before[key][k]===consequences[key][k])))
    return {error:'These consequences are already in effect.'}
  p.rule={...p.rule,consequences,...(principle?{criteria:next}:{})}
  delete p.daily
  delete p.heldEffects
  if(p.rule.required)openRound(w,p)
  for(const pending of book.pending)if(pending.repeal===id)pending.rule=p.rule
  const entry={id:'p'+book.nextId++,amends:id,author:'observer',status:'adjusted',rule:p.rule,
    votes:{},reasons:{},electorate:0,opened:w.time,closed:w.time}
  p.revision=entry.id
  history(book,entry)
  api?.observerEvent?.(w,'terms','The observer changed consequences for '+id+'. '+
    (principle?principleText(p.rule)+' ':'')+termsText(p.rule).join('. ')+'.',entry)
  return {entry}
}

function decree(w,old,rule,reason,api){
  const book=w.constitution
  const status=!rule?'revoked':old?'revised':'enacted'
  const entry={id:'p'+book.nextId++,author:'observer',divine:true,rule:rule||old.rule,reason,
    opened:w.time,closed:w.time,votes:{},reasons:{},electorate:0,status,
    repeal:!rule?old.id:null,...(old && rule?{replaces:old.id}:{})}
  // A fresh identity matters for outstanding model decisions. An old duty
  // opportunity can never create a penalty under the revised wording.
  if(old)book.active=book.active.filter(p=>p!==old)
  if(rule){
    if(rule.required)openRound(w,entry)
    book.active.push(entry)
  }
  history(book,entry)
  const subject=old?old.id+(rule?' as '+entry.id:''):entry.id
  api?.observerEvent?.(w,'divine','The observer '+status+' divine law '+subject+' · '+ruleText(entry.rule)+'.',entry)
  return {entry}
}

function finish(w,p,status,api) {
  const book=w.constitution
  p.status=status
  p.closed=w.time
  book.pending=book.pending.filter(q=>q.id!==p.id)
  // The roll call is final. Keep future grant counters on the active
  // holding only, including when a JSON save has broken object identity.
  history(book,p)
  const passed=status==='passed'
  const election=isTitle(p)
  let verdict=status==='expired'?'expired':'was rejected'
  if(passed){
    if(p.repeal){
      const list=election?'titles':'active'
      book[list]=book[list].filter(q=>q.id!==p.repeal)
      verdict=(election?'recalled ':'repealed ')+p.repeal
    }else if(election){
      p.deliveries=0
      p.nextGrant=w.time
      book.titles.push(p)
      verdict='elected '+titleText(p.rule,w.discovery)
    }else{
      if(p.rule.required)openRound(w,p)
      book.active.push(p)
      verdict='became law'
    }
  }
  const {yes,no}=tally(p)
  const subject=election && passed && !p.repeal?'':' '+(election && !passed?title(p,w.discovery):ruleText(p.rule,w.discovery))+'.'
  const result=p.id+' '+verdict+' with '+yes+' yes and '+no+' no.'+subject
  const author=w.agents[p.author]
  if(p.author==='observer' || author?.departed)api.observerEvent?.(w,'ruling',result,p)
  else api.event(w,author,'ruling',result)
  if(passed){
    // Everyone receives notice, including dissenters and those between lives.
    for(const a of roster(w))if(a!==author)api.record(w,a,result)
    if(election && !p.repeal)api.grant(w,p)
  }
  if(author && !author.departed)api.observation(w,author,'My proposal '+result)
}

// Other proposals keep their original electorate and recorded votes.
// No office can be held by, or be awarded to, someone who has left.
export function vacateOffice(w,id){
  const book=w.constitution
  book.titles=book.titles.filter(p=>p.rule.holder!==id)
  for(const p of book.pending){
    if(isTitle(p) && p.rule.holder===id){
      p.status='expired'
      p.closed=w.time
      history(book,p)
    }
  }
  book.pending=book.pending.filter(p=>p.status==='open')
  for(const p of book.active){
    const duty=p.round?.people?.[id]
    if(duty)duty.status='exempt'
    if(p.heldEffects)delete p.heldEffects[id]
  }
}

function resolveVote(w,p,api) {
  const {yes,no,needed}=tally(p)
  if(yes>=needed)finish(w,p,'passed',api)
  else if(p.electorate-no<needed)finish(w,p,'rejected',api)
}

export function expireBallots(w,api) {
  for(const p of w.constitution.pending)if(w.time>=p.until)finish(w,p,'expired',api)
}

export function councilAction(w,a,c,api) {
  const book=w.constitution
  const fail=text=>api.reject(w,a,'Constitution · '+text)
  const reason=typeof c.text==='string'?Array.from(c.text.replace(/[\s\p{Cc}\p{Cf}]+/gu,' ').trim()).slice(0,160).join(''):''
  if(!justified(reason))
    return fail('Give a brief reason for my '+({vote:'vote',repeal:'repeal',propose:'proposal',nominate:'nomination',require:'duty proposal'})[c.action]+'.')
  if(c.action==='vote'){
    const p=book.pending.find(p=>p.id===c.target)
    if(!p || w.time>=p.until)return fail('That vote is closed.')
    if(!canVote(p,a))return fail('No vote available to me on '+p.id+'.')
    if(!['yes','no'].includes(c.want))return fail('A vote must be yes or no.')
    p.votes[a.id]=c.want
    const reasons=p.reasons??={}
    reasons[a.id]=reason
    api.event(w,a,'vote',a.name+' voted '+c.want+' on '+p.id+' · '+title(p,w.discovery)+'.')
    api.observation(w,a,'I voted '+c.want+' on '+p.id+'. '+reason)
    resolveVote(w,p,api)
    return api.activity(w,a,'Voting on '+p.id,1.8)
  }
  if(book.pending.some(p=>p.author===a.id))return fail('I already have an open proposal.')
  let rule,prior
  if(c.action==='repeal'){
    prior=book.active.find(p=>p.id===c.target) || book.titles.find(p=>p.id===c.target)
    if(!prior)return fail('That rule or title is not in force.')
    if(prior.divine)return fail('Only the observer may change a divine law.')
    if(book.pending.some(p=>p.repeal===prior.id))return fail(isTitle(prior)?'A recall vote is open.':'A repeal vote is open.')
    rule=prior.rule
  }else if(c.action==='nominate'){
    const nomination=titleRule(w,a,c)
    if(nomination.error)return fail(nomination.error)
    rule=nomination.rule
  }else{
    if(c.action==='propose' && c.target==='charter'){
      const text=clean(c.name)
      if(!containsText(text) || Array.from(text).length>160)
        return fail('Put the charter clause in name, up to 160 characters. Use text for the reason.')
      const checks=criteria({...(c.item?{obey:c.item}:{}),...(c.want?{break:c.want}:{})})
      if(!checks)return fail(criteriaError)
      rule={action:'charter',text,criteria:checks,consequences:principleDefaults}
    }else rule=c.action==='require'?dutyRule(c):asRule(c)
    if(!rule || !evidencedProduct(w,a,rule.item))
      return fail(c.action==='require'?'Unknown duty or item, or unexpected condition.':'Unknown restriction, item or condition.')
    if(sameProposal(book,rule))return fail('This would duplicate or conflict with an open or active rule.')
  }
  const p=ballot(w,a.id,rule,reason,prior?.id)
  const subject=title(p,w.discovery)
  api.event(w,a,'proposal',a.name+' proposed '+p.id+' · '+subject+'.')
  api.observation(w,a,'I proposed '+p.id+' · '+subject+'. '+reason)
  resolveVote(w,p,api)
  const label=isTitle(p)?(prior?'Proposing recall of '+prior.id:'Nominating '+rule.holderName)
    :prior?'Proposing repeal of '+prior.id:'Proposing '+p.id
  return api.activity(w,a,label,2.4)
}

// Use the actual source on arrival. A command may have named only a node,
// or used the nearest available item, and may be part of a learned routine.
function matches(p,a,command,node,night,inside,completed) {
  if(p.rule.action==='charter')return p.rule.criteria?.break===command.action &&
    (command.action!=='gather' || risksGatherBreach(p,a,node,command.item))
  if(p.rule.required)return false
  const {action,item,when}=p.rule
  if(action!==command.action || (item && item!==(node?.type??command.item)))return false
  switch(when) {
    case 'day':return !night
    case 'night':return night
    case 'sheltered':return inside
    case 'outside':return !inside
    case 'healthy':return a.health>=100
    case 'last':
      if(!node || node.dropped)return false
      if(completed)return node.amount===0
      return node.amount<=gatherUnits(a,node)
    default:return true
  }
}

export function prohibited(w,a,c,night,inside,source) {
  const laws=w.constitution.active
  if(!laws.some(p=>p.rule.action===c.action || p.rule.criteria?.break===c.action))return false
  const node=c.action==='gather'?(source??w.nodes.find(n=>n.id===c.target)):null
  return laws.some(p=>matches(p,a,c,node,night,inside,false))
}

export function canEarnPrincipleReward(w,a,command,source){
  return w.constitution.active.some(p=>{
    const obey=p.rule.criteria?.obey
    if(!obey)return false
    if(obey==='gather'){
      const node=source??(command.action==='gather' && w.nodes.find(n=>n.id===command.target))
      if(!advancesGather(p,a,command,node))return false
    }else if(obey!==command.action)return false
    const {reward,penalty}=termsFor(p)
    const row=p.daily?.[a.id]
    if(p.rule.criteria.gather?.required && hasEffect(penalty))return true
    return hasEffect(reward) && (reward.timing==='each' || row?.life!==a.lives || (!row.met && !row.broken))
  })
}

export function healthRisk(w,a,c,night,inside,source){
  const node=c.action==='gather'?(source??w.nodes.find(n=>n.id===c.target)):null
  let loss=0
  for(const p of w.constitution.active){
    if(!matches(p,a,c,node,night,inside,false))continue
    const penalty=termsFor(p).penalty
    if(penalty.timing==='each')loss=Math.max(loss,penalty.health||0)
  }
  return loss
}

export function enforce(w,a,c,night,api,receipt) {
  if(!Object.hasOwn(verbs,c.action))return
  const node=c.action==='gather'?w.nodes.find(n=>n.id===c.target):null
  const inside=api.sheltered(w,a)
  const book=w.constitution
  const broken=[],followed=[]
  // Capture evidence first, before any overlapping law removes or gives
  // an item. Every rule sees the same harvest or transfer.
  for(const p of book.active){
    const checks=p.rule.criteria
    if(checks?.break==='gather' && c.action==='gather'){
      if(recordGather(w,p,a,c,node,receipt))broken.push(p)
    }else if(matches(p,a,c,node,night,inside,true))broken.push(p)
    if(checks?.obey==='gather'?recordGather(w,p,a,c,node,receipt):checks?.obey===c.action)
      followed.push(p)
  }
  if(broken.length)violation(w,a,c.action,node?.type??(Object.hasOwn(items,c.action)?c.item:undefined),broken,api)
  for(const p of followed){
    if(!a.alive)break
    principleMet(w,a,p,api,{action:c.action,...(p.rule.criteria.gather && p.rule.criteria.obey==='gather'?
      {item:node?.type??c.item}:{})})
  }
}

export function dutyTick(w,api) {
  advanceDuties(w,(a,p)=>violation(w,a,p.rule.action,p.rule.item,[p],api,true))
}

// The same personal facts are available to both controllers. Model snapshots
// omit local weights and arguments so a villager can draw its own conclusion.
function interests(w,a,p) {
  if(p.rule.required)return dutyInterests(w,a,p)
  const {action,item}=p.rule
  const facts=[]
  const add=(weight,fact,reason)=>facts.push({weight,fact,reason})
  if(action==='charter'){
    const {penalty,reward}=termsFor(p)
    if(a.lastConsequence?.rules.includes(p.repeal)){
      const {positive,summary}=a.lastConsequence
      add(positive?.32:-.32,'Under '+p.repeal+' · '+summary,positive?
        'I earned a reward under this principle and want to keep it.':
        'I was penalized under this principle and want to avoid another penalty.')
    }
    if(penalty.health>=a.health)add(-.35,'A penalty could be fatal','I cannot survive that penalty at my current health.')
    if(reward.energy && a.energy<50)add(.12,'Energy '+Math.ceil(a.energy),'The reward could help me recover energy.')
    const tasks=a.planning?.goal?.tasks?.slice(a.planning.goal.index)||[]
    const planned=action=>tasks.some(t=>t.action===action && (action!=='gather' ||
      gatherMatches(p.rule.criteria.gather,w.nodes.find(n=>n.id===t.target),t.item)))
    if(p.rule.criteria?.obey && hasEffect(reward) && planned(p.rule.criteria.obey))
      add(.16,'My plan includes '+p.rule.criteria.obey,'Following my plan could earn me a reward.')
    if(p.rule.criteria?.break && hasEffect(penalty) && planned(p.rule.criteria.break))
      add(-.16,'My plan includes '+p.rule.criteria.break,'I risk a penalty if I carry out my plan.')
    return facts
  }
  const food=(!item || FOOD[item]) && (action==='eat' || action==='gather')
  const peers=Object.values(a.ties)
  const outcome=a.planning?.outcomes.find(o=>action==='eat'
    ? o.key.startsWith('meal:') && (!item || o.key==='meal:'+item)
    : action==='gather' && o.key.startsWith('source:') &&
      (!item || w.nodes.some(n=>'source:'+n.id===o.key && n.type===item)))
  if(food){
    if(a.energy<45)add(-.31,'Energy '+Math.ceil(a.energy),'My energy is low. I may need food or water soon.')
    if(a.lastDeath?.cause==='exhaustion')add(-.23,'Last death from exhaustion','I died of exhaustion once. I want access to supplies.')
    if(a.health<75)add(-.15,'Health '+Math.ceil(a.health),'I need energy to recover from my injuries.')
  }
  if(outcome && outcome.score>0)add(-.1,outcome.text,action==='eat'
    ? 'A meal like this helped me recover energy before.'
    : 'I have gathered supplies this way before.')
  if(action==='assault'){
    if(peers.some(t=>t.attacked))add(.32,'Someone attacked me.','I have been attacked. I want to feel safe here.')
    if(peers.some(t=>t.attacks))add(-.12,'I attacked someone.','A penalty for attacking someone could affect me.')
  }
  if(action==='steal'){
    const loss=a.losses?.find(l=>!item || l.item===item)
    if(loss)add(.27,'Lost '+loss.item+' to theft','I lost my '+loss.item+' to theft. I want to protect my supplies.')
    if(peers.some(t=>t.stole))add(-.16,'Took supplies from another villager','I have taken supplies before. I could face a penalty.')
  }
  if(a.lastViolation?.rules.includes(p.repeal)){
    const v=a.lastViolation
    if(v.summary)add(-.42,'Under '+p.repeal+' · '+v.summary,'I broke this rule before and want to avoid another violation.')
    else add(-.42,'Lost '+v.loss+' health under '+p.repeal,'I lost health under this rule and want to avoid another penalty.')
  }
  if(item && a.inventory[item]){
    const fact='Carrying '+item
    if(action==='steal')add(.11,fact,'I want to keep the '+item+' in my pack safe.')
    else if(action==='give')add(.08,fact,'I may need the '+item+' in my pack for myself.')
    else if(action==='drop')add(-.12,fact,'I need the option to leave my '+item+' behind to free up space.')
    else if(action==='eat')add(-.12,fact,'I carry '+item+' and may need to consume it soon.')
  }
  if(['give','accept','offer'].includes(action) && a.energy<35)
    add(action==='give' ? .18 : -.19,'Energy '+Math.ceil(a.energy),action==='give'
      ? 'When my energy is low I need to keep supplies for myself.'
      : 'My energy is low. Trading could help me get food.')
  if(['accept','offer'].includes(action) && peers.some(t=>t.trades))
    add(-.14,'Completed a trade','I have traded before and want to keep that option.')
  if(action==='give' && peers.some(t=>t.gifts))
    add(-.14,'Participated in a gift','Gifts have been part of my relationships here.')
  if(action==='guard' && Object.values(a.affinities||{}).some(p=>p.guarded || p.protected))
    add(-.16,'Another villager guarded me','Someone has stood guard for me before.')
  if(action==='build' && a.inventory.wood && a.inventory.stone)
    add(-.13,'Carrying wood and stone','I have building materials and want to put them to use.')
  if(action==='store' && Object.keys(a.inventory).some(k=>!item || item===k))
    add(-.14,'Carrying goods I could store','I may need room in my pack and want a safe place for supplies.')
  if(action==='withdraw' && w.stores.some(s=>s.slots.some(u=>u.owner===a.id && (!item || item===u.item))))
    add(-.21,'I have goods in storage.','I want to retrieve the supplies I put away.')
  if(action==='work'){
    const site=w.houses?.find(h=>!h.complete && (h.builder===a.id || h.contributors[a.id]>0))
    if(site)add(-.29,'Contributed to '+site.id,'I have already invested in house '+site.id+' and want to finish it.')
  }
  if(action==='publish'){
    if(w.library?.posts.some(post=>post.author===a.id))
      add(-.16,'Published in the library','I have used the library to reach other villagers.')
    else if(a.reading?.item)
      add(-.13,'Read a recipe in the library','I found a recipe in the library and would like others to keep writing.')
  }
  const goal=a.planning?.goal
  if(goal?.tasks?.slice(goal.index).some(t=>t.action===action && (!item || item===(t.kind||t.item))))
    add(-.24,'My current plan includes this action','This could cost me health while I pursue my current goal.')
  if(a.health<=termsFor(p).penalty.health)add(-.17,'A penalty could be fatal','I cannot survive a penalty at my current health.')
  return facts.sort((x,y)=>Math.abs(y.weight)-Math.abs(x.weight))
}

export function civicSnapshot(w,a) {
  const {active,pending}=w.constitution
  return {
    ...titleSnapshot(w,a),
    active:active.map(p=>({id:p.id,...p.rule,...consequenceView(p,a),author:p.author,reason:p.reason||undefined,
      ...(p.divine?{divine:true,repealable:false}:{}),
      ...(p.rule.required?{duty:dutySnapshot(w,p,a)}:{})})),
    pending:pending.map(p=>{
      const author=w.agents[p.author]
      const relation=author && a!==author?opinion(w,a,author):null
      return {id:p.id,author:p.author,rule:title(p),...consequenceView(p),reason:p.reason||undefined,repeal:p.repeal||undefined,
        ...(isTitle(p)?{nomination:p.rule}:{}),
        ...tally(p),myVote:p.votes[a.id]??(canVote(p,a)?'open':'ineligible'),myReason:p.reasons?.[a.id],
        ...(isTitle(p)?titleVoterContext(w,a,p):{myExperience:interests(w,a,p).slice(0,3).map(f=>f.fact)}),
        opinionOfAuthor:relation?{score:relation.score,reasons:relation.reasons.slice(0,2)}:undefined,
        secondsLeft:Math.ceil(p.until-w.time)}
    }),
    lastViolation:a.lastViolation,lastConsequence:a.lastConsequence
  }
}

// Possible public arguments for keeping or lifting a restriction. These
// are short, situational motives for offline villagers only.
const argumentsForRule={
  gather:['A harvest limit could spare supplies for others.','I need to gather my own supplies when I run short.'],
  eat:['I want to save provisions for lean times.','I need to choose when to recover energy.'],
  steal:['I want to protect what each villager has earned.','I might need someone else’s supplies in an emergency.'],
  give:['I want everyone to keep a reserve for themselves.','A gift can save a hungry neighbor.'],
  drop:['I want to avoid leaving supplies to spoil.','I sometimes need to make space in my pack.'],
  craft:['I want raw materials to last longer.','Making useful items from what I have can save energy.'],
  offer:['I want to leave more time for gathering.','I want to be able to ask for a fair exchange.'],
  accept:['I want to discourage unequal exchanges.','I want the choice to accept a useful trade.'],
  say:['I value time to focus without interruption.','I need to be able to ask for help.'],
  share:['I value having control over where information spreads.','News about supplies can save a wasted journey.'],
  teach:['I want to preserve the value of original tools.','Teaching a useful routine can help a neighbor.'],
  invent:['I would like to spend less time on untested routines.','Creating a new routine could save me time later.'],
  discover:['Experiments can use up ingredients we need.','I want to find combinations that restore more energy.'],
  assault:['I want people to be safe around each other.','I am unsure this penalty would make us safer.'],
  fight:['I want to reduce the risk of injuries.','An emergency may leave me few choices.'],
  guard:['I want people to conserve their own energy.','I want to be able to protect a neighbor.'],
  build:['I want to keep open space available.','I may need shelter closer to my supplies.'],
  work:['I want to conserve energy and building materials.','I want to help finish shelters we have started.'],
  publish:['I worry about unreliable advice spreading.','I want to share what I learn in the library.'],
  read:['I want people to spend time checking facts in person.','A post may teach me how to make a meal.'],
  store:['I want to save space in shared chests.','I need somewhere to leave items I cannot carry.'],
  withdraw:['I want our reserves to last longer.','I may need to retrieve supplies in an emergency.']
}

// Judge the person receiving a benefit separately from the person who
// proposed it. Trust in the sponsor favors their motion even on a recall.
function motion(w,a,p,support,explain) {
  const t=a.traits
  const author=w.agents[p.author]
  const {score}=opinion(w,a,author)
  const sensitivity=.06+.0016*t.agreeableness+.0006*t.extraversion-.0005*t.conscientiousness+
    (score<0 ? .0007*t.neuroticism:0)
  const influence=sensitivity*score/100
  const yes=Math.max(.02,Math.min(.98,(p.repeal?1-support:support)+influence))
  const reason=vote=>{
    let line=explain(p.repeal?!vote:vote)
    if(Math.abs(influence)>.04 && (influence>0)===vote && p.rule.holder!==p.author)
      line+=vote?' I value '+author.name+'’s judgment.':' I am wary of '+author.name+'’s judgment.'
    return line
  }
  return {yes,reason}
}

function assess(w,a,p) {
  if(isTitle(p))return assessTitle(w,a,p)
  if(p.rule.action==='charter'){
    const facts=interests(w,a,p)
    const {reward,penalty}=termsFor(p)
    const support=facts.reduce((sum,f)=>sum+f.weight,.5+(a.traits.openness-50)*.002)
    return motion(w,a,p,support,keep=>{
      const evidence=facts.find(f=>(f.weight>0)===keep)
      if(evidence)return evidence.reason
      if(keep)return hasEffect(reward)?'I value the chance to earn this reward.':'I want to try living by this principle.'
      return hasEffect(penalty)?'I would rather avoid the risk of a penalty.':'I prefer to leave this agreement outside the constitution.'
    })
  }
  if(p.rule.required){
    const {support,explain}=dutyAssessment(w,a,p)
    return motion(w,a,p,support,explain)
  }
  const {action,item,when}=p.rule
  const t=a.traits
  const facts=interests(w,a,p)
  let support=.24+t.conscientiousness/350+t.agreeableness/550
  if(when!=='always' || item)support+=.08
  if(when==='last')support+=t.agreeableness/480
  if(action==='eat' || action==='gather')support-=item && !FOOD[item] ? .07 : .24
  if(['say','share','publish'].includes(action))support-=t.extraversion/350
  if(['craft','discover','invent','teach','build','work'].includes(action))support-=t.openness/410
  for(const entry of facts)support+=entry.weight
  return motion(w,a,p,support,restrict=>{
    const relevant=facts.find(entry=>(entry.weight>0)===restrict)
    const fallback=when==='last'
      ? ['I want others to find some supplies here too.','The final unit may be the only one I can reach.']
      : argumentsForRule[action]
    return relevant?.reason||fallback[restrict?0:1]
  })
}

// Costs of a delivery come out of the same stock a voter can gather.
// Service benefits are personal and leave the shared supplies untouched.
const serviceMotive={
  travel:'I could travel farther on the energy I have.',
  rest:'I could recover from injuries faster when I rest.',
  meals:'I could get more energy from the food I find.'
}
function assessTitle(w,a,p) {
  const {holder,holderName,item,want}=p.rule
  const self=holder===a.id,t=a.traits
  const traveled=want==='travel' && a.planning?.outcomes.some(o=>o.key==='journey' || o.route?.spent>0)
  const stakes=[]
  const add=(weight,text)=>stakes.push({weight,text})
  if(self){
    if(want)add(.22,serviceMotive[want])
    if(item)add(.18,'A regular supply of '+item+' would save me a gathering trip.')
    if(want==='rest' && a.health<80)add(.11,'I am injured and need time to heal.')
    if(traveled)add(.08,'I have spent energy on journeys and want to spend less next time.')
  }else{
    const {score}=opinion(w,a,w.agents[holder])
    if(score>0)add(score/100*(.32+t.agreeableness*.002),
      'My dealings with '+holderName+' have given me reason to trust them.')
    if(score<0)add(score/100*(.32+t.neuroticism*.002),
      'My dealings with '+holderName+' left me wary of giving them special treatment.')
    if(want==='rest' && a.health<80)add(-.1,'I am injured. I want everyone to heal at the same rate.')
    if(traveled)add(-.08,'After a journey of my own I want everyone to pay the same travel cost.')
    if(item && a.losses?.some(l=>l.item===item))
      add(-.14,'I lost '+item+' to theft before. I want a chance to replace it myself.')
  }
  if(want==='meals' || FOOD[item]){
    if(a.energy<45)add(self ? .17 : -.17,self?'My energy is low. This would help me avoid exhaustion.'
      :'My energy is low. I want equal access to nourishment.')
    if(a.lastDeath?.cause==='exhaustion')add(self ? .12 : -.12,self?'I starved once. I want a better chance this time.'
      :'I died of exhaustion once. I worry about unequal access to food.')
  }
  if(item){
    const {available}=supply(w,item)
    if(available<3)add(-.19,'Our surplus of '+item+' is down to '+available+'. I want to conserve what we gather.')
    else add(.07,'The village has '+available+' spare units of '+item+'. We can afford one delivery.')
  }else add(.04,'This benefit would leave our shared supplies intact.')
  const support=.39+t.openness*.001+t.agreeableness*.0012-t.neuroticism*.0006+
    stakes.reduce((sum,s)=>sum+s.weight,0)
  stakes.sort((a,b)=>Math.abs(b.weight)-Math.abs(a.weight))
  return motion(w,a,p,support,keep=>stakes.find(s=>(s.weight>0)===keep)?.text ||
    (keep?'I want '+holderName+' to have support in lean times.':'I prefer the same terms for everyone.'))
}

// These are choices for the optional local demo. Model-driven villagers
// invent their own titles and can nominate anyone from their first turn.
const titleNames={travel:'Pathfinder',rest:'Hearth Keeper',meals:'Steward',
  apple:'Orchard Keeper',berries:'Berry Keeper',fish:'Angler',wheat:'Miller',
  wood:'Forester',stone:'Mason',water:'Well Keeper',mushroom:'Forager'}
function electionOptions(w,a,option,api,initiative) {
  const {titles,pending}=w.constitution
  if(w.time<30 || pending.some(isTitle))return
  if(titles.length){
    const seat=api.pick(w,titles)
    const {yes,reason}=assessTitle(w,a,{rule:seat.rule,repeal:seat.id})
    option(initiative*.28*yes,{action:'repeal',target:seat.id,text:reason(true)})
  }
  const holders=new Set(titles.map(p=>p.rule.holder))
  // Helping a trusted neighbor competes with the benefit of nominating oneself.
  let nominee,priority=0
  for(const b of roster(w)){
    if(!b.alive || holders.has(b.id) || (b!==a && !a.ties[b.id] && !a.affinities?.[b.id]))continue
    const strength=b===a?35-.28*a.traits.agreeableness:opinion(w,a,b).score
    if(strength>priority){nominee=b;priority=strength}
  }
  if(!nominee)return
  const command={action:'nominate',target:String(nominee.id)}
  const type=api.random(w)
  if(type<.65){
    const item=api.pick(w,supplies)
    if(supply(w,item).available)command.item=item
  }
  if(type>.35 || !command.item)
    command.want=nominee===a && a.health<80?'rest':nominee===a && a.energy<45?'meals':api.pick(w,Object.keys(serviceMotive))
  command.name=titleNames[command.item||command.want]
  const {rule}=titleRule(w,a,command)
  if(!rule)return
  const {yes,reason}=assessTitle(w,a,{rule})
  option(initiative*.45*yes/(1+titles.length*.35),{...command,text:reason(true)})
}

export function councilOptions(w,a,option,api) {
  const book=w.constitution
  complianceChoices(w,a,option)
  const open=book.pending.find(p=>canVote(p,a))
  if(open){
    const {yes,reason}=assess(w,a,open)
    const weight=6+a.traits.extraversion*.04
    option(weight*yes,{action:'vote',target:open.id,want:'yes',text:reason(true)})
    option(weight*(1-yes),{action:'vote',target:open.id,want:'no',text:reason(false)})
  }
  if(book.pending.some(p=>p.author===a.id))return
  const initiative=(.05+(a.traits.openness+a.traits.extraversion)*.0012)/
    (1+book.pending.length+Math.max(0,roster(w).length-10)/10)
  electionOptions(w,a,option,api,initiative)
  if(w.time>=30){
    const target=api.pick(w,dutyActions)
    const proposal={action:'require',target}
    if(target==='give' && api.random(w)<.5)proposal.item=api.pick(w,supplies)
    const rule=dutyRule(proposal)
    if(!sameProposal(book,rule)){
      const {yes,reason}=assess(w,a,{rule})
      option(initiative*.55*yes,{...proposal,text:reason(true)})
    }
  }
  const revocable=book.active.filter(p=>!p.divine && !book.pending.some(q=>q.repeal===p.id))
  if(revocable.length){
    const recent=revocable.find(p=>a.lastViolation?.rules.includes(p.id))
    const law=recent || api.pick(w,revocable)
    const appeal=recent && a.lastViolation.time+90>w.time
    const {yes,reason}=assess(w,a,{rule:law.rule,repeal:law.id})
    option(initiative*(appeal?5:Math.min(1.7,.3*revocable.length))*2*yes,{
      action:'repeal',target:law.id,text:reason(true)})
  }
  let candidate
  const loss=a.losses?.[0]
  if(loss && w.time-loss.time<90 && api.random(w)<.6) {
    candidate={action:'propose',target:'steal',text:'Someone took my '+loss.item+' without asking.'}
  }else{
    // Local villagers first encounter reading and withdrawal rules when
    // there is a post or some stored stock to regulate.
    const actions=Object.keys(verbs).filter(k=>k==='read'?w.library.posts.length:
      k==='store' || k==='withdraw'?w.stores.some(s=>s.slots.length):true)
    const target=api.pick(w,actions)
    const scopes=Object.keys(where).filter(k=>k!=='last')
    if(target==='gather')scopes.push('last','last','last')
    candidate={action:'propose',target,want:api.pick(w,scopes)}
    if(items[target] && api.random(w)<.65){
      const local=items[target].filter(k=>a.inventory[k] || w.nodes.some(n=>n.type===k && api.distance(n,a)<380))
      candidate.item=api.pick(w,local.length?local:items[target])
    }
  }
  const rule=asRule(candidate)
  if(!sameProposal(book,rule)){
    const {yes,reason}=assess(w,a,{rule})
    option(initiative*yes*(candidate.text?4:1),{...candidate,text:candidate.text||reason(true)})
  }
}

export const civicRules=`You can propose new constitutional clauses. For a written principle, propose target=charter, name=your clause (up to 160 characters), text=your reason. Optional item=action that follows it, want=different action that breaks it (use action names from the ban list). Only completed matches count. A principle defaults to +10 pleasure at midnight if followed with no breach and +10 suffering per breach. The observer may also judge conduct with a reason. To propose a ban, target the action to prohibit (${Object.keys(verbs).join(', ')}). Optional item filter for ${Object.keys(items).join(', ')}. Optional want=always, day, night, sheltered, outside, healthy (full HP), or last (gather the final unit of a natural source). repeal: target=active law or election ID, opens a vote to remove the law or title. Only the observer may change divine laws. Each villager can open one proposal at a time and votes yes automatically on their own motion. The observer has no vote. vote: target=proposal ID, want=yes or no, once per identity within ${VOTING_SECONDS}s. Every propose, require, nominate, repeal or vote requires text giving one brief public reason in your own words (160 characters). Consider your own welfare, experiences, relationships and traits when deciding. More than half the roster at opening makes the decision binding immediately. By default each completed action prohibited by a ban costs ${PENALTY} health once, including routine steps. A law’s terms override this. Each immediate penalty component uses the largest applicable amount. Daily effects settle per law at midnight. Mood changes fade over 90s. Civic actions cannot be put in tools.
${dutyRules}
${titleRules}`
