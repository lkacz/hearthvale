import {parameter} from './parameters.js'
import {reactions} from './personality.js'
import {comfort} from './comfort.js'
import {homeOf} from './residence.js'
import {friendPleasure} from './bonds.js'
import {conflictView} from './conflict.js'
import {bestRig,transport,vehicle} from './transport.js'

export const CAPACITY=6
// One ride fits outside the six pack slots. The attached sled in old saves
// already lives outside inventory, so never discount a second vehicle.
export function packSize(a){
  const units=Object.values(a.inventory).reduce((sum,qty)=>sum+qty,0)
  return units && !(a.sledRemaining>0) && bestRig(a)?units-1:units
}

// Check the resulting load of a swap. Selling the only vehicle does not
// free a backpack slot. A lesson occupies neither kind of slot.
export function fitsPack(a,incoming,outgoing){
  if(!incoming || incoming.startsWith('recipe:'))return true
  if(outgoing && !outgoing.startsWith('recipe:')){
    const inventory={...a.inventory}
    inventory[outgoing]--
    inventory[incoming]=(inventory[incoming]||0)+1
    return packSize({inventory,sledRemaining:a.sledRemaining})<=CAPACITY
  }
  return packSize(a)<CAPACITY ||
    (Object.hasOwn(transport,incoming) && !vehicle(a))
}

// Inventory counts remain the source of truth for capacity and recipes.
// Keep an acquisition record per unit so two apples can have different origins.
// Older saves don't know how their current goods were acquired.
function packContents(a) {
  const result=[]
  for(const [item,count] of Object.entries(a.inventory)){
    const known=a.belongings?.filter(p=>p.item===item) || []
    for(let i=0;i<count;i++)result.push(known[i] || {item,source:'carried'})
  }
  return result
}

// Internal provenance for an unfulfilled chest delivery stays in the save.
// Public observations expose the goods and acquisition history only.
export function possessions(a){
  return packContents(a).map(unit=>{
    if(!unit.gatherFor)return unit
    const {gatherFor,...visible}=unit
    return visible
  })
}

export function packPossessions(a){
  const bag=possessions(a),ride=vehicle(a)
  if(ride && ride!=='sled'){
    const index=bag.findLastIndex(u=>u.item===ride)
    if(index>=0)bag.splice(index,1)
    if(a.sledRemaining>0)bag.push({item:'sled',source:'crafted'})
  }
  return bag
}

export function put(a,item,source,time,from) {
  const pack=packContents(a)
  const unit={item,source}
  if(time!=null)unit.time=time
  if(from!=null)unit.from=from
  pack.push(unit)
  a.belongings=pack
  a.inventory[item]=(a.inventory[item]??0)+1
}

// All uses of a stack take the newest matching unit, including theft.
export function take(a,item) {
  const pack=packContents(a)
  const index=pack.findLastIndex(p=>p.item===item)
  if(index<0)throw new Error('Missing possession')
  const [unit]=pack.splice(index,1)
  a.belongings=pack
  if(--a.inventory[item]===0){
    delete a.inventory[item]
    if(a.preferredVehicle===item)delete a.preferredVehicle
  }
  return unit
}

export const LOSS_SECONDS=90
const limit=(n,max=100)=>Math.max(0,Math.min(max,n))
const weight=(w,loss)=>limit(1-(w.time-loss.time)/LOSS_SECONDS,1)

export const LAW_MOOD_SECONDS=90
const remainingMood=(w,a,m)=>m.life===a.lives?limit(1-(w.time-m.time)/LAW_MOOD_SECONDS,1):0

// Keep each adjustment on its own clock. Applying another reward must
// never extend a previous penalty or carry it into the next life.
export function rememberLawMood(w,a,pleasure,suffering){
  const active=(a.lawMood||[]).filter(m=>remainingMood(w,a,m)>0)
  active.push({time:w.time,life:a.lives,pleasure,suffering})
  a.lawMood=active
}

