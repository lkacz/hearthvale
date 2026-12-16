import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,step,decide,observerLaw,promptFor} from '../public/sim.js'
import {startModel} from '../public/control.js'
import {travelEnergy} from '../public/benefits.js'
import {project,tripCost} from '../public/foresight.js'
import {packSize,CAPACITY} from '../public/experience.js'
import {gatherUnits} from '../public/gather-rule.js'
import {healthRisk} from '../public/constitution.js'

const plot={x:444,y:386}
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,expected+' expected, got '+actual)
const api={distance:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),load:packSize}
function village(inventory={},count=1){
  const w=createWorld({count,seed:71,discovery:true})
  startModel(w,w.agents.map(a=>a.id))
  for(const a of w.agents)Object.assign(a,{...plot,x:plot.x+a.id*100,
    inventory:a.id?{}:{...inventory},belongings:[],energy:85})
  step(w,0)
  w.beasts=[]
  return w
}

// A 46px clear path normally takes one second, followed by 1.8s gathering.
// Compare the estimate against the engine in a controlled world, with
// nobody crossing a doorway, changing jobs or picking up a title.
function checkTrip(w,expectedTravel,seconds=1){
  const [a]=w.agents,n=w.nodes[0]
  Object.assign(n,{x:a.x+46,y:a.y})
  const projected=tripCost(w,a,[n],false,api)
  near(projected.seconds,seconds)
  near(projected.cost,expectedTravel+.32*(seconds+1.8))
  const before=a.energy
  assert.ok(decide(w,0,{action:'gather',target:n.id}))
  step(w,seconds+1.8)
  near(a.stats.distance,46)
  near(before-a.energy,projected.cost)
  assert.ok(a.inventory.apple)
}

test('vehicles replace the load surcharge, choose the best rig, and match the actual trip projection',()=>{
  for(const [item,factor] of Object.entries({chariot:.6,hoist:.5,crane:.5,wagon:.4,caravan:.3,pavilion:.6})){
    const w=village({[item]:1,wood:3})
    w.agents[0].sledRemaining=23
    checkTrip(w,46*.032*factor)
  }
  const w=village({chariot:1,wagon:1,cart:1,caravan:1})
  w.agents[0].hydratedUntil=35
  checkTrip(w,46*.032*.3*.5)
})

test('a worn sled discounts only its remaining distance, including the last partial tick',()=>{
  const w=village({stone:2})
  w.agents[0].sledRemaining=12.3
  checkTrip(w,.032*(12.3*.75+(46-12.3)*1.16))
  assert.equal(w.agents[0].sledRemaining,0)
})

test('the trip estimate stops counting a stationary caravan once the traveller leaves its range',()=>{
  const w=village({wood:1},2),[a,b]=w.agents
  Object.assign(b,{x:a.x-60,y:a.y,inventory:{caravan:1}})
  // The fifth movement tick still ends within 85 px of the companion.
  checkTrip(w,.032*1.08*(23*.75+23))
})

test('hydration expiring during a tick discounts exactly the wet portion of a wagon journey',()=>{
  for(const expiry of [.5,.53,1]){
    const w=village({wagon:1})
    w.agents[0].hydratedUntil=expiry
    checkTrip(w,.032*46*.4*(1-.5*expiry))
  }
})

test('a slowed traveller uses the correct wet distance before and after the web wears off',()=>{
  for(const expiry of [.35,.53]){
    const w=village({wagon:1})
    Object.assign(w.agents[0],{hydratedUntil:expiry,webbedUntil:.4})
    const wet=34.5*Math.min(.4,expiry)+46*Math.max(0,expiry-.4)
    checkTrip(w,.032*.4*(46-.5*wet),1.1)
  }
})

test('caravan travel savings apply once, and only with a living, visible companion in range',()=>{
  const w=village({stone:1},3),[a,b,c]=w.agents
  Object.assign(b,{x:a.x+23,y:a.y+50,inventory:{caravan:1}})
  Object.assign(c,{x:a.x+23,y:a.y-50,inventory:{caravan:1}})
  const base=46*.032*1.08
  checkTrip(w,base*.75)
  const cost=()=>travelEnergy(w,a,46,0,packSize(a))
  const loaded=46*.032*(1+packSize(a)*.08)
  c.alive=false
  Object.assign(b,{x:a.x+85,y:a.y})
  near(cost(),loaded*.75)
  b.x++
  near(cost(),loaded)
  b.x=a.x+50
  b.health=0
  near(cost(),loaded)
  // Both positions are walkable but the corner of the well cuts sight.
  Object.assign(a,{x:695,y:423})
  Object.assign(b,{x:730,y:384,health:100})
  near(cost(),loaded)
})

