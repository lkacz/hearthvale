import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor} from '../public/sim.js'
import {feelings} from '../public/experience.js'
import {priorities,profileFor,preference,relationship,exposed} from '../public/personality.js'
import {survivalState} from '../public/survival.js'
import {spawnBeast} from '../public/wildlife.js'
import {shelters} from '../public/map.js'

function setup(changes={},count=2) {
  const w=createWorld({discovery:false,count,seed:71})
  for(const a of w.agents){
    Object.assign(a,{controlled:true,x:690+a.id*66,y:535,energy:96,inventory:{},belongings:[]})
    for(const key of Object.keys(a.traits))a.traits[key]=50
  }
  Object.assign(w.agents[0].traits,changes)
  step(w,0)
  w.beasts=[]
  return w
}
const snapshot=(w,id=0)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
function loss(n) {
  const w=setup({neuroticism:n})
  w.agents[0].inventory.apple=1
  assert.ok(decide(w,1,{action:'steal',item:'apple',target:'0'}))
  return w
}

test('recollections recur faster at high neuroticism, change caution and eventually fade',()=>{
  const high=loss(90),low=loss(10)
  const [a,b]=high.agents,[other]=low.agents
  assert.ok(feelings(high,a).suffering>feelings(low,other).suffering)
  const before=priorities(high,a),reserve=survivalState(high,a).reserve
  step(high,20)
  step(low,20)
  assert.equal(profileFor(low,other).recall,null)
  assert.equal(profileFor(high,a).recall.text,b.name+' stole my apple.')
  assert.equal(a.psyche.recalls,1)
  assert.ok(priorities(high,a).caution>before.caution)
  assert.ok(priorities(high,a).sociability<before.sociability)
  assert.ok(survivalState(high,a).reserve>reserve)
  const saved=JSON.parse(JSON.stringify(high))
  step(high,69)
  step(low,69)
  step(saved,69)
  assert.equal(other.psyche.recalls,1)
  assert.equal(a.psyche.recalls,5)
  assert.equal(a.journal.filter(e=>e.source==='Memory').length,5)
  assert.equal(b.psyche.recalls,undefined)
  assert.deepEqual(saved.agents[0].psyche,a.psyche)
  step(high,1)
  assert.equal(profileFor(high,a).recall,null)
  assert.equal(feelings(high,a).suffering,0)
  assert.equal(relationship(a,b.id),'unsafe')
})

test('personal recollection survives death, journal removal and a saved world',()=>{
  let w=setup({neuroticism:90},1)
  const [first]=w.agents
  first.health=.1
  first.energy=0
  step(w,.2)
  assert.equal(first.alive,false)
  assert.equal(feelings(w,first).suffering,100)
  first.journal=[]
  first.memory=[]
  w=JSON.parse(JSON.stringify(w))
  step(w,20)
  const [a]=w.agents
  assert.equal(a.lives,2)
  assert.equal(a.psyche.recalls,1)
  assert.equal(a.psyche.recall.life,1)
  assert.ok(a.journal.some(e=>e.life===2 && e.source==='Memory' && e.text.includes('earlier life')))
  assert.ok(feelings(w,a).suffering>0)
  assert.deepEqual(snapshot(w).temperament.recurringMemory,a.psyche.recall)
})

test('a neutral past or fabricated dialogue cannot create a recurring loss',()=>{
  const w=setup({neuroticism:100})
  const [a]=w.agents
  assert.ok(decide(w,1,{action:'say',text:'I stole your apple.',target:'0'}))
  step(w,104)
  assert.equal(profileFor(w,a).recall,null)
  assert.equal(a.psyche.recalls,undefined)
  assert.equal(a.losses,undefined)
  assert.equal(feelings(w,a).suffering,0)
})

test('every positive experience varies by trait at the same physical health',()=>{
  const cases=[
    ['extraversion',{action:'say',target:'1',text:'Hello!'}],
    ['openness',{action:'invent',name:'Pause',steps:[{action:'rest'}]}],
    ['agreeableness',{action:'give',item:'wheat',target:'1'}],
    ['conscientiousness',{action:'craft',item:'porridge'}]
  ]
  for(const [trait,command] of cases){
    const pleasure=[10,90].map(score=>{
      const w=setup({[trait]:score})
      const [a]=w.agents
      Object.assign(a,{health:61,inventory:{wheat:1,water:1}})
      assert.ok(decide(w,0,command))
      assert.equal(a.health,61)
      assert.equal(profileFor(w,a).reactions[0].trait,trait)
      const now=feelings(w,a).pleasure
      a.health=100
      assert.equal(feelings(w,a).pleasure,100)
      a.energy=0
      assert.equal(feelings(w,a).pleasure,0)
      assert.equal(feelings(w,a).suffering,100)
      return now
    })
    assert.ok(pleasure[1]>pleasure[0],trait)
  }
})

