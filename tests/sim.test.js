import test from 'node:test'
import assert from 'node:assert/strict'
import { addAgent, clock, createWorld, decide, FOOD, promptFor, sanitize, sheltered, statsFor, step } from '../public/sim.js'
import { resources, shelters, spawns, walkable } from '../public/map.js'
import {passable} from '../public/land.js'

function controlled(count=1) {
  const world = createWorld({discovery:false,seed:71, count})
  for (const a of world.agents) Object.assign(a,{controlled:true, inventory:{},energy:80})
  return world
}

test('population can grow past ten, inherits five traits and reproduces from a seed', () => {
  const w=createWorld({seed:91})
  assert.equal(w.agents.length,10)
  assert.deepEqual(clock(w),{day:1,hour:9,minute:0})
  assert.deepEqual(clock({time:300}),{day:2,hour:0,minute:0})
  assert.deepEqual(clock({time:480}),{day:2,hour:9,minute:0})
  while (w.agents.length<42) addAgent(w)
  assert.equal(new Set(w.agents.map(a=>a.name)).size,42)
  assert.deepEqual(w,createWorld({seed:91,count:42}))
  assert.notDeepEqual(w.agents[0].traits,createWorld({seed:92}).agents[0].traits)
  for (const a of w.agents) {
    assert.equal(Object.keys(a.traits).length,5)
    assert.ok(Object.values(a.traits).every(t=>t>=0 && t<=100))
  }
})

test('all village locations are mutually reachable around obstacles and across bridges', () => {
  const places=[...resources,...spawns,...shelters]
  for (const p of places) for (const q of places) {
    const w=controlled(), a=w.agents[0]
    Object.assign(a,{x:p.x,y:p.y})
    assert.equal(decide(w,0,{action:'move',x:q.x,y:q.y}),true)
    for (let t=0; a.moving && t<450; t++) {
      step(w,.1)
      assert.ok(walkable(a.x,a.y))
    }
    assert.ok(Math.hypot(a.x-q.x,a.y-q.y)<10,'Unreachable '+JSON.stringify([p,q]))
  }
})

test('drain depends on shelter, rest, darkness, travel and load', () => {
  function drain(changes={},command,time=0) {
    const w=controlled()
    w.time=time
    const a=Object.assign(w.agents[0],changes)
    if (command) assert.ok(decide(w,0,command))
    step(w,1)
    return 80-a.energy
  }
  const walk={action:'move',target:'s1'}
  const idle=drain()
  assert.ok(drain(shelters[0])<idle)
  assert.ok(drain({},null,280)>idle)
  assert.ok(drain({},{action:'rest'})<idle)
  assert.ok(drain({},walk)>idle)
  assert.ok(drain({inventory:{wood:4}},walk)>drain({},walk))
  assert.ok(drain({hydratedUntil:5},walk)<drain({},walk))
  assert.ok(drain({sledRemaining:80,inventory:{wood:4}},walk)<drain({},walk))
})

test('one remaining resource cannot be gathered twice and it regenerates slowly', () => {
  const w=controlled(2), n=w.nodes[0]
  n.amount=1
  for (const a of w.agents) {
    Object.assign(a,{x:n.x-18,y:n.y})
    assert.ok(decide(w,a.id,{action:'gather',target:n.id}))
  }
  step(w,1)
  assert.equal(n.amount,0)
  assert.equal(w.agents.filter(a=>a.inventory[n.type]).length,1)
  const scores = w.agents.map(a=>a.learned[n.id])
  assert.ok(Math.min(...scores)<0 && Math.max(...scores)>0)
  step(w,34)
  assert.equal(n.amount,1)
  w.agents[0].inventory={wood:6}
  assert.equal(decide(w,0,{action:'gather',target:n.id}),false)
  assert.equal(n.amount,1)
})

