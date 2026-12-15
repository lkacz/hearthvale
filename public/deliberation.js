// Short plans connect independent decisions. Nothing here enqueues executable
// steps. Each turn still checks present conditions and offers other choices.
import {FOOD,RECIPES,foodEnergy} from './exchange.js'
import {parameter} from './parameters.js'
import {priorities,exposed} from './personality.js'
import {prohibited} from './constitution.js'
import {tripCost,project} from './foresight.js'
import {activeStep,finish,remembered,setLocal} from './plans.js'
import {intention} from './journal.js'
import {mealFactor} from './titles.js'

const point=n=>'('+Math.round(n.x)+', '+Math.round(n.y)+')'
const name=s=>s.replace(/^recipe:(.+)$/,'$1 recipe')
const gather=n=>({action:'gather',target:n.id,kind:n.type,label:'Collect '+n.type+' at '+point(n)})
const eat=item=>({action:'eat',item,label:(item==='water'?'Drink ':'Eat ')+item})
const craft=item=>({action:'craft',item,label:'Make '+item})
const recipe=item=>item==='bread'?['wood','wheat']:item==='sled'?['wood','stone']:RECIPES[item]
const foodValue=(w,a,item)=>foodEnergy(w,item)*mealFactor(w,a,item)
const routeCost=(w,a,to,night,api)=>{
  const path=api.distance(a,to)<=9?[]:api.route(w,a,to)
  return path?tripCost(w,a,path,night,api):null
}
const travelLabel=cost=>cost<1?'I am already within reach.':'I expect to spend about '+Math.ceil(cost)+' energy getting there.'

export function anticipate(w,a,state,drive) {
  const wait=project(w,a)
  const planning=drive.planning/100
  return {planning,need:Math.min(1,Math.max(0,(state.reserve+6-wait.energy)/20))*(.5+planning)}
}

// Rank options before sampling. The same supplies can be worth a different
// trip after dusk, an earlier missed harvest, or a particularly good meal.
export function futureWeight(w,a,c,source,view,night,api) {
  const {planning,need}=view
  const {action,target,item}=c
  const meal=k=>Math.min(1,(remembered(a,'meal:'+k)?.score||0)/55)
  const g=a.planning?.goal
  if(g?.source==='Local' && ['give','drop','offer'].includes(action) &&
    (g.payment===item || g.item===item || recipe(g.item)?.includes(item)) && a.inventory[item]===1)
    return .25
  if(action==='eat'){
    // Keep a meal for later when it would restore very little now. The
    // survival override still chooses freely from all food in the pack.
    const usable=Math.min(1,(100-a.energy)/foodValue(w,a,item))
    const preserve=need===0 && item!=='water' && usable<.5 ? .25 : 1
    return (1+need*1.1)*(1+meal(item)*.6)*preserve
  }
  if(action==='craft' && FOOD[item])return 1+need+meal(item)*.5
  if(['offer','accept'].includes(action)){
    const past=remembered(a,'trade:'+target)
    return (1+(past?.score||0)*.62)*(1+(action==='offer' && FOOD[c.want]?need:0))
  }
  if(action==='rest' && target==='shelter')return 1+need
  if(action!=='gather' && action!=='move')return 1
  const n=action==='gather'?source||w.nodes.find(n=>n.id===target):
    target?w.agents[+target]:c
  if(!n || !Number.isFinite(n.x))return 1
  // A direct line is a cheap lower bound when ranking many destinations.
  // The committed goal is costed again on its actual route.
  const {cost}=tripCost(w,a,[n],night,api)
  const past=action==='gather'?remembered(a,'source:'+n.id):null
  const prior=past?.route
  const familiar=prior && api.distance(a,prior)<50
  const estimate=familiar?Math.max(cost,.4*cost+.6*prior.spent):cost
  const shortfall=estimate+8-a.energy
  const distanceRisk=shortfall>0 ? .06:1/(1+Math.max(0,estimate-12)*need*.05)
  if(action==='move')return distanceRisk/(1+need*.6)
  const supply=FOOD[n.type]?1+need*(1+meal(n.type)):1/(1+need*.45)
  return distanceRisk*supply*(1+(past?.score||0)*(.3+.32*planning))
}

// Consider at most three nearby sources. Reserve room for the second
// ingredient, and avoid planning a special trip through a known hazard.
function findSupply(w,a,item,night,api) {
  if(api.load(a)>=api.capacity)return
  const options=w.nodes.filter(n=>n.amount && n.type===item && api.distance(n,a)<=390)
    .sort((x,y)=>api.distance(x,a)-api.distance(y,a)).slice(0,3)
  let best,score=Infinity
  for(const node of options){
    if(exposed(w,node) || prohibited(w,a,{action:'gather'},night,api.sheltered(w,node),node))continue
    const trip=routeCost(w,a,node,night,api)
    if(!trip || trip.cost+18>=a.energy || (node.dropped && node.until<=w.time+trip.seconds))continue
    const rank=trip.cost-6*(remembered(a,'source:'+node.id)?.score||0)
    if(rank<score){score=rank;best={node,cost:trip.cost}}
  }
  return best
}

