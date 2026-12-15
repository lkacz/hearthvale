import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,addAgent,step,decide,observerLaw,reviewPrinciple} from '../public/sim.js'
import {startDemo,startModel,awaitModel} from '../public/control.js'
import {decisionWait,setDecisionWait} from '../public/waiting.js'
import {spawnBeast} from '../public/wildlife.js'
import {spawns} from '../public/map.js'
import {passable} from '../public/land.js'

const reload=w=>JSON.parse(JSON.stringify(w))

test('adding villagers while paused at launch avoids overlapping the original ten in either mode',()=>{
  for(const mode of ['codex','local']){
    const w=createWorld({count:10,seed:71})
    if(mode==='codex')awaitModel(w)
    else startDemo(w)
    for(let i=0;i<4;i++){
      const a=addAgent(w)
      assert.equal(a.energy,100)
      assert.equal(w.time,0)
      assert.ok(passable(w,a.x,a.y))
      assert.ok(w.agents.every(p=>p===a || Math.hypot(a.x-p.x,a.y-p.y)>=62))
      assert.equal(decisionWait(a),mode==='codex'?'arrival':undefined)
    }
  }
})

test('adding a villager mid-run spends no decisions and preserves their body until explicitly selected',()=>{
  const w=createWorld({count:1,seed:71})
  startModel(w,[0])
  setDecisionWait(w.agents[0],'thinking')
  step(w,10)
  const a=addAgent(w)
  assert.equal(decisionWait(a),'arrival')
  assert.equal(decide(w,a.id,{action:'rest'}),false)
  step(w,480)
  assert.equal(w.time,490)
  assert.equal(a.lives,1)
  assert.equal(a.stats.seconds,0)
  assert.equal(a.stats.held,480)
  assert.equal(a.health,100)
  assert.equal(a.energy,100)
  assert.equal(a.learning.decisions,0)
  const restored=reload(w),b=restored.agents[a.id]
  awaitModel(restored)
  startModel(restored,[0])
  step(restored,10)
  assert.equal(decisionWait(b),'arrival')
  assert.equal(b.energy,100)
  startModel(restored,[b.id])
  assert.equal(decisionWait(b),undefined)
  assert.ok(decide(restored,b.id,{action:'rest'}))
  step(restored,1)
  assert.equal(b.stats.seconds,1)
  assert.ok(b.energy<100)
  startModel(restored,[0])
  assert.equal(decisionWait(b),undefined)
  assert.equal(b.standby,true)
})

test('new arrivals are protected from shock, danger, theft and midnight penalties while awaiting their first run',()=>{
  const w=createWorld({count:1,seed:73})
  w.time=295
  startModel(w,[0])
  const a=addAgent(w),b=w.agents[0]
  Object.assign(a,{x:444,y:386,inventory:{apple:1},belongings:[]})
  Object.assign(b,{x:504,y:386,inventory:{},belongings:[]})
  assert.equal(decide(w,b.id,{action:'steal',item:'apple',target:String(a.id)}),false)
  assert.equal(a.inventory.apple,1)
  Object.assign(b,{energy:0,health:20})
  w.beasts=[spawnBeast('b1','spider',a.x-50,a.y)]
  const {entry,error}=observerLaw(w,{mode:'divine',kind:'charter',text:'Stock the village.',reason:'We need a reserve.',
    criteria:{obey:'gather',gather:{period:'day',item:'crystal',count:1,required:true}},
    consequences:{penalty:{timing:'daily',health:12},reward:{timing:'daily',energy:5}}})
  assert.ok(entry,error)
  assert.ok(reviewPrinciple(w,entry.id,a.id,'break','A reported violation.').error)
  step(w,10)
  assert.equal(b.alive,false)
  assert.equal(a.health,100)
  assert.equal(a.energy,100)
  assert.equal(a.lastConsequence,undefined)
  assert.equal(entry.heldEffects?.[a.id],undefined)
  assert.equal(a.stats.counts.shock,undefined)
  assert.equal(a.stats.counts.danger,undefined)
})

test('switching a new arrival to demo grants ordinary agency without a model turn or refilling energy later',()=>{
  const w=createWorld({count:1,seed:9})
  startModel(w,[0])
  step(w,5)
  const a=addAgent(w)
  startDemo(w)
  assert.equal(decisionWait(a),undefined)
  assert.equal(a.awaitingFirstRun,undefined)
  step(w,.1)
  assert.ok(a.learning.decisions>0)
  a.energy=41
  startModel(w,[0])
  startDemo(w)
  assert.equal(a.energy,41)
})

test('a late arrival uses a free stocked spawn, with no extra goods, recipes or hidden map knowledge',()=>{
  const w=createWorld({count:1,seed:32})
  w.time=750
  const before=reload(w)
  // The only abundant point on the map is a source with no apparent food
  // value. Its type is deliberately unknown to the engine.
  const p=spawns[4]
  for(const n of w.nodes)n.amount=0
  w.nodes.push({...p,id:'novel',type:'opal',amount:3,max:3,growth:0})
  const a=addAgent(w),baseline=addAgent(before)
  assert.equal(a.x,p.x)
  assert.equal(a.y,p.y)
  assert.equal(a.energy,100)
  assert.deepEqual(a.inventory,baseline.inventory)
  assert.deepEqual(a.traits,baseline.traits)
  assert.equal(w.rng,before.rng)
  assert.deepEqual(a.recipes,[])
  assert.deepEqual(a.learning.places,[])
  const b=addAgent(w)
  assert.ok(passable(w,b.x,b.y))
  assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=62)
  assert.equal(w.nodes.find(n=>n.id==='novel').amount,3)
})