test('loose goods can change hands and are never replenished', () => {
  const w=controlled(2), [a,b]=w.agents
  a.inventory={bread:1}
  assert.ok(decide(w,0,{action:'drop',item:'bread'}))
  const loose=w.nodes.find(n=>n.dropped)
  assert.deepEqual(a.inventory,{})
  assert.ok(decide(w,1,{action:'gather',target:loose.id}))
  step(w,12)
  assert.deepEqual(b.inventory,{bread:1})
  assert.ok(!w.nodes.some(n=>n.id===loose.id))
  assert.ok(decide(w,1,{action:'give',target:a.name,item:'bread'}))
  assert.deepEqual(a.inventory,{bread:1})
  assert.deepEqual(b.inventory,{})
  step(w,50)
  assert.ok(!w.nodes.some(n=>n.type==='bread'))
})

test('food, tools and conditions combine without exceeding the energy ceiling', () => {
  const w=controlled(), a=w.agents[0]
  Object.assign(a,shelters[0],{inventory:{wheat:1,wood:3,stone:2,water:1},energy:20})
  assert.ok(sheltered(w,a))
  assert.ok(decide(w,0,{action:'eat',item:'wheat',want:'wood'}))
  assert.equal(a.energy,20+(FOOD.wheat*2+10)*1.25)
  assert.deepEqual(a.inventory,{wood:2,stone:2,water:1})
  step(w,3)
  assert.ok(decide(w,0,{action:'craft',item:'sled'}))
  assert.equal(a.sledRemaining,3000)
  step(w,3)
  a.energy=98
  assert.ok(decide(w,0,{action:'eat',item:'water'}))
  assert.equal(a.energy,100)
  assert.equal(a.hydratedUntil,w.time+35)
  step(w,3)
  a.inventory.wheat=1
  assert.ok(decide(w,0,{action:'craft',item:'bread'}))
  assert.deepEqual(a.inventory,{stone:1,bread:1})
})

test('offers require consent, proximity and both items at settlement', () => {
  const w=controlled(2), [a,b]=w.agents
  a.inventory={wheat:1}
  b.inventory={wood:1}
  const offer={action:'offer',item:'wheat',want:'wood',target:'1'}
  const accept={action:'accept',target:'0'}
  assert.ok(decide(w,0,offer))
  assert.equal(a.inventory.wheat,1)
  assert.ok(decide(w,1,accept))
  assert.equal(b.moving,true)
  assert.equal(b.inventory.wood,1)
  step(w,12)
  assert.equal(w.offers.length,0)
  assert.deepEqual(a.inventory,{wood:1})
  assert.deepEqual(b.inventory,{wheat:1})
  assert.equal(a.ties[b.id].trades,1)
  assert.equal(b.ties[a.id].trades,1)
  const reverse={...offer,want:'wheat',item:'wood'}
  assert.ok(decide(w,0,reverse))
  assert.ok(decide(w,1,{action:'decline',target:'0'}))
  assert.equal(w.offers.length,0)
  step(w,4)
  assert.ok(decide(w,0,reverse))
  step(w,37)
  assert.equal(decide(w,1,accept),false)
  assert.equal(a.inventory.wood,1)
  assert.equal(b.inventory.wheat,1)
})

test('a withdrawn item cancels a remote exchange before settlement', () => {
  const w=controlled(2), [a,b]=w.agents
  a.inventory={apple:1}
  b.inventory={stone:1}
  assert.ok(decide(w,0,{action:'offer',item:'apple',want:'stone',target:b.name}))
  assert.ok(decide(w,1,{action:'accept',target:a.name}))
  step(w,3.8)
  assert.ok(decide(w,0,{action:'eat',item:'apple'}))
  step(w,12)
  assert.equal(w.offers.length,0)
  assert.deepEqual(a.inventory,{})
  assert.deepEqual(b.inventory,{stone:1})
})

