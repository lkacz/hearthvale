import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,step,decide,promptFor} from '../public/sim.js'
import {chests,storageSnapshot,storageOptions,STORAGE_REACH} from '../public/storage.js'
import {CAPACITY,possessions,packSize,put} from '../public/experience.js'
import {passable,preview} from '../public/land.js'
import {chunk} from '../public/frontier.js'

const place=(a,s,dx=0)=>Object.assign(a,{x:s.x+dx,y:s.y})
const store=(item,target,want)=>({action:'store',item,target,want})
const withdraw=(item,target)=>({action:'withdraw',item,target})
const save=w=>JSON.parse(JSON.stringify(w))
const snapshot=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
const events=(w,type)=>w.events.filter(e=>e.type===type)

function world(count=1) {
  const w=createWorld({discovery:false,count,seed:71})
  for(const a of w.agents){
    Object.assign(a,{controlled:true,inventory:{},belongings:[],energy:95})
    place(a,w.stores[0],a.id*120)
  }
  step(w,0)
  w.beasts=[]
  return w
}

function fill(w,a,s,n) {
  for(let i=0;i<n;i++){
    put(a,'stone','gathered',w.time)
    assert.ok(decide(w,a.id,store('stone',s.id)))
    step(w,1.4)
  }
}

test('older saves gain three reachable village chests once, avoiding existing houses',()=>{
  const w=world(),[a]=w.agents
  const {x,y}=w.stores[0]
  place(a,w.stores[1])
  delete w.stores
  delete a.belongings
  a.inventory.apple=1
  w.houses.push({id:'h1',x,y:y+40,builder:0,progress:18,complete:true,completed:0,contributors:{0:18}})
  step(w,0)
  assert.deepEqual(w.stores.map(s=>s.id),['c1','c2','c3'])
  assert.ok(w.stores.every(s=>s.capacity===24 && !s.slots.length && passable(w,s.x,s.y)))
  assert.ok(w.stores[0].x!==x || w.stores[0].y!==y)
  assert.ok(decide(w,0,store('apple')))
  const before=structuredClone(w.stores)
  step(w,0)
  assert.deepEqual(w.stores,before)
  assert.equal(w.stores[1].slots[0].source,'carried')
  assert.deepEqual(a.inventory,{})
})

test('private deposits preserve the exact unit, including its provenance, and only the owner can withdraw',()=>{
  const w=world(2),[a,b]=w.agents,[s]=w.stores
  put(a,'tart','crafted',0)
  put(a,'tart','gift',0,b.id)
  assert.ok(decide(w,a.id,{...store('tart'),owner:b.id}))
  assert.deepEqual(possessions(a),[{item:'tart',source:'crafted',time:0}])
  assert.deepEqual(s.slots,[{item:'tart',source:'gift',time:0,from:b.id,owner:0,by:0,stored:0}])
  const before=structuredClone(w)
  const mine=snapshot(w,a.id),other=snapshot(w,b.id)
  assert.deepEqual(mine.storage,storageSnapshot(w,a))
  assert.deepEqual(mine.storage.find(c=>c.id===s.id).mine,{tart:1})
  assert.deepEqual(other.storage.find(c=>c.id===s.id),{id:s.id,xy:[s.x,s.y],free:23,mine:{},public:{}})
  assert.ok(!other.recent.some(text=>text.includes('stored tart')))
  assert.deepEqual(w,before)
  place(b,s,-STORAGE_REACH)
  assert.equal(decide(w,b.id,{...withdraw('tart',s.id),owner:a.id}),false)
  assert.deepEqual(b.inventory,{})
  assert.deepEqual(s.slots,before.stores[0].slots)
  step(w,1.4)
  assert.ok(decide(w,a.id,withdraw('tart')))
  assert.deepEqual(possessions(a),[{item:'tart',source:'crafted',time:0},{item:'tart',source:'gift',time:0,from:b.id}])
  assert.equal(s.slots.length,0)
  assert.deepEqual(events(w,'withdraw').map(e=>e.agentId),[a.id])
})

