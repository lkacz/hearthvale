import {visible} from './visibility.js'
import {parameter} from './parameters.js'
import {TRAITS} from './personality.js'

// Both people know they met. The observer's numerical measure of similarity
// is stored once per pair, outside the exchanges seen by a local learner.
// Later edits to traits affect new encounters only.
export function noteMeeting(a,b){
  if(a.id>b.id)return noteMeeting(b,a)
  if(a.id===b.id)return
  for(const [who,peer] of [[a,b],[b,a]])(who.affinities??={})[peer.id]??={}
  const difference=TRAITS.reduce((sum,key)=>sum+Math.abs(a.traits[key]-b.traits[key]),0)
  const similar=Math.round(100-difference/TRAITS.length)
  // [count, sum of similarity ratings, early similarity weighted by 1/2^i].
  const row=(a.meetings??={})[b.id]??=[0,0,0]
  row[0]++
  row[1]+=similar
  row[2]=Math.round((row[2]+similar*.5**row[0])*10000)/10000
}
export function meetingEffect(w,a,b){
  const row=a.id<b.id?a.meetings?.[b.id]:b.meetings?.[a.id]
  if(!row)return {count:0,similarity:0,familiarity:0,bonus:0}
  const [count,total,early]=row
  return {count,similarity:Math.round(total/count),
    familiarity:18*(1-.82**count)*parameter(w,'meetingGain')/100,
    bonus:6*(early/100)*parameter(w,'similarityGain')/100}
}

// Direction matters. A gift or refusal can mean different things to the
// two participants. Keep one counter per experience and peer across lives.
// A conversation's text cannot create a gift, a theft or any other event.
function note(w,a,b,kind,item) {
  if(!a || !b || a.id===b.id)return
  const peers=a.affinities??={}
  const peer=peers[b.id]??={}
  const record=peer[kind]??={count:0}
  record.count++
  record.time=w.time
  if(item)record.item=item
}

// Harm immediately ends shared benefits, even before the next meeting
// sample. Unaffected friendships can still form a smaller circle then.
function breakTie(w,a,b){
  if(a.bonds?.circle?.includes(b.id)){
    for(const id of a.bonds.circle)if(w.agents[id]?.bonds)w.agents[id].bonds.circle=[]
    a.bonds.circle=[]
  }
  for(const [who,peer] of [[a,b],[b,a]]){
    const state=who.bonds
    if(!state?.friends?.includes(peer.id))continue
    state.friends=state.friends.filter(id=>id!==peer.id)
    state.company=state.company.filter(id=>id!==peer.id)
    if(state.best===peer.id)state.best=null
  }
}

export function noteAffinity(w,a,type,b) {
  if(type==='house'){
    const site=w.houses?.find(h=>h.id===a.construction?.id)
    if(!site?.complete)return
    // Completing a house gives the people who invested in it a shared
    // memory even if they took their shifts at different times.
    const team=w.agents.filter(p=>!p.departed && (p.id===site.builder || site.contributors[p.id]>0) &&
      (!w.discovery || p===a || visible(w,p,site)))
    for(const worker of team)for(const peer of team)
      if(worker!==peer)note(w,worker,peer,'built',site.id)
    return
  }
  if(type==='read' && a.reading?.item){
    const author=w.agents[a.reading.author]
    // Rereading a recipe cannot manufacture repeated favors.
    if(author && !a.affinities?.[author.id]?.recipe)
      note(w,a,author,'recipe',a.reading.item)
    return
  }
  if(!b || a===b)return
  if(type==='theft' || type==='assault')breakTie(w,a,b)
  switch(type) {
    case 'gift': {
      const unit=b.belongings?.at(-1)
      note(w,b,a,'received',unit?.source==='gift' && unit.from===a.id ? unit.item : null)
      note(w,a,b,'gave')
      break
    }
    case 'theft':note(w,b,a,'robbed',b.losses?.[0]?.item);break
    case 'assault':note(w,b,a,'assaulted');break
    case 'witness':note(w,a,b,'witness');break
    case 'trade':note(w,a,b,'trade');note(w,b,a,'trade');break
    case 'say':note(w,a,b,'talk');note(w,b,a,'talk');break
    case 'share':note(w,b,a,'shared');break
    case 'publish':note(w,b,a,'replied');break
    case 'teach':note(w,b,a,'taught');break
    case 'guard':note(w,b,a,'guarded');break
    case 'danger':note(w,a,b,'protected');break
  }
}

export function noteRefusal(w,seller,buyer) {
  note(w,seller,buyer,'refused')
}

