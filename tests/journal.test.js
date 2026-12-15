import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor} from '../public/sim.js'
import {shelters} from '../public/map.js'

test('each villager has a bounded journal, independent of the offline policy',()=>{
  const w=createWorld({discovery:false,seed:216})
  step(w,.1)
  for(const a of w.agents) assert.ok(a.journal.some(e=>e.source==='Local'&&e.kind==='thought'))
  step(w,615.8)
  for(const a of w.agents){
    assert.ok(a.journal.length>0 && a.journal.length<=48)
    assert.ok(a.journal.some(e=>e.source==='Observed' && e.kind==='insight'))
    assert.ok(a.journal.every(e=>e.text.length<=240 && e.life<=a.lives))
    assert.ok(a.journal.every((e,i)=>!i||a.journal[i-1].time>=e.time))
    for(const k of ['journal','harvests','lastTrip','tripJournal','restJournal','exhaustedAt']) delete a[k]
  }
  // Erase all observer-only fields repeatedly during a second run.
  const replay=createWorld({discovery:false,seed:216})
  for(const time of [.1,...Array(61).fill(10),5.8]){
    step(replay,time)
    for(const a of replay.agents)
      for(const k of ['journal','harvests','lastTrip','tripJournal','restJournal','exhaustedAt'])delete a[k]
  }
  assert.deepEqual(replay,w)
})

test('personal observations use real gains and distinguish shelter, milling, cooking and capacity',()=>{
  const w=createWorld({discovery:false,count:1})
  const a=Object.assign(w.agents[0],shelters[0],{inventory:{stone:1,wheat:1,wood:1},energy:90,controlled:true})
  delete a.journal // old autosave
  assert.ok(decide(w,0,{action:'eat',item:'wheat',want:'wood'}))
  assert.equal(a.energy,100)
  assert.equal(a.journal[0].source,'Observed')
  assert.match(a.journal[0].text,/gained 10 energy.*milling.*cooking.*shelter.*50 instead of 15.*40 unused/)
  assert.doesNotMatch(promptFor(w,0),/40 unused/)
  step(w,3)
  assert.ok(decide(w,0,{action:'rest'}))
  step(w,6.1)
  assert.match(a.journal[0].text,/rested by a cottage for 6 seconds/)
})

test('a report stays in its own journal and only self-authored beliefs return to the same agent',()=>{
  const w=createWorld({discovery:false,count:2})
  for(const a of w.agents) a.controlled=true
  const report={reflection:'I miss the upper bridge.',insight:'The apple patch may refill.',model:'test'}
  assert.ok(decide(w,0,{action:'say',text:'Good morning!',target:'1'},report))
  const a=w.agents[0]
  assert.equal(a.journal.length,2)
  assert.equal(a.journal[0].model,'test')
  assert.equal(a.journal[1].text,report.reflection)
  assert.match(promptFor(w,0),/apple patch may refill/)
  assert.doesNotMatch(promptFor(w,0),/miss the upper bridge/)
  assert.doesNotMatch(promptFor(w,1),/apple patch may refill|miss the upper bridge/)
  assert.doesNotMatch(JSON.stringify(w.events),/apple patch may refill|miss the upper bridge/)
  assert.equal(a.speech,'Good morning!')
  a.energy=0
  a.health=.1
  step(w,8.5)
  assert.equal(a.lives,2)
  assert.ok(a.journal.some(e=>e.life===2 && e.text.includes('returned')))
  assert.ok(a.journal.some(e=>e.life===1 && e.text.includes('fell to zero')))
  assert.ok(a.journal.some(e=>e.life===1 && e.source==='Codex'))
  assert.match(promptFor(JSON.parse(JSON.stringify(w)),0),/apple patch may refill/)
})

test('a missed harvest and later recovery are recorded only at the observed times',()=>{
  const w=createWorld({discovery:false,count:1})
  const n=w.nodes[0]
  Object.assign(w.agents[0],{controlled:true,x:n.x,y:n.y,inventory:{}})
  n.amount=0
  assert.equal(decide(w,0,{action:'gather',target:n.id}),false)
  assert.match(w.agents[0].journal[0].text,/empty/)
  step(w,36)
  assert.ok(decide(w,0,{action:'gather',target:n.id}))
  assert.match(w.agents[0].journal[0].text,/36 seconds after I last saw it empty/)
})
