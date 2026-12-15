import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,step,clock,decide} from '../public/sim.js'
import {shelters} from '../public/map.js'
import {project,tripCost} from '../public/foresight.js'

// Keep the avatar stationary, with no external events or automatic meals.
function fixture(time=0,properties={}) {
  const w=createWorld({count:1,seed:77})
  const [a]=w.agents
  w.time=time
  Object.assign(a,{controlled:true,x:690,y:535,inventory:{},energy:80,health:43},properties)
  step(w,0)
  w.beasts=[]
  return w
}

function compare(w,seconds) {
  const [a]=w.agents
  const start=structuredClone(w)
  const prediction=project(w,a,seconds)
  assert.deepEqual(w,start)
  assert.deepEqual(project(w,a,seconds),prediction)
  step(w,prediction.seconds)
  const {hour}=clock(w)
  assert.equal(prediction.night,hour<6 || hour>=20)
  assert.ok(Math.abs(prediction.energy-a.energy)<.010001)
  assert.ok(Math.abs(prediction.health-a.health)<.010001)
  return prediction
}

test('a passive forecast uses current shelter and follows dusk, midnight and dawn',()=>{
  const ordinary=compare(fixture())
  assert.deepEqual(ordinary,{seconds:60,energy:60.8,health:100,night:false,warning:''})
  const sheltered=compare(fixture(0,shelters[0]))
  assert.ok(sheltered.energy>ordinary.energy)
  assert.equal(compare(fixture(217.35),5.45).night,true)
  assert.equal(compare(fixture(299),2).night,true)
  assert.equal(compare(fixture(415),10).night,false)
})

test('an active shift costs energy and only a finished site improves future shelter',()=>{
  const w=fixture(0,{x:444,y:386,inventory:{wood:2,stone:1},energy:96})
  assert.ok(decide(w,0,{action:'build',x:444,y:386}))
  compare(w,8)
  assert.ok(decide(w,0,{action:'work',target:'h1'}))
  compare(w,6)
  assert.ok(decide(w,0,{action:'work',target:'h1'}))
  compare(w,30)
  assert.ok(w.houses[0].complete)
})

test('the current rest ends on time, shock delays healing and reserves can stop it',()=>{
  const w=fixture(218,{shockUntil:220,...shelters[0]})
  assert.ok(decide(w,0,{action:'rest'}))
  assert.equal(compare(w,9).health,54.2)
  const low=compare(fixture(3,{energy:35.3}),2)
  assert.match(low.warning,/healing/)
  assert.ok(low.health>43 && low.health<45)
})

test('the forecast distinguishes collapse from death and never predicts a second life',()=>{
  const w=fixture(10,{health:20,energy:.32})
  const collapsed=compare(w,3)
  assert.equal(collapsed.energy,0)
  assert.ok(collapsed.health>0)
  assert.match(collapsed.warning,/run out/)
  const end=compare(w,60)
  assert.ok(end.seconds>0 && end.seconds<4)
  assert.match(end.warning,/Death/)
  assert.equal(w.agents[0].alive,false)
  const dead=project(w,w.agents[0],60)
  assert.equal(dead.seconds,0)
  assert.match(dead.warning,/ended/)
  assert.equal(dead.health,0)
})

test('zero duration is a snapshot and invalid horizons are rejected',()=>{
  const w=fixture(),[a]=w.agents
  assert.equal(compare(w,0).energy,80)
  for(const time of [-1,NaN,Infinity])assert.throws(()=>project(w,a,time),RangeError)
})

test('trip estimates account for pack weight, darkness and partial travel bonuses',()=>{
  const w=fixture(10,{inventory:{wood:2}})
  const [a]=w.agents
  const path=[{x:736,y:535},{x:736,y:581}]
  const api={distance:(p,q)=>Math.hypot(p.x-q.x,p.y-q.y),load:a=>a.inventory.wood}
  const base=tripCost(w,a,path,false,api)
  assert.equal(base.seconds,2)
  assert.ok(Math.abs(base.cost-(92*.032*1.16+3.8*.32))<1e-8)
  assert.ok(tripCost(w,a,path,true,api).cost>base.cost)
  Object.assign(a,{webbedUntil:11,hydratedUntil:11,sledRemaining:46})
  const start=structuredClone(a)
  const mixed=tripCost(w,a,path,false,api)
  assert.equal(mixed.seconds,2.25)
  const expected=.032*(.75*(46-.5*34.5)+1.16*46)+.32*(2.25+1.8)
  assert.ok(Math.abs(mixed.cost-expected)<1e-8)
  assert.deepEqual(a,start)
})
