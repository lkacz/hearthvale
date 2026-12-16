import {FOOD, MEALS, RECIPES, foodEnergy, nutritionEnergy} from './exchange.js'
import {prohibited,healthRisk} from './constitution.js'
import {priorities,exposed} from './personality.js'
import {tripCost} from './foresight.js'
import {mealFactor} from './titles.js'
import {storedMeal} from './storage.js'
import {visible} from './visibility.js'
import {parameter} from './parameters.js'

// Fear is situational. Personality changes the safety margin, never the
// priority of staying alive. Neither the journal nor the UI drives decisions.
export function survivalState(w,a) {
  const threat=w.beasts.find(b=>b.health>0 && b.targetId===a.id && (!w.discovery || visible(w,a,b)))
  const {conscientiousness:c,neuroticism:n,extraversion:e}=a.traits
  const recalling=a.psyche?.recall?.until>w.time
  const reserve=30+Math.round(.105*c+.055*n-.015*e)+(recalling?3:0)
    +(a.lastDeath?.cause==='exhaustion'?6:0)
  const low=a.energy<=reserve || (a.health<65 && a.energy<=40)
  const familiar=threat && a.lastDeath?.cause===threat.type
  const vulnerable=a.health<(familiar?70:55)+Math.round((n-50)*.1-(e-50)*.05)
  const critical=a.energy<=10 || a.health<=22 || !!(threat && (low || vulnerable))
  const fear=critical?'Terrified':threat || low || vulnerable || a.shockUntil>w.time?'Afraid':
    recalling || a.energy<reserve+12 || a.health<80?'Uneasy':'Calm'
  return {fear,threat,low,vulnerable,critical,reserve}
}

export const hasFood=a=>Object.keys(a.inventory).some(k=>a.inventory[k]>0 && Object.hasOwn(FOOD,k))

function eatBest(w,a,night,inside) {
  let best,gain=-Infinity
  for(const item of Object.keys(a.inventory)){
    if(!a.inventory[item] || !Object.hasOwn(FOOD,item))continue
    const cook=item!=='water' && a.inventory.wood>0
    const eat={action:'eat',item}
    const penalty=prohibited(w,a,eat,night,inside)
    if(penalty && a.health<=healthRisk(w,a,eat,night,inside))continue
    // Prefer permitted food. A costly meal can still beat starvation.
    const raw=foodEnergy(w,item)*(item==='wheat' && a.inventory.stone?2:1)+(cook?nutritionEnergy(w,10):0)
    const energy=raw*mealFactor(w,a,item)-(penalty?100:0)
    if(energy<=gain)continue
    gain=energy
    best=cook?{action:'eat',item,want:'wood'}:{action:'eat',item}
  }
  return best
}

function findFood(w,a,night,api) {
  const choices=[]
  const caution=priorities(w,a).caution/100
  for(const n of w.nodes){
    if(!n.amount || !Object.hasOwn(FOOD,n.type))continue
    const d=api.distance(a,n)
    if(d<=1200)choices.push({n,d})
  }
  choices.sort((p,q)=>p.d-q.d)
  let best,score=-Infinity
  for(const {n,d} of choices.slice(0,6)){
    const path=d<=9?[]:api.route(w,a,n)
    if(!path)continue
    const {seconds,cost}=tripCost(w,a,path,night,api)
    if(n.dropped && n.until<=w.time+seconds)continue
    const inside=api.sheltered(w,n)
    const gather={action:'gather',target:n.id},eat={action:'eat',item:n.type}
    const gatherPenalty=prohibited(w,a,gather,night,inside,n)
    const mealPenalty=prohibited(w,a,eat,night,inside)
    const penalties=Number(gatherPenalty)+Number(mealPenalty)
    if(penalties && a.health<=healthRisk(w,a,gather,night,inside,n)+healthRisk(w,a,eat,night,inside))continue
    const unsafe=exposed(w,n)
    const race=w.agents.filter(b=>b!==a && b.pending?.command.target===n.id && api.distance(b,n)<d).length
    const gain=foodEnergy(w,n.type)*(n.type==='wheat' && a.inventory.stone?2:1)*(inside?1+parameter(w,'shelterMeal')/100:1)*mealFactor(w,a,n.type)
    // At zero energy movement stops. A bigger meal beyond walking range
    // cannot compensate for missing one we can still reach.
    const shortfall=Math.max(0,cost-a.energy)
    const value=gain-cost-penalties*38-(shortfall>0?150+5*shortfall:0)-seconds*(a.energy<10?5:.7)-
      (unsafe?(a.health<55?54:15)+caution*32:0)-(race>=n.amount?45:0)+(a.learned[n.id]||0)*3
    if(value>score){best=n;score=value}
  }
  return best
}

// Allow roughly one more escape's worth of energy for a healthy villager
// to reach supplies. At low health, wildlife is the more immediate danger.
const starvationFirst=(a,state)=>a.energy<=18 || (a.energy<=30 && !state.vulnerable)