test('invented routines can be shared and executed but cannot run scripts or recurse', () => {
  const w=controlled(2), [a,b]=w.agents
  b.inventory={wood:1,wheat:1}
  b.energy=32
  const command={action:'invent',name:'Trail snack',steps:[
    {action:'craft',item:'bread'},{action:'eat',item:'bread'}
  ]}
  assert.equal(sanitize({...command,steps:[{action:'use',name:command.name}]}),null)
  assert.equal(sanitize({...command,steps:[{action:'invent'}]}),null)
  assert.equal(sanitize({...command,steps:[{action:'eval',text:'return 3'}]}),null)
  assert.equal(sanitize({...command,steps:Array(7).fill({action:'rest'})}),null)
  assert.deepEqual(sanitize({action:'rest',arbitrary:'code'}),{action:'rest'})
  assert.ok(decide(w,0,command))
  step(w,3)
  assert.ok(decide(w,0,{action:'teach',name:command.name,target:'1'}))
  assert.equal(a.tools.length,1)
  assert.equal(b.tools.length,1)
  assert.equal(b.tools[0].uses,0)
  assert.ok(decide(w,1,{action:'use',name:command.name}))
  assert.equal(decide(w,1,{action:'rest'}),false)
  step(w,7)
  assert.equal(b.tools[0].uses,1)
  assert.deepEqual(b.inventory,{})
  assert.ok(b.energy>65)
  assert.ok(b.ready)
})

test('a failed tool step cancels all remaining steps', () => {
  const w=controlled(), a=w.agents[0]
  a.inventory={wood:1}
  assert.ok(decide(w,0,{action:'invent',name:'Pickup',steps:[
    {action:'eat',item:'bread'},{action:'drop',item:'wood'}
  ]}))
  step(w,3)
  assert.ok(decide(w,0,{action:'use',name:'Pickup'}))
  step(w,5)
  assert.equal(a.queue.length,0)
  assert.equal(a.inventory.wood,1)
  assert.match(a.memory[0].text,/failed/)
  assert.equal(a.ready,true)
})

test('death drops objects and retains identity, notes, experience and tools', () => {
  const w=controlled(), a=w.agents[0], traits={...a.traits}
  assert.ok(decide(w,0,{action:'remember',text:'Private note'}))
  step(w,2)
  assert.ok(decide(w,0,{action:'invent',name:'Nap',steps:[{action:'rest'}]}))
  a.energy=0
  a.health=1
  a.learned={n3:.77}
  a.inventory={berries:1}
  step(w,.4)
  assert.equal(a.alive,false)
  assert.deepEqual(a.inventory,{})
  assert.equal(w.nodes.find(n=>n.dropped).type,'berries')
  assert.equal(decide(w,0,{action:'rest'}),false)
  step(w,10)
  assert.equal(a.alive,true)
  assert.equal(a.lives,2)
  assert.deepEqual(a.traits,traits)
  assert.equal(a.tools[0].name,'Nap')
  assert.equal(a.learned.n3,.77)
  assert.equal(a.notes[0].text,'Private note')
  assert.match(promptFor(w,0),/Private note/)
  assert.ok(a.memory.some(m=>m.text.includes('died')))
  step(w,90)
  assert.equal(w.nodes.some(n=>n.dropped),false)
})

test('controlled avatars wait, retain private notes, and exchange observable messages', () => {
  const w=controlled(3), [a,b,c]=w.agents
  step(w,2)
  assert.ok(w.agents.every(a=>a.ready && !a.moving))
  assert.ok(decide(w,0,{action:'remember',text:'This is private'}))
  step(w,2)
  assert.ok(decide(w,0,{action:'say',text:'Can we trade?',target:b.name}))
  assert.ok(a.speech)
  assert.equal(a.ties[b.id].talks,1)
  assert.match(promptFor(w,1),/Can we trade/)
  assert.doesNotMatch(promptFor(w,1),/This is private/)
  assert.doesNotMatch(promptFor(w,c.id),/Can we trade/)
})

