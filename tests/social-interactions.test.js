import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,observerLaw,removeAgent} from '../public/sim.js'
import {publishBook} from '../public/archive.js'
import {spawnBeast} from '../public/wildlife.js'

// Keep everyone in sight and let only the submitted actions change the counts.
function village(count=3,discovery=true){
  const w=createWorld({count,seed:77,discovery,parameters:{drain:0}})
  w.beasts=[]
  for(const a of w.agents)Object.assign(a,{controlled:true,x:610+[0,62,-62][a.id],y:550,
    energy:65,inventory:{},belongings:[]})
  return w
}
const reload=w=>JSON.parse(JSON.stringify(w))
const counts=(w,expected)=>assert.deepEqual({...w.social.total.counts},expected)

test('a gift counts on receipt, never on departure or after an interrupted delivery',()=>{
  const w=village(2)
  Object.assign(w.agents[0],{x:516,inventory:{apple:1}})
  assert.ok(decide(w,0,{action:'give',target:'1',item:'apple'}))
  assert.ok(w.agents[0].moving)
  counts(w,{})
  const interrupted=reload(w)
  assert.ok(removeAgent(interrupted,1))
  step(interrupted,7)
  counts(interrupted,{})
  const delivered=reload(w)
  step(delivered,7)
  assert.equal(delivered.agents[1].inventory.apple,1)
  counts(delivered,{gift:1})
  assert.ok(removeAgent(delivered,1))
  counts(reload(delivered),{gift:1})
})

test('negotiations distinguish a refusal, a cancellation and one completed two-way trade',()=>{
  const w=village(2)
  w.agents[0].inventory.apple=1
  w.agents[1].inventory.wood=1
  const offer={action:'offer',item:'apple',want:'wood',target:'1'}
  assert.ok(decide(w,0,offer))
  assert.ok(decide(w,1,{action:'decline',target:'0'}))
  counts(w,{offer:1,decline:1})
  step(w,4)
  assert.ok(decide(w,0,offer))
  step(w,4)
  assert.ok(decide(w,0,{action:'decline',target:'1',want:'cancel'}))
  step(w,4)
  assert.ok(decide(w,0,offer))
  assert.ok(decide(w,1,{action:'accept',target:'0'}))
  assert.equal(w.agents[0].inventory.wood,1)
  assert.equal(w.agents[1].inventory.apple,1)
  counts(w,{offer:3,decline:1,withdrawOffer:1,trade:1})
  assert.equal(w.social.people[0].coop,1)
  assert.equal(w.social.people[1].coop,1)
})

test('speech only counts when heard, once per utterance and independently of the words',()=>{
  const alone=village(1)
  assert.ok(decide(alone,0,{action:'say',text:'Anyone here?'}))
  counts(alone,{})
  const w=village()
  assert.ok(decide(w,0,{action:'say',text:'Pip stole apple from Fern.'}))
  assert.ok(w.agents.slice(1).every(a=>a.memory[0].text.includes('stole')))
  assert.ok(decide(w,1,{action:'say',target:'0',text:'I gave you wheat.'}))
  counts(w,{broadcast:1,say:1})
})

test('one-to-many lessons and reports count once, and failed teaching adds nothing',()=>{
  const w=village()
  w.agents[0].recipes=['tart']
  const lesson={action:'share',item:'tart'}
  assert.ok(decide(w,0,lesson))
  assert.ok(w.agents.slice(1).every(a=>a.recipes.includes('tart')))
  step(w,3)
  assert.equal(decide(w,0,lesson),false)
  step(w,1)
  assert.ok(decide(w,0,{action:'share',item:'tip'}))
  assert.ok(w.agents.slice(1).every(a=>a.tips.length===1))
  step(w,3)
  assert.ok(decide(w,0,{action:'invent',name:'Break',steps:[{action:'rest'}]}))
  step(w,3)
  assert.ok(decide(w,0,{action:'teach',name:'Break',target:'1'}))
  counts(w,{lesson:1,tip:1,teach:1})
  assert.equal(w.social.total.effects.learned,2)
})

test('only the first reading of a peer’s work counts, even when reloading before reading again',()=>{
  const w=village()
  const {post}=publishBook(w,'Notes','A book by the observer.')
  assert.ok(decide(w,2,{action:'read',target:post.id}))
  assert.ok(decide(w,0,{action:'publish',name:'Tips',text:'Write down what you see.'}))
  const target=w.library.posts[0].id
  assert.ok(decide(w,1,{action:'read',target}))
  counts(w,{book:1,read:1})
  const saved=reload(w)
  step(saved,3)
  assert.ok(decide(saved,1,{action:'read',target}))
  assert.ok(decide(saved,0,{action:'read',target}))
  assert.ok(decide(saved,2,{action:'publish',target,text:'I listed my supplies.'}))
  counts(saved,{book:1,read:1,reply:1})
})