// Return an ordinary game command only when survival outranks free activity.
// This policy is exclusive to local villagers. All costs, collisions, stock,
// cooldowns and exchanges are still enforced by the shared action interpreter.
export function survivalAction(w,a,state,night,api) {
  const {threat,low,vulnerable,critical}=state
  if(!low && !threat && !vulnerable)return
  const inside=api.sheltered(w,a)
  const meal=low && eatBest(w,a,night,inside)
  if(meal && a.energy<=10)return meal
  // Repeated escapes also cost energy. Once supplies run out, reaching a
  // meal can be the only way to survive, even when every route is exposed.
  const starving=starvationFirst(a,state)
  if(threat && !starving && (low || vulnerable)) {
    const refuge=api.refugeFor(w,a)
    if(refuge && api.distance(a,refuge)<95 && api.route(w,a,refuge))return {action:'rest',target:'shelter'}
    return {action:'flee',target:threat.id}
  }
  if(threat && !starving)return // Healthy villagers can choose among the wildlife responses.
  if(low) {
    if(meal) {
      // Only spend time cooking while there is enough energy to finish.
      if(!critical && a.energy>16){
        const recipe=a.recipes.find(k=>MEALS[k] && RECIPES[k].every(p=>a.inventory[p]>0) &&
          !prohibited(w,a,{action:'craft',item:k},night,inside) && !prohibited(w,a,{action:'eat',item:k},night,inside))
        if(recipe)return {action:'craft',item:recipe}
      }
      return meal
    }
    for(const o of w.offers){
      if(o.to===a.id && Object.hasOwn(FOOD,o.item) && api.distance(a,w.agents[o.from])<=85 &&
         api.swapPossible(a,w.agents[o.from],o.item,o.want) &&
         a.health>healthRisk(w,a,{action:'accept'},night,inside))return {action:'accept',target:String(o.from)}
    }
    if(api.load(a)>=api.capacity){
      const all=Object.keys(a.inventory)
      const legal=all.filter(item=>!prohibited(w,a,{action:'drop',item},night,inside))
      const bag=legal.length?legal:all.filter(item=>a.health>healthRisk(w,a,{action:'drop',item},night,inside))
      if(!bag.length)return {action:'rest'}
      const item=bag.find(k=>a.inventory[k]>1) || bag.find(k=>!['shield','axe','sword'].includes(k)) || bag[0]
      return {action:'drop',item}
    }
    const saved=storedMeal(w,a,night,api,(s,item)=>{
      const covered=api.sheltered(w,s)
      const withdraw={action:'withdraw',item},eat={action:'eat',item}
      const penalties=Number(prohibited(w,a,withdraw,night,covered))+Number(prohibited(w,a,eat,night,covered))
      if(penalties && healthRisk(w,a,withdraw,night,covered)+healthRisk(w,a,eat,night,covered)>=a.health)return -Infinity
      return foodEnergy(w,item)*mealFactor(w,a,item)-penalties*100
    })
    if(saved)return saved
    if(a.energy<=0)return {action:'rest'}
    const source=findFood(w,a,night,api)
    if(source)return {action:'gather',target:source.id}
    if(threat)return {action:'flee',target:threat.id}
    // With no reachable source, conserve energy while waiting for regrowth.
    return {action:'rest'}
  }
  if(vulnerable) {
    const refuge=api.refugeFor(w,a)
    if(refuge && !api.sheltered(w,a) && api.distance(a,refuge)<160 && a.energy>50 && api.route(w,a,refuge))
      return {action:'rest',target:'shelter'}
    return {action:'rest'}
  }
}

// Reassess commitments when circumstances change. A trip toward a meal or
// away from danger must be allowed to make progress while the risk persists.
export function interruption(w,a,state) {
  const trip=a.pending?.command
  const resting=a.action==='Resting'
  const queued=a.queue.length && a.until<=w.time
  if(!a.moving && !resting && !queued)return
  if(w.discovery){
    // Attention may revoke a commitment. No hidden food lookup or automatic
    // replacement action. Social and other low-urgency cues wait for a step.
    const cue=a.learning.cue
    if(a.action.startsWith('Fleeing') && a.energy>0)return
    if(cue && ['threat','crisis','shock'].includes(cue.kind))return cue.reason
    if(a.energy<=0 && a.moving)return 'I have no energy left to move'
    if(!a.beganInCrisis && state.critical)return 'my condition became critical'
    return
  }
  if(!state.low && !state.threat || a.action.startsWith('Fleeing'))return
  if(trip?.action==='rest' && state.threat && a.energy>18)return
  const foodTrip=(trip?.action==='gather' && w.nodes.some(n=>n.id===trip.target && n.amount && FOOD[n.type])) ||
    (trip?.action==='withdraw' && FOOD[trip.item])
  if(a.controlled) {
    // When new danger interrupts a plan, return control to the model once.
    if(!state.critical || a.beganInCrisis || (a.energy>10 && !state.vulnerable))return
  }
  if(foodTrip && starvationFirst(a,state) && !hasFood(a))return
  if(state.threat && (state.low || state.vulnerable))return 'a '+state.threat.type+' is after me'
  if(!state.low)return
  if(foodTrip && !(a.energy<12 && hasFood(a)))return
  if(resting && !hasFood(a))return
  if(queued && !a.moving && a.queue[0].action==='eat' && a.inventory[a.queue[0].item])return
  return 'my energy is down to '+Math.ceil(a.energy)
}
