import {noteNightOption} from './night-local.js'

// The offline discovery policy sees exactly one villager's observation.
// No world, map, recipe book, item values or state transition functions.
// Scores below are preferences over experiments, not predictions of game
// mechanics. A result only becomes evidence after this villager tried it.
const clamp=(x,low=0,high=1)=>Math.max(low,Math.min(high,x))
const names=bag=>Object.keys(bag||{}).filter(k=>bag[k]>0)
const pair=(x,y)=>[x,y].sort().join('|')
const signed=n=>(n>0?'+':'')+Number((n||0).toFixed(1))
const energy=t=>t?.meanEnergy??t?.energy??0
const health=t=>t?.meanHealth??t?.health??0
const count=t=>t?(t.count||1):0
const success=t=>t?((t.successes!=null)?t.successes/count(t):Number(t.ok!==false)):0
const triedItem=t=>t.action==='use'?t.name:t.item || (t.action==='gather'?names(t.gained)[0]:undefined)
const key=(action,item,want,target)=>action+'|'+(action==='discover'?pair(item,want):item||'')+
  (action==='drop' && target?'@'+target:'')+
  (action==='eat' && want?'|'+want:'')

// A replayable sample for this decision, independent of the world's random
// stream. Reopening an inspector or reloading a save cannot change it.
function sampler(view){
  let state=2166136261
  const {openness,extraversion,agreeableness,conscientiousness,neuroticism}=view.traits||{}
  for(const s of [view.id,view.life,view.seconds,view.learning?.trials,
    openness,extraversion,agreeableness,conscientiousness,neuroticism]){
    for(const c of String(s)+'|')state=Math.imul(state^c.charCodeAt(0),16777619)
  }
  return ()=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return (state+.5)/4294967296
  }
}

function evidence(learning){
  const {results=[],recent=[]}=learning
  const records=new Map()
  // Results already include recent trials. Fill gaps without double counting.
  for(const trial of [...results,...recent]){
    const k=key(trial.action,triedItem(trial),trial.want,trial.target)
    if(!records.has(k))records.set(k,trial)
  }
  const trial=(action,item,want,target)=>records.get(key(action,item,want,target))
  const benefit=item=>{
    const t=trial('eat',item)
    return success(t)?Math.max(0,energy(t)+2*health(t)):0
  }
  const desired=[...records.values()].filter(t=>t.action==='eat' && !t.want && benefit(t.item)>0)
    .map(t=>t.item)
  // Estimate the cost of distance only from actual journeys. A straight
  // line is a rough comparison, never a peek at a path or hidden terrain.
  const trips=recent.filter(t=>t.displacement>0 && ['move','gather'].includes(t.action))
  const travel=trips.reduce((s,t)=>s+Math.max(0,-t.energy),0)/
    Math.max(1,trips.reduce((s,t)=>s+t.displacement,0))
  return {trial,benefit,recent,travel,desired,records:[...records.values()]}
}

// Express a real observation rather than copying the text of another actor.
function report(t){
  if(!t)return ''
  const what=t.action==='discover'?t.item+' with '+t.want:t.item||t.target||''
  return ('I tried '+t.action+(what?' ('+what+')':'')+'. My energy changed by '+signed(t.energy)+
    ' and my health by '+signed(t.health)+'.')
}

// Turn observations into advice for a reader. A trial measures a whole
// interval, so even a loss is a reason for caution, not proof of its cause.
function fieldAdvice(trials,recipe){
  const {item}=trials[0]
  const meals=trials.filter(t=>t.action==='eat')
  const meal=meals.find(t=>t.health<0) || meals[0]
  const trip=trials.find(t=>t.action==='gather' && t.energy<0)
  const lines=[]
  let name
  if(meal){
    const serving=item+(meal.secondConsumed?' with '+meal.want:'')+(meal.sheltered?' under shelter':'')
    const similar=meals.filter(t=>!!t.sheltered===!!meal.sheltered && t.want===meal.want)
    const low=Math.min(...similar.map(t=>t.energy)),high=Math.max(...similar.map(t=>t.energy))
    if(meal.health<0){
      name='A caution about '+item
      lines.push('Be careful if you try '+serving+'. I lost '+(-meal.health)+' health that time, though I’m unsure why.')
    }else if(low<=0 && high>0){
      name='Mixed results with '+item
      lines.push('Keep a backup if you rely on '+serving+'. I gained '+high+' energy once, but another time my energy '+
        (low<0?'fell by '+(-low):'stayed the same')+'. I don’t know what made the difference.')
    }else if(meal.energy>0){
      if(trip && -trip.energy>=low){
        name='Is '+item+' worth the trip?'
        lines.push('Look nearby first if you need '+item+'. I spent '+(-trip.energy)+' energy gathering it and gained only '+
          low+' when I tried '+serving+'.')
      }else if(high>low){
        name='Energy from '+item
        lines.push('When you try '+serving+', plan for the smaller gain. My energy rose by as little as '+low+
          ' and as much as '+high+' across '+similar.length+' attempts.')
      }else{
        name='Energy from '+item
        const start=meal.startEnergy==null?'':' starting from '+meal.startEnergy
        lines.push('If you need energy, try '+serving+'. I gained '+meal.energy+' energy'+start+'.')
        if(trip)lines.push('Allow for the cost of gathering it, too. I spent '+(-trip.energy)+' energy on one trip.')
      }
      if(meal.want && meal.secondConsumed===false)lines.push('I tried adding '+meal.want+' but didn’t use it up.')
    }
  }
  if(!lines.length && trip){
    name='Gathering '+item
    const distance=trip.travel?' on a trip of '+trip.travel+' px':''
    lines.push('Keep some energy in reserve when you gather '+item+'. I spent '+(-trip.energy)+' energy'+distance+'.')
  }
  if(recipe?.ingredients?.length){
    name??='How to make '+recipe.item
    lines.push('To make '+recipe.item+', combine '+recipe.ingredients.join(' and ')+'.')
  }
  if(name)return {name,text:lines.join(' ')}
}