// Only firsthand help or a successful exchange can rebuild trust.
// In particular, kind words and elapsed time cannot manufacture a repair.
export function latestGood(p,exchanges){
  if(!p)return -1
  return Math.max(p.shared?.time??-1,p.taught?.time??-1,p.built?.time??-1,p.protected?.time??-1,
    exchanges?p.trade?.time??-1:-1,exchanges?p.received?.time??-1:-1)
}
export const latestHarm=p=>Math.max(p?.assaulted?.time??-1,p?.robbed?.time??-1)

// These values are game weights. Repeating a gesture has diminishing
// returns. A flood of direct messages cannot outweigh even one theft.
export function opinion(w,a,b,withPoints=false) {
  if(!b || a===b)return {score:0,reasons:[]}
  const seen=a.affinities?.[b.id]||{},ties=a.ties?.[b.id]||{}
  const {agreeableness,extraversion,openness,neuroticism}=a.traits
  const reasons=[]
  const add=(count,weight,text)=>{
    if(!count || !weight)return
    reasons.push({points:weight*(1+Math.min(1,Math.log2(count)/3)),text})
  }
  const contact=meetingEffect(w,a,b)
  add(1,contact.familiarity,'We have met in person.')
  add(1,contact.bonus,'We seem alike.')
  add(seen.assaulted?.count,-68-.25*neuroticism,b.name+' attacked me.')
  add(seen.witness?.count,-4-.12*agreeableness,'I saw '+b.name+' attack someone.')
  // Old saves only record whether a pair had gifts, trades, talks or thefts.
  // Never guess who gave something when that direction is missing.
  const lost=seen.robbed?.item || a.losses?.find(l=>l.thief===b.id)?.item
  add(ties.lost||seen.robbed?.count,-48-.30*neuroticism,b.name+' stole '+(lost?'my '+lost:'from me')+'.')
  const gift=seen.received?.item
  const article=gift==='apple'?'an ':['sword','shield','tart','mushroom'].includes(gift)?'a ':gift==='axe'?'an ':''
  const gain=parameter(w,'exchangeGain')/100
  add(seen.received?.count,gain*(18+.17*agreeableness),b.name+' gave me '+article+(gift||'a gift')+'.')
  add(seen.gave?.count,gain*(3+.04*agreeableness),'I gave '+b.name+' a gift.')
  if(!seen.received && !seen.gave)add(ties.gifts,gain*7,'There have been gifts between us.')
  add(ties.trades||seen.trade?.count,gain*(10+.07*extraversion),'We completed a trade.')
  add(seen.refused?.count,(-3-.08*neuroticism)*parameter(w,'refusalLoss')/100,b.name+' declined my offer.')
  add(seen.taught?.count,12+.13*openness,b.name+' taught me a tool.')
  add(seen.shared?.count,6+.09*openness,b.name+' shared information with me.')
  add(seen.replied?.count,1+.03*extraversion,b.name+' replied to my library post.')
  add(seen.recipe?.count,5+.08*openness,'I read '+b.name+'’s recipe for '+seen.recipe?.item+'.')
  add(seen.built?.count,14+.1*agreeableness,'We helped build house '+seen.built?.item+' together.')
  add(seen.protected?.count,22+.12*neuroticism,b.name+' protected me when I was hurt.')
  if(!seen.protected)add(seen.guarded?.count,9+.05*agreeableness,b.name+' stood guard for me.')
  add(seen.talk?.count||(!seen.shared && ties.talks),1+.035*extraversion,'We have spoken directly.')
  // Cap goodwill before deducting negative experiences. Even at +100,
  // a refusal must register. Only the injured party discounts goodwill.
  const good=reasons.reduce((sum,r)=>sum+Math.max(0,r.points),0)
  const bad=reasons.reduce((sum,r)=>sum+Math.min(0,r.points),0)
  const harm=latestHarm(seen)
  const broken=harm>=0 && latestGood(seen,gain>0)<=harm
  const capped=Math.min(100,good)
  const held=broken?capped*parameter(w,'grievance')/100:0
  const score=Math.round(capped-held+bad)
  reasons.sort((x,y)=>Math.abs(y.points)-Math.abs(x.points))
  if(withPoints && good>100)reasons.push({points:100-good,text:'Goodwill is capped at 100.'})
  if(withPoints && held)reasons.push({points:-held,text:'A breach of trust still weighs on me.'})
  const result={score:Math.min(100,Math.max(-100,score))||0,reasons:reasons.map(r=>r.text)}
  if(withPoints)result.contributions=reasons.map(r=>r.points)
  return result
}

// Changes voluntary acceptance odds. Stock, pack limits and the person's
// own survival needs are evaluated separately by the shared interpreter.
export function acceptance(w,a,b) {
  const {score}=opinion(w,a,b)
  return Math.exp(score/100*(.8+.006*a.traits.agreeableness))
}
