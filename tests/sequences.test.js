import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,step,decide,promptFor,sanitize,TOOL_ACTIONS,PLAN_ACTIONS} from '../public/sim.js'
import {startModel,awaitModel,startDemo} from '../public/control.js'
import {BRIDGE_FORMAT,bridgeAction,bridgePrompt} from '../public/bridge-format.js'

const plan=(...steps)=>({action:'plan',steps})
const wait={action:'rest'}
const speak={action:'say',text:'Good morning.'}
const eat={action:'eat',item:'apple'}
function setup(){
  const w=createWorld({count:1,seed:71})
  startModel(w,[0])
  Object.assign(w.agents[0],{inventory:{apple:1},belongings:[],energy:65,x:588,y:550})
  w.beasts=[]
  return w
}
const view=w=>JSON.parse(promptFor(w,0).split('\nWorld data\n')[1])
const saved=w=>JSON.parse(JSON.stringify(w))

test('original-server encodings are isolated, nonrecursive and subject to normal checks',()=>{
  const ordinary={action:'invent',target:'once',name:'Trip',steps:[speak,wait]}
  assert.equal(bridgeAction(ordinary,BRIDGE_FORMAT),ordinary)
  assert.deepEqual(bridgeAction(ordinary),plan(speak,wait))
  const command={action:'invent',target:'once',steps:[wait,{action:'propose',target:'say',want:'required'}]}
  assert.equal(sanitize(bridgeAction(command)),null)
  assert.equal(bridgeAction({action:'gather',target:'n1'}).action,'gather')
  const prompt=promptFor(setup(),0)
  assert.equal(bridgePrompt(prompt,BRIDGE_FORMAT),prompt)
  assert.equal(bridgePrompt(prompt).split('\nWorld data\n')[1],prompt.split('\nWorld data\n')[1])
})

test('model plans validate every step before starting and keep civic actions separate',()=>{
  assert.ok(PLAN_ACTIONS.includes('build'))
  assert.ok(!TOOL_ACTIONS.includes('build'))
  assert.ok(!TOOL_ACTIONS.includes('plan'))
  assert.equal(sanitize(plan(wait)),null)
  assert.equal(sanitize(plan(...Array(7).fill(wait))),null)
  for(const action of ['plan','invent','use','remember','vote','require','nominate','propose','repeal','publish','unknown']){
    const w=setup()
    assert.equal(decide(w,0,plan(eat,{action})),false,action)
    assert.equal(w.agents[0].inventory.apple,1)
  }
  assert.equal(sanitize({action:'invent',name:'test',steps:[{action:'build'}]}),null)
  assert.deepEqual(sanitize(plan({...eat,extra:'discard'},wait)),plan(eat,wait))
})

test('one model decision can carry out six separate commands with real delays and no invented actions',()=>{
  const w=setup(),a=w.agents[0],actions=[]
  const first={action:'store',item:'apple',target:'c1'}
  assert.ok(decide(w,0,plan(first,{...first,action:'withdraw'},eat,speak,wait,wait),
    {model:'test',reflection:'I have a plan.',goalUpdate:'set',goal:'Travel farther.'}))
  assert.equal(w.stores[0].slots.length,1)
  assert.equal(a.sequence.index,0)
  assert.ok(!a.ready && !a.inventory.apple)
  assert.equal(decide(w,0,speak),false)
  const copy=saved(w)
  step(w,30,(agent,c,ok)=>{assert.equal(agent,a);assert.ok(ok);actions.push(c.action)})
  step(copy,30)
  assert.deepEqual(w,copy)
  assert.deepEqual(actions,['withdraw','eat','say','rest','rest'])
  assert.equal(a.lastSequence.status,'Completed')
  assert.equal(a.ready,true)
  assert.equal(w.stores[0].slots.length,0)
  assert.equal(a.sequence,undefined)
  assert.equal(a.journal.filter(e=>e.text==='I have a plan.').length,1)
  assert.equal(a.planning.goal.text,'Travel farther.')
  assert.deepEqual(view(w).lastPlan.actions,['store',...actions])
  assert.equal(a.stats.counts.say,1)
  assert.equal(a.stats.counts.eat,1)
})