// Only posted terms enter this estimate. A gain at full health or a gift
// without pack space has less value. A daily payment can be earned once.
function incentive(view,law){
  if(!law.consequences)return {cost:0,gain:0}
  const {penalty,reward}=law.consequences
  const {health,energy,feelings={},pack}=view
  const load=Object.values(view.inventory||{}).reduce((sum,n)=>sum+n,0)
  const amount=(e,positive)=>{
    if(!e || e.timing==='daily' && law.today?.broken)return 0
    const hp=Math.min(e.health||0,positive?100-health:health)
    const fuel=Math.min(e.energy||0,positive?100-energy:energy)
    const ease=Math.min(e.pleasure||0,positive?100-(feelings.pleasure||0):feelings.pleasure||0)
    const pain=Math.min(e.suffering||0,positive?feelings.suffering||0:100-(feelings.suffering||0))
    const goods=positive?Number(!!e.item && pack?.free!==0):Math.min(load,e.items==='all'?load:e.items||0)
    return (e.timing==='daily'?.6:1)*clamp(hp/10+fuel/20+(ease+pain)/35+goods*.65,0,4)
  }
  const value=amount(reward,true)
  const earned=reward?.timing==='daily' && (law.required || law.action==='charter') && law.today?.met
  return {cost:amount(penalty,false),gain:earned?0:value,atRisk:earned?value:0}
}

// Consider only the published terms and this villager's own progress. A
// matching stack in the pack might be a gift or yesterday's harvest.
const noGatheringTerms={score:()=>0,toolRisk:()=>0,deposits:new Map()}
function gathering(view,book,trial){
  if(!book.active?.some(law=>law.criteria?.gather))return noGatheringTerms
  const seek=[],avoid=[],deposits=new Map()
  for(const law of book.active){
    const rule=law.criteria?.gather,progress=law.gatherProgress
    if(!rule || progress?.complete)continue
    const {gain,cost,atRisk=0}=incentive(view,law)
    if(law.criteria.break==='gather'){
      const penalty=law.consequences?.penalty
      const lethal=penalty?.timing==='each' && penalty.health>=view.health
      avoid.push({rule,remaining:(rule.count||1)-(progress?.gathered||0),
        weight:lethal?Infinity:cost+atRisk+costOf(book,law.id)})
      continue
    }
    const weight=gain+(rule.required?cost+costOf(book,law.id):0)
    if(!weight)continue
    if(rule.store){
      let held=0
      for(const item of names(progress?.carrying)){
        if(!view.inventory?.[item] || rule.item && item!==rule.item)continue
        held+=Math.min(view.inventory[item],progress.carrying[item])
        deposits.set(item,(deposits.get(item)||0)+weight)
      }
      if(held+(progress?.stored||0)>=rule.count)continue
    }
    seek.push({rule,weight})
  }
  // An inspection does not tell us how much we will actually collect.
  // Estimate the next harvest from the last trial with this resource.
  const matches=({item,period},source)=>(!item || item===source.type) && !(period==='day' && source.loose)
  const units=source=>trial('gather',source.type)?.units||1
  function score(source,usingNow=false){
    let value=0
    for(const {rule,weight} of seek)if(matches(rule,source) && !(usingNow && rule.store))value+=weight
    for(const {rule,weight,remaining} of avoid)if(matches(rule,source) && units(source)>=remaining)value-=weight
    return value
  }
  function toolRisk(steps){
    let risk=0
    for(const {rule,weight,remaining} of avoid){
      let total=0
      for(const step of steps){
        if(step.action!=='gather')continue
        const source=view.resources.find(n=>matches(rule,n) &&
          (step.target?String(n.id)===String(step.target):n.type===step.item))
        if(source)total+=units(source)
      }
      if(total>=remaining)risk+=weight
    }
    return risk
  }
  return {score,toolRisk,deposits}
}

