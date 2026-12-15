import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,promptFor,step} from '../public/sim.js'
import {feelings,possessions,trust} from '../public/experience.js'

// Keep everyone in control of their own pack and isolate social effects from
// wildlife. The orchard has a clear eastward sight line.
function orchard(count=2) {
  const w=createWorld({discovery:false,count,seed:71})
  const apple=w.nodes.find(n=>n.type==='apple')
  for(const a of w.agents)Object.assign(a,{
    controlled:true,inventory:{},energy:100,x:apple.x+85*a.id,y:apple.y
  })
  step(w,0)
  w.beasts=[]
  return w
}
const snapshot=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
const harvest={action:'gather',item:'apple'}
const steal={action:'steal',target:'0',item:'apple'}
const thefts=w=>w.events.filter(e=>e.type==='theft')

test('full health feels good, injuries hurt, and dying is the most painful state',()=>{
  const w=orchard(1),[a]=w.agents
  const healthy=feelings(w,a)
  assert.equal(healthy.pleasure,100)
  assert.equal(healthy.suffering,0)
  a.health=35
  const injured=feelings(w,a)
  assert.ok(injured.pleasure<healthy.pleasure)
  assert.ok(injured.suffering>0 && injured.suffering<100)
  a.energy=0
  step(w,.1)
  assert.equal(feelings(w,a).suffering,100)
  assert.equal(feelings(w,a).pleasure,0)
  step(w,9)
  assert.equal(a.alive,false)
  assert.equal(feelings(w,a).suffering,100)
  step(w,8)
  assert.ok(a.alive && a.lives===2)
  assert.ok(feelings(w,a).suffering<100)
})

test('theft moves one harvested unit, and the owner knows what was lost and who took it',()=>{
  const w=orchard(),[owner,thief]=w.agents
  assert.ok(decide(w,0,harvest))
  step(w,2)
  assert.ok(decide(w,0,harvest))
  assert.equal(possessions(owner).length,2)
  assert.ok(possessions(owner).every(p=>p.item==='apple' && p.source==='gathered'))
  assert.ok(decide(w,1,steal))
  assert.deepEqual(owner.inventory,{apple:1})
  assert.deepEqual(thief.inventory,{apple:1})
  assert.equal(possessions(owner).length,1)
  const [taken]=possessions(thief)
  assert.equal(taken.source,'stolen')
  assert.equal(taken.from,owner.id)
  const [loss]=owner.losses
  assert.equal(loss.thief,thief.id)
  assert.equal(loss.item,'apple')
  assert.equal(loss.source,'gathered')
  assert.equal(loss.life,owner.lives)
  assert.equal(loss.time,w.time)
  assert.ok(loss.impact>0)
  assert.equal(owner.health,100)
  const hurt=feelings(w,owner)
  assert.ok(hurt.suffering>0 && hurt.suffering<100)
  assert.ok(owner.memory.some(m=>m.text.includes('apple') && m.text.includes(thief.name)))
  assert.ok(owner.journal.some(m=>m.text.includes('apple') && m.text.includes(thief.name)))
  assert.equal(owner.stats.counts.robbed,1)
  assert.equal(thief.stats.counts.theft,1)
  assert.equal(owner.ties[thief.id].lost,1)
  assert.equal(thief.ties[owner.id].stole,1)
  assert.equal(thefts(w).length,1)
  assert.equal(thefts(w)[0].agentId,thief.id)
  assert.equal(thefts(w)[0].otherId,owner.id)
  const state=snapshot(w,owner.id)
  assert.deepEqual(state.feelings,hurt)
  assert.equal(state.possessions.length,1)
  assert.equal(state.possessions[0].source,'gathered')
  assert.equal(snapshot(w,thief.id).possessions[0].source,'stolen')
})

test('loss fades on simulation time across a reload while its memory survives',()=>{
  const w=orchard(),[owner,thief]=w.agents
  assert.ok(decide(w,0,harvest))
  assert.ok(decide(w,1,steal))
  const initial=feelings(w,owner)
  step(w,45)
  const copy=JSON.parse(JSON.stringify(w))
  const [resumed,peer]=copy.agents
  assert.deepEqual(possessions(peer),possessions(thief))
  const midway=feelings(copy,resumed)
  assert.deepEqual(midway,feelings(w,owner))
  assert.ok(midway.suffering>0 && midway.suffering<initial.suffering)
  step(copy,45)
  assert.equal(feelings(copy,resumed).suffering,0)
  assert.deepEqual(resumed.losses,owner.losses)
  assert.equal(thefts(copy).length,1)
  resumed.energy=0
  resumed.health=.1
  step(copy,8.2)
  assert.equal(resumed.lives,2)
  assert.equal(resumed.losses[0].life,1)
  assert.equal(resumed.ties[peer.id].lost,1)
})

