import {put,packSize,CAPACITY} from './experience.js'
import {opinion} from './affinity.js'
import {home} from './land.js'

const DAY=480
export const supplies=['apple','water','wheat','berries','mushroom','fish','wood','stone']
const services={
  travel:'20% less travel energy',
  rest:'+1 health/s while healing at rest',
  meals:'+10% food energy'
}
const key=name=>name.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim()
export const titleOf=(w,a)=>w.constitution?.titles?.find(p=>p.rule.holder===a.id)
export const travelFactor=(w,a)=>titleOf(w,a)?.rule.want==='travel'?.8:1
export const restBonus=(w,a)=>titleOf(w,a)?.rule.want==='rest'?1:0
export const mealFactor=(w,a,item)=>item!=='water' && titleOf(w,a)?.rule.want==='meals'?1.1:1

export function titleRule(w,a,c){
  const name=typeof c.name==='string'?c.name.normalize('NFKC').replace(/\s+/gu,' ').trim():''
  if(!/\p{L}/u.test(name) || /[\p{Cc}\p{Cf}\p{Cs}]/u.test(name) || Array.from(name).length>32)
    return {error:'Choose a title with a letter and up to 32 characters.'}
  const target=String(c.target??'self').trim().toLowerCase()
  const nominee=target==='self'?a:w.agents.find(b=>String(b.id)===target || b.name.toLowerCase()===target)
  if(!nominee || nominee.departed)return {error:'Choose a villager for this title.'}
  if(!c.item && !c.want)return {error:'Include a daily supply, a service benefit, or both.'}
  if(c.item && !supplies.includes(c.item))return {error:'That daily supply is unavailable.'}
  if(c.want && !Object.hasOwn(services,c.want))return {error:'Choose travel, rest or meals.'}
  const book=w.constitution
  const reserved=[...(book.titles||[]),...book.pending.filter(p=>p.rule.action==='title' && !p.repeal)]
  if(reserved.some(p=>key(p.rule.name)===key(name)))return {error:'That title is held or already on the ballot.'}
  if(reserved.some(p=>p.rule.holder===nominee.id))return {error:'This villager already has a title or a nomination.'}
  const rule={action:'title',name,holder:nominee.id,holderName:nominee.name}
  if(c.item)rule.item=c.item
  if(c.want)rule.want=c.want
  return {rule}
}

export function benefitsText(rule,discovery=false){
  const service=rule.want && (discovery?rule.want+' benefit':services[rule.want])
  return [rule.item && '1 '+rule.item+' daily',service].filter(Boolean).join(' · ')
}
export const titleText=(rule,discovery=false)=>rule.holderName+' as '+rule.name+' · '+benefitsText(rule,discovery)

// Only the original shared, renewable village sources contribute. No private
// inventory, items on the ground, or distant wilderness stocks are touched.
export function supply(w,type){
  let at=null,available=0
  for(const n of w.nodes){
    if(n.type!==type || n.dropped || n.zone || !home(n.x,n.y) || n.amount<=1)continue
    available+=n.amount-1
    if(!at || n.amount>at.amount)at=n
  }
  return {at,available}
}
function waiting(w,p){
  if(p.nextGrant>w.time)return 'Next delivery in '+Math.ceil(p.nextGrant-w.time)+'s'
  const a=w.agents[p.rule.holder]
  if(!a?.alive)return 'Waiting for rebirth'
  if(packSize(a)>=CAPACITY)return 'Waiting for pack space'
  if(!supply(w,p.rule.item).at)return 'Waiting for village surplus'
  return 'Ready for delivery'
}
export function grantStatus(w,p){
  if(!p.rule.item)return ''
  return (p.deliveries||0)+' delivered · '+waiting(w,p)
}

// A ration is a public entitlement. Keep guarantees on both the identity
// and the office so a recall and immediate re-election cannot mint supplies.
export function deliverGrant(w,p,api){
  const {item,holder,name}=p.rule
  const book=w.constitution
  if(!item || !book.titles.includes(p))return false
  const a=w.agents[holder]
  const recent=(book.recentGrants||[]).filter(g=>g.until>w.time)
  const title=key(name)
  p.nextGrant=Math.max(p.nextGrant??w.time,...recent.filter(g=>g.holder===holder || g.title===title).map(g=>g.until))
  if(p.nextGrant>w.time || !a?.alive || packSize(a)>=CAPACITY)return false
  const {at}=supply(w,item)
  if(!at)return false
  at.amount--
  put(a,item,'ration',w.time)
  p.deliveries=(p.deliveries||0)+1
  p.lastGrant={time:w.time,source:at.id}
  p.nextGrant=Math.round((w.time+DAY)*1e9)/1e9
  book.recentGrants=[...recent,{holder,title,until:p.nextGrant}]
  api.event(w,a,'ration',a.name+' received 1 '+item+' from village surplus as '+name+'.')
  return true
}

export function titleTick(w,api){
  const titles=w.constitution.titles
  if(!titles?.length)return
  const due=titles.filter(p=>p.rule.item && !(p.nextGrant>w.time))
  due.sort((a,b)=>a.nextGrant-b.nextGrant)
  for(const p of due)deliverGrant(w,p,api)
}

export function titleVoterContext(w,a,p){
  const {holder,item,want}=p.rule
  const b=w.agents[holder],self=a===b
  const {score,reasons}=opinion(w,a,b)
  const facts=[self?'I am the nominee or holder.':'The benefit goes to '+b.name+'.']
  if(item){
    const {available}=supply(w,item)
    facts.push('Village surplus of '+item+' is '+available+'. I carry '+(a.inventory[item]||0)+'.')
    if(packSize(a)>=CAPACITY && self)facts.push('My pack is full.')
  }
  if(a.energy<35 || a.health<50)facts.push('I have '+Math.ceil(a.energy)+' energy and '+Math.ceil(a.health)+' health.')
  const trip=a.planning?.outcomes.find(o=>o.key==='journey' || o.route)
  if(want==='travel' && trip)facts.push(trip.text)
  if(want==='rest')facts.push('My current health is '+Math.ceil(a.health)+'.')
  if(want==='meals')facts.push('My energy is '+Math.ceil(a.energy)+'.')
  if(!self && reasons.length)facts.push(reasons[0])
  return {myExperience:facts,opinionOfNominee:self?undefined:{score,reasons:reasons.slice(0,2)}}
}

export function titleSnapshot(w,a){
  const titles=(w.constitution.titles||[]).map(p=>({
    id:p.id,author:p.author,reason:p.reason,name:p.rule.name,holder:p.rule.holder,holderName:p.rule.holderName,
    item:p.rule.item,want:p.rule.want,benefits:benefitsText(p.rule),
    ...(p.rule.item?{deliveries:p.deliveries||0,delivery:waiting(w,p)}:{})
  }))
  const surplus=Object.fromEntries(supplies.map(item=>[item,supply(w,item).available]))
  return {titles,benefits:{dailySurplus:surplus,services},myTitle:titles.find(p=>p.holder===a.id)}
}

export const titleRules='nominate (or propose with the same fields when nominate is unavailable): name=unique title of your choice (1–32 characters), target=villager ID or null for yourself, text=brief public reason. Include item for one daily supply ('+supplies.join(', ')+') and/or want for one service (travel, rest, meals). See constitution.benefits for surplus and effects. A single majority ballot elects the holder with those benefits. One title per identity, kept across lives until repeal targets the election ID for a majority recall. No other powers. The village delivers supplies to a living holder with pack space on election and every 480s after delivery. Each source retains one unit. Shortfalls wait without accumulating. Re-election cannot reset delivery timing.'