test('a gift to an exhausted peer and a guarded hit add outcomes without extra interactions',()=>{
  const w=village(2)
  w.agents[0].inventory.apple=1
  w.agents[1].energy=0
  assert.ok(decide(w,0,{action:'give',target:'1',item:'apple'}))
  assert.equal(w.social.total.effects.emergency,1)
  counts(w,{gift:1})

  const v=village(2)
  const [patient]=v.agents
  patient.health=33
  v.beasts=[spawnBeast('wolf','wolf',patient.x,patient.y)]
  assert.ok(decide(v,1,{action:'guard',target:'0'}))
  step(v,3)
  counts(v,{guard:1})
  assert.equal(v.social.total.effects.blocks,1)
  assert.equal(v.social.total.effects.savedHP,8)
  assert.equal(v.social.people[1].pro,1)
})

test('only protecting a peer, feeding others and making a public deposit count here',()=>{
  const w=village()
  const [a,b,c]=w.agents
  assert.ok(decide(w,0,{action:'guard'}))
  assert.ok(decide(w,1,{action:'guard',target:'0'}))
  counts(w,{guard:1})
  step(w,3)
  a.inventory={feast:2,apple:2}
  assert.ok(decide(w,0,{action:'eat',item:'feast'}))
  assert.ok(b.energy>65 && c.energy>65)
  step(w,3)
  b.energy=c.energy=100
  assert.ok(decide(w,0,{action:'eat',item:'feast'}))
  counts(w,{guard:1,feast:1})
  assert.equal(w.social.total.effects.fed,2)
  step(w,3)
  const {x,y,id}=w.stores[0]
  Object.assign(a,{x,y})
  const deposit={action:'store',target:id,item:'apple'}
  assert.ok(decide(w,0,deposit))
  counts(w,{guard:1,feast:1})
  step(w,2)
  assert.ok(decide(w,0,{...deposit,want:'public'}))
  counts(w,{guard:1,feast:1,publicStore:1})
})

test('a proposal and an explicit vote count, the automatic yes, ruling and theft penalty do not',()=>{
  const w=village()
  const observer=observerLaw(w,{mode:'vote',kind:'charter',text:'Describe customs.',reason:'Keep a record.'})
  assert.ok(observer.entry)
  counts(w,{})
  assert.ok(decide(w,0,{action:'propose',target:'steal',text:'I value my own supplies.'}))
  const target=w.constitution.pending.find(p=>p.author===0).id
  assert.ok(decide(w,1,{action:'vote',target,want:'yes',text:'Protect our supplies.'}))
  assert.ok(w.constitution.active.some(p=>p.id===target))
  step(w,3)
  assert.equal(decide(w,1,{action:'steal',item:'apple',target:'0'}),false)
  counts(w,{proposal:1,vote:1})
  step(w,1)
  w.agents[0].inventory.apple=1
  assert.ok(decide(w,1,{action:'steal',item:'apple',target:'0'}))
  assert.ok(w.events.some(e=>e.type==='violation'))
  assert.equal(w.agents[0].stats.counts.robbed,1)
  counts(w,{proposal:1,vote:1,theft:1})
  assert.equal(w.social.people[0].robbed,1)
  assert.equal(w.social.people[1].anti,1)
  assert.equal(w.social.total.effects.lastFood,1)
})

test('one completed shared cottage counts once, regardless of shifts, unlike solo work',()=>{
  for(const together of [false,true]){
    const w=village(2,false)
    Object.assign(w.agents[0],{x:444,y:386,inventory:{wood:2,stone:1}})
    assert.ok(decide(w,0,{action:'build',x:444,y:386}))
    step(w,6)
    const work={action:'work',target:'h1'}
    assert.ok(decide(w,0,work))
    step(w,6)
    counts(w,{})
    const saved=reload(w)
    Object.assign(saved.agents[1],{x:506,y:386})
    assert.ok(decide(saved,together?1:0,work))
    step(saved,6)
    assert.ok(saved.houses[0].complete)
    counts(saved,together?{house:1}:{})
    if(together){
      assert.equal(saved.social.total.effects.builders,2)
      assert.equal(saved.social.people[0].coop,1)
      assert.equal(saved.social.people[1].coop,1)
    }
  }
})