export function learnChoice(view,alternatives){
  const {energy:E,health:H,inventory:bag={},traits={},feelings={},learning={},constitution:book={},
    resources=[],peers=[],threats=[],knownRecipes:recipes=[],observations=[],tools=[],xy=[0,0]}=view
  const {trial,benefit,recent,travel,desired,records}=evidence(learning)
  const latest=recent.slice(0,4)
  const draw=sampler(view)
  const pick=list=>list[Math.floor(draw()*list.length)]
  const trait=k=>clamp((traits[k]??50)/100)
  const curiosity=trait('openness'),care=trait('conscientiousness'),outgoing=trait('extraversion')
  const kindness=trait('agreeableness'),worry=trait('neuroticism')
  const suffering=(feelings.suffering||0)/100,pleasure=(feelings.pleasure||0)/100
  const losses=Math.min(3,Math.max(0,(view.life||1)-1))
  const hunger=clamp((75-E)/65)
  const alarm=clamp(hunger+.2*(1-H/100)+.18*suffering+.04*losses+.08*worry-.07*pleasure)
  const energyRoom=Math.max(0,100-E)
  const items=names(bag),load=items.reduce((sum,k)=>sum+bag[k],0)
  const partsOnHand=new Set(items)
  if(view.sled)partsOnHand.add('sled')
  const full=view.pack?.free===0
  const distance=p=>Math.hypot(xy[0]-p.x,xy[1]-p.y)
  const effort=p=>distance(p)*(.003+.001*worry+Math.min(travel,.2)*alarm*.08)
  const opinion=id=>(view.opinions||[]).find(p=>p.id===id)?.score/100||0
  const threat=threats.find(p=>p.pursuingMe)
  const curiosityWeight=(.55+curiosity)*(1-.68*alarm)
  const candidates=[]
  const sizes=new Map()
  const harvest=gathering(view,book,trial)

  function option(weight,command,thought,item=triedItem(command)){
    const {action,target,want}=command.action==='plan'?command.steps[0]:command
    const t=trial(action,item,want,target)
    const conf=count(t)/(count(t)+1)
    const novelty=curiosityWeight/Math.sqrt(1+count(t))
    const mood=((t?.pleasure||0)-(t?.suffering||0))/45
    const reward=clamp(energy(t)/24+health(t)/9+mood,-2,2)
    const failures=t?1-success(t):0
    let score=weight+novelty+conf*reward-failures*(1.9+worry)
    // A failed destination need not discredit another source of the same
    // item. Likewise, a single failed offer says little about another peer.
    const repeat=latest.findIndex(r=>r.action===action &&
      (!target || String(r.target)===String(target)) && (!item || triedItem(r)===item || target && !r.ok) &&
      (!want || r.want===want))
    if(repeat>=0)score-=(recent[repeat].ok===false?5:1.35)/(repeat+1)
    for(const law of book.active||[]){
      if(law.action==='charter'){
        const {obey,break:breach}=law.criteria||{}
        if(action==='gather' && law.criteria?.gather)continue
        if(action===obey)score+=incentive(view,law).gain
        if(action===breach){
          const penalty=law.consequences?.penalty
          if(penalty?.timing==='each' && penalty.health>=H)return
          const {cost,atRisk=0}=incentive(view,law)
          score-=cost+costOf(book,law.id)+atRisk
        }
        continue
      }
      if(law.action!==action || law.item && law.item!==item)continue
      const {cost,gain}=incentive(view,law)
      const costs=costOf(book,law.id)
      if(law.required){
        const status=law.duty?.status
        if(status==='due')score+=1.2+care+costs+cost
        if(status==='due' || status==='waiting')score+=gain
      }else{
        if(law.consequences && law.when==='healthy' && H<100)continue
        const penalty=law.consequences?.penalty
        if(penalty?.timing==='each' && penalty.health>=H && (!law.when || law.when==='always'))return
        score-=(law.when && law.when!=='always'?.55:1)*(1+care+2*worry+costs+cost+gain)
      }
    }
    if(threat && !['guard','flee','fight','eat'].includes(action))score-=2.3+worry
    if(!Number.isFinite(score))return
    sizes.set(action,(sizes.get(action)||0)+1)
    candidates.push({action,command,score,thought})
  }

  // All held items are candidates for a first taste, including things that
  // will turn out to be inedible. Only measured gains can justify relying on one.
  const provision=items.some(k=>benefit(k)>0)
  const useful=k=>clamp(benefit(k)/32)
  const needed=new Set()
  const workshop=view.mountable?.length && !view.cottages?.some(h=>h.complete && !h.device)
  // Only personal discoveries and lessons can supply a way to make a
  // missing component. A product obtained in trade may still be a mystery.
  const products=new Map(recipes.filter(r=>r.ingredients?.length===2).map(r=>[r.item,r.ingredients]))
  const knownPairs=new Map([...products].map(([k,parts])=>[pair(...parts),k]))
  const composite=k=>products.get(k)?.some(part=>products.has(part))
  const projects=new Set()
  const seek=k=>{
    if(partsOnHand.has(k) || projects.has(k))return
    projects.add(k)
    needed.add(k)
    for(const part of products.get(k)||[])seek(part)
  }
  // Work backwards from a familiar pair when one half is already here.
  // Experiment with other familiar products when carrying an advanced one.
  const active=[...partsOnHand].filter(composite)
  for(const [product,parts] of products){
    if(partsOnHand.has(product))continue
    if(parts.some(k=>partsOnHand.has(k) && products.has(k)))seek(product)
    else if(active.some(k=>!knownPairs.has(pair(k,product)) && !trial('discover',k,product)) &&
      parts.some(k=>partsOnHand.has(k)))seek(product)
  }
  // Try a more ambitious experiment by first making the other half. Use
  // only personal recipes and visible materials. Reserve the sample and
  // check pack space before proposing a short, interruptible itinerary.
  if(active.length && alarm<.55 && !threat && !workshop){
    for(const sample of active)for(const [other,parts] of products){
      const result=knownPairs.get(pair(sample,other))
      if(partsOnHand.has(other) || parts.includes(sample) || !result && trial('discover',sample,other))continue
      const steps=[],reserved={...bag}
      const making=new Set()
      let free=view.pack?.free??0,cost=0
      if(view.sled)reserved.sled=(reserved.sled||0)+1
      reserved[sample]--
      function obtain(item){
        if(steps.length>=5 || making.has(item))return false
        if(reserved[item]>0){reserved[item]--;return true}
        const source=resources.find(p=>p.type===item && !steps.some(s=>s.target===String(p.id)))
        if(source && free>0){
          steps.push({action:'gather',target:String(source.id)})
          free--
          cost+=effort(source)
          return true
        }
        const recipe=products.get(item)
        making.add(item)
        if(!recipe || !recipe.every(obtain) || steps.length>=5)return false
        making.delete(item)
        steps.push({action:'craft',item})
        free++
        return true
      }
      if(!obtain(other))continue
      steps.push(result?{action:'craft',item:result}:{action:'discover',item:sample,want:other})
      const first=steps[0]
      const focus=first.item || resources.find(p=>String(p.id)===first.target)?.type
      const interest=(result?2:0)+(composite(other)?1:0)+2*curiosity+care
      option(2+interest-cost-alarm*4-harvest.toolRisk(steps),{action:'plan',steps},
        'I want to see what happens if I combine '+sample+' and '+other+'.',focus)
    }
  }
  const survey=observations.find(o=>o.materials && o.plots)
  const site=survey?.plots.length?survey:null
  const parts=survey?.materials || view.cottagePlan?.needs
  const buildingParts=parts?Object.keys(parts):[]
  const started=buildingParts.some(item=>bag[item])
  if(parts && (site || started || workshop))for(const [item,quantity] of Object.entries(parts))
    if((bag[item]||0)<quantity)needed.add(item)
  // An inspection only tells us about the places seen at the time. After
  // moving or a failed attempt, looking for another site is an option.
  if(started && E>0 && (!survey || distance(survey)>90 || latest[0]?.action==='build' && !latest[0].ok))
    option(.3+care+curiosity-2*alarm,{action:'observe',target:'plot'},
      'I have some building supplies. Is there room for a cottage nearby?')
  for(const r of recipes){
    if(view.sled && r.item==='sled')continue
    const ingredients=r.ingredients
    if(!Array.isArray(ingredients) || !ingredients.length)continue
    // Keep a building project viable when a known craft would consume
    // the same materials needed to house a device.
    if(workshop && ingredients.some(k=>buildingParts.includes(k) && (bag[k]||0)<=parts[k]))continue
    const missing=ingredients.filter(k=>!partsOnHand.has(k))
    if(!missing.length && !bag[r.item]){
      option(1.7+curiosity+care*.5+useful(r.item)*alarm*3+(projects.has(r.item)?1.5*curiosityWeight:0),{action:'craft',item:r.item},
        'I can try the combination I learned for '+r.item+'.')
    }else if(missing.length<ingredients.length && !bag[r.item])for(const k of missing)needed.add(k)
  }
  for(const item of items){
    const tried=trial('eat',item),value=benefit(item)
    const room=value?clamp(energyRoom/value):1
    if(!tried || success(tried)>0){
      const motive=value?alarm*(4+4*useful(item))+room*2-(1-room)*5:1+3.4*alarm+curiosity
      option(motive+(E<=0?9:0),{action:'eat',item},
        value?'After trying '+item+' my energy changed by '+signed(energy(tried))+' on average. I’ll try it again.':
          'I wonder what eating '+item+' would do to me.')
      // Changing one thing at a time gives this villager a comparison.
      // Order matters for eating with an extra ingredient, unlike discovery.
      if(value && E>0)for(const want of items){
        if(item===want)continue
        const test=trial('eat',item,want)
        const difference=energy(test)-energy(tried)
        if(test && (!success(test) || difference<=0))continue
        option(motive+(test?clamp(difference/10,0,2):curiosity-1.5*alarm-.25),
          {action:'eat',item,want},test?'I gained more energy when I tried '+item+' with '+want+'. I’ll compare again.':
            'I wonder whether adding '+want+' will change what happens when I eat '+item+'.')
      }
    }
    const refused=recent[0]?.action==='gather' && !recent[0].ok
    const discard=-1.7+Math.min(load,8)*.43+(refused?2.5:full?1:0)+(bag[item]>1?.6:0)
      -useful(item)*(1+alarm*3)-(needed.has(item) || buildingParts.includes(item)?1:0)
      -(view.mountable?.includes(item)?1.5:0)
      -(bag[item]===1 && products.has(item)?(composite(item)?2:1)*curiosityWeight:0)
    option(discard,{action:'drop',item},'I’m deciding what is worth carrying. I can leave '+item+' here.')
  }
  // Every item is a possible experiment. Only a personal result gives a
  // landmark any special value. No resource names or hidden rules here.
  const landmarks=new Map((view.landmarks||[]).map(p=>[p.id,p]))
  for(const p of learning.places||[])if(p.type==='landmark' && !landmarks.has(p.id))landmarks.set(p.id,p)
  for(const p of landmarks.values())for(const item of items){
    const past=trial('drop',item,undefined,p.id)
    const usefulResult=past?.ok && (past.gained || energy(past)>0 || health(past)>0)
    if(!usefulResult && (past || distance(p)>240))continue
    const interest=usefulResult?3+alarm*4:curiosity+.2-alarm-useful(item)
    option(interest-effort(p),{action:'drop',target:p.id,item},'I wonder what happens if I leave '+item+' at '+p.id+'.')
  }
  for(const item of view.mountable||[]){
    const buildings=new Map((learning.places||[]).filter(p=>p.type==='cottage').map(p=>[p.id,p]))
    for(const h of view.cottages||[])buildings.set(h.id,h)
    for(const h of buildings.values()){
      if(h.complete===false || h.device || latest.some(t=>t.target===h.id && !t.ok))continue
      option(3+care+curiosity-effort(h)*(.4+alarm)-alarm,{action:'drop',target:h.id,item},
        'I could fit a '+item+' at '+h.id+' and see what changes.')
    }
  }
  // Treat familiar products as possible components. No catalogue lookup:
  // an unproductive pair and a useful invention are equally possible.
  const experiments=[...partsOnHand]
  for(const h of view.cottages||[]){
    if(!h.device)continue
    for(const item of items){
      if(item===h.device)continue
      const product=knownPairs.get(pair(item,h.device))
      if(!product && trial('discover',item,h.device))continue
      const weight=(product?4:1.2+curiosity+(products.has(item)?1.5:0))-alarm*2
      const thought=product?'I can try the combination I learned for '+product+'.':
        'I want to see what happens if I combine '+h.device+' and '+item+'.'
      if(h.inReach)option(weight,product?{action:'craft',item:product,target:h.id}:
        {action:'discover',item:h.device,want:item,target:h.id},thought)
      else if(E>0 && (product || products.has(item)) && !latest.some(t=>t.target===h.id && !t.ok))
        option(weight-effort(h),{action:'move',target:h.id},thought)
    }
  }
  for(let i=0;i<experiments.length;i++)for(const other of experiments.slice(i+1)){
    const item=experiments[i]
    if(knownPairs.has(pair(item,other)) || trial('discover',item,other))continue
    const novel=(Number(products.has(item))+Number(products.has(other))+
      (composite(item) || composite(other)?1:0))*curiosityWeight
    option(1.5+2*curiosity-2*alarm+novel,{action:'discover',item,want:other},
      'I want to see what happens if I combine '+item+' and '+other+'.')
  }

  if(E>0){
    if(!full)for(const n of resources){
      const item=n.type,target=String(n.id)
      const known=useful(item)
      const prior=trial('eat',item)
      const cost=effort(n)
      const interest=(prior?known*alarm*(provision?3:6):curiosity+.25)+(needed.has(item)?1.7:0)
        +(projects.has(item)?1.4*curiosityWeight:0)
        +(!trial('gather',item)?curiosityWeight:0)
        +(buildingParts.includes(item) && needed.has(item)?(1.7*care+(workshop?1:0))*(1-alarm):0)
      const stock=load*.34+(bag[item]||0)*.82+(recent[0]?.action==='gather' && !recent[0].ok?1:0)
      const weight=1.6+outgoing+interest-cost-stock+(!provision?alarm:0)
      const gather={action:'gather',target}
      const practiced=known && success(trial('gather',item))
      const repeat=practiced && !bag[item] && alarm>.52 && care>draw()
      const steps=[gather,{action:'eat',item}]
      option(weight+harvest.score(n,repeat),repeat?{action:'plan',steps}:gather,
        needed.has(item)?'I still need '+item+' for a combination I learned.':
        known?'I remember getting something out of eating '+item+'. I can see a source nearby.':
          'I can see '+item+'. I want to find out what I could do with it.',item)
      const name=('Collect '+item).slice(0,32)
      if(practiced && !tools.some(t=>t.name===name) && count(trial('eat',item))>1)
        option(.1+care+curiosity-2*alarm,{action:'invent',name,steps:[{action:'gather',item},{action:'eat',item}]},
          'I want to save two things I’ve tried together as a routine.')
    }
    // A remembered place is a hypothesis. If a once-seen source is closer
    // than other things in view but absent, it may be gone. Reconsider after
    // each trip, and avoid cycling through the same disappointing journeys.
    const open=view.terrain?.openXY||[]
    const horizon=Math.max(20,...open.map(([x,y])=>Math.hypot(x-xy[0],y-xy[1])),...resources.map(distance))
    const seen=new Set(resources.map(n=>String(n.id)))
    for(const r of recent)if(r.action==='move' || (r.action==='gather' && !r.ok))seen.add(String(r.target))
    for(const p of learning.places||[]){
      const target=String(p.id)
      if(seen.has(target) || distance(p)<horizon)continue
      const interest=full || ['storage','cottage','landmark'].includes(p.type)?0:harvest.score(p)
      const value=interest>0?interest:desired.includes(p.type)?alarm*(provision?.5:4.7):
        needed.has(p.type)?(1-alarm)*(1+care+curiosity):-1
      if(value<0)continue
      const age=Math.max(0,view.seconds-p.seen)||0
      option(.35+value+care-effort(p)-Math.log1p(age/100),
        {action:'move',target},'I remember seeing '+p.type+' here. I wonder if I can find it again.')
    }
    for(const {x,y} of view.terrain?.paths||[]){
      const unfamiliar=!(learning.places||[]).some(p=>Math.hypot(p.x-x,p.y-y)<100)
      const interest=(unfamiliar?1.2:.3)+curiosity+outgoing+(resources.length?0:1.2)
      option(interest-alarm,{action:'move',x,y},'I can follow this path and see where it leads.')
    }
    for(const [x,y] of open){
      const flight=threat?clamp((distance(threat)-Math.hypot(x-threat.x,y-threat.y))/100,-2,2):0
      option(.6+curiosity+outgoing*.7+(!resources.length && !provision?1.6:0)-flight,
        {action:'move',x,y},'I wonder what I’ll see from a different spot.')
    }
    for(const h of view.cottages||[]){
      if(!h.complete)option(.5+care-alarm,{action:'work',target:String(h.id)},'I’d like to see what a little work here changes.')
      else{
        const weight=.25+worry+Math.max(0,1-H/100)-distance(h)*.004
        option(weight,{action:'rest',target:String(h.id)},'I want to know how I feel after resting by this cottage.')
        const survey=observations.find(o=>o.kind==='cottage' && o.id===h.id)
        if(!view.home && survey?.residentSlotsFree>0)
          option(weight+curiosity,{action:'rest',target:String(h.id),want:'home'},'I wonder what it would be like to live here.')
      }
    }
    for(const b of threats){
      const focus=b.pursuingMe?3.5:-.6
      const target=String(b.id)
      option(focus+1.6*worry+alarm+losses*.2,{action:'flee',target},'I want some distance from the '+b.type+'.')
      option(focus+outgoing-alarm-worry,{action:'fight',target},'I could take my chances against the '+b.type+'.')
      option(focus+care*.8,{action:'guard'},'I want to see if I can protect myself here.')
    }
  }
  const observed=id=>observations.find(o=>String(o.id)===String(id))
  // A new kind of object should still be interesting in a crowded scene.
  for(const [kind,group] of [['cottage',view.cottages],['storage',view.storage],['landmark',view.landmarks],
    ['threat',threats],['resource',resources],['peer',peers]]){
    if(!group?.length)continue
    const newKind=!observations.some(o=>o.kind===kind)
    const novelty=(newKind?.8+curiosity:0)-Math.log(group.length)*.5
    for(const p of group){
      if(observed(p.id))continue
      option(.2+curiosity*1.6+novelty-alarm,{action:'observe',target:String(p.id)},
        'I want a closer look at '+(p.name||p.type||p.id)+'.')
    }
  }
  // A qualifying unit can be worth storing even when it is the only one.
  // A remembered chest is a possible destination, never a promise of room.
  if(harvest.deposits.size && E>0){
    const chests=new Map()
    for(const chest of [...(view.storage||[]),...(view.stored||[]),
      ...(learning.places||[]).filter(p=>p.type==='storage')])chests.set(chest.id,chest)
    for(const chest of chests.values())for(const [item,weight] of harvest.deposits){
      option(.1+care+.28*load-alarm+weight-effort(chest),{action:'store',item,target:String(chest.id)},
        'I want to see if I can keep some '+item+' here for later.')
    }
  }
  for(const chest of view.storage||[]){
    const info=observed(chest.id)
    if(!info)continue
    const target=String(chest.id)
    if(!full)for(const item of names({...info.mine,...info.public})){
      option(.55+care+3*alarm*useful(item)-distance(chest)*.004,{action:'withdraw',item,target},
        'I saw '+item+' in storage. I’d like to take one.')
    }
    const item=pick(items.filter(k=>bag[k]>1 && !harvest.deposits.has(k)))
    if(item)option(.1+care+.28*load-alarm,{action:'store',item,target},'I want to see if I can keep some '+item+' here for later.')
  }
  if(site && Object.entries(site.materials).every(([k,n])=>bag[k]>=n)){
    const [x,y]=pick(site.plots)
    option(2+care+curiosity-alarm+(workshop?1:0),{action:'build',x,y},'I have the supplies and saw a clear spot. I want to try building.')
  }

  const experience=recent.find(t=>t.ok && (t.item || t.gained) && !['say','publish'].includes(t.action))
  const fact=report(experience)
  const social=outgoing+kindness*.55-.8*worry-alarm
  for(const p of peers){
    const target=String(p.id),trust=opinion(p.id)*(1+kindness+worry)
    const weight=social+trust
    const text=E<=0?'I’ve run out of energy. Can anyone help?':fact || 'What have you noticed here?'
    option(weight+(E<=0?2:0),{action:'say',text,target},'I want to hear what '+p.name+' thinks.')
    const needsHelp=p.dying || p.collapsed
    const item=pick(items.filter(k=>bag[k]>1 || needsHelp && benefit(k) || items.length>1 && !benefit(k)))
    if(item){
      option(weight+(needsHelp?2*kindness:0),{action:'give',target,item},'I could spare some '+item+' for '+p.name+'.')
      // A witnessed harvest or a voluntary offer is evidence of possible
      // supply. A private pack is never a source of candidate terms.
      const request=k=>k && k!==item && !bag[k]
      const incoming=view.offers?.find(o=>o.from===p.id)
      const clue=view.witnessed?.find(r=>r.who===p.id && r.item)
      const gathered=clue?.action==='gather' && view.seconds-clue.time<=30 && request(clue.item)
      const alternative=pick([...needed,...desired,...resources.map(r=>r.type)].filter(request))
      const counter=incoming && !bag[incoming.want] && request(incoming.item)
      const want=counter?incoming.item:gathered?clue.item:alternative
      if(want && !view.outgoingOffers?.some(o=>o.to===p.id))option(weight+.45+useful(want)+(projects.has(want)?curiosityWeight:0),
        {action:'offer',item,want,target},counter?'I could offer '+item+' in return instead.':
          gathered?'I saw '+p.name+' gather '+want+'. They might still have some.':
          'I wonder whether '+p.name+' would trade for '+item+'.')
    }
    const r=pick(recipes)
    if(r)option(weight+.4,{action:'share',item:r.item,target},'I can tell '+p.name+' about '+r.item+'.')
    else if(resources.length)option(weight,{action:'share',item:String(pick(resources).id),target},
      'I could tell '+p.name+' what I saw nearby.')
    if(tools.length)option(weight,{action:'teach',name:pick(tools).name,target},
      'I wonder what '+p.name+' would do with one of my routines.')
  }
  for(const o of view.offers||[]){
    const advantage=useful(o.item)-useful(o.want)+(needed.has(o.item)?.5:0)
    const canPay=o.want.startsWith('recipe:')?recipes.some(r=>r.item===o.want.slice(7)):bag[o.want]
    const knows=o.item.startsWith('recipe:') && recipes.some(r=>r.item===o.item.slice(7))
    const take=canPay && !knows && advantage*(1+alarm)+opinion(o.from)*(kindness+.5)+draw()-.5>0
    option(2+outgoing,{action:take?'accept':'decline',target:String(o.from)},
      take?'I think this exchange is worth trying.':!canPay?'I don’t have '+o.want+' to trade.':
        'I don’t want to part with '+o.want+' on these terms.')
  }
  const shelf=view.library||{}
  const volumes=[...(shelf.books?.latest||[]),...(shelf.books?.observer||[])]
  if(shelf.reading?.nextPage!=null){
    const {id,nextPage,title}=shelf.reading
    option(.3+curiosity-alarm,{action:'read',target:id,want:String(nextPage)},'I wonder what follows in “'+title+'”.')
  }
  const browse=[...(shelf.latest||[]),...volumes.filter(b=>!shelf.latest?.some(p=>p.id===b.id))]
  for(const entry of shelf.discussion?.unread||[])if(!browse.some(p=>p.id===entry.id))browse.push(entry)
  for(const post of browse){
    if(post.author===view.id || post.id===view.library.reading?.id ||
      recent.some(t=>t.action==='read' && t.target===post.id))continue
    option(.15+curiosity+(post.recipe && !recipes.some(r=>r.item===post.recipe)?.9:0)-alarm,
      {action:'read',target:post.id},post.title?'I want to read “'+post.title+'”.':'I want to see what '+post.name+' wrote.')
  }
  if(fact && !recent.some(t=>t.action==='publish')){
    // A public claim can suggest a topic, never a measurement. Replies
    // contain only our own report and any formula we have actually learned.
    const {reading,oldest,discussion}=view.library||{}
    const bookThread=reading?.title || discussion
    const terms=reading && reading.author!==view.id && (!oldest || Number(reading.id.slice(1))>=Number(oldest.slice(1))) &&
      [reading.title,reading.text,bookThread?reading.recipe:'',discussion?.title].join(' ').toLowerCase().split(/[^\p{L}\p{N}-]+/u)
    const reply=terms && (bookThread?recent:[experience]).find(t=>t.ok && t.item && !['say','publish'].includes(t.action) &&
      terms.includes(t.item.toLowerCase()))
    const related=!reply && experience.item && recent.filter(t=>t.item===experience.item &&
      t.ok && !['say','publish'].includes(t.action))
    const topic=related?.length>1
    const subject=reply?.item||experience.item
    const r=pick(reply || topic?recipes.filter(r=>r.item===subject || r.ingredients?.includes(subject)):recipes)
    const draft=topic && fieldAdvice(related,r)
    const advice=draft && !volumes.some(v=>v.author===view.id && v.title===draft.name)
    const account=advice?draft:{text:reply?report(reply):fact}
    option(social+.35,{action:'publish',...account,...(reply?{target:reading.id}:{}),...(r?{item:r.item}:{})},
      reply?'I can compare my own result with what I read.':advice?'What I learned about '+experience.item+' might help someone else.':'I want to leave a record of what I tried.')
  }
  // A copied routine can name an old source, or a kind of resource. Checking
  // the current view prevents a successful 'use' acknowledgement from masking
  // repeated failures of the actual steps.
  for(const tool of tools){
    if(!tool.steps?.length || tool.steps.some(step=>step.action==='gather' &&
      (E<=0 || !resources.some(p=>step.target?String(p.id)===String(step.target):p.type===step.item))))continue
    const first=tool.steps[0]
    if(full && ['gather','withdraw'].includes(first.action))continue
    if(first.action==='eat' && !bag[first.item])continue
    if(latest.some(r=>r.action===first.action && !r.ok))continue
    const meal=tool.steps.find(s=>s.action==='eat')
    option(.7+care+(meal?alarm*useful(meal.item)*2:0)-harvest.toolRisk(tool.steps),{action:'use',name:tool.name},
      'I want to try my saved routine again.')
  }

  civicChoices(view,records,opinion,book,option,draw,{kindness,care,alarm})
  if(!recent.some(t=>t.action==='observe' && t.target==='here')){
    option(.25+curiosity-alarm,{action:'observe',target:'here'},'I’m curious about my surroundings.')
  }
  option(.4+care*.4+(1-H/100)-alarm,{action:'rest'},'I want to see how resting affects me.')

  // Sample among competing experiments. Normalizing within each action
  // family avoids a crowd of peers drowning out every non-social option.
  let best=-Infinity,choice
  const temperature=(.58+.42*curiosity)*(1-.46*alarm)
  for(const c of candidates){
    const noise=-Math.log(-Math.log(draw()))
    const score=c.score+temperature*(noise-.8*Math.log(sizes.get(c.action)))
    if(alternatives)noteNightOption(alternatives,c.command,score)
    if(score>best){best=score;choice=c}
  }
  if(!choice)return {action:'rest',reflection:'I need a moment to think.'}
  return {...choice.command,reflection:choice.thought.slice(0,200)}
}

