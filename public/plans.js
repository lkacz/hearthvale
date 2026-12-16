import {project} from './foresight.js'
import {parameter} from './parameters.js'
import {intention} from './journal.js'
import {FOOD,RECIPES,foodEnergy} from './exchange.js'
import {sheltered} from './map.js'
import {personalEvent} from './meaning.js'
import {mealFactor} from './titles.js'

// Personal records belong to the simulation. Editing or filtering an observer
// journal never changes what an agent remembers or how a plan progresses.
const mind=a=>a.planning??={goal:null,history:[],outcomes:[]}
const clean=(s,n)=>typeof s==='string'?Array.from(s.trim().replace(/\s+/g,' ')).slice(0,n).join(''):''
const label=s=>s.replace(/^recipe:(.+)$/,'$1 recipe')
const place=p=>'('+Math.round(p.x)+', '+Math.round(p.y)+')'
const rounded=n=>Math.round(n*10)/10
export const activeStep=a=>a.planning?.goal?.tasks?.[a.planning.goal.index]
export const remembered=(a,key)=>a.planning?.outcomes.find(o=>o.key===key)

function learn(w,a,key,text,score) {
  const p=mind(a)
  const prior=remembered(a,key)
  const entry={time:w.time,life:a.lives,key,text,score:rounded(prior?.score==null?score:.4*prior.score+.6*score)}
  p.outcomes=[entry,...p.outcomes.filter(e=>e.key!==key)].slice(0,24)
  return entry
}

function evidence(w,a) {
  const p=a.planning,g=p?.goal,results=[]
  const add=s=>{if(s && !results.includes(s))results.push(s)}
  if(a.psyche?.recall?.until>w.time)add(a.psyche.recall.text)
  const step=activeStep(a)
  if(step?.target)add(remembered(a,'source:'+step.target)?.text)
  if(g?.item)add(remembered(a,'meal:'+g.item)?.text)
  if(g?.peer!=null)add(remembered(a,'trade:'+g.peer)?.text)
  for(const task of g?.tasks||[])if(task.action==='gather')add(remembered(a,'source:'+task.target)?.text)
  if(a.losses?.[0] && (a.losses[0].item===g?.item || w.time-a.losses[0].time<90)){
    const loss=a.losses[0]
    add(w.agents[loss.thief].name+' stole my '+loss.item+'.')
  }
  if(a.lastDeath && a.energy<45)add('My last life ended because of '+a.lastDeath.cause+'.')
  const last=p?.history[0]
  if(last)add(last.status+' · '+last.text+' '+last.detail)
  for(const entry of p?.outcomes||[])add(entry.text)
  return results.slice(0,4)
}

// A harvest estimate is stale once the villager has the ingredients. Update
// the remaining forecast for current shelter and available energy headroom.
function expected(w,a) {
  const p=a.planning,g=p?.goal,task=activeStep(a)
  if(!g)return p?.expectation?.until>w.time?p.expectation.text:''
  if(task?.action==='say')return 'I want to hear from '+w.agents[g.peer].name+'.'
  if(task?.action!=='eat' && task?.action!=='craft')return g.prediction
  if(task.action==='craft'){
    const parts=RECIPES[g.item] || (g.item==='bread'?['wood','wheat']:['wood','stone'])
    const missing=parts.filter(item=>!a.inventory[item])
    if(missing.length)return 'I still need '+missing.join(' and ')+' to make '+g.item+'.'
  }
  if(task.action==='eat' && !a.inventory[g.item])return 'I no longer have '+g.item+' in my pack.'
  if(!FOOD[g.item])return 'I can keep the finished '+g.item+' for later.'
  const raw=foodEnergy(w,g.item)*(g.item==='wheat' && a.inventory.stone?2:1)*
    (sheltered(w,a)?1+parameter(w,'shelterMeal')/100:1)*mealFactor(w,a,g.item)
  const gain=rounded(Math.min(100-a.energy,raw))
  const prefix=task.action==='craft'?'If I make it now, ':''
  return prefix+'I could gain '+gain+' energy from '+g.item+' here.'+
    (gain<rounded(raw)?' The rest would exceed my limit.':'')
}

export function outlook(w,a) {
  const p=a.planning,active=p?.goal
  let goal=null
  if(active){
    const {text,source,time,life,deadline,steps,index}=active
    goal={text,source,time,life,deadline,steps:[...steps],index}
  }
  return {goal,forecast:project(w,a),prediction:expected(w,a),
    evidence:evidence(w,a),history:p?.history||[]}
}

export function planningSnapshot(w,a) {
  const {goal,forecast,prediction,evidence,history}=outlook(w,a)
  return {goal,ifIdle:forecast,expectedOutcome:prediction||undefined,
    previousPersonalGoal:a.planning?.previousPersonalGoal,
    pastEvidence:evidence.slice(0,3),
    recentGoals:history.slice(0,2).map(({status,text,life})=>({status,text,life}))}
}

export function finish(w,a,status,detail) {
  const p=a.planning,g=p?.goal
  if(!g)return
  const {text,source,life}=g
  if(status==='Reached' || status==='Reported complete')
    personalEvent(w,a,'goal',a.name+(status==='Reached'?' reached a goal. “':' reported completing a goal. “')+text+'”')
  p.history.unshift({text,source,life,time:w.time,status,detail,prediction:g.prediction})
  if(p.history.length>12)p.history.pop()
  p.goal=null
  delete p.expectation
  intention(w,a,status+' · '+text+' '+detail,source)
}

