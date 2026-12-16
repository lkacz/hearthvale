// Competing ways to obtain, retain or share what has been seen. The only
// evidence of another person's stock is what they did or publicly offered.
import {aggressionRisk,conflictRange} from './conflict.js'

const recipe=k=>k?.startsWith('recipe:')
const known=(v,k)=>v.knownRecipes?.some(r=>r.item===k)
const held=(v,k)=>recipe(k)?known(v,k.slice(7)):v.inventory?.[k]>0
const clamp=x=>Math.max(0,Math.min(1,x))
const dist=(v,p)=>Math.hypot((v.xy?.[0]||0)-p.x,(v.xy?.[1]||0)-p.y)
const isNear=(p,q)=>String(p.id)===String(q)

export function relationships(v,option,{opinion,useful,needed,items,alarm,curiosity,kindness,outgoing,worry,worth}){
  const crowd=v.peers||[],seen=v.witnessed||[],offers=v.offers||[],pending=v.outgoingOffers||[]
  const now=v.seconds||0
  const recent=v.learning?.recent||[]
  const visited=id=>recent.some(t=>t.target===String(id) && ['move','gather'].includes(t.action))
  const value=k=>recipe(k)?(known(v,k.slice(7))?0:curiosity+.25):
    useful(k)*(1+alarm)+worth(k)*.6+(needed.has(k)?.7:0)
  const price=k=>recipe(k)?.2:Math.max(0,value(k))/(v.inventory?.[k]||1)
  const free=v.pack?.free??1

  // Change course after a first-hand sighting or a tip. Trying an old
  // report takes a journey and does not reveal what is there now.
  if(v.energy>0)for(const tip of v.reports||[]){
    if(tip.kind!=='resource' || visited(tip.id) || v.resources?.some(r=>r.id===tip.id))continue
    const age=now-tip.time
    if(age<0 || age>300)continue
    option(.35+value(tip.type)+curiosity+opinion(tip.from)-age/120-dist(v,tip)*.003,
      {action:'move',target:String(tip.id)},'I can check a report about '+tip.type+'.')
  }
  for(const p of crowd){
    const target=String(p.id),trust=opinion(p.id),distance=dist(v,p)
    const closeness=trust*(.6+kindness)+outgoing-worry
    const risk=seen.find(t=>t.who===p.id && t.action==='theft' && now-t.time<=45)
    const incoming=offers.find(o=>o.from===p.id)
    const outgoingOffer=pending.find(o=>o.to===p.id)
    const sight=seen.find(t=>t.who===p.id && t.item)
    const harvest=sight?.action==='gather' && now-sight.time<=28 && now>=sight.time?sight.item:undefined
    const clue=incoming && !recipe(incoming.item)?incoming.item:harvest
    const friend=v.company?.friends?.includes(p.id)
    if(v.conflictWeight && !v.conflict?.cooldown && !p.dying && !p.collapsed && distance<=conflictRange){
      const urge=aggressionRisk(v.traits,100*trust,v.conflict?.exposure)
      // A tendency competes with withdrawal, talking, exchange, rest, etc.
      // No automatic retaliation. Previous trials and laws enter option().
      if(urge>0){
        option(2+1.6*Math.log(urge*v.conflictWeight)-alarm,{action:'assault',target},
          trust<0?'I feel angry with '+p.name+'.':'The conflict I saw is still on my mind.')
      }
    }
    const surplus=items.filter(k=>v.inventory[k]>1 || !useful(k) || p.dying)
    // An unsolicited request, a counteroffer, a gift, seeking proximity,
    // or doing nothing are separate possibilities. No permanent roles.
    if(v.energy>0 && distance>68 && !visited(p.id)){
      option(closeness+.45*Number(!!clue)-alarm-.15-distance*.002+(friend?.9:0)+(v.company?.lonely?.7:0),
        {action:'move',target},friend?'I would like to see my friend '+p.name+'.':'I could get closer to '+p.name+'.')
    }
    if(v.energy>0 && distance<=110 && (risk || v.threats?.length || p.dying || p.collapsed)){
      option(-.45+closeness+kindness+(v.threats?.length?.55:0)-alarm,
        {action:'guard',target},'I could keep watch near '+p.name+'.')
    }
    if(clue && free>0 && distance<=80 && v.energy>0 &&
      !recent.some(t=>t.action==='steal' && t.target===target)){
      option(-1.35+value(clue)+alarm-1.6*kindness-worry-1.25*trust,
        {action:'steal',item:clue,target},'I might take '+clue+' from '+p.name+' without asking.')
    }
    const requested=incoming && !held(v,incoming.want)
    const interests=new Set([...(requested?[incoming.item]:[]),harvest,...needed])
    if(sight && ['craft','discover'].includes(sight.action) && !known(v,sight.item))
      interests.add('recipe:'+sight.item)
    const payments=[...surplus]
    if(clue && !v.inventory?.[clue])for(const formula of v.knownRecipes||[]){
      if(formula.item && !recent.some(r=>r.action==='offer' && r.item==='recipe:'+formula.item))
        payments.push('recipe:'+formula.item)
    }
    if(!outgoingOffer){
      let best
      for(const want of interests){
        if(!want || held(v,want))continue
        for(const item of payments){
          if(want===item || !held(v,item) || (recipe(item) && !recipe(want) && !free))continue
          const evidence=Number(want===harvest || want===incoming?.item)
          const score=value(want)-price(item)+evidence*.9-(recent.some(t=>t.action==='offer' && t.want===want && t.item===item)?1:0)
          if(!best || score>best.score)best={score,item,want}
        }
      }
      if(best)option(.5+closeness+best.score,{action:'offer',item:best.item,want:best.want,target},
        'I could trade '+best.item+' for '+best.want+'.')
    }else if(!held(v,outgoingOffer.item) || price(outgoingOffer.item)-value(outgoingOffer.want)>.8){
      option(.35+alarm+price(outgoingOffer.item),{action:'decline',target,want:'cancel'},
        'I could withdraw my offer to '+p.name+'.')
    }
  }

  for(const o of offers){
    const target=String(o.from)
    const canPay=held(v,o.want),duplicate=recipe(o.item) && held(v,o.item)
    const available=!v.peers || crowd.some(p=>isNear(p,target))
    const viable=canPay && !duplicate && available && (free>0 || !recipe(o.want) || recipe(o.item))
    const advantage=value(o.item)-price(o.want)+opinion(o.from)*(.6+kindness)
    // Preferences are soft; a costly offer can still be worthwhile when a
    // familiar partner or a valued experiment tips the balance.
    if(viable && advantage>-.9)option(2+outgoing+advantage,
      {action:'accept',target},'I think this exchange is worth trying.')
    if(!viable || advantage<.9)option(2+outgoing-advantage,
      {action:'decline',target},!canPay?'I don’t have '+o.want+' to trade.':'I don’t want to part with '+o.want+' on these terms.')
  }
  // Deposits need not be hoarded. Public access costs the depositor an
  // exclusive claim, which matters more if the item is scarce or valued.
  for(const chest of v.storage||[]){
    if(v.energy<=0 || !v.observations?.some(t=>t.kind==='storage' && t.id===chest.id))continue
    for(const item of items){
      const amount=v.inventory[item]
      const space=clamp(1-free/Math.max(1,v.pack?.slots||6))
      option(-1.8+1.6*kindness+space+Math.log(amount)-price(item)-alarm-dist(v,chest)*.003,
        {action:'store',target:String(chest.id),want:'public',item},'I could leave '+item+' in the chest for anyone.')
    }
  }
}