test('a failed follow-up step aborts later commands and leaves an explanation for the next turn',()=>{
  const w=setup(),a=w.agents[0]
  assert.ok(decide(w,0,plan(eat,eat,speak)))
  step(w,9)
  assert.equal(a.ready,true)
  assert.equal(a.stats.counts.eat,1)
  assert.equal(a.stats.counts.say,undefined)
  assert.equal(view(w).lastPlan.status,'Interrupted')
  assert.match(a.lastSequence.reason,/eat/i)
})

test('arrival is validated before continuing a plan, including a race for a resource',()=>{
  const w=setup(),a=w.agents[0]
  const n=w.nodes.find(x=>x.id==='n10')
  assert.ok(decide(w,0,plan({action:'gather',target:n.id},speak)))
  assert.ok(a.moving)
  n.amount=0
  step(w,12)
  assert.equal(a.lastSequence.status,'Interrupted')
  assert.match(a.lastSequence.reason,/unavailable/)
  assert.equal(a.stats.counts.say,undefined)
  assert.equal(a.inventory.water,undefined)
})

test('a follow-up action is subject to bans and does not erase unrelated duties',()=>{
  const w=setup(),a=w.agents[0]
  assert.ok(decide(w,0,{action:'require',target:'publish',text:'We can share daily news.'}))
  step(w,3)
  assert.ok(decide(w,0,{action:'propose',target:'eat',item:'apple',text:'The apples are scarce.'}))
  step(w,3)
  assert.ok(decide(w,0,plan(speak,eat,wait)))
  step(w,3)
  assert.equal(a.lastViolation.action,'eat')
  assert.equal(a.lastViolation.loss,10)
  assert.equal(w.constitution.violations.length,1)
  assert.equal(a.sequence.index,1)
  assert.equal(view(w).constitution.active[0].duty.status,'due')
})

test('a later planned step can fulfill an existing duty',()=>{
  const w=createWorld({discovery:false,count:2,seed:71})
  startModel(w,[0,1])
  assert.ok(decide(w,0,{action:'require',target:'say',text:'Send news to neighbors regularly.'}))
  assert.ok(decide(w,1,{action:'vote',target:'p1',want:'yes',text:'This helps me stay connected.'}))
  step(w,3)
  assert.ok(decide(w,0,plan(wait,{...speak,target:'1'})))
  assert.equal(view(w).constitution.active[0].duty.status,'due')
  step(w,10)
  assert.equal(view(w).constitution.active[0].duty.status,'met')
  assert.equal(w.agents[0].lastSequence.status,'Completed')
})

test('a new law or theft invalidates future steps and an emergency allows a planned meal',()=>{
  for(const cause of ['theft','law','critical','meal']){
    const w=setup(),a=w.agents[0]
    assert.ok(decide(w,0,plan(speak,cause==='meal'?eat:speak)))
    if(cause==='theft')a.losses=[{time:w.time,life:1,item:'stone',thief:0,impact:6}]
    else if(cause==='law')w.constitution.active.push({id:'p1',rule:{action:'say',when:'always'}})
    else a.energy=5
    step(w,5)
    assert.equal(a.stats.counts.say,1)
    assert.equal(a.lastSequence.status,cause==='meal'?'Completed':'Interrupted')
    if(cause==='meal')assert.equal(a.inventory.apple,undefined)
  }
})

test('a stopped run, reload or death cannot carry pending orders into another life or run',()=>{
  for(const reason of ['stop','demo','death']){
    const w=setup(),a=w.agents[0]
    assert.ok(decide(w,0,plan(wait,speak)))
    if(reason==='stop'){awaitModel(w);startModel(w,[0])}
    if(reason==='demo'){startDemo(w);startModel(w,[0])}
    if(reason==='death'){a.energy=0;a.health=.25}
    step(w,15)
    assert.equal(a.lastSequence.status,'Interrupted')
    assert.equal(a.stats.counts.say,undefined)
    assert.equal(a.sequence,undefined)
    assert.equal(a.lives,reason==='death'?2:1)
  }
})