test('owners take their own unit before a public one and neighbors can collect a shared unit just once',()=>{
  const w=world(2),[a,b]=w.agents,[s]=w.stores
  put(a,'apple','starting',0)
  put(a,'apple','gathered',0)
  assert.ok(decide(w,0,store('apple',s.id,'public')))
  step(w,1.4)
  assert.ok(decide(w,0,store('apple',s.id)))
  assert.deepEqual(s.slots.map(u=>u.owner),[null,0])
  step(w,1.4)
  assert.deepEqual(snapshot(w,1).storage.find(c=>c.id===s.id).public,{apple:1})
  assert.ok(decide(w,0,withdraw('apple',s.id)))
  assert.equal(possessions(a)[0].source,'starting')
  assert.equal(s.slots[0].owner,null)
  place(b,s,STORAGE_REACH)
  assert.ok(decide(w,1,withdraw('apple')))
  assert.deepEqual(possessions(b),[{item:'apple',source:'shared',from:0,time:w.time}])
  assert.equal(s.slots.length,0)
  step(w,1.4)
  assert.equal(decide(w,1,withdraw('apple',s.id)),false)
  assert.equal(packSize(a)+packSize(b),2)
  assert.equal(events(w,'withdraw').length,2)
})

test('invalid requests, absent goods, a full pack and inaccessible destinations never transfer stock',()=>{
  for(const command of [store(),store('stone'),store('apple','c99'),store('apple','c1','everyone'),
    withdraw(),withdraw('wood','c1'),withdraw('apple','c1','public'),withdraw('apple','c99')]){
    const w=world(),[a]=w.agents
    a.inventory.apple=1
    assert.equal(decide(w,0,command),false)
    assert.deepEqual(a.inventory,{apple:1})
    assert.ok(!a.moving && w.stores.every(s=>!s.slots.length))
  }
  const w=world(),[a]=w.agents,[s]=w.stores
  a.inventory={wood:CAPACITY-1,apple:1}
  assert.ok(decide(w,0,store('apple')))
  put(a,'stone','gift',0)
  step(w,1.4)
  assert.equal(decide(w,0,withdraw('apple')),false)
  assert.equal(packSize(a),CAPACITY)
  assert.equal(s.slots.length,1)
  step(w,1)
  assert.ok(decide(w,0,store('wood')))
  step(w,1.4)
  place(a,s,STORAGE_REACH+1)
  a.energy=0
  assert.equal(decide(w,0,withdraw('apple')),false)
  assert.equal(a.moving,false)
  assert.equal(s.slots.length,2)
})

test('each village chest holds 24 units, an arriving deposit competes for the last space and the next trip finds another chest',()=>{
  const w=world(2),[a,b]=w.agents,[s]=w.stores
  fill(w,a,s,23)
  b.inventory.apple=1
  assert.ok(decide(w,1,store('apple')))
  assert.equal(b.pending.command.target,s.id)
  assert.equal(b.inventory.apple,1)
  put(a,'stone','gathered',w.time)
  assert.ok(decide(w,0,store('stone',s.id)))
  step(w,5)
  assert.equal(s.slots.length,24)
  assert.equal(events(w,'store').length,24)
  assert.equal(b.inventory.apple,1)
  assert.match(b.memory[0].text,/full/i)
  assert.equal(decide(w,1,store('apple',s.id)),false)
  step(w,1)
  assert.ok(decide(w,1,store('apple')))
  assert.notEqual(b.pending.command.target,s.id)
  assert.equal(snapshot(w,1).storage.find(c=>c.id===s.id).free,0)
})

test('a public withdrawal is rechecked on arrival, including after a mid-trip reload',()=>{
  const w=world(3),[a,b,c]=w.agents,[s]=w.stores
  a.inventory.apple=1
  assert.ok(decide(w,0,store('apple',s.id,'public')))
  assert.ok(decide(w,1,withdraw('apple')))
  step(w,.5)
  assert.equal(b.pending.command.target,s.id)
  assert.equal(b.inventory.apple,undefined)
  assert.ok(b.energy<95 && b.stats.distance>0)
  assert.equal(s.slots.length,1)
  place(c,s,-15)
  assert.ok(decide(w,2,withdraw('apple',s.id)))
  const copy=save(w)
  for(const v of [w,copy]){
    step(v,4)
    assert.equal(v.agents[1].moving,false)
    assert.equal(v.agents[1].inventory.apple,undefined)
    assert.equal(v.agents[2].inventory.apple,1)
    assert.equal(v.stores[0].slots.length,0)
    assert.equal(events(v,'withdraw').length,1)
  }
  assert.deepEqual(save(w),copy)
})