test('personal effort increases the pain of loss and only trust in the responsible person drops',()=>{
  const w=orchard(3),[owner,thief,neighbor]=w.agents
  assert.ok(decide(w,0,harvest))
  const legacy=structuredClone(w)
  delete legacy.agents[0].belongings
  assert.deepEqual(possessions(legacy.agents[0]),[{item:'apple',source:'carried'}])
  assert.equal(trust(w,owner,thief),1)
  assert.ok(decide(w,1,steal))
  assert.ok(decide(legacy,1,steal))
  assert.ok(feelings(w,owner).suffering>feelings(legacy,legacy.agents[0]).suffering)
  const after=trust(w,owner,thief)
  assert.ok(after>0 && after<1)
  assert.equal(trust(w,owner,neighbor),1)
  step(w,90)
  assert.ok(trust(w,owner,thief)>after && trust(w,owner,thief)<1)
  assert.equal(feelings(w,owner).pleasure,100)
})

test('several thieves and injuries cannot outweigh dying, even when feelings overlap',()=>{
  const w=orchard(4)
  const [owner]=w.agents
  owner.inventory={apple:3}
  owner.health=15
  for(const a of w.agents.slice(1)){
    a.x=owner.x+70
    assert.ok(decide(w,a.id,steal))
  }
  assert.equal(owner.losses.length,3)
  assert.equal(feelings(w,owner).suffering,99)
  assert.equal(owner.health,15)
  owner.energy=0
  assert.equal(feelings(w,owner).suffering,100)
  assert.equal(feelings(w,owner).pleasure,0)
})

test('restoring physical health restores pleasure and is remembered once',()=>{
  const w=orchard(1),[a]=w.agents
  a.health=95
  const start=feelings(w,a)
  step(w,5)
  const recovered=feelings(w,a)
  assert.ok(start.pleasure<recovered.pleasure)
  assert.equal(recovered.pleasure,100)
  assert.equal(recovered.suffering,0)
  step(w,5)
  assert.equal(a.journal.filter(e=>e.text.includes('back at full health')).length,1)
})

test('invalid theft never changes either pack or creates a loss',()=>{
  for(const [name,arrange,overrides] of [
    ['too far',(_,b)=>b.x+=.1],
    ['tree in the way',(a,b)=>{
      Object.assign(a,{x:-432,y:-91})
      Object.assign(b,{x:-360,y:-91})
    }],
    ['out of energy',(_,b)=>b.energy=0],
    ['full pack',(_,b)=>b.inventory={wood:6}],
    ['dead owner',a=>a.alive=false],
    ['missing item',null,{item:'fish'}],
    ['knowledge',null,{item:'recipe:porridge'}],
    ['inherited property',null,{item:'__proto__'}],
    ['self',null,{target:'1'}],
    ['unknown person',null,{target:'999'}]
  ]){
    const w=orchard(),[a,b]=w.agents
    a.inventory={apple:1}
    b.inventory={apple:1}
    arrange?.(a,b)
    const before=structuredClone([a.inventory,b.inventory])
    assert.equal(decide(w,1,{...steal,...overrides}),false,name)
    assert.equal(b.moving,false,name)
    assert.deepEqual([a.inventory,b.inventory],before,name)
    assert.equal(thefts(w).length,0,name)
    assert.ok(!a.losses?.length && !b.losses?.length,name)
  }
})

test('a trade cannot settle after someone else has already taken the promised goods',()=>{
  const w=orchard(3),[a,b,c]=w.agents
  c.x=a.x+45
  b.inventory={wood:1}
  assert.ok(decide(w,0,harvest))
  step(w,2)
  assert.ok(decide(w,0,{action:'offer',item:'apple',want:'wood',target:'1'}))
  assert.ok(decide(w,2,steal))
  assert.equal(decide(w,1,{action:'accept',target:'0'}),false)
  assert.deepEqual(a.inventory,{})
  assert.deepEqual(b.inventory,{wood:1})
  assert.deepEqual(c.inventory,{apple:1})
  step(w,.1)
  assert.equal(w.offers.length,0)
  assert.equal(a.losses.length,1)
})

test('barter, gifts, crafting, consumption and picking up discarded items do not count as theft',()=>{
  const w=orchard(),[a,b]=w.agents
  a.inventory={wheat:1,wood:1}
  b.inventory={water:1}
  assert.ok(decide(w,0,{action:'offer',item:'wood',want:'water',target:'1'}))
  assert.ok(decide(w,1,{action:'accept',target:'0'}))
  assert.ok(possessions(a).some(p=>p.item==='water' && p.source==='trade' && p.from===b.id))
  assert.equal(possessions(b)[0].source,'trade')
  step(w,4)
  assert.ok(decide(w,0,{action:'craft',item:'porridge'}))
  assert.deepEqual(possessions(a).map(p=>[p.item,p.source]),[['porridge','crafted']])
  step(w,3)
  assert.ok(decide(w,0,{action:'give',item:'porridge',target:'1'}))
  assert.ok(possessions(b).some(p=>p.source==='gift' && p.from===a.id && p.item==='porridge'))
  assert.ok(decide(w,1,{action:'eat',item:'porridge'}))
  step(w,3)
  assert.ok(decide(w,1,{action:'drop',item:'wood'}))
  assert.ok(decide(w,0,{action:'gather',target:w.nodes.find(n=>n.dropped).id}))
  step(w,3)
  assert.deepEqual(possessions(a).map(p=>[p.item,p.source]),[['wood','found']])
  assert.deepEqual(possessions(b),[])
  assert.equal(thefts(w).length,0)
  for(const person of w.agents){
    assert.ok(!person.losses?.length)
    assert.equal(feelings(w,person).suffering,0)
  }
})
