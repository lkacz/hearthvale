import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,addAgent,step,decide,promptFor} from '../public/sim.js'
import {awaitModel,startDemo,startModel} from '../public/control.js'

const state=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
test('model control never lets a hungry villager pick an emergency action locally',()=>{
  const w=createWorld({count:2,seed:71})
  const [a,b]=w.agents
  for(const p of [a,b])Object.assign(p,{energy:.05,health:90,inventory:{apple:1}})
  startModel(w,[0])
  step(w,.5)
  assert.ok(a.health<90 && b.health<90)
  assert.equal(a.inventory.apple,1)
  assert.equal(b.inventory.apple,1)
  assert.ok(b.standby)
  assert.equal(decide(w,0,{action:'eat',item:'apple'},{reflection:'I used my apple.'}),true)
  assert.ok(a.energy>1)
  assert.equal(b.energy,0)
  addAgent(w)
  const newcomer=w.agents.at(-1)
  assert.equal(newcomer.standby,true)
  step(w,3)
  assert.ok(newcomer.ready)
  assert.equal(newcomer.action,'Observing')
  assert.equal(b.inventory.apple,1)
})

test('handoff ends offline goals even between steps and leaves the next forecast to the model',()=>{
  const w=createWorld({discovery:false,count:10,seed:71})
  startDemo(w)
  step(w,3.3)
  const a=w.agents.find(p=>p.planning?.goal && !p.moving && !p.queue.length && !p.construction)
  assert.ok(a)
  const objective=a.planning.goal.text
  awaitModel(w)
  assert.equal(a.planning.goal.text,objective)
  startModel(w,[a.id])
  assert.equal(a.planning.goal,null)
  assert.equal(a.planning.history[0].text,objective)
  assert.equal(a.planning.history[0].status,'Interrupted')
  step(w,6)
  assert.equal(a.ready,true)
  assert.ok(decide(w,a.id,{action:'say',text:'Good morning.'},{goalUpdate:'set',goal:'Ask about the stream',forecast:'I might get an answer.'}))
  assert.equal(state(w,a.id).planning.expectedOutcome,'I might get an answer.')
})

test('manual stop preserves model work, reselecting resumes it and deselecting ends the shift',()=>{
  const w=createWorld({count:2,seed:71})
  const a=w.agents[0]
  Object.assign(a,{x:444,y:386,energy:95,inventory:{wood:2,stone:1}})
  startModel(w,[0])
  assert.ok(decide(w,0,{action:'build',x:444,y:386}))
  step(w,2)
  awaitModel(w)
  assert.equal(a.construction.remaining,4)
  const saved=JSON.parse(JSON.stringify(w))
  awaitModel(saved)
  startModel(saved,[0])
  step(saved,1)
  assert.equal(saved.houses[0].progress,3)
  startModel(saved,[1])
  step(saved,10)
  assert.equal(saved.houses[0].progress,3)
  assert.equal(saved.agents[0].construction,undefined)
  assert.ok(saved.agents[0].standby)
})

test('a queued local routine cannot perform an action during a model run',()=>{
  const w=createWorld({seed:71,count:1})
  startDemo(w)
  const a=w.agents[0]
  a.inventory={apple:1}
  a.queue=[{action:'drop',item:'apple'}]
  startModel(w,[0])
  step(w,1)
  assert.equal(a.inventory.apple,1)
  assert.deepEqual(a.queue,[])
  assert.equal(a.ready,true)
  assert.equal(decide(w,0,{action:'vote',target:'p99',want:'yes'},{reflection:'No justification supplied.'}),false)
  step(w,8)
  assert.equal(a.ready,true)
  assert.equal(a.action,'Observing')
  assert.equal(a.inventory.apple,1)
  assert.equal(w.constitution.pending.length,0)
})
