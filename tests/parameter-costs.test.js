import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor} from '../public/sim.js'
import {setParameters} from '../public/parameters.js'
import {shelters} from '../public/map.js'
import {packSize} from '../public/experience.js'
import {project,tripCost} from '../public/foresight.js'
import {housingSnapshot} from '../public/housing.js'
import {startModel} from '../public/control.js'

const plot={x:444,y:386}
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,expected+' expected, got '+actual)
const api={distance:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),load:packSize}
function village(settings={},count=1){
  const w=createWorld({count,seed:71,discovery:false})
  startModel(w,w.agents.map(a=>a.id))
  setParameters(w,settings)
  for(const a of w.agents)Object.assign(a,{...plot,x:plot.x+a.id*100,
    inventory:{},belongings:[],energy:80,health:43})
  step(w,0)
  w.beasts=[]
  return w
}
function compare(w,seconds,energy,health){
  const [a]=w.agents,snapshot=structuredClone(w)
  const forecast=project(w,a,seconds)
  assert.deepEqual(w,snapshot)
  step(w,seconds)
  near(a.energy,energy)
  near(a.health,health)
  assert.ok(Math.abs(forecast.energy-energy)<.00501)
  assert.ok(Math.abs(forecast.health-health)<.00501)
  return forecast
}

test('travel rate, pack cost and speed apply only to the remainder of an active journey',()=>{
  const w=village({speed:40,travel:10,load:25,drain:0}),[a]=w.agents
  a.inventory={wood:2}
  assert.ok(decide(w,0,{action:'move',x:plot.x+90,y:plot.y}))
  step(w,1)
  near(a.stats.distance,40)
  near(a.energy,74)
  setParameters(w,{speed:50,travel:4,load:0,drain:0})
  assert.equal(tripCost(w,a,a.path,false,api).seconds,1)
  step(w,1)
  near(a.stats.distance,90)
  near(a.energy,72)
})

test('custom speed drives both web duration and partial hydration costs, including travel with a caravan',()=>{
  for(const group of [false,true]){
    const w=village({speed:60,travel:5,load:20,drain:.6},group?2:1),[a,b]=w.agents
    Object.assign(a,{inventory:{wood:1},webbedUntil:.4,hydratedUntil:.5})
    if(group)Object.assign(b,{x:a.x+30,y:a.y+40,inventory:{caravan:1}})
    const n=w.nodes[0]
    Object.assign(n,{x:a.x+60,y:a.y})
    // The first 18 px are webbed, and a further 6 px are still hydrated.
    const expected=.6*2.9+.05*1.2*(60-.5*24)*(group?.75:1)
    const estimate=tripCost(w,a,[n],false,api)
    near(estimate.seconds,1.1)
    near(estimate.cost,expected)
    assert.ok(decide(w,0,{action:'gather',target:n.id}))
    step(w,2.9)
    near(a.stats.distance,60)
    near(a.energy,80-expected)
  }
})

test('a rest in a shelter reflects the current night costs and both configurable recovery rates',()=>{
  const w=village({drain:1,night:2,rest:25,shelter:50,restHealing:4.5}),[a]=w.agents
  w.time=225
  Object.assign(a,shelters[0])
  assert.ok(decide(w,0,{action:'rest'}))
  compare(w,2,79.5,52)
  setParameters(w,{threshold:80,drain:1,night:0})
  compare(w,8,79.5,52)
  setParameters(w,{threshold:60,healing:2.5,drain:0})
  compare(w,2,79.5,57)
  w.workshops={s1:{clinic:{}}}
  setParameters(w,{threshold:100,drain:0})
  compare(w,2,79.5,59)
})

test('zero exhaustion suspends further damage without restoring health or predicting death',()=>{
  const w=village({exhaustion:0}),[a]=w.agents
  a.energy=0
  assert.equal(compare(w,5,0,43).warning,'Already out of energy.')
  setParameters(w,{exhaustion:2.5})
  assert.match(compare(w,2,0,38).warning,/2\.5 per second/)
  assert.match(project(w,a,60).warning,/Death in 15\.2s/)
})

test('a free shift still advances construction and later rate changes affect the same shift',()=>{
  const w=village({drain:0,work:0,healing:0}),[a]=w.agents
  a.inventory={wood:2,stone:1}
  assert.ok(decide(w,0,{action:'build',...plot}))
  compare(w,2,80,43)
  near(w.houses[0].progress,2)
  setParameters(w,{drain:0,work:2.5,healing:0})
  assert.equal(housingSnapshot(w,a).recipe.cost,2.5)
  assert.match(promptFor(w,0),/Each worker spends 2\.5 extra energy/)
  compare(w,3,72.5,43)
  near(w.houses[0].progress,5)
  a.energy=1
  compare(w,1,0,40.2)
  near(w.houses[0].progress,5.4)
  w.discovery=true
  assert.equal(housingSnapshot(w,a).recipe,undefined)
})

test('the nutrition setting changes a feast shared with nearby villagers',()=>{
  const w=village({nutrition:150},2),[a,b]=w.agents
  a.inventory={feast:1}
  Object.assign(b,{x:a.x+40,energy:20})
  assert.ok(decide(w,0,{action:'eat',item:'feast'}))
  near(b.energy,57.5)
})
