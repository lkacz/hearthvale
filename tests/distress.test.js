import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,step,decide,promptFor} from '../public/sim.js'
import {spawnBeast} from '../public/wildlife.js'

// Keep agents still and disable wildlife to isolate the consequences of
// exhaustion. The strip south of the well is open ground.
function scene(...positions) {
  const w=createWorld({discovery:false,seed:71,count:positions.length})
  for(const [id,[x,y=535]] of positions.entries()){
    Object.assign(w.agents[id],{x,y,controlled:true,energy:id?90:0,inventory:{}})
  }
  step(w,0)
  w.beasts=[]
  return w
}
const seen=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1]).dyingInSight
const events=(w,type)=>w.events.filter(e=>e.type===type)
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,actual+' vs '+expected)

test('zero energy costs health over time and the first sight of distress shocks a witness once',()=>{
  const w=scene([560],[640],[840])
  const [patient,witness,distant]=w.agents
  step(w,.05)
  close(patient.health,99.8)
  close(witness.health,92)
  assert.equal(witness.shockFrom,patient.id)
  assert.equal(witness.shockLoss,8)
  assert.ok(witness.shockUntil>w.time)
  assert.equal(distant.health,100)
  assert.deepEqual(seen(w,patient.id),[])
  assert.deepEqual(seen(w,distant.id),[])
  assert.deepEqual(seen(w,witness.id).map(p=>[p.id,p.name]),[[patient.id,patient.name]])
  assert.ok(witness.memory.some(m=>m.text.includes(patient.name)))
  assert.ok(witness.journal.some(m=>m.text.includes(patient.name)))
  step(w,5.9)
  close(patient.health,76.2)
  close(witness.health,92)
  step(w,1)
  assert.ok(witness.health>92)
  assert.equal(events(w,'distress').length,1)
  assert.deepEqual(events(w,'shock').map(e=>e.agentId),[witness.id])
})

test('browser and engine tick sizes give the same health drain, healing and rebirth times',()=>{
  for(const dt of [.05,.1]){
    const w=scene([550],[640])
    const [patient,witness]=w.agents
    for(let i=1;i<=33/dt;i++){
      step(w,dt)
      if(w.time<25)close(patient.health,100-4*w.time)
      close(witness.health,Math.min(100,92+Math.max(0,w.time-6)))
    }
    assert.deepEqual(events(w,'death').map(e=>e.time),[25])
    assert.deepEqual(events(w,'respawn').map(e=>e.time),[33])
    assert.equal(events(w,'shock').length,1)
  }
})

test('a late witness can see distress, but getting closer again or reloading never repeats the shock',()=>{
  const w=scene([560],[830])
  step(w,1)
  assert.equal(events(w,'shock').length,0)
  w.agents[1].x=780
  step(w,.1)
  assert.equal(events(w,'shock').length,1)
  w.agents[1].x=830
  step(w,7)
  assert.deepEqual(seen(w,1),[])
  const resumed=JSON.parse(JSON.stringify(w))
  const witness=resumed.agents[1]
  const before=witness.health
  witness.x=780
  step(resumed,.1)
  assert.ok(witness.health>=before)
  assert.equal(seen(resumed,1).length,1)
  assert.equal(events(resumed,'shock').length,1)
})

test('a witness walking toward a dying villager only reacts upon entering sight',()=>{
  const w=scene([550],[825])
  const witness=w.agents[1]
  step(w,.2)
  assert.ok(decide(w,witness.id,{action:'move',x:700,y:535}))
  step(w,.5)
  assert.ok(witness.x>790 && witness.moving)
  assert.equal(witness.health,100)
  assert.deepEqual(seen(w,witness.id),[])
  step(w,.5)
  assert.ok(witness.x<=790)
  assert.equal(witness.health,92)
  assert.equal(seen(w,witness.id).length,1)
  step(w,2)
  assert.equal(events(w,'shock').length,1)
})

test('food ends the episode and a later collapse can shock the same witness again',()=>{
  const w=scene([560],[660])
  const [patient,witness]=w.agents
  step(w,1)
  patient.inventory.apple=1
  assert.ok(decide(w,patient.id,{action:'eat',item:'apple'}))
  step(w,1)
  assert.ok(patient.energy>0)
  close(patient.health,96)
  assert.deepEqual(seen(w,witness.id),[])
  patient.energy=.001
  step(w,.1)
  assert.equal(events(w,'distress').length,2)
  assert.equal(events(w,'shock').length,2)
  close(witness.health,84)
})

