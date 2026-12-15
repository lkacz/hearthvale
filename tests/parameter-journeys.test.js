import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,step} from '../public/sim.js'
import {stream} from '../public/land.js'
import {chunk} from '../public/frontier.js'
import {setParameters} from '../public/parameters.js'

function leaveRegion(){
  const w=createWorld({count:1,seed:33,discovery:false})
  const [a]=w.agents,home={x:a.x,y:a.y}
  const beast=w.beasts.find(b=>b.zone)
  const node=w.nodes.find(n=>n.zone===beast.zone)
  a.controlled=true
  w.time=230
  beast.health=0
  beast.returnAt=w.time+125
  node.amount=0
  Object.assign(a,chunk(w.seed,10,-10).center)
  stream(w)
  assert.ok(w.sleeping[beast.zone])
  return {w,home,beast,node}
}

test('fast nocturnal regrowth cannot erase a retreat deadline on returning to a sleeping region',()=>{
  const {w,home,beast,node}=leaveRegion()
  setParameters(w,{growth:500,nightGrowth:300,drain:0,wildlife:0})
  step(w,40)
  assert.ok(w.growthTime>500 && w.time<beast.returnAt)
  const copy=JSON.parse(JSON.stringify(w))
  Object.assign(copy.agents[0],home)
  stream(copy)
  assert.equal(copy.nodes.find(n=>n.id===node.id).amount,node.max)
  const returning=copy.beasts.find(b=>b.id===beast.id)
  assert.equal(returning.health,0)
  assert.equal(returning.returnAt,beast.returnAt)
  step(copy,85)
  assert.equal(returning.health,100)
})

test('zero regrowth preserves empty stocks without keeping every wildlife record forever',()=>{
  const {w,home,beast,node}=leaveRegion()
  const onlyWildlife=Object.keys(w.sleeping).find(key=>!Object.keys(w.sleeping[key].stocks).length)
  assert.ok(onlyWildlife)
  setParameters(w,{growth:0})
  w.time+=501
  Object.assign(w.agents[0],chunk(w.seed,15,-11).center)
  stream(w)
  assert.equal(w.sleeping[onlyWildlife],undefined)
  assert.ok(w.sleeping[beast.zone])
  Object.assign(w.agents[0],home)
  stream(w)
  assert.equal(w.nodes.find(n=>n.id===node.id).amount,0)
  assert.equal(w.beasts.find(b=>b.id===beast.id).health,100)
})

function hungry(energy){
  const w=createWorld({count:1,seed:71,discovery:false}),[a]=w.agents,[s]=w.stores
  Object.assign(a,{inventory:{},belongings:[],energy,x:s.x+100,y:s.y,until:0})
  w.beasts=[]
  s.slots.push({item:'apple',owner:a.id,by:a.id,source:'starting',stored:0,time:0})
  w.nodes=[{id:'n1',amount:3,max:3,type:'apple',growth:0,x:a.x,y:a.y}]
  return w
}

test('a hungry local villager skips unaffordable storage trips and can use a free route even at one energy',()=>{
  const costly=hungry(12),free=hungry(1)
  setParameters(costly,{drain:0,travel:20})
  setParameters(free,{drain:0,travel:0})
  step(costly,.1)
  step(free,.1)
  assert.equal(costly.agents[0].inventory.apple,1)
  assert.equal(costly.stores[0].slots.length,1)
  assert.equal(free.agents[0].pending.command.action,'withdraw')
  step(free,4)
  assert.equal(free.stores[0].slots.length,0)
  assert.ok(free.agents[0].energy>1)
})

test('storage survival estimates include the walking speed, current night drain and withdrawal duration',()=>{
  const w=hungry(11.6)
  setParameters(w,{travel:0,drain:1,speed:10,night:5})
  const night=structuredClone(w)
  night.time=230
  // 100 px at 10 px/s plus 1.3 s to withdraw, within the daytime budget.
  step(w,.1)
  step(night,.1)
  assert.equal(w.agents[0].pending.command.action,'withdraw')
  assert.equal(night.agents[0].inventory.apple,1)
})
