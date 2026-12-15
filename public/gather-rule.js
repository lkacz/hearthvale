import {supplies} from './titles.js'
import {CAPACITY,packSize} from './experience.js'
import {MINERALS,FOOD} from './exchange.js'
import {harvestTools} from './materials.js'

// Only these resources grow in the world. Manufactured goods can turn up
// as loose items, but a daily harvest must come from a natural source.
export const gatherResources=[...supplies,'crystal','fiber',...MINERALS]
export const maxGatherCount=999

export function gatherCriteria(input,obey,breach){
  if(!input || typeof input!=='object' || Object.getPrototypeOf(input)!==Object.prototype ||
    (obey!=='gather' && breach!=='gather'))return null
  const {item,period,count,store,required}=input
  if(!['each','day'].includes(period) ||
     Object.keys(input).some(k=>!['item','period','count','store','required'].includes(k)) ||
     ('item' in input && !gatherResources.includes(item)))return null
  const result={period,...(item?{item}:{})}
  if(period==='each')return 'count' in input || 'store' in input || 'required' in input?null:result
  if(!Number.isInteger(count) || count<1 || count>maxGatherCount)return null
  if(['store','required'].some(k=>k in input && (obey!=='gather' || typeof input[k]!=='boolean')))return null
  if(store && breach==='store')return null
  return {...result,count,...(store?{store}:{}),...(required?{required}:{})}
}

export function gatherText({item,period,count,store}){
  const what=item||'any resource'
  if(period==='each')return 'each collection of '+what
  return 'gather at least '+count+(count===1?' unit':' units')+' of '+what+' per day'+
    (store?' and store '+(count===1?'it':'them')+' in a chest':'')
}

export const dailyGather=p=>p.rule.criteria?.gather?.period==='day'
const today=(p,a)=>p.daily?.[a.id]?.life===a.lives?p.daily[a.id]:undefined
const total=(g,row)=>(g.store?row?.stored:row?.gathered)||0
const tagged=(unit,row)=>!!row?.harvestKey && !!unit?.gatherFor?.includes(row.harvestKey)

export function gatherProgress(p,a){
  const g=p.rule.criteria.gather,row=today(p,a),carrying={}
  if(g.store && row?.harvestKey){
    for(const unit of a.belongings||[])if(tagged(unit,row))carrying[unit.item]=(carrying[unit.item]||0)+1
  }
  return {gathered:row?.gathered||0,stored:row?.stored||0,carrying,complete:total(g,row)>=g.count}
}

// Use the source that was actually reached, even if a command specified
// an inconsistent item. Predictions never advance the daily counters.
export function gatherMatches(g,node,item){
  return (!g?.item || g.item===(node?.type??item)) && (g?.period!=='day' || !node?.dropped)
}

export function risksGatherBreach(p,a,node,item){
  const g=p.rule.criteria.gather
  if(!gatherMatches(g,node,item))return false
  if(!dailyGather(p))return true
  const n=today(p,a)?.gathered||0
  return n<g.count && n+gatherUnits(a,node)>=g.count
}

export function gatherUnits(a,node){
  if(!node || node.dropped || node.amount<2 || packSize(a)>CAPACITY-2)return 1
  const bag=a.inventory
  let units=1
  if(node.type==='wood')units+=bag.crane?2:bag.axe?1:0
  else if(['stone','crystal',...MINERALS].includes(node.type))
    units+=bag.crane || bag.hoist?2:bag.drill?1:0
  else if(node.type!=='water' && Object.hasOwn(FOOD,node.type)){
    if(node.zone)units++
    if(bag.basket || bag.wagon || bag.caravan)units++
  }
  const tool=harvestTools[node.type]
  if(tool && bag[tool])units=Math.max(units,3+Number(!!node.zone && node.type!=='water' && Object.hasOwn(FOOD,node.type)))
  return Math.min(units,node.amount,CAPACITY-packSize(a))
}

export function advancesGather(p,a,command,node){
  const g=p.rule.criteria.gather,row=today(p,a)
  if(dailyGather(p) && total(g,row)>=g.count)return false
  if(command.action==='store')return g?.store && tagged(a.belongings?.findLast(u=>u.item===command.item),row)
  return command.action==='gather' && gatherMatches(g,node,command.item)
}

// The receipt comes from a successful simulation transaction, never from
// an agent command. Mark the actual units in the pack, so trading, losing,
// consuming or redepositing a previously stored unit cannot earn credit.
export function recordGather(w,p,a,c,node,receipt){
  const g=p.rule.criteria.gather
  let row=today(p,a)
  if(c.action==='gather'){
    if(!gatherMatches(g,node,c.item))return false
    if(!dailyGather(p))return true
    if(total(g,row)>=g.count)return false
    if(!row){
      p.daily??={}
      row=p.daily[a.id]={life:a.lives}
    }
    row.gathered=(row.gathered||0)+receipt.units
    if(g.store){
      row.harvestKey??=(p.revision||p.id)+'@'+w.time
      for(const unit of a.belongings.slice(-receipt.units))(unit.gatherFor??=[]).push(row.harvestKey)
    }
  }else if(c.action==='store' && g?.store && tagged(receipt,row) && total(g,row)<g.count){
    row.stored=(row.stored||0)+1
  }else return false
  return total(g,row)>=g.count
}

// A required target is assessed even at zero collections. An inactive
// identity, a previous life or a still-held settlement cannot owe a miss.
export function missesGather(p,a){
  const g=p.rule.criteria?.gather
  return !!(g?.required && a.alive && !a.standby && !p.heldEffects?.[a.id] &&
    total(g,today(p,a))<g.count)
}
