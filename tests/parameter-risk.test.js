import test from 'node:test'
import assert from 'node:assert/strict'
import {distressTick} from '../public/distress.js'
import {spawnBeast,wildlifeTick,wildlifePrompt} from '../public/wildlife.js'
import {setParameters} from '../public/parameters.js'

function setup(count=2){
  const agents=Array.from({length:count},(_,id)=>({
    id,name:'Villager '+id,x:550+id*40,y:535,energy:60,health:100,alive:true,inventory:{}
  }))
  const w={agents,time:.05,events:[],observations:[]}
  const api={
    event:(world,a,type,text)=>world.events.push({id:a.id,type,text}),
    observation:(world,a,text)=>world.observations.push({id:a.id,text}),
    activity:(_,a,label)=>a.action=label,
    walkable:()=>true,sheltered:()=>false
  }
  return {w,api}
}

test('simultaneous shock adds damage and new shorter episodes cannot shorten an existing pause',()=>{
  const {w,api}=setup(4)
  const [a,b,c,observer]=w.agents
  setParameters(w,{shock:3,shockSeconds:13})
  a.energy=b.energy=0
  distressTick(w,api)
  assert.equal(observer.health,94)
  assert.deepEqual(observer.shockSources,[0,1])
  assert.equal(observer.shockLoss,6)
  assert.equal(observer.shockUntil,13.05)
  setParameters(w,{shock:5,shockSeconds:1})
  w.time+=1
  c.energy=0
  distressTick(w,api)
  assert.equal(observer.health,89)
  assert.equal(observer.shockLoss,5)
  assert.deepEqual(observer.shockSources,[2])
  assert.equal(observer.shockUntil,13.05)
  const resumed=JSON.parse(JSON.stringify(w))
  distressTick(resumed,api)
  assert.deepEqual(resumed,w)
})

test('shocks can disable damage or the recovery pause independently, or both',()=>{
  for(const [shock,shockSeconds] of [[0,0],[0,9],[7,0]]){
    const {w,api}=setup()
    const [patient,witness]=w.agents
    setParameters(w,{shock,shockSeconds,exhaustion:0})
    patient.energy=0
    distressTick(w,api)
    assert.equal(patient.action,'Collapsed')
    assert.equal(witness.health,100-shock)
    assert.equal(witness.shockUntil>w.time,shockSeconds>0)
    assert.equal(w.events.some(e=>e.type==='shock'),Boolean(shock||shockSeconds))
    assert.ok(!w.events.some(e=>e.text.includes('dying')))
    // Enabling shock during a witnessed collapse cannot bill for that sight again.
    setParameters(w,{shock:19,shockSeconds:7})
    w.time+=.1
    distressTick(w,api)
    assert.equal(witness.health,100-shock)
    patient.energy=41
    distressTick(w,api)
    patient.energy=0
    w.time+=.1
    distressTick(w,api)
    assert.equal(witness.health,100-shock-19)
  }
})

test('updated animal damage applies on the next hit without resetting the encounter',()=>{
  const {w,api}=setup(1)
  const [a]=w.agents
  a.inventory.shield=1
  w.beasts=[spawnBeast('wolf','wolf',a.x-14,a.y)]
  wildlifeTick(w,.1,api)
  setParameters(w,{wildlife:35})
  w.time=3
  wildlifeTick(w,.1,api)
  assert.equal(a.health,97.9)
  setParameters(w,{wildlife:200})
  w.time=6.4
  wildlifeTick(w,.1,api)
  assert.equal(a.health,97.9)
  w.time=6.5
  wildlifeTick(w,.1,api)
  assert.equal(a.health,85.9)
})

test('web energy and wildlife damage are independent and zero preserves the slowdown',()=>{
  const {w,api}=setup(1)
  const [a]=w.agents
  w.beasts=[spawnBeast('spider','spider',a.x-14,a.y)]
  setParameters(w,{wildlife:0,web:0})
  wildlifeTick(w,.1,api)
  w.time=3
  wildlifeTick(w,.1,api)
  assert.equal(a.health,100)
  assert.equal(a.energy,60)
  assert.equal(a.webbedUntil,8)
  assert.ok(w.observations.at(-1).text.endsWith('The web slowed me down.'))
  assert.doesNotMatch(wildlifePrompt(w,a),/drain energy|can cost health/)
  setParameters(w,{web:11,wildlife:150})
  w.time=7
  wildlifeTick(w,.1,api)
  assert.equal(a.health,88)
  assert.equal(a.energy,49)
  assert.equal(a.webbedUntil,12)
})