// No hidden clock or random draws. Viewing a profile, loading a save and
// requesting a decision all evaluate exactly the same experience.
export function feelings(w,a,record) {
  const dying=!a.alive || a.health<=0 || a.energy<=0
  const reasons=[]
  const threshold=parameter(w,'painThreshold')
  if(dying)reasons.push(!a.alive || a.health<=0?'Death':parameter(w,'exhaustion')?'Dying of exhaustion':'Collapsed')
  else {
    reasons.push(a.health>=100?'Full health':'Injured')
    if(a.energy<threshold)reasons.push('Low energy')
  }
  const shocked=a.shockUntil>w.time
  if(shocked)reasons.push('Shock')
  const {neuroticism:n,agreeableness:g,conscientiousness:c}=a.traits
  const theftWeight=parameter(w,'theftPain')/100
  let lossPain=0,lossCount=0
  for(const loss of a.losses||[]){
    const remaining=weight(w,loss)
    if(!remaining)continue
    // Keep saved impacts intact. A preview only varies the trait contribution.
    lossPain+=remaining*(loss.impact+Math.round(.1*n)-Math.round(.1*(loss.neuroticismAtLoss??n)))
    if(theftWeight && ++lossCount<=2)reasons.push(w.agents[loss.thief].name+' stole my '+loss.item)
  }
  if(lossCount>2)reasons.push((lossCount-2)+' more recent thefts')
  if(dying){
    record?.('collapse',0,100)
    return {pleasure:0,suffering:100,reasons}
  }

  const current=reactions(w,a,!!record)
  let reward=0,distress=0
  for(const event of current){
    reward+=event.pleasure
    distress+=event.suffering
  }
  if(distress)reasons.push(current.find(r=>r.suffering).text)
  if(reward)reasons.push(current.find(r=>r.pleasure).text)
  // Physical comfort and social pain can coexist. Only dying reaches 100
  // suffering, even after several losses and a severe injury.
  const depleted=threshold?limit((threshold-a.energy)/threshold,1):0
  lossPain*=theftWeight
  const shockPain=shocked?(8+.1*n+.06*g)*(parameter(w,'shockPain')/100):0
  const strain=limit(lossPain+shockPain+limit(distress,40))
  const comfortLevel=a.health*(1-parameter(w,'energyComfortLoss')/100*depleted)
  const physical=comfortLevel*(1-strain/100)
  const room=Math.min(1,(100-physical)/30)
  const bonus=limit(reward,25)*room*(1-strain/160)
  const injuryPain=(100-a.health)*(.58+.0028*n)*(parameter(w,'injuryPain')/100)
  const energyPain=depleted*(17+.12*c+.06*n)*(parameter(w,'energyPain')/100)
  let pleasure=Math.floor(limit(physical+bonus)+1e-9)
  let suffering=Math.ceil(limit(injuryPain+energyPain+strain,99)-1e-9) || 0
  if(record){
    record('health',a.health,0)
    record('injuryPain',0,injuryPain)
    record('energyPain',comfortLevel-a.health,energyPain)
    record('theftPain',-comfortLevel*lossPain/100,lossPain)
    record('shockPain',-comfortLevel*shockPain/100,shockPain)
    for(const event of current){
      record(event.key,event.pleasure*room*(1-strain/160)-comfortLevel*event.suffering/100,event.suffering)
    }
  }
  const company=friendPleasure(w,a)
  if(company){
    pleasure=limit(pleasure+company)
    reasons.push('Friends nearby')
    record?.('company',company,0)
  }
  if(a.conflict?.recent?.length){
    const mood=conflictView(w,a)
    if(mood.pleasure || mood.suffering){
      pleasure=limit(pleasure+mood.pleasure)
      suffering=limit(suffering+mood.suffering,99)
      if(mood.suffering)reasons.push('Distress after witnessing violence')
      if(mood.pleasure)reasons.push('Satisfaction after witnessing violence')
      record?.('witness',mood.pleasure,mood.suffering)
    }
  }
  if(a.lawMood?.length){
    let joy=0,pain=0
    for(const effect of a.lawMood){
      const remaining=remainingMood(w,a,effect)
      if(!remaining)continue
      joy+=remaining*effect.pleasure
      pain+=remaining*effect.suffering
      record?.('lawReward',remaining*Math.max(0,effect.pleasure),remaining*Math.min(0,effect.suffering))
      record?.('lawPenalty',remaining*Math.min(0,effect.pleasure),remaining*Math.max(0,effect.suffering))
    }
    if(joy>0 || pain<0)reasons.push('Constitutional reward')
    if(joy<0 || pain>0)reasons.push('Constitutional penalty')
    pleasure=limit(pleasure+Math.round(joy))
    suffering=limit(suffering+Math.round(pain),99)
  }
  if(a.bookComfort || a.exploration?.strength){
    const {reading,exploring,relief}=comfort(w,a)
    if(reading)reasons.push('Reading a book · +'+reading+' pleasure')
    if(exploring || relief)reasons.push('Exploring beyond my previous reach · +'+exploring+' pleasure, −'+relief+' suffering')
    pleasure=limit(pleasure+reading+exploring)
    suffering=limit(suffering-relief,99)
    record?.('bookPleasure',reading,0)
    record?.('explorePleasure',exploring,-relief)
  }
  if(homeOf(w,a)){
    const home=parameter(w,'homePleasure')
    pleasure=limit(pleasure+home)
    if(home)reasons.push('Having a home · +'+home+' pleasure')
    record?.('homePleasure',home,0)
  }
  return {pleasure,suffering,reasons}
}

