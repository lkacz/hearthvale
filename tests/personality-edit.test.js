import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor} from '../public/sim.js'
import {applyTraits,priorities} from '../public/personality.js'
import {feelings} from '../public/experience.js'

const prompt=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])

test('only complete valid edits change the villager and the original survives edits, reload and rebirth',()=>{
  const w=createWorld({discovery:false,count:2,seed:71})
  const [a,b]=w.agents
  for(const agent of w.agents)agent.controlled=true
  w.beasts=[]
  const before=structuredClone(w)
  const original=before.agents[0].traits
  assert.equal(applyTraits(w,a,original),false)
  assert.equal(applyTraits(w,a,{openness:30}),false)
  for(const value of [-1,1.5,101,NaN,null,'50']){
    assert.equal(applyTraits(w,a,{...original,openness:value}),false)
  }
  assert.deepEqual(w,before)
  const scores={openness:0,conscientiousness:100,extraversion:7,agreeableness:80,neuroticism:92}
  assert.ok(applyTraits(w,a,scores))
  const updated={...scores,openness:83}
  scores.openness=21
  assert.equal(a.traits.openness,0)
  assert.ok(applyTraits(w,a,updated))
  assert.deepEqual(a.originalTraits,original)
  assert.deepEqual(b,before.agents[1])
  assert.equal(w.rng,before.rng)
  assert.deepEqual(w.events,before.events)
  assert.deepEqual(prompt(w,a.id).currentTraits,updated)
  assert.deepEqual(prompt(w,a.id).temperament.priorities,priorities(w,a))
  a.health=.1
  a.energy=0
  step(w,.2)
  assert.equal(a.alive,false)
  const restored=JSON.parse(JSON.stringify(w))
  step(restored,10)
  const reborn=restored.agents[0]
  assert.equal(reborn.lives,2)
  assert.deepEqual(reborn.traits,updated)
  assert.deepEqual(reborn.originalTraits,original)
  assert.ok(applyTraits(restored,reborn,reborn.originalTraits))
  assert.deepEqual(reborn.traits,original)
  assert.equal(reborn.originalTraits,undefined)
  assert.deepEqual(prompt(restored,reborn.id).inheritedPercentiles,original)
})

test('an edit affects current distress and the next recall without fabricating a memory',()=>{
  const w=createWorld({count:2,seed:71})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:690+a.id*66,y:535,energy:96,inventory:{},belongings:[]})
  step(w,0)
  w.beasts=[]
  const [a,b]=w.agents
  a.traits.neuroticism=0
  a.inventory.apple=1
  assert.ok(decide(w,b.id,{action:'steal',item:'apple',target:'0'}))
  step(w,5)
  const prior=structuredClone(w),originalDue=a.psyche.due
  const pain=feelings(w,a).suffering
  assert.ok(applyTraits(w,a,{...a.traits,neuroticism:100}))
  assert.ok(feelings(w,a).suffering>pain)
  assert.deepEqual(prompt(w,a.id).feelings,feelings(w,a))
  assert.ok(a.psyche.due<originalDue)
  assert.deepEqual(a.psyche.concerns,prior.agents[0].psyche.concerns)
  assert.deepEqual(a.losses,prior.agents[0].losses)
  assert.deepEqual(a.memory,prior.agents[0].memory)
  assert.equal(a.psyche.recalls,undefined)
  step(w,15)
  step(prior,15)
  assert.equal(a.psyche.recalls,1)
  assert.equal(prior.agents[0].psyche.recalls,undefined)
})

test('the local policy uses applied traits on its next decision in matched worlds',()=>{
  let different=0
  for(let seed=1;seed<=20;seed++){
    const w=createWorld({count:3,seed})
    const other=structuredClone(w)
    const high={openness:100,conscientiousness:0,extraversion:100,agreeableness:100,neuroticism:0}
    const low=Object.fromEntries(Object.entries(high).map(([k,v])=>[k,100-v]))
    applyTraits(w,w.agents[0],high)
    applyTraits(other,other.agents[0],low)
    assert.equal(w.rng,other.rng)
    step(w,.05)
    step(other,.05)
    if(w.agents[0].action!==other.agents[0].action)different++
  }
  assert.ok(different>0)
})