test('collection tools respect storage, stock and natural sources, without duplicating bonuses',()=>{
  const count=(inventory,type,props={})=>gatherUnits({inventory},{type,amount:6,...props})
  for(const gear of ['basket','wagon','caravan']){
    assert.equal(count({[gear]:1},'wheat'),2)
    assert.equal(count({[gear]:1},'apple',{zone:'0,-1'}),3)
    for(const type of ['fiber','water','stone','wood'])
      assert.equal(count({[gear]:1},type,{zone:'0,-1'}),1)
  }
  assert.equal(count({basket:1,wagon:1,caravan:1},'fish',{zone:'0,-1'}),3)
  for(const type of ['ore','amber','crystal','stone','pearl']){
    assert.equal(count({drill:1},type),2)
    assert.equal(count({hoist:1},type),3)
    assert.equal(count({crane:1},type),3)
    assert.equal(count({drill:1,crane:1,hoist:1},type),3)
    assert.equal(count({hoist:1},type,{amount:2}),2)
    assert.equal(count({hoist:1},type,{dropped:true}),1)
    assert.equal(count({hoist:1,wood:CAPACITY-2},type),2)
    assert.equal(count({hoist:1,wood:CAPACITY-1},type),1)
  }
  assert.equal(count({axe:1,crane:1},'wood'),3)
  assert.equal(count({hoist:1},'wood'),1)
})

test('daily law checks, the learning record and actual stock agree on a three-unit harvest',()=>{
  const w=village({hoist:1}),[a]=w.agents,n=w.nodes[0]
  Object.assign(n,{...plot,type:'ore',amount:6,max:6})
  const command={action:'gather',target:n.id}
  const {entry,error}=observerLaw(w,{mode:'divine',kind:'charter',text:'Limit ore collection.',
    criteria:{break:'gather',gather:{period:'day',item:'ore',count:3}},
    consequences:{penalty:{timing:'each',health:12},reward:{timing:'each',energy:5}}})
  assert.ok(entry,error)
  assert.equal(healthRisk(w,a,command,false,false),12)
  assert.ok(decide(w,0,command))
  assert.equal(n.amount,3)
  assert.equal(a.inventory.ore,3)
  assert.equal(w.constitution.violations.length,1)
  step(w,2)
  const view=JSON.parse(promptFor(w,0).split('\nWorld data\n')[1])
  assert.equal(view.learning.recent[0].units,3)
  assert.equal(view.constitution.active[0].gatherProgress.gathered,3)
  assert.equal(view.constitution.active[0].gatherProgress.complete,true)
  assert.equal(healthRisk(w,a,command,false,false),0)
  assert.ok(decide(w,0,command))
  assert.equal(a.inventory.ore,6)
  assert.equal(n.amount,0)
  assert.equal(packSize(a),CAPACITY)
  assert.equal(w.constitution.violations.length,1)
})

test('cloak and tent save energy at night, with a separate rest effect and matching forecasts',()=>{
  for(const [inventory,night,rest,factor] of [
    [{cloak:1},false,false,1],
    [{cloak:1},true,false,.6],
    [{tent:1},false,true,.4],
    [{tent:1},true,true,.6*.4],
    [{tent:1,cloak:1},true,true,.6*.4],
  ]){
    const w=village(inventory),[a]=w.agents
    if(night)w.time=230
    if(rest)assert.ok(decide(w,0,{action:'rest'}))
    const expected=project(w,a,5)
    step(w,5)
    near(85-a.energy,5*.32*(night?1.6:1)*(rest?.3:1)*factor)
    near(expected.energy,+a.energy.toFixed(2))
  }
})

test('a crane completes an 18-unit house in nine seconds and charges actual labour after reload',()=>{
  const w=village({wood:2,stone:1,crane:1}),[a]=w.agents
  assert.ok(decide(w,0,{action:'build',...plot}))
  assert.deepEqual(a.inventory,{crane:1})
  step(w,6)
  assert.equal(w.houses[0].progress,12)
  assert.equal(w.houses[0].complete,false)
  const saved=JSON.parse(JSON.stringify(w)),worker=saved.agents[0],h=saved.houses[0]
  assert.ok(decide(saved,0,{action:'work',target:h.id}))
  assert.equal(worker.construction.remaining,3)
  const expected=project(saved,worker,4)
  step(saved,4)
  assert.equal(h.progress,18)
  assert.equal(h.completed,9)
  assert.equal(h.contributors[0],9)
  assert.equal(h.complete,true)
  near(85-worker.energy,9+9*.32+.32*.45)
  near(expected.energy,+worker.energy.toFixed(2))
})