// A sanction is an observed outcome. Its weight saturates, leaving room
// to prefer a risky but valuable action, or to value the law anyway.
function costOf(book,id,positive=false){
  if(!id)return 0
  const entries=(positive?book.myRewards:book.myPenalties)||[]
  let total=0
  for(const p of entries)if(p.rules.includes(id)){
    const d=p.deltas
    const units=d?Object.values(d.items||{}).reduce((sum,n)=>sum+Math.abs(n),0):0
    const amount=d?Math.abs(d.health||0)+Math.abs(d.energy||0)/2+
      (Math.abs(d.pleasure||0)+Math.abs(d.suffering||0))/4+units*6:p.loss||0
    total+=amount/p.rules.length
  }
  return 3*total/(total+24)
}

function civicChoices(view,records,opinion,book,option,draw,{kindness,care,alarm}){
  const open=(book.pending||[]).find(p=>p.myVote==='open')
  if(open){
    const holder=open.nomination?.holder
    const nominee=.5*opinion(holder)
    const liking=opinion(open.author)+(open.repeal?-nominee:nominee)
    // Match the public subject, never words in a proposal or its argument.
    // Include the measured value of what I collected as well as the trip.
    const gather=open.criteria?.gather
    const action=gather?'gather':open.action,item=gather?.item||open.item
    const trials=records.filter(t=>t.action===action && (!item || triedItem(t)===item))
    const n=trials.reduce((sum,t)=>sum+count(t),0)
    const effect=t=>{
      const source=t.action==='gather' && records.find(e=>e.action==='eat' && !e.want && e.item===triedItem(t))
      return energy(t)+2*health(t)+(source?Math.max(0,energy(source))*success(t):0)
    }
    const value=n?clamp(trials.reduce((sum,t)=>sum+count(t)*effect(t),0)/n/20,-1,1):0
    const encouraged=open.required || gather && open.criteria.obey==='gather'
    const personal=holder===view.id?.75:holder!=null?0:encouraged?value:-value
    const {gain,cost}=incentive(view,open)
    const keep=(open.repeal?-1:1)*(personal+.2*(gain-cost))
    const burden=costOf(book,open.repeal)
    const benefit=costOf(book,open.repeal,true)
    const support=keep+(burden-benefit)*.5+liking*(kindness+.3)+(care-.5)*.4+(draw()-.5)*.55
    const yes=support>=0
    const context=benefit>burden?'I received a reward under '+open.repeal+'. ':
      burden?'I was penalized under '+open.repeal+'. ':n?'On '+n+' '+action+' attempts my energy changed by '+
      signed(trials.reduce((sum,t)=>sum+count(t)*energy(t),0)/n)+' on average. ':
      'I have '+view.energy+' energy and '+view.health+' health. '
    const reason=open.repeal && nominee>.2 && !yes?'I trust the holder of this office.':
      open.repeal && nominee<-.2 && yes?'Past dealings make me wary of the holder of this office.':
      liking>.2 && yes?'I trust the people behind this proposal.':
      liking<-.2 && !yes?'Past dealings make me wary of supporting this.':
      yes?'I think this gives me a better chance here.':'I don’t want to take this risk.'
    const text=context+reason
    option(2.8+care-2*alarm,{action:'vote',target:open.id,want:yes?'yes':'no',text},text)
    return
  }
  if((book.pending||[]).some(p=>p.author===view.id))return
  const item=records.find(t=>t.action==='eat' && success(t) && energy(t)>0 &&
    records.some(g=>g.action==='gather' && triedItem(g)===t.item))
  if(item && !book.titles?.some(t=>t.holder===view.id)){
    const text='I’ve gained energy from '+item.item+'. I would value a regular supply.'
    option(-1.7+care-alarm,{action:'nominate',target:String(view.id),name:'Keeper of '+item.item,item:item.item,text},text)
  }
  const procedures=view.observations?.find(o=>o.kind==='council')?.procedures
  if(!procedures && records.length>2)
    option(-.5+care-alarm,{action:'observe',target:'council'},'I’d like to know how rules are made here.')
  if(procedures){
    const allows=(method,action)=>procedures[method]?.split(/\W+/).includes(action) &&
      !book.active?.some(l=>l.action===action) && !book.pending?.some(p=>p.action===action)
    const costly=records.find(r=>count(r)>=2 && health(r)<-1 && allows('propose',r.action))
    if(costly){
      const text='My health fell by '+signed(-health(costly)).slice(1)+' on average during my '+costly.action+
        ' attempts. I want to try a limit.'
      option(.25+care-alarm,{action:'propose',target:costly.action,text},text)
    }
    const valued=records.find(r=>count(r)>=2 && success(r) && r.pleasure>0 && allows('require',r.action))
    if(valued){
      const text='I felt better after '+valued.action+'. I’d like to see what regular participation would change.'
      option(.15+kindness-alarm,{action:'require',target:valued.action,text},text)
    }
  }
  const costly=book.active?.filter(l=>!l.divine && costOf(book,l.id)>0 && !book.pending?.some(p=>p.repeal===l.id))
    .sort((a,b)=>costOf(book,b.id)-costOf(book,a.id))[0]
  if(costly){
    const text='I was penalized under '+costly.id+'. I want to try living without this rule.'
    option(-.5+costOf(book,costly.id)+alarm,{action:'repeal',target:costly.id,text},text)
  }
  const law=book.active?.find(l=>!l.divine && l!==costly && records.some(t=>t.action===l.action && energy(t)>0))
  if(law && !law.required){
    const text='I remember gaining energy from '+law.action+'. I want the freedom to try it again.'
    option(.2+alarm,{action:'repeal',target:law.id,text},text)
  }
}