// Only the observer asks for this breakdown. Each row reflects the current
// decay and trait weights. Record caps and rounding as one balancing entry
// instead of attributing the overflow to whichever source came last.
export function feelingSources(w,a){
  const rows=new Map()
  function record(key,pleasure,suffering){
    if(!pleasure && !suffering)return
    const row=rows.get(key)||{key,pleasure:0,suffering:0}
    row.pleasure+=pleasure
    row.suffering+=suffering
    rows.set(key,row)
  }
  let {pleasure,suffering}=feelings(w,a,record)
  for(const row of rows.values()){
    pleasure-=row.pleasure
    suffering-=row.suffering
  }
  record('limits',Math.abs(pleasure)<1e-9?0:pleasure,Math.abs(suffering)<1e-9?0:suffering)
  return [...rows.values()]
}

export function expressionFor(w,a,mood=feelings(w,a)) {
  if(mood.suffering===100)return 'dying'
  if(a.shockUntil>w.time)return 'shocked'
  if(mood.suffering>=20)return 'sad'
  if(mood.pleasure===100)return 'happy'
  return ''
}

export function recentTheft(w,a) {
  const loss=a.losses?.[0]
  return loss && loss.life===a.lives && w.time-loss.time<6?loss:null
}

export function rememberLoss(w,owner,thief,unit,lastFood) {
  const {item,source}=unit
  const worked=source==='gathered' || source==='crafted'
  const impact=20+Math.round(.1*owner.traits.neuroticism)+(worked?14:0)+
    (owner.inventory[item]?0:8)+(lastFood?12:0)
  const loss={time:w.time,life:owner.lives,item,source,thief:thief.id,impact,neuroticismAtLoss:owner.traits.neuroticism}
  owner.losses=[loss,...(owner.losses||[])].slice(0,24)
  const why=worked?'I '+(source==='crafted'?'made':'gathered')+' it myself. ':
    source==='gift'?'It was a gift. ':''
  const pain=parameter(w,'theftPain')?'It hurts to lose it. ':''
  return (thief.name+' stole my '+item+'. '+why+pain+
    (lastFood?'I have nothing left to eat or drink.':'')).trimEnd()
}

// A loss can change willingness to interact without permanently ruling
// anyone out. The memory outlasts the immediate pain.
export function trust(w,a,b) {
  const times=a.ties[b.id]?.lost
  if(!times)return 1
  const loss=a.losses?.find(l=>l.thief===b.id)
  const recent=loss?weight(w,loss):0
  return (1-.7*recent)/(1+Math.min(times,6)*.3)
}