test('a saved world continues deterministically through multiple days of scarcity', () => {
  const w=createWorld({discovery:false,seed:11})
  const villageStock=()=>w.nodes.filter(n=>!n.zone && !n.dropped).reduce((sum,n)=>sum+n.amount,0)
  const original=villageStock()
  step(w,23.7)
  // Check while villagers are still nearby. They can migrate away for
  // long enough that the original sources fully regenerate.
  assert.ok(villageStock()<original)
  const resumed=JSON.parse(JSON.stringify(w))
  step(w,120)
  step(resumed,120)
  assert.deepEqual(w,resumed)
  step(w,960)
  // Scarcity should provoke a response even if nobody dies during the run.
  assert.ok(w.agents.every(a=>a.stats.counts.eat>0))
  assert.ok(w.agents.some(a=>a.stats.counts.flee>0))
  assert.ok(w.agents.reduce((n,a)=>n+(a.stats.counts.death||0),0)<w.agents.length)
  assert.ok(w.agents.some(a=>a.tools.length))
  assert.ok(w.agents.some(a=>Object.values(a.ties).some(t=>t.trades)))
  assert.ok(w.nodes.some(n=>!n.dropped && n.amount<n.max))
  assert.ok(w.events.length<=240)
  for (const a of w.agents) {
    assert.ok(a.health>=0 && a.health<=100)
    assert.ok(a.energy>=0 && a.energy<=100)
    assert.ok(a.memory.length<=80)
    assert.ok(passable(w,a.x,a.y))
    assert.ok(Object.values(a.inventory).reduce((s,n)=>s+n,0)<=6)
  }
  for (const n of w.nodes) assert.ok(n.amount>=0 && n.amount<=n.max)
})

test('research measurements follow the initiator and exclude crowd movement and respawn delays', () => {
  const w=controlled(2), [a,b]=w.agents
  assert.deepEqual(statsFor(w,a),{distance:0,seconds:0,counts:{join:1},lives:[],born:0})
  assert.ok(decide(w,1,{action:'say',text:'Good morning',target:a.name}))
  assert.equal(b.stats.counts.say,1)
  assert.equal(a.stats.counts.say,undefined)
  assert.ok(decide(w,0,{action:'move',target:'s1'}))
  step(w,1)
  const walked=a.stats.distance
  assert.ok(Math.abs(walked-46)<1e-8)
  a.health=.1
  a.energy=0
  step(w,1)
  assert.equal(a.alive,false)
  assert.equal(a.stats.seconds,1.1)
  assert.deepEqual(a.stats.lives,[{number:1,seconds:1.1}])
  step(w,7.1)
  assert.equal(a.alive,true)
  assert.equal(a.stats.born,9.1)
  assert.equal(a.stats.seconds,1.1)
  step(w,.5)
  assert.equal(a.stats.seconds,1.6)
  assert.equal(a.stats.distance,walked)
  assert.deepEqual(a.stats.counts,{join:1,distress:1,death:1,respawn:1})
  const newcomer=addAgent(w)
  assert.equal(newcomer.stats.born,w.time)
  assert.equal(newcomer.stats.seconds,0)
})

test('life histories retain the newest 32 completed spans while totals survive indefinitely', () => {
  const w=controlled(), a=w.agents[0]
  for (let i=1;i<=35;i++) {
    a.energy=0
    a.health=.1
    step(w,.1)
    assert.equal(a.alive,false)
    step(w,8.1)
    assert.ok(a.alive)
  }
  assert.equal(a.stats.lives.length,32)
  assert.equal(a.stats.lives[0].number,35)
  assert.equal(a.stats.lives.at(-1).number,4)
  assert.equal(a.stats.counts.death,35)
  assert.equal(a.stats.counts.respawn,35)
  assert.equal(a.stats.distance,0)
})

test('older saves recover available research data without changing observations or decisions', () => {
  const w=controlled(2), [a,b]=w.agents
  decide(w,0,{action:'say',target:b.name,text:'Hello'})
  a.health=.1
  a.energy=0
  step(w,11)
  const legacy=JSON.parse(JSON.stringify(w))
  for(const person of legacy.agents) delete person.stats
  const prompt=promptFor(legacy,0)
  assert.deepEqual(statsFor(legacy,legacy.agents[0]),a.stats)
  assert.equal(promptFor(legacy,0),prompt)
  for(const world of [w,legacy]) {
    for (const person of world.agents) person.controlled=false
    step(world,30)
  }
  assert.deepEqual(legacy,w)
})