function start(w,a,g) {
  const p=mind(a)
  delete p.expectation
  p.goal={...g,time:w.time,life:a.lives,index:0}
  intention(w,a,g.text+' '+(g.prediction||g.steps[0]||''),g.source)
}

export function setLocal(w,a,plan) {
  const {tasks,...rest}=plan
  if(a.planning?.goal?.source==='Codex'){
    const {text,steps,prediction,life}=a.planning.goal
    a.planning.previousPersonalGoal={text,steps,prediction,life}
    finish(w,a,'Interrupted','Local planning resumed.')
  }
  if(a.planning?.goal)return
  start(w,a,{...rest,source:'Local',tasks,steps:tasks.map(t=>t.label),energy:a.energy})
}

// Model objectives are plain, private text. Never interpret a milestone as
// an action or infer success from an accepted command or elapsed time.
export function modelPlan(w,a,report) {
  const update=report.goalUpdate,goal=a.planning?.goal
  const text=clean(report.goal,160),milestone=clean(report.milestone,120),prediction=clean(report.forecast,180)
  if(update==='complete' || update==='abandon'){
    if(a.planning)delete a.planning.previousPersonalGoal
    finish(w,a,update==='complete'?'Reported complete':'Abandoned','Reported by the villager.')
    return
  }
  if(text && (update==='set' || (!goal && update==null)) && (goal?.text!==text || goal.source!=='Codex')){
    if(a.planning)delete a.planning.previousPersonalGoal
    finish(w,a,'Revised','I chose another objective.')
    start(w,a,{text,source:'Codex',deadline:null,steps:milestone?[milestone]:[],prediction})
    return
  }
  if(goal?.source==='Codex' && (update==='continue'||update==='set'||update==null)){
    if(milestone && milestone!==goal.steps[0]){
      goal.steps=[milestone]
      goal.prediction=prediction
      intention(w,a,'Next step · '+milestone,'Codex')
    }
    if(prediction)goal.prediction=prediction
  }else if(prediction && !goal){
    mind(a).expectation={text:prediction,until:w.time+30}
  }
}

export function interrupted(w,a,reason,death=false) {
  const p=a.planning
  if(!p)return
  delete p.trip
  if(death)delete p.expectation
  if(death || p.goal?.source==='Local')finish(w,a,'Interrupted',reason)
}

export function checkDeadline(w,a) {
  const goal=a.planning?.goal
  if(!goal || goal.deadline==null)return
  if(w.time>=goal.deadline){
    finish(w,a,'Expired','Time ran out before I finished.')
  }else if(activeStep(a)?.action==='exchange' &&
    !w.offers.some(o=>o.from===a.id && o.to===goal.peer && o.want===goal.item && o.item===goal.payment)){
    finish(w,a,'Blocked','The offer is no longer available.')
  }
}

export function tradeOutcome(w,seller,buyer,offer,accepted) {
  const goods=label(offer.want)
  learn(w,seller,'trade:'+buyer.id,buyer.name+(accepted?' accepted':' declined')+' my offer for '+goods+'.',accepted?1:-1)
  if(accepted)learn(w,buyer,'trade:'+seller.id,'I traded with '+seller.name+' for '+label(offer.item)+'.',1)
  const g=seller.planning?.goal
  if(activeStep(seller)?.action==='exchange' && g.peer===buyer.id && g.item===offer.want && g.payment===offer.item)
    finish(w,seller,accepted?'Reached':'Blocked',buyer.name+(accepted?' accepted the exchange.':' declined the offer.'))
}

const matches=(task,c)=>task && task.action===c.action &&
  (task.target==null || task.target===c.target) && (task.item==null || task.item===c.item) &&
  (task.x==null || (task.x===c.x && task.y===c.y))

// Departures are tentative. Only a settled transaction can advance a plan.
export function settled(w,a,c,ok,arrival,before) {
  if(!a.alive)return
  if(ok && a.moving){
    if(c.action!=='flee')mind(a).trip={energy:before,time:w.time,x:a.x,y:a.y}
    return
  }
  const trip=arrival?a.planning?.trip:null
  if(trip)delete a.planning.trip
  const spent=trip?rounded(Math.max(0,trip.energy-before)):0
  if(c.action==='gather' && c.target){
    const node=w.nodes.find(n=>n.id===c.target)
    if(node && (ok || arrival)){
      const message=(ok?'I collected ':'I missed ')+node.type+' near '+place(node)+'.'
      const entry=learn(w,a,'source:'+node.id,message+(trip?' The journey cost '+spent+' energy.':''),ok?1:-1)
      if(trip)entry.route={x:trip.x,y:trip.y,spent}
    }
  }else if(ok && c.action==='eat'){
    const gain=rounded(a.energy-before)
    learn(w,a,'meal:'+c.item,'My last '+c.item+' restored '+gain+' energy.',gain)
  }else if(ok && trip && c.action==='move'){
    learn(w,a,'journey','My last walk to '+place(a)+' took '+rounded(w.time-trip.time)+'s and cost '+spent+' energy.',spent)
  }
  const g=a.planning?.goal,t=activeStep(a)
  if(!matches(t,c))return
  if(!ok){
    finish(w,a,'Blocked','I could not finish this step. '+t.label)
    return
  }
  if(++g.index===g.tasks.length){
    const change=rounded(a.energy-g.energy)
    const measurement=change===0?'Energy stayed the same.':
      'Energy '+(change>0?'rose':'fell')+' by '+Math.abs(change)+' during the plan.'
    finish(w,a,'Reached',measurement)
  }
}