function harvestGoal(w,a,node,state,night,api) {
  const trip=routeCost(w,a,node,night,api)
  if(!trip)return
  let cost=trip.cost,item=node.type
  const tasks=[gather(node)]
  const after={...a,x:node.x,y:node.y,inventory:{...a.inventory,[item]:(a.inventory[item]||0)+1},
    energy:a.energy-cost,sledRemaining:Math.max(0,a.sledRemaining-trip.seconds*parameter(w,'speed'))}
  if(!state.low && !state.threat){
    // Compare known ways to use this harvest with simply keeping it.
    // Knowledge and the villager's own previous results determine value.
    const options=[]
    for(const product of [...a.recipes,'bread','sled']){
      const parts=recipe(product)
      if(!parts?.includes(item) || (!FOOD[product] && (a.inventory[product] || (product==='sled' && a.sledRemaining))))continue
      const other=parts.find(k=>k!==item)
      const second=after.inventory[other]?null:findSupply({...w,time:w.time+trip.seconds+1.8},after,other,night,api)
      if(!after.inventory[other] && !second)continue
      const inside=api.sheltered(w,second?.node||node)
      if(prohibited(w,a,craft(product),night,inside))continue
      const score=(foodValue(w,a,product)||25)+(remembered(a,'meal:'+product)?.score||0)*.3-(second?.cost||0)*1.5
      if(score>foodValue(w,a,item))options.push({product,second,score})
    }
    const best=options.sort((a,b)=>b.score-a.score)[0]
    if(best){
      if(best.second){tasks.push(gather(best.second.node));cost+=best.second.cost}
      item=best.product
      tasks.push(craft(item))
    }
  }
  const cooked=tasks.at(-1).action==='craft'
  const energy=foodEnergy(w,item)
  const consume=energy && (state.low || a.energy-cost<state.reserve+14)
  if(consume)tasks.push(eat(item))
  const text=consume?'Restore energy with '+item+'.':cooked?'Make '+item+' for later.':'Collect '+item+'.'
  const value=energy?' '+(cooked?'The finished '+item:'This harvest')+' can restore '+energy+' energy before bonuses.':''
  return {text,item,tasks,prediction:travelLabel(cost)+value}
}

// Attach an intention to a choice the villager actually made. A forecast
// is an estimate, never permission to acquire an item or speak for a peer.
export function undertake(w,a,c,state,night,api) {
  if(a.planning?.goal?.source==='Local' || !a.alive)return
  const {target,item,want,action}=c
  const deadline=w.time+38+Math.round(.75*priorities(w,a).planning)
  const peer=w.agents[Number(target)]
  const begin=goal=>{if(goal)setLocal(w,a,{deadline,...goal})}
  if(action==='gather'){
    const node=w.nodes.find(n=>n.id===target)
    if(node)begin(harvestGoal(w,a,node,state,night,api))
  }else if(action==='offer' && peer){
    begin({text:'Trade with '+peer.name+' for '+name(want)+'.',item:want,payment:item,peer:peer.id,deadline:w.time+36,
      prediction:'I will get '+name(want)+' only if '+peer.name+' agrees and we can meet.',
      tasks:[{action,target,item,label:'Offer '+name(item)+' for '+name(want)},
        {action:'exchange',label:'Complete the exchange with '+peer.name}]})
  }else if(action==='craft' && FOOD[item] && a.energy<state.reserve+20){
    begin({text:'Replenish energy with '+item+'.',item,tasks:[craft(item),eat(item)],
      prediction:'The meal can restore '+foodEnergy(w,item)+' energy before bonuses.'})
  }else if(action==='move' || (action==='rest' && target==='shelter')){
    const to=peer || (target==='shelter'?api.refugeFor(w,a):c)
    if(!Number.isFinite(to?.x))return
    const trip=routeCost(w,a,to,night,api)
    if(!trip)return
    const text=peer?'Meet '+peer.name+'.':action==='rest'?'Rest under shelter.':'Explore the area near '+point(to)+'.'
    const tasks=[{...c,label:'Reach '+point(to)}]
    if(peer)tasks.push({action:'say',target,text:'How are things, '+peer.name+'?',label:'Talk with '+peer.name})
    const goal={tasks,text,prediction:travelLabel(trip.cost)}
    if(peer)goal.peer=peer.id
    begin(goal)
  }
}

// Revalidate every next step against the real world. If a patch is empty,
// a different one may serve the same purpose. New laws can also close a plan.
export function reconsider(w,a,state,night,api,view) {
  const g=a.planning?.goal
  let task=activeStep(a)
  if(!task || task.action==='exchange' || state.threat)return
  const blocked=reason=>finish(w,a,'Blocked',reason)
  let node
  if(task.action==='gather'){
    if(a.inventory[task.kind] && g.index>0){
      g.index++
      task=activeStep(a)
    }else{
      if(api.load(a)>=api.capacity)return blocked('I have no room left in my pack.')
      node=w.nodes.find(n=>n.id===task.target)
      if(!node?.amount || exposed(w,node) || prohibited(w,a,task,night,api.sheltered(w,node),node)){
        const replacement=findSupply(w,a,task.kind,night,api)
        if(!replacement)return blocked('I could no longer collect '+task.kind+' safely nearby.')
        node=replacement.node
        g.tasks[g.index]=task=gather(node)
        g.steps[g.index]=task.label
        g.prediction=travelLabel(replacement.cost)
        intention(w,a,'I changed where to gather. '+task.label,'Local')
      }
    }
  }
  if(task.action==='craft' && !recipe(task.item).every(k=>a.inventory[k]>0))
    return blocked('I no longer have all the ingredients.')
  if(task.action==='eat'){
    if(!a.inventory[task.item])return blocked('I no longer have the meal.')
    if(100-a.energy<.5*foodValue(w,a,task.item) && !view.need)return
  }
  if(task.action==='say' && !w.agents[task.target]?.alive)return blocked('My contact is away.')
  if(prohibited(w,a,task,night,api.sheltered(w,node||a),node))return blocked('The constitution now prohibits this step.')
  const {label,kind,...command}=task
  return {command,node}
}
