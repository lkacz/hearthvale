import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor,clock} from '../public/sim.js'
import {outlook,remembered} from '../public/plans.js'

const snapshot=(w,id=0)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
const source=(id,type,dx)=>({id,type,x:690+dx,y:535,amount:2,max:2,growth:0})
function setup(mode='meal',seed=1) {
  const w=createWorld({discovery:false,count:1,seed}),a=w.agents[0]
  Object.assign(a,{x:690,y:535,inventory:mode==='meal'?{wheat:1}:{},belongings:[],
    energy:mode==='meal'?52:80,recipes:['porridge']})
  a.traits.conscientiousness=91
  step(w,0)
  w.beasts=[]
  w.nodes=[source('n1','water',50)]
  if(mode==='two')w.nodes.push(source('n2','wheat',110),source('n3','wheat',-130))
  return w
}

test('a meal plan commits to separate, verified steps and survives a mid-trip save',()=>{
  const w=setup(),[a]=w.agents
  // Leave one portion for the recipe. A second portion introduces an
  // independent choice to go back for a drink before finishing the meal.
  w.nodes[0].amount=1
  assert.equal(outlook(w,a).goal,null)
  step(w,.1)
  const first=outlook(w,a)
  assert.equal(first.goal.index,0)
  assert.equal(first.goal.steps.length,3)
  assert.ok(a.moving && !a.inventory.water)
  assert.match(first.prediction,/54 energy/)
  assert.equal(first.history.length,0)
  const copy=JSON.parse(JSON.stringify(w))
  step(w,1.9)
  assert.equal(a.planning.goal.index,1)
  assert.equal(a.inventory.water,1)
  assert.match(outlook(w,a).evidence[0],/collected water.*cost/)
  step(w,2)
  assert.equal(a.planning.goal.index,2)
  assert.equal(a.inventory.porridge,1)
  step(w,5)
  step(copy,8.9)
  assert.deepEqual(copy,w)
  assert.equal(a.planning.history[0].status,'Reached')
  assert.equal(a.planning.history[0].text,first.goal.text)
  assert.equal(a.stats.counts.eat,1)
  assert.equal(w.nodes[0].amount,0)
  assert.equal(a.inventory.porridge,undefined)
  assert.ok(remembered(a,'meal:porridge').score>30)
  assert.ok(a.energy>90)
})

test('a change in energy after cooking can postpone a planned meal',()=>{
  const w=setup()
  step(w,4)
  const hungry=structuredClone(w)
  w.agents[0].energy=97
  hungry.agents[0].energy=36
  assert.match(outlook(w,w.agents[0]).prediction,/exceed my limit/)
  step(w,2.1)
  step(hungry,2.1)
  assert.equal(w.agents[0].inventory.porridge,1)
  assert.equal(hungry.agents[0].action,'Eating porridge')
  assert.equal(hungry.agents[0].planning.history[0].status,'Reached')
})

test('an empty future source causes a revised route or a blocked goal',()=>{
  for(const alternative of [true,false]){
    const w=setup('two'),[a]=w.agents
    step(w,2)
    assert.equal(a.planning.goal.tasks[1].target,'n2')
    const original=a.planning.goal.text
    w.nodes[1].amount=0
    if(!alternative)w.nodes[2].amount=0
    step(w,1.7)
    // Another goal (such as collecting water) can finish in the same tick.
    const outcome=()=>a.planning.history.find(entry=>entry.text===original)
    if(alternative){
      assert.equal(a.planning.goal.tasks[1].target,'n3')
      assert.equal(a.pending.command.target,'n3')
      assert.ok(a.journal.some(e=>e.kind==='plan' && /changed where/.test(e.text)))
      step(w,6)
      assert.equal(a.inventory.porridge,1)
      assert.equal(outcome().status,'Reached')
    }else{
      assert.equal(outcome().status,'Blocked')
      assert.equal(a.inventory.porridge,undefined)
    }
    assert.equal(outcome().text,original)
  }
})

test('emergency interruption ends a local goal and a missing ingredient never grants a free recipe',()=>{
  const w=setup(),[a]=w.agents
  step(w,.1)
  a.energy=5
  step(w,.1)
  assert.equal(a.planning.history[0].status,'Interrupted')
  assert.equal(a.action,'Eating wheat')
  assert.equal(a.inventory.water,undefined)
  const b=setup()
  step(b,2)
  delete b.agents[0].inventory.wheat
  step(b,1.2)
  assert.equal(b.agents[0].planning.history[0].status,'Blocked')
  assert.equal(b.agents[0].inventory.porridge,undefined)
})

test('personal experience and approaching night change actual decisions in matched worlds',()=>{
  // At both start times the sky is still light. Only the second 60-second
  // forecast crosses dusk. Keep physical conditions and random state paired.
  function harvests(time,score){
    let n=0
    const base=setup('solo',2)
    base.nodes[0].type='apple'
    base.time=time
    base.agents[0].energy=61
    assert.ok(clock(base).hour<20)
    if(score)base.agents[0].planning={goal:null,history:[],outcomes:[{
      key:'source:n1',score,text:'Prior outcome',life:1,time:0
    }]}
    for(let i=1;i<=200;i++){
      const w=structuredClone(base)
      w.rng=Math.imul(i,0x9e3779b9)>>>0
      step(w,.1)
      if(w.agents[0].pending?.command.action==='gather')n++
    }
    return n
  }
  const ordinary=harvests(10,0)
  assert.ok(harvests(219,0)>ordinary+5)
  assert.ok(harvests(10,1)>ordinary+5)
  assert.ok(harvests(10,-1)<ordinary-5)
})

