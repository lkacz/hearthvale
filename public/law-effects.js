import {CAPACITY,feelings,fitsPack,possessions,put,take,rememberLawMood} from './experience.js'
import {supplies} from './titles.js'

// Only basic goods can be granted. A reward never reveals a recipe.
export const rewardItems=Object.freeze([...supplies])
const labels={health:'HP',energy:'energy',pleasure:'pleasure',suffering:'suffering'}
const plain=value=>value!=null && typeof value==='object' && Object.getPrototypeOf(value)===Object.prototype
const within=(n,max)=>Number.isInteger(n) && n>=1 && n<=max

function validAmount(key,value,positive){
  if(Object.hasOwn(labels,key))return within(value,100)
  if(positive)return key==='item' && rewardItems.includes(value)
  return key==='items' && (value==='all' || within(value,CAPACITY))
}

function normalizeEffect(value,positive,required){
  if(!plain(value) || !Object.hasOwn(value,'timing'))return null
  const {timing}=value
  if(timing!=='daily' && !(timing==='each' && (!positive || required===true)))return null
  const effect={timing}
  for(const [key,n] of Object.entries(value)){
    if(key==='timing')continue
    if(!validAmount(key,n,positive))return null
    effect[key]=n
  }
  return effect
}

// Legacy laws carry no explicit terms. A side with only its timing is an
// intentional choice and must never acquire a default.
export function normalizeConsequences(input,required=false){
  if(input===undefined)return {penalty:{timing:'each',health:10},reward:{timing:'daily'}}
  if(!plain(input) || !Object.hasOwn(input,'penalty') || !Object.hasOwn(input,'reward') ||
    Object.keys(input).length!==2)return null
  const penalty=normalizeEffect(input.penalty,false,required)
  const reward=normalizeEffect(input.reward,true,required)
  return penalty && reward?{penalty,reward}:null
}

export const hasEffect=effect=>!!(effect && (effect.health || effect.energy || effect.pleasure ||
  effect.suffering || effect.items || effect.item))

const direction=(key,positive)=>(positive?1:-1)*(key==='suffering'?-1:1)
const signed=n=>(n<0?'−':'+')+(Math.abs(n)<.01?'<0.01':Number(Math.abs(n).toFixed(2)))
const precision=n=>Number(n.toFixed(9))
export function effectText(effect,positive=false){
  if(!hasEffect(effect))return 'None'
  const parts=[]
  for(const [key,label] of Object.entries(labels)){
    if(effect[key])parts.push(signed(direction(key,positive)*effect[key])+' '+label)
  }
  if(positive && effect.item)parts.push('+1 '+effect.item)
  if(!positive && effect.items)parts.push(effect.items==='all'?'Lose all carried items':
    '−'+effect.items+' carried item'+(effect.items===1?'':'s'))
  return parts.join(', ')
}

function confiscate(w,a,count){
  // Match the visible pack order. No random draws, theft attribution,
  // dropped loot or access to a villager's stored goods.
  const taken={}
  const pack=possessions(a)
  for(const {item} of pack.slice(count==='all'?0:-count).reverse()){
    take(a,item)
    taken[item]=(taken[item]||0)-1
  }
  if(w.offers?.length)w.offers=w.offers.filter(o=>o.from!==a.id ||
    !Object.hasOwn(taken,o.item) || a.inventory[o.item]>0)
  return taken
}

// The council controls eligibility, timing, event order and death. Return
// actual changes so an empty pack or capped meter never becomes a false loss.
export function applyEffect(w,a,effect,positive=false){
  const deltas={}
  if(!hasEffect(effect) || !a.alive || a.health<=0)return {loss:0,summary:'No change',deltas}
  for(const key of ['health','energy']){
    if(!effect[key])continue
    const before=a[key]
    a[key]=precision(Math.min(100,Math.max(0,before+direction(key,positive)*effect[key])))
    if(a[key]!==before)deltas[key]=precision(a[key]-before)
  }
  if((effect.pleasure || effect.suffering) && a.health>0){
    // Measure the direct mood change separately from injury or exhaustion.
    const before=feelings(w,a)
    rememberLawMood(w,a,direction('pleasure',positive)*(effect.pleasure||0),
      direction('suffering',positive)*(effect.suffering||0))
    const after=feelings(w,a)
    for(const key of ['pleasure','suffering']){
      if(after[key]!==before[key])deltas[key]=after[key]-before[key]
    }
  }
  const parts=[]
  for(const [key,n] of Object.entries(deltas))parts.push(signed(n)+' '+labels[key])
  if(positive && effect.item){
    if(fitsPack(a,effect.item)){
      put(a,effect.item,'reward',w.time)
      deltas.items={[effect.item]:1}
    }else parts.push('Pack full')
  }else if(!positive && effect.items){
    if(Object.keys(a.inventory).length)deltas.items=confiscate(w,a,effect.items)
    else parts.push('Pack empty')
  }
  for(const [item,n] of Object.entries(deltas.items||{}))parts.push(signed(n)+' '+item)
  return {loss:deltas.health<0?-deltas.health:0,summary:parts.join(', ')||'No change',deltas}
}
