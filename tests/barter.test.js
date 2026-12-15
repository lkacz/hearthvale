import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, decide, FOOD, promptFor, step } from '../public/sim.js'
import { shelters } from '../public/map.js'

function controlled(count=2) {
  const w=createWorld({discovery:false,count,seed:3})
  for (const a of w.agents) Object.assign(a,{controlled:true,inventory:{},energy:90})
  return w
}
function market(count=2) {
  const w=controlled(count)
  for (const a of w.agents) Object.assign(a,{x:540+a.id*70,y:475})
  return w
}

test('a private recipe stays with the recipient until they choose to teach it publicly',()=>{
  const w=market(4), [,b,c,d]=w.agents
  d.x=1120
  assert.ok(decide(w,0,{action:'share',item:'chowder',target:b.name}))
  assert.match(promptFor(w,1),/mushroom \+ fish/)
  assert.doesNotMatch(promptFor(w,2),/mushroom \+ fish/)
  assert.equal(c.recipes.includes('chowder'),false)
  assert.ok(decide(w,1,{action:'share',item:'chowder'}))
  assert.ok(c.recipes.includes('chowder'))
  assert.equal(c.ties[b.id].talks,1)
  assert.match(c.journal[0].text,/chowder/)
  assert.ok(!d.ties[b.id])
  const well=w.nodes.find(n=>n.type==='water' && !n.zone)
  assert.ok(decide(w,2,{action:'share',item:well.id,target:'1'}))
  assert.equal(b.tips[0].id,well.id)
  assert.equal(w.agents[0].tips.length,0)
  assert.match(promptFor(w,1),/Reports .*resource/)
})

test('one villager sells a lesson for wheat and later buys a different lesson for goods',()=>{
  const w=market(), [a,b]=w.agents
  b.inventory.wheat=1
  assert.ok(decide(w,0,{action:'offer',item:'recipe:chowder',want:'wheat',target:'1'}))
  assert.ok(decide(w,1,{action:'accept',target:'0'}))
  assert.deepEqual(b.inventory,{})
  assert.deepEqual(a.inventory,{wheat:1})
  assert.ok([a,b].every(p=>p.recipes.includes('chowder')))
  step(w,4)
  assert.ok(decide(w,0,{action:'offer',item:'wheat',want:'recipe:cordial',target:'1'}))
  assert.ok(decide(w,1,{action:'accept',target:'0'}))
  assert.deepEqual(b.inventory,{wheat:1})
  assert.deepEqual(a.inventory,{})
  assert.ok([a,b].every(p=>p.recipes.includes('cordial')))
  assert.equal(a.ties[1].trades,2)
  assert.equal(w.offers.length,0)
  step(w,4)
  assert.equal(decide(w,0,{action:'offer',item:'recipe:chowder',want:'wheat',target:'1'}),false)
})

test('full packs permit lesson swaps, but a lesson cannot make room for incoming goods',()=>{
  const w=market(), [a,b]=w.agents
  a.inventory={apple:6}
  b.inventory={fish:6}
  assert.ok(decide(w,0,{action:'offer',item:'recipe:chowder',want:'fish',target:'1'}))
  assert.equal(decide(w,1,{action:'accept',target:'0'}),false)
  assert.ok(!b.recipes.includes('chowder'))
  assert.deepEqual(b.inventory,{fish:6})
  step(w,4)
  assert.ok(decide(w,0,{action:'offer',item:'apple',want:'recipe:cordial',target:'1'}))
  assert.equal(decide(w,1,{action:'accept',target:'0'}),false)
  assert.ok(!a.recipes.includes('cordial'))
  assert.deepEqual(a.inventory,{apple:6})
  step(w,4)
  assert.ok(decide(w,0,{action:'offer',item:'recipe:chowder',want:'recipe:cordial',target:'1'}))
  assert.ok(decide(w,1,{action:'accept',target:'0'}))
  assert.deepEqual(a.inventory,{apple:6})
  assert.deepEqual(b.inventory,{fish:6})
  assert.ok(a.recipes.includes('cordial') && b.recipes.includes('chowder'))
})

test('a buyer who learns the recipe in transit never pays for a duplicate',()=>{
  const w=controlled(4), [a,b]=w.agents
  b.inventory.water=1
  assert.ok(decide(w,0,{action:'offer',item:'recipe:chowder',want:'water',target:'1'}))
  assert.ok(decide(w,1,{action:'accept',target:'0'}))
  assert.equal(b.moving,true)
  assert.ok(decide(w,3,{action:'share',item:'chowder',target:'1'}))
  step(w,14)
  assert.equal(w.offers.length,0)
  assert.equal(b.moving,false)
  assert.deepEqual(a.inventory,{})
  assert.deepEqual(b.inventory,{water:1})
  assert.equal(b.recipes.filter(k=>k==='chowder').length,1)
  assert.equal(w.events.filter(e=>e.type==='trade').length,0)
})

test('shared knowledge survives death, respawn and save restoration while goods drop',()=>{
  const w=market(), [,b]=w.agents
  b.inventory.apple=1
  assert.ok(decide(w,0,{action:'share',item:'chowder',target:'1'}))
  Object.assign(b,{energy:0,health:.1})
  step(w,.2)
  assert.equal(b.alive,false)
  const saved=JSON.parse(JSON.stringify(w))
  step(saved,11)
  const student=saved.agents[1]
  assert.equal(student.lives,2)
  assert.deepEqual(student.inventory,{})
  assert.ok(saved.nodes.some(n=>n.dropped && n.type==='apple'))
  student.inventory={fish:1,mushroom:1}
  assert.ok(decide(saved,1,{action:'craft',item:'chowder'}))
  assert.deepEqual(student.inventory,{chowder:1})
})

test('water and wheat make a compact, higher-energy meal with shelter and fire bonuses',()=>{
  const w=controlled(1), [a]=w.agents
  Object.assign(a,shelters[0],{inventory:{water:1,wheat:1,wood:1},energy:10})
  assert.ok(decide(w,0,{action:'craft',item:'porridge'}))
  assert.deepEqual(a.inventory,{porridge:1,wood:1})
  step(w,3.2)
  const before=a.energy
  assert.ok(decide(w,0,{action:'eat',item:'porridge',want:'wood'}))
  assert.ok(FOOD.porridge>FOOD.water+FOOD.wheat)
  assert.equal(a.energy,before+(FOOD.porridge+10)*1.25)
  assert.deepEqual(a.inventory,{})
})

test('an ingredient gathered across a generated boundary can lead to discovery and teaching',()=>{
  const w=controlled(2), [a,b]=w.agents
  const apple=w.nodes.find(n=>n.zone && n.type==='apple' && n.y<0)
  const initial=apple.amount
  a.inventory.wheat=1
  assert.ok(decide(w,0,{action:'gather',target:apple.id}))
  step(w,24)
  assert.ok(a.y<0 && a.stats.distance>500)
  assert.equal(apple.amount,initial-2)
  assert.deepEqual(a.inventory,{wheat:1,apple:2})
  assert.ok(decide(w,0,{action:'discover',item:'apple',want:'wheat'}))
  assert.deepEqual(a.inventory,{tart:1,apple:1})
  assert.equal(a.stats.counts.discover,1)
  step(w,3.2)
  assert.ok(decide(w,0,{action:'share',item:'tart',target:'1'}))
  assert.ok(b.recipes.includes('tart'))
})