test('a trade goal waits for actual consent and remembers the result with that person',()=>{
  for(const reply of ['decline','accept','wait']){
    const w=createWorld({discovery:false,seed:71})
    step(w,.1)
    const a=w.agents.find(a=>a.planning?.goal?.payment)
    assert.ok(a)
    const g=a.planning.goal,b=w.agents[g.peer]
    assert.equal(g.index,1)
    assert.equal(a.planning.history.length,0)
    for(const p of w.agents)Object.assign(p,{controlled:true,x:690,y:535})
    Object.assign(b,{moving:false,pending:null,path:[],until:w.time,ready:true})
    if(reply==='wait'){
      step(w,36)
      assert.equal(a.planning.history[0].status,'Expired')
      assert.equal(remembered(a,'trade:'+b.id),undefined)
    }else{
      assert.ok(decide(w,b.id,{action:reply,target:String(a.id)}))
      const accepted=reply==='accept'
      assert.equal(a.planning.history[0].status,accepted?'Reached':'Blocked')
      assert.equal(remembered(a,'trade:'+b.id).score,accepted?1:-1)
    }
  }
})

test('a failed side trip leaves a separate pending trade goal intact',()=>{
  const w=createWorld({discovery:false,seed:71})
  step(w,.1)
  const a=w.agents.find(p=>p.planning?.goal?.payment)
  const goal=a.planning.goal
  const b=w.agents.find(p=>p!==a && p.id!==goal.peer)
  for(const p of w.agents)p.controlled=true
  step(w,4)
  Object.assign(a,{x:590,y:535,energy:90})
  a.inventory.stone=1
  Object.assign(b,{x:830,y:535,energy:90,inventory:{apple:1},ready:true,moving:false,path:[],pending:null})
  assert.ok(decide(w,b.id,{action:'offer',item:'apple',want:'stone',target:String(a.id)}))
  assert.ok(decide(w,a.id,{action:'accept',target:String(b.id)}))
  assert.equal(a.moving,true)
  b.inventory={}
  step(w,5)
  assert.match(a.memory[0].text,/No current offer/)
  assert.equal(a.planning.goal,goal)
  assert.equal(a.planning.trip,undefined)
})

test('personal model objectives are inert, private, revisable, and explicit about self-reported success',()=>{
  const w=createWorld({discovery:false,count:2,seed:1}),[a,b]=w.agents
  for(const person of [a,b])person.controlled=true
  const report={goal:'Map the far bank',goalUpdate:'set',milestone:'Find a route',forecast:'I might reach a bridge.'}
  assert.ok(decide(w,0,{action:'remember',text:'My note'},report))
  const before=structuredClone(w)
  const preview=outlook(w,a)
  assert.deepEqual(preview.goal.steps,['Find a route'])
  assert.deepEqual(snapshot(w).planning.goal,preview.goal)
  assert.equal(snapshot(w).planning.ifIdle.seconds,60)
  assert.equal(snapshot(w).planning.expectedOutcome,report.forecast)
  assert.doesNotMatch(promptFor(w,1),/far bank|reach a bridge/)
  assert.deepEqual(w,before)
  assert.equal(a.queue.length,0)
  step(w,3)
  assert.ok(decide(w,0,{action:'remember',text:'Wait'},{goalUpdate:'continue',milestone:'Wait for daylight'}))
  assert.equal(a.planning.goal.steps[0],'Wait for daylight')
  assert.equal(a.planning.goal.time,0)
  step(w,3)
  assert.ok(decide(w,0,{action:'remember',text:'Rethink'},{goalUpdate:'set',goal:'Count nearby camps'}))
  assert.equal(a.planning.history[0].status,'Revised')
  step(w,3)
  assert.ok(decide(w,0,{action:'rest'},{goalUpdate:'complete'}))
  assert.equal(a.planning.goal,null)
  assert.equal(a.planning.history[0].status,'Reported complete')
  assert.equal(a.planning.history[0].text,'Count nearby camps')
  assert.equal(a.speech,'')
  assert.equal(a.moving,false)
})

test('goals and learning survive a controller switch, and previous-life failures remain observable',()=>{
  const w=setup(),[a]=w.agents
  a.controlled=true
  assert.ok(decide(w,0,{action:'remember',text:'later'},{goalUpdate:'set',goal:'Visit the lake'}))
  a.controlled=false
  step(w,4)
  assert.equal(snapshot(w).planning.previousPersonalGoal.text,'Visit the lake')
  assert.ok(a.planning.history.some(h=>h.status==='Interrupted'))
  a.controlled=true
  a.energy=0
  a.health=.1
  step(w,.2)
  assert.equal(a.planning.goal,null)
  step(w,9)
  assert.equal(a.lives,2)
  assert.ok(snapshot(w).planning.recentGoals.some(h=>h.life===1))
  assert.ok(a.planning.history.every(h=>h.life===1))
})

test('model goals cannot claim a physical reward and a death interrupts an unfinished project',()=>{
  const w=setup(),[a]=w.agents
  a.controlled=true
  assert.equal(decide(w,0,{action:'eat',item:'apple'},{goalUpdate:'set',goal:'Learn the local customs',
    milestone:'{"action":"give","item":"apple"}'}),false)
  assert.equal(a.planning.goal.text,'Learn the local customs')
  assert.equal(a.energy,52)
  assert.deepEqual(a.inventory,{wheat:1})
  a.health=.1
  a.energy=0
  step(w,.2)
  assert.equal(a.planning.history[0].status,'Interrupted')
  assert.equal(a.planning.goal,null)
  step(w,9)
  assert.equal(a.lives,2)
  assert.match(snapshot(w).planning.pastEvidence.join(' '),/local customs/)
})
