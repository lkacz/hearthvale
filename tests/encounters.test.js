import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld, decide, promptFor, step} from '../public/sim.js'

// Keep the villagers in model mode. Nothing consumes tokens during these tests.
function atGate(type,count=2) {
  const w=createWorld({discovery:false,seed:82,count})
  const b=w.beasts.find(b=>b.type===type && !b.zone)
  for(const a of w.agents) {
    const gap=34+a.id*72
    Object.assign(a,{controlled:true,x:b.x+(type==='wolf'?-gap:gap),
      y:b.y,energy:30,inventory:{}})
  }
  return {w,b,a:w.agents[0],peer:w.agents[1]}
}

test('a protected villager remains free to choose a response to a wolf',()=>{
  const {w,a,peer,b}=atGate('wolf')
  // Guarding costs energy. Keep the protected villager weaker even after
  // that cost so the wolf stays focused on the intended subject.
  peer.energy=65
  assert.ok(decide(w,peer.id,{action:'guard',target:String(a.id)}))
  step(w,2.5)
  assert.equal(a.health,100)
  assert.equal(b.targetId,a.id)
  assert.match(promptFor(w,a.id),/bEast.*wolf/)
  step(w,.5)
  assert.equal(a.health,96)
  assert.ok(a.journal.some(entry=>entry.text.includes(peer.name)))
  assert.ok(a.ready)
  assert.ok(decide(w,a.id,{action:'flee',target:b.id}))
  assert.ok(a.moving)
  const energy=a.energy
  step(w,6)
  assert.ok(a.energy<energy-6)
  assert.ok(a.stats.distance>=190)
  assert.ok(a.ready)
  assert.equal(a.health,96)
})

test('equipment influences encounter score and defeated creatures leave gatherable stock',()=>{
  const {w,a,b}=atGate('wolf',1)
  a.inventory={crystal:1,fiber:1,wood:1}
  assert.ok(decide(w,a.id,{action:'craft',item:'sword'}))
  step(w,3)
  assert.deepEqual(a.inventory,{sword:1,wood:1})
  for(const expected of [54,8,0]){
    assert.ok(decide(w,a.id,{action:'fight',target:b.id}))
    assert.equal(b.health,expected)
    step(w,1.7)
  }
  const loot=w.nodes.find(n=>n.dropped && n.type==='crystal')
  assert.equal(loot.amount,1)
  assert.ok(decide(w,a.id,{action:'gather',target:loot.id}))
  step(w,4)
  assert.equal(a.inventory.crystal,1)
  assert.ok(decide(w,a.id,{action:'craft',item:'axe'}))
  assert.deepEqual(a.inventory,{sword:1,axe:1})
  assert.equal(a.stats.counts.fight,3)
  assert.deepEqual(w.nodes.filter(n=>n.dropped),[])
  assert.ok(b.returnAt>w.time)
})

test('a shared sighting and recipe survive a spider death, save and respawn',()=>{
  const {w,a,b,peer}=atGate('spider')
  a.health=5
  a.inventory={wheat:1}
  const lesson=peer.recipes.find(k=>!a.recipes.includes(k))
  assert.ok(lesson)
  assert.ok(decide(w,peer.id,{action:'share',item:b.id,target:String(a.id)}))
  step(w,2.6)
  assert.ok(decide(w,peer.id,{action:'share',item:lesson,target:String(a.id)}))
  step(w,.4)
  assert.equal(a.alive,false)
  assert.equal(a.webbedUntil,undefined)
  assert.ok(w.events.some(e=>e.type==='death' && e.text.includes('spider')))
  assert.ok(w.nodes.some(n=>n.dropped && n.type==='wheat'))
  const saved=JSON.parse(JSON.stringify(w))
  step(saved,10)
  const reincarnated=saved.agents[a.id]
  assert.equal(reincarnated.lives,2)
  assert.equal(reincarnated.alive,true)
  assert.deepEqual(reincarnated.inventory,{})
  assert.deepEqual(reincarnated.traits,a.traits)
  assert.ok(reincarnated.recipes.includes(lesson))
  assert.ok(reincarnated.tips.some(t=>t.id===b.id && t.kind==='threat' && t.from===peer.id))
  assert.ok(reincarnated.journal.some(e=>e.life===1 && e.text.includes('spider')))
  assert.match(promptFor(saved,a.id),/bWest/)
})