test('arrival rechecks pack space and whether the traveler still owns what they planned to deposit',()=>{
  const w=world(3),[a,b,c]=w.agents,[s]=w.stores
  place(c,s,145)
  a.inventory.apple=1
  b.inventory.wood=CAPACITY-1
  c.inventory.stone=1
  assert.ok(decide(w,a.id,store('apple',s.id,'public')))
  assert.ok(decide(w,b.id,withdraw('apple',s.id)))
  assert.ok(decide(w,c.id,{action:'give',target:'1',item:'stone'}))
  step(w,4)
  assert.equal(packSize(b),CAPACITY)
  assert.equal(b.inventory.apple,undefined)
  assert.equal(s.slots.length,1)
  place(b,s,120)
  place(c,s,145)
  assert.ok(decide(w,b.id,store('stone',s.id)))
  assert.ok(decide(w,c.id,{action:'steal',target:'1',item:'stone'}))
  step(w,4)
  assert.equal(b.inventory.stone,undefined)
  assert.equal(c.inventory.stone,1)
  assert.equal(s.slots.length,1)
  assert.equal(events(w,'store').length,1)
  assert.equal(events(w,'withdraw').length,0)
})

test('a remote camp uses no save space until a deposit, unloads safely and releases the record when empty',()=>{
  const w=world(),[a]=w.agents
  const camp=chunk(w.seed,-16,-12).camps[0]
  const id='c'+camp.x+','+camp.y
  const before=structuredClone(w)
  const seen=preview(w,camp.x-10,camp.y-10,camp.x+10,camp.y+10)
  assert.equal(chests(w,seen.camps).find(s=>s.id===id).capacity,12)
  assert.deepEqual(w,before)
  place(a,camp)
  step(w,0)
  w.beasts=[]
  assert.ok(snapshot(w,0).storage.some(s=>s.id===id && s.free===12))
  assert.equal(w.stores.length,3)
  put(a,'crystal','gathered',0)
  assert.ok(decide(w,0,store('crystal')))
  step(w,1.4)
  assert.equal(w.stores.length,4)
  assert.equal(w.stores.at(-1).id,id)
  place(a,w.stores[0])
  step(w,0)
  assert.ok(!w.live.includes('-16,-12'))
  assert.ok(!w.camps.some(c=>c.x===camp.x && c.y===camp.y))
  const owner=snapshot(w,0).storage.find(c=>c.id===id)
  assert.deepEqual(owner.mine,{crystal:1})
  assert.equal(owner.free,11)
  assert.equal(decide(w,0,withdraw('crystal',id)),false)
  const restored=save(w),[b]=restored.agents
  place(b,camp)
  step(restored,0)
  restored.beasts=[]
  step(restored,1)
  assert.equal(chests(restored).filter(c=>c.id===id).length,1)
  assert.ok(decide(restored,0,withdraw('crystal',id)))
  assert.deepEqual(possessions(b),[{item:'crystal',source:'gathered',time:0}])
  assert.equal(restored.stores.length,3)
  assert.equal(chests(restored).find(c=>c.id===id).slots.length,0)
})

test('camp deposits are bounded at twelve units independently of village storage',()=>{
  const w=world(),[a]=w.agents
  const camp=chunk(w.seed,-16,-12).camps[0]
  place(a,camp)
  step(w,0)
  w.beasts=[]
  const s=chests(w).find(c=>c.x===camp.x && c.y===camp.y)
  fill(w,a,s,12)
  put(a,'water','gathered',w.time)
  assert.equal(decide(w,0,store('water',s.id)),false)
  assert.deepEqual(a.inventory,{water:1})
  assert.equal(w.stores.find(c=>c.id===s.id).slots.length,12)
  assert.ok(w.stores.slice(0,3).every(c=>!c.slots.length))
})

test('death drops the pack and a private cache survives reload and rebirth',()=>{
  const w=world(2),[a,b]=w.agents,[s]=w.stores
  a.inventory={wood:1,wheat:1}
  assert.ok(decide(w,0,store('wheat')))
  Object.assign(a,{energy:0,health:.1})
  step(w,.2)
  assert.equal(a.alive,false)
  assert.deepEqual(w.nodes.filter(n=>n.dropped).map(n=>n.type),['wood'])
  place(b,s)
  assert.equal(decide(w,1,withdraw('wheat',s.id)),false)
  const restored=save(w),[reborn]=restored.agents
  step(restored,11)
  assert.equal(reborn.lives,2)
  assert.deepEqual(reborn.inventory,{})
  assert.equal(restored.stores[0].slots.length,1)
  assert.ok(decide(restored,0,withdraw('wheat',s.id)))
  for(let i=0;i<30 && reborn.moving;i++)step(restored,1)
  assert.deepEqual(reborn.inventory,{wheat:1})
  assert.equal(restored.stores[0].slots.length,0)
  assert.deepEqual(events(restored,'withdraw').map(e=>e.agentId),[0])
})

