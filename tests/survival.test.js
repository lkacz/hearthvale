import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,promptFor,step} from '../public/sim.js'
import {survivalState} from '../public/survival.js'
import {spawnBeast} from '../public/wildlife.js'

const solo=()=>createWorld({discovery:false,seed:71,count:1})
const snapshot=w=>JSON.parse(promptFor(w,0).split('\nWorld data\n')[1])

test('survival comes before personality, other commitments and rebirth',()=>{
  for(const score of [0,100]){
    const w=solo(), [a]=w.agents
    for(const k of Object.keys(a.traits))a.traits[k]=score
    Object.assign(a,{energy:1,health:9,inventory:{water:1,chowder:1,wheat:1}})
    assert.equal(survivalState(w,a).fear,'Terrified')
    assert.match(promptFor(w,0),/fear death more than anything.*takes priority.*reborn/)
    assert.doesNotMatch(promptFor(w,0),/No assigned goal/)
    step(w,.05)
    assert.equal(a.action,'Eating chowder')
    assert.ok(a.energy>72)
    assert.deepEqual(a.inventory,{water:1,wheat:1})
    assert.ok(a.journal.some(e=>e.kind==='thought' && /afraid/.test(e.text)))
    step(w,3)
    assert.equal(a.action,'Resting')
    assert.ok(a.health>9)
  }
})

test('an available meal can save a starving local villager before the next health loss',()=>{
  const w=solo(),[a]=w.agents
  Object.assign(a,{energy:0,health:.1,inventory:{apple:1},until:6,action:'Resting'})
  step(w,.1)
  assert.equal(a.alive,true)
  assert.ok(a.energy>25)
  assert.equal(a.stats.counts.eat,1)
  assert.deepEqual(a.inventory,{})
})

test('a starving villager with a full pack makes room, harvests and eats',()=>{
  const w=solo(),[a]=w.agents,n=w.nodes[0]
  Object.assign(a,{energy:4,x:n.x,y:n.y,inventory:{stone:5,shield:1}})
  step(w,5)
  assert.ok(a.energy>20)
  assert.equal(a.inventory.shield,1)
  assert.equal(a.inventory.stone,4)
  assert.equal(a.stats.counts.drop,1)
  assert.equal(a.stats.counts.gather,1)
  assert.equal(a.stats.counts.eat,1)
  assert.equal(n.amount,n.max-1)
})

test('a starving villager picks a reachable drink over a richer meal beyond walking range',()=>{
  const w=solo(),[a]=w.agents
  Object.assign(a,{x:560,y:535,energy:5,inventory:{}})
  w.nodes=[
    {id:'n1',type:'water',amount:1,max:1,x:597,y:535},
    {id:'n2',type:'fish',amount:1,max:1,x:706,y:535},
  ]
  step(w,.1)
  assert.equal(a.pending?.command.target,'n1')
  step(w,3)
  assert.ok(a.hydratedUntil>w.time)
  assert.equal(a.stats.counts.distress,undefined)
})

test('a local villager will break off a journey and abandon queued work to eat',()=>{
  const w=createWorld({discovery:false,count:2,seed:42}),[a,b]=w.agents
  a.inventory={bread:1}
  Object.assign(b,{controlled:true,inventory:{}})
  assert.ok(decide(w,0,{action:'give',item:'bread',target:'1'}))
  a.queue=[{action:'rest'}]
  assert.equal(a.moving,true)
  a.energy=8
  step(w,.1)
  assert.equal(a.action,'Eating bread')
  assert.equal(a.pending,null)
  assert.deepEqual(a.path,[])
  assert.deepEqual(a.queue,[])
  assert.deepEqual(b.inventory,{})
  assert.ok(a.energy>47)
})

test('a new emergency hands the decision back to Codex and leaves the next choice to the model',()=>{
  const w=solo(),[a]=w.agents
  Object.assign(a,{controlled:true,inventory:{bread:1}})
  assert.ok(decide(w,0,{action:'move',target:'n1'}))
  a.energy=9
  step(w,.1)
  assert.equal(a.ready,true)
  assert.equal(a.moving,false)
  assert.equal(a.inventory.bread,1)
  assert.equal(snapshot(w).fearOfDeath,'Terrified')
  assert.ok(decide(w,0,{action:'move',target:'n1'}))
  step(w,.3)
  assert.ok(a.moving && a.stats.distance>0)
})

test('a low-health villager abandons other business and completes an escape',()=>{
  const w=solo(),[a]=w.agents
  const wolf=w.beasts.find(b=>b.id==='bEast')
  Object.assign(a,{x:wolf.x-36,y:wolf.y,health:16,energy:65,inventory:{apple:1}})
  a.queue=[{action:'drop',item:'apple'}]
  step(w,.1)
  assert.equal(a.action,'Fleeing a wolf')
  assert.equal(a.inventory.apple,1)
  step(w,4.4)
  assert.ok(a.stats.distance>=190)
  assert.equal(a.stats.counts.flee,1)
  assert.equal(a.stats.counts.drop,undefined)
  assert.ok(a.alive)
})

test('a cornered villager can leave a narrow river bend instead of retrying a blocked path',()=>{
  const w=solo(),[a]=w.agents
  Object.assign(a,{x:186,y:633,health:40,energy:62,inventory:{}})
  w.beasts=[spawnBeast('test','spider',233,633)]
  step(w,3)
  assert.ok(a.stats.counts.flee)
  assert.ok(a.stats.distance>=60)
  assert.ok(!a.memory.some(m=>m.text.includes('No clear escape')))
})

test('imminent starvation can outweigh another escape and keeps a reachable harvest in progress',()=>{
  const w=solo(),[a]=w.agents
  Object.assign(a,{energy:3,health:80,inventory:{},x:660,y:330})
  w.beasts=[spawnBeast('test','wolf',720,330)]
  step(w,.05)
  assert.equal(a.pending?.command.action,'gather')
  step(w,3.8)
  assert.ok(a.stats.counts.eat)
  assert.ok(a.energy>10)
})

test('unavoidable death is real and the last loss changes caution beyond the rolling memory and across saves',()=>{
  const w=solo(),[a]=w.agents
  const reserve=survivalState(w,a).reserve
  for(const n of w.nodes)n.amount=0
  Object.assign(a,{energy:0,health:1,inventory:{}})
  step(w,.4)
  assert.equal(a.alive,false)
  assert.equal(a.lastDeath.cause,'exhaustion')
  assert.equal(a.lastDeath.life,1)
  const copy=JSON.parse(JSON.stringify(w))
  step(copy,8)
  const reborn=copy.agents[0]
  assert.equal(reborn.lives,2)
  assert.ok(reborn.alive)
  reborn.memory=[]
  reborn.journal=[]
  assert.ok(survivalState(copy,reborn).reserve>reserve)
  assert.deepEqual(snapshot(copy).lastDeath,a.lastDeath)
  assert.match(promptFor(copy,0),/fear death more than anything/)
})