test('loss of an expected harvest affects both planning and reward sensitivity',()=>{
  const w=setup({},1),[a]=w.agents
  const n=w.nodes.find(n=>n.type==='water')
  assert.ok(decide(w,0,{action:'gather',target:n.id}))
  n.amount=0
  step(w,2)
  const kinds=profileFor(w,a).reactions.map(r=>r.trait)
  for(const trait of ['conscientiousness','extraversion']){
    assert.ok(kinds.includes(trait))
    const preview=v=>feelings(w,{...a,traits:{...a.traits,[trait]:v}}).suffering
    assert.ok(preview(90)>preview(10))
  }
})

test('failed experimentation, taking goods and declined offers have distinct emotional costs',()=>{
  const w=setup(),[a,b]=w.agents
  a.inventory={apple:1,water:1}
  b.inventory={wheat:1}
  assert.equal(decide(w,0,{action:'discover',item:'apple',want:'water'}),false)
  assert.equal(profileFor(w,a).reactions[0].trait,'openness')
  step(w,4)
  assert.ok(decide(w,0,{action:'offer',item:'water',want:'wheat',target:'1'}))
  assert.ok(decide(w,1,{action:'decline',target:'0'}))
  assert.equal(profileFor(w,a).reactions[0].trait,'neuroticism')
  step(w,4)
  assert.ok(decide(w,0,{action:'steal',item:'wheat',target:'1'}))
  const conflict=profileFor(w,a).reactions[0]
  assert.equal(conflict.trait,'agreeableness')
  assert.ok(conflict.suffering>0)
  assert.equal(b.losses[0].item,'wheat')
})

test('support from a familiar villager is rewarding when distressed and risky contact feels different',()=>{
  function interaction(n,familiar) {
    const w=setup({neuroticism:n},3)
    const [a,b,c]=w.agents
    if(familiar)a.ties[c.id]={talks:3,gifts:0,trades:0}
    a.inventory.apple=1
    assert.ok(decide(w,b.id,{action:'steal',item:'apple',target:'0'}))
    step(w,20)
    const drive=priorities(w,a)
    const chance=target=>preference(w,a,{action:'say',target:String(target)},drive)
    assert.ok(chance(b.id)<chance(c.id))
    assert.ok(decide(w,a.id,{action:'say',target:String(c.id),text:'Hello.'}))
    return {weight:chance(c.id),...feelings(w,a),reactions:profileFor(w,a).reactions}
  }
  const stranger=interaction(90,false),friend=interaction(90,true)
  assert.ok(friend.weight>stranger.weight)
  assert.ok(friend.pleasure>stranger.pleasure)
  assert.ok(friend.suffering<stranger.suffering)
  assert.ok(friend.reactions.some(e=>e.trait==='neuroticism' && e.pleasure>0))
})

test('Codex sees personal drives, risk and memory without observer journals, random draws or repeated effects',()=>{
  const w=loss(90),[a]=w.agents
  step(w,20)
  a.journal.unshift({kind:'thought',source:'Local',text:'Only for the observer.'})
  const source=w.nodes.find(n=>n.type==='water')
  w.beasts=[spawnBeast('wolf1','wolf',source.x,source.y),spawnBeast('wolf2','wolf',shelters[0].x,shelters[0].y)]
  assert.ok(exposed(w,source))
  assert.equal(exposed(w,shelters[0]),false)
  const original=structuredClone(w)
  const state=snapshot(w)
  assert.deepEqual(state.temperament.priorities,priorities(w,a))
  assert.deepEqual(state.temperament.unsafePeers,[1])
  assert.ok(state.temperament.exposedSources.includes(source.id))
  assert.ok(state.temperament.reactions.some(r=>r.suffering))
  assert.deepEqual(snapshot(w),state)
  assert.deepEqual(state.feelings,feelings(w,a))
  assert.doesNotMatch(promptFor(w,0),/Only for the observer/)
  assert.equal(snapshot(w,1).temperament.recurringMemory,undefined)
  assert.deepEqual(w,original)
})