test('local options only include accessible stock and offer both sharing and private deposits for spares',()=>{
  const w=world(2),[a,b]=w.agents,[s]=w.stores
  a.inventory={water:1,fish:1}
  assert.ok(decide(w,0,store('fish')))
  step(w,1.4)
  assert.ok(decide(w,0,store('water',s.id,'public')))
  function options(person){
    const result=[]
    storageOptions(w,person,(weight,c)=>{if(weight>0 && c.target===s.id)result.push(c)})
    return result
  }
  assert.deepEqual(options(b),[withdraw('water',s.id)])
  assert.ok(options(a).some(c=>c.item==='fish'))
  b.inventory.wood=CAPACITY
  b.traits.agreeableness=100
  const before=structuredClone(w)
  const choices=options(b)
  assert.equal(choices.length,2)
  assert.ok(choices.every(c=>c.action==='store' && c.item==='wood'))
  assert.deepEqual(choices.map(c=>c.want),[undefined,'public'])
  assert.deepEqual(w,before)
})

test('survival walks to stored food, withdraws it and eats while model-controlled villagers choose for themselves',()=>{
  const w=world(),[a]=w.agents,[s]=w.stores
  a.inventory.porridge=1
  assert.ok(decide(w,0,store('porridge')))
  step(w,1.4)
  place(a,s,86)
  a.energy=12
  const controlled=save(w)
  controlled.decisionMode='codex'
  step(controlled,5)
  assert.equal(controlled.stores[0].slots.length,1)
  assert.equal(events(controlled,'withdraw').length,0)
  a.controlled=false
  step(w,.1)
  assert.equal(a.pending.command.action,'withdraw')
  assert.equal(a.pending.command.target,s.id)
  assert.deepEqual(a.inventory,{})
  step(w,4)
  assert.equal(s.slots.length,0)
  assert.ok(a.energy>50)
  assert.equal(events(w,'withdraw').length,1)
  assert.equal(events(w,'eat').length,1)
})

test('a neighbor in distress can recover from a public ration while another villager’s private food stays put',()=>{
  const w=world(2),[a,b]=w.agents,[s]=w.stores
  a.inventory={porridge:1,apple:1}
  assert.ok(decide(w,0,store('porridge')))
  step(w,1.4)
  assert.ok(decide(w,0,store('apple',s.id,'public')))
  place(b,s,-10)
  Object.assign(b,{controlled:false,energy:0,health:10})
  step(w,.3)
  assert.ok(b.alive && b.energy>20 && !b.distress)
  assert.equal(events(w,'withdraw').length,1)
  assert.equal(events(w,'eat').length,1)
  assert.deepEqual(s.slots.map(u=>u.item),['porridge'])
})

test('a full pack is cleared before a survival withdrawal',()=>{
  const w=world(),[a]=w.agents
  a.inventory.apple=1
  assert.ok(decide(w,0,store('apple')))
  step(w,1.4)
  Object.assign(a,{inventory:{stone:CAPACITY},energy:12,controlled:false})
  step(w,.1)
  assert.equal(packSize(a),CAPACITY-1)
  assert.equal(events(w,'withdraw').length,0)
  step(w,4)
  assert.equal(events(w,'withdraw').length,1)
  assert.equal(events(w,'eat').length,1)
  assert.equal(a.inventory.stone,CAPACITY-1)
  assert.ok(a.energy>30)
})

test('a collapsed villager chooses the legal apple over a larger meal carrying a lethal penalty',()=>{
  for(const action of ['eat','withdraw']){
    const w=world(),[a]=w.agents,[s]=w.stores
    a.inventory={apple:1,porridge:1}
    assert.ok(decide(w,0,store('porridge')))
    step(w,1.4)
    assert.ok(decide(w,0,store('apple')))
    step(w,1.4)
    assert.ok(decide(w,0,{action:'propose',target:action,item:'porridge',text:'Save the porridge for later.'}))
    step(w,3)
    assert.equal(w.constitution.active.length,1)
    Object.assign(a,{controlled:false,energy:0,health:3})
    step(w,1)
    assert.ok(a.alive && a.energy>20)
    assert.equal(w.constitution.violations.length,0)
    assert.deepEqual(s.slots.map(u=>u.item),['porridge'])
    assert.equal(events(w,'eat').length,1)
  }
})