test('spending the last energy mid-trip stops the trip, gathering and queued work until rescued',()=>{
  const w=scene([740],[670])
  const [patient,witness]=w.agents
  patient.energy=.05
  assert.ok(decide(w,0,{action:'move',x:805,y:535}))
  patient.queue=[{action:'say',text:'Done'}]
  step(w,.1)
  const stopped=patient.x
  assert.ok(stopped>740 && stopped<750)
  assert.equal(patient.action,'Collapsed')
  assert.equal(patient.moving,false)
  assert.equal(patient.pending,null)
  assert.deepEqual(patient.queue,[])
  assert.equal(witness.health,92)
  assert.equal(decide(w,0,{action:'move',x:805,y:535}),false)
  step(w,1)
  // Even the well immediately next to the collapsed villager is inaccessible.
  assert.equal(decide(w,0,{action:'gather',item:'water'}),false)
  step(w,1)
  close(patient.x,stopped)
  assert.equal(patient.inventory.water,undefined)
  witness.inventory.water=1
  assert.ok(decide(w,1,{action:'give',item:'water',target:'0'}))
  assert.equal(witness.inventory.water,undefined)
  assert.equal(patient.inventory.water,1)
  patient.controlled=false
  const before=patient.health
  step(w,.1)
  assert.equal(patient.action,'Drinking water')
  assert.ok(patient.energy>0)
  assert.equal(patient.health,before)
  assert.equal(patient.distress,undefined)
  assert.equal(events(w,'relief').length,1)
  assert.equal(events(w,'shock').length,1)
  patient.controlled=true
  step(w,2.4)
  assert.ok(decide(w,0,{action:'move',x:805,y:535}))
  step(w,.1)
  assert.ok(patient.x>stopped)
})

test('seeing a sudden wildlife death causes shock while an earlier sighting prevents double loss',()=>{
  for(const collapsed of [false,true]){
    const w=scene([560],[700])
    const [patient,witness]=w.agents
    patient.energy=collapsed?0:80
    patient.health=collapsed?18:5
    w.beasts=[spawnBeast('test','wolf',540,535)]
    step(w,3)
    assert.equal(patient.lastDeath.cause,'wolf')
    assert.equal(patient.alive,false)
    assert.equal(witness.health,92)
    assert.equal(events(w,'distress').length,Number(collapsed))
    assert.equal(events(w,'shock').length,1)
    assert.ok(events(w,'shock')[0].text.includes(patient.name+(collapsed?' dying':' die')))
    step(w,1)
    assert.equal(events(w,'shock').length,1)
  }
})

test('sight is blocked by a cottage and solid wilderness terrain but crosses open water',()=>{
  // The first segment cuts across the starter cottage's southwest corner.
  // The former western cottage site is now open ground.
  for(const [name,p,q,visible] of [
    ['starter cottage',[620,158],[756,267],false],
    ['open plot',[420,240],[420,440],true],
    ['tree',[-432,-91],[-360,-91],false],
    ['boulder',[-326,-204],[-254,-204],false],
    ['pond',[-1901,-113],[-1735,-113],true]
  ]){
    const w=scene(p,q)
    step(w,.1)
    assert.equal(w.agents[1].health,visible?92:100,name)
    assert.equal(seen(w,1).length,Number(visible),name)
    assert.equal(events(w,'shock').length,Number(visible),name)
  }
})

test('simultaneous exhaustion shocks other sufferers and bystanders once per person, regardless of order',()=>{
  for(const witnessId of [0,2]){
    const w=scene([560],[650],[740])
    for(const a of w.agents)a.energy=a.id===witnessId?90:.001
    step(w,1)
    const witness=w.agents[witnessId]
    close(witness.health,84)
    assert.equal(seen(w,witnessId).length,2)
    for(const a of w.agents)if(a!==witness)close(a.health,88)
    assert.equal(events(w,'distress').length,2)
    assert.equal(events(w,'shock').length,4)
  }
})

test('a lethal shock records its cause and goes through the normal death and rebirth cycle',()=>{
  const w=scene([560],[650],[740])
  const [patient,witness,bystander]=w.agents
  patient.health=12
  witness.health=7
  witness.inventory.wheat=1
  step(w,.1)
  assert.equal(witness.alive,false)
  assert.equal(witness.health,0)
  assert.equal(witness.lastDeath.cause,'shock')
  assert.ok(w.nodes.some(n=>n.dropped && n.type==='wheat'))
  assert.equal(events(w,'death').length,1)
  assert.equal(bystander.health,92)
  step(w,3)
  assert.equal(patient.alive,false)
  assert.equal(patient.lastDeath.cause,'exhaustion')
  assert.equal(events(w,'death').length,2)
  assert.equal(events(w,'shock').length,2)
  assert.deepEqual(seen(w,bystander.id),[])
  step(w,8.1)
  assert.ok(witness.alive && patient.alive)
  assert.equal(witness.lives,2)
  assert.equal(patient.lives,2)
  assert.ok(!(witness.shockUntil>w.time))
  assert.equal(witness.lastDeath.cause,'shock')
})
