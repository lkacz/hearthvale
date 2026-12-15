import {visible} from './visibility.js'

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
  switch(type) {
    case 'gift': {
      const unit=b.belongings?.at(-1)
      note(w,b,a,'received',unit?.source==='gift' && unit.from===a.id ? unit.item : null)
      note(w,a,b,'gave')
      break
    }
    case 'theft':note(w,b,a,'robbed',b.losses?.[0]?.item);break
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

// These values are game weights. Repeating a gesture has diminishing
// returns. A flood of direct messages cannot outweigh even one theft.
export function opinion(w,a,b) {
  if(!b || a===b)return {score:0,reasons:[]}
  const seen=a.affinities?.[b.id]||{},ties=a.ties[b.id]||{}
  const {agreeableness,extraversion,openness,neuroticism}=a.traits
  const reasons=[]
  const add=(count,weight,text)=>{
    if(!count)return
    reasons.push({points:weight*(1+Math.min(1,Math.log2(count)/3)),text})
  }
  // Old saves only record whether a pair had gifts, trades, talks or thefts.
  // Never guess who gave something when that direction is missing.
  const lost=seen.robbed?.item || a.losses?.find(l=>l.thief===b.id)?.item
  add(ties.lost||seen.robbed?.count,-48-.30*neuroticism,b.name+' stole '+(lost?'my '+lost:'from me')+'.')
  const gift=seen.received?.item
  const article=gift==='apple'?'an ':['sword','shield','tart','mushroom'].includes(gift)?'a ':gift==='axe'?'an ':''
  add(seen.received?.count,18+.17*agreeableness,b.name+' gave me '+article+(gift||'a gift')+'.')
  add(seen.gave?.count,3+.04*agreeableness,'I gave '+b.name+' a gift.')
  if(!seen.received && !seen.gave)add(ties.gifts,7,'There have been gifts between us.')
  add(ties.trades||seen.trade?.count,10+.07*extraversion,'We completed a trade.')
  add(seen.refused?.count,-3-.08*neuroticism,b.name+' declined my offer.')
  add(seen.taught?.count,12+.13*openness,b.name+' taught me a tool.')
  add(seen.shared?.count,6+.09*openness,b.name+' shared information with me.')
  add(seen.replied?.count,1+.03*extraversion,b.name+' replied to my library post.')
  add(seen.recipe?.count,5+.08*openness,'I read '+b.name+'’s recipe for '+seen.recipe?.item+'.')
  add(seen.built?.count,14+.1*agreeableness,'We helped build house '+seen.built?.item+' together.')
  add(seen.protected?.count,22+.12*neuroticism,b.name+' protected me when I was hurt.')
  if(!seen.protected)add(seen.guarded?.count,9+.05*agreeableness,b.name+' stood guard for me.')
  add(seen.talk?.count||(!seen.shared && ties.talks),1+.035*extraversion,'We have spoken directly.')
  const score=Math.round(reasons.reduce((sum,r)=>sum+r.points,0))
  reasons.sort((x,y)=>Math.abs(y.points)-Math.abs(x.points))
  return {score:Math.min(100,Math.max(-100,score))||0,reasons:reasons.map(r=>r.text)}
}

// Changes voluntary acceptance odds. Stock, pack limits and the person's
// own survival needs are evaluated separately by the shared interpreter.
export function acceptance(w,a,b) {
  const {score}=opinion(w,a,b)
  return Math.exp(score/100*(.8+.006*a.traits.agreeableness))
}
