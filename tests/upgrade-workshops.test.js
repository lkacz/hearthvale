import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor} from '../public/sim.js'
import {startModel} from '../public/control.js'
import {shelters} from '../public/map.js'
import {put} from '../public/experience.js'
import {learnFormula} from '../public/exchange.js'
import {discoveryView} from '../public/discovery.js'
import {bakeSurplus,deviceAt} from '../public/industry.js'

function fitted(item='pump',count=2){
  const w=createWorld({count,seed:71,discovery:true})
  startModel(w,w.agents.map(a=>a.id))
  for(const a of w.agents)Object.assign(a,shelters[0],{inventory:{},belongings:[],energy:78})
  step(w,0)
  put(w.agents[0],item,'crafted',w.time)
  assert.ok(decide(w,0,{action:'drop',item,target:'s1'}))
  return w
}
const experiment={action:'discover',item:'pump',want:'mill',target:'s1'}
const cottage=(w,a)=>discoveryView(w,a).cottages.find(h=>h.id==='s1')

function rejectIntact(w,a,command){
  const state=()=>({inventory:a.inventory,belongings:a.belongings,recipes:a.recipes,workshops:w.workshops})
  const before=structuredClone(state())
  assert.ok(a.ready)
  assert.equal(decide(w,a.id,command),false)
  assert.deepEqual(state(),before)
}

test('a visitor can experiment at the edge of a workshop without being told the outcome',()=>{
  const w=fitted(),[owner,a]=w.agents
  Object.assign(w.workshops.s1.pump,{uses:7,irrigated:7})
  a.y+=64
  put(a,'mill','crafted',w.time)
  assert.equal(cottage(w,a).inReach,true)
  const prompt=promptFor(w,a.id)
  assert.match(prompt,/discover or craft with target=cottage ID/)
  assert.doesNotMatch(prompt,/greenhouse|granary|bakery|clinic|irrigat|baking/i)
  assert.ok(decide(w,a.id,experiment))
  assert.deepEqual(a.inventory,{})
  assert.deepEqual(a.belongings,[])
  assert.equal(a.recipeSources.greenhouse.source,'discovered')
  assert.ok(!owner.recipes.includes('greenhouse'))
  assert.deepEqual(Object.keys(w.workshops.s1),['greenhouse'])
  const device=w.workshops.s1.greenhouse
  assert.equal(device.builder,a.id)
  assert.equal(device.previousBuilder,owner.id)
  assert.equal(device.uses,7)
  assert.equal(device.irrigated,7)
  assert.equal(device.breadMade,0)
})

test('a mill from an old save can be the second part and keeps its production history',()=>{
  const w=fitted('mill'),a=w.agents[1]
  w.workshops.s1.mill.uses=4
  put(a,'pump','crafted',w.time)
  put(a,'mill','crafted',w.time)
  assert.ok(decide(w,a.id,experiment))
  assert.deepEqual(a.inventory,{mill:1})
  const device=w.workshops.s1.greenhouse
  assert.equal(device.uses,4)
  assert.equal(device.breadMade,4)
  assert.equal(device.irrigated,0)
})

test('crafting a granary preserves the tray, service history and bake clock through reload',()=>{
  const w=fitted('greenhouse'),[owner,a]=w.agents
  Object.assign(w.workshops.s1.greenhouse,{uses:5,irrigated:4,breadMade:1})
  w.time=60
  bakeSurplus(w)
  const trays=world=>world.nodes.filter(n=>n.millId==='s1')
  const [loaf]=trays(w)
  assert.equal(loaf.amount,1)
  assert.equal(loaf.max,1)
  const id=loaf.id
  w.time=76
  put(a,'bakery','crafted',w.time)
  assert.ok(learnFormula(a,'granary','shared',w.time,owner.id))
  assert.ok(decide(w,a.id,{action:'craft',item:'granary',target:'s1'}))
  assert.deepEqual(a.inventory,{})
  assert.deepEqual(Object.keys(w.workshops.s1),['granary'])
  const saved=JSON.parse(JSON.stringify(w))
  const device=saved.workshops.s1.granary
  assert.equal(device.builder,a.id)
  assert.equal(device.previousBuilder,owner.id)
  assert.equal(device.uses,6)
  assert.equal(device.irrigated,4)
  assert.equal(device.breadMade,2)
  assert.equal(device.lastBake,60)
  const stock=()=>saved.nodes.filter(n=>n.type==='wheat').reduce((sum,n)=>sum+n.amount,0)
  const wheat=stock()
  for(const [time,amount] of [[76,1],[89.9,1],[90,2],[120,3],[150,3]]){
    saved.time=time
    bakeSurplus(saved)
    assert.equal(trays(saved).length,1)
    const [tray]=trays(saved)
    assert.equal(tray.id,id)
    assert.equal(tray.millKind,'granary')
    assert.equal(tray.max,3)
    assert.equal(tray.amount,amount)
    assert.equal(stock(),wheat-(amount-1))
  }
})

test('invalid recipes, missing parts and unknown cottages never consume a loose or installed part',()=>{
  for(const [items,command] of [
    [['stone'],{...experiment,want:'stone'}],
    [['stone','ore'],{...experiment,item:'stone',want:'ore'}],
    [[],experiment],
    [['mill'],{...experiment,target:null}],
    [['mill','pump'],{...experiment,target:'s99'}]
  ]){
    const w=fitted(),a=w.agents[1]
    for(const item of items)put(a,item,'crafted',w.time)
    rejectIntact(w,a,command)
  }
})

for(const blocked of ['out of range','full'])
  test('a visible but '+blocked+' workshop cannot be upgraded even with spare parts',()=>{
    const w=fitted('pump',blocked==='full'?4:2),a=w.agents.at(-1)
    if(blocked==='out of range')a.y+=65
    put(a,'mill','crafted',w.time)
    put(a,'pump','crafted',w.time)
    assert.equal(cottage(w,a).inReach,false)
    assert.ok(learnFormula(a,'greenhouse','shared',w.time,0))
    rejectIntact(w,a,{action:'craft',item:'greenhouse',target:'s1'})
  })

test('two simultaneous experiments cannot spend the same installed part or fall back to a spare',()=>{
  const w=fitted('pump',3),[,a,b]=w.agents
  for(const visitor of [a,b])put(visitor,'mill','crafted',w.time)
  put(b,'pump','crafted',w.time)
  assert.equal(cottage(w,b).device,'pump')
  assert.ok(decide(w,a.id,experiment))
  assert.equal(deviceAt(w,'s1'),'greenhouse')
  rejectIntact(w,b,experiment)
})
