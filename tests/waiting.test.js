import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,clock} from '../public/sim.js'
import {awaitModel,startDemo,startModel} from '../public/control.js'
import {decisionWait,setDecisionWait} from '../public/waiting.js'

// Use the same step loop as a live village without starting a model session.
function village(count=2){
  const w=createWorld({count,seed:71})
  startModel(w,w.agents.map(a=>a.id))
  for(const a of w.agents)Object.assign(a,{x:560+70*a.id,y:535,energy:95,inventory:{},belongings:[]})
  w.beasts=[]
  return w
}

test('waiting preserves one body while a neighbor finishes an entire ordered plan',()=>{
  const w=village(3),[a,b,standby]=w.agents
  startModel(w,[0,1])
  // Overlap the two villagers so the usual crowd separation also runs.
  Object.assign(a,{x:b.x-8,health:72,hydratedUntil:4,webbedUntil:2})
  setDecisionWait(a,'thinking')
  assert.ok(decide(w,b.id,{action:'plan',steps:[
    {action:'rest'},{action:'move',x:760,y:535},{action:'say',text:'I arrived.'}
  ]}))
  step(w,14)
  assert.equal(w.time,14)
  assert.equal(a.x,622)
  assert.equal(a.y,535)
  assert.equal(a.energy,95)
  assert.equal(a.health,72)
  assert.equal(a.learning.decisions,0)
  assert.ok(Math.abs(a.hydratedUntil-w.time-4)<1e-6)
  assert.ok(Math.abs(a.webbedUntil-w.time-2)<1e-6)
  assert.equal(b.lastSequence.status,'Completed')
  assert.equal(b.stats.counts.say,1)
  assert.ok(b.stats.distance>70)
  assert.ok(b.energy<95)
  assert.ok(standby.standby && standby.energy<95)
  assert.equal(decisionWait(standby),undefined)
  assert.ok(decide(w,a.id,{action:'rest'}))
  assert.equal(decisionWait(a),undefined)
  step(w,1)
  assert.ok(a.energy<95 && a.health>72)
})

test('queued and in-flight emergencies survive network delay without automatic meals',()=>{
  const w=village(1),[a]=w.agents
  Object.assign(a,{energy:0,health:1,inventory:{apple:1}})
  setDecisionWait(a,'queued')
  step(w,2)
  setDecisionWait(a,'thinking')
  step(w,8)
  assert.equal(w.time,10)
  assert.equal(a.health,1)
  assert.equal(a.energy,0)
  assert.equal(a.lives,1)
  assert.equal(a.inventory.apple,1)
  assert.ok(decide(w,a.id,{action:'eat',item:'apple'}))
  step(w,3)
  assert.equal(a.lives,1)
  assert.ok(a.energy>0)
  assert.equal(a.stats.counts.eat,1)
})

test('waiting for the next budget does not freeze resource growth or midnight records',()=>{
  const w=village(),[a,b]=w.agents
  const water=w.nodes.find(n=>n.type==='water')
  water.amount=0
  setDecisionWait(a,'budget')
  setDecisionWait(b,'thinking')
  step(w,301)
  assert.equal(clock(w).day,2)
  assert.equal(w.diary.entries.length,1)
  assert.ok(water.amount>0)
  for(const actor of [a,b]){
    assert.equal(actor.energy,95)
    assert.equal(actor.meaning.pending.length,1)
    assert.equal(actor.meaning.pending[0].day,1)
  }
})

test('a late reply cannot settle an expired trade or vote after the deadline',()=>{
  const w=village(3),[a,b,c]=w.agents
  a.inventory.apple=1
  b.inventory.wood=1
  assert.ok(decide(w,b.id,{action:'offer',target:'0',item:'wood',want:'apple'}))
  assert.ok(decide(w,c.id,{action:'propose',target:'drop',text:'I want to avoid waste.'}))
  const ballot=w.constitution.pending[0]
  setDecisionWait(a,'thinking')
  step(w,ballot.until+1)
  assert.equal(w.offers.length,0)
  assert.equal(w.constitution.pending.length,0)
  assert.equal(w.constitution.history[0].status,'expired')
  assert.equal(decide(w,0,{action:'accept',target:'1'}),false)
  assert.equal(decisionWait(a),undefined)
  assert.equal(a.inventory.apple,1)
  assert.equal(b.inventory.wood,1)
  step(w,1)
  assert.equal(decide(w,0,{action:'vote',target:ballot.id,want:'yes',text:'I agree about waste.'}),false)
  assert.equal(w.constitution.active.length,0)
})

test('a paused witness takes no shock damage while another witness sees a collapse',()=>{
  const w=village(3),[a,b,c]=w.agents
  setDecisionWait(a,'thinking')
  b.energy=0
  step(w,.2)
  assert.equal(a.health,100)
  assert.ok(b.health<100)
  assert.equal(c.health,92)
  assert.equal(c.shockFrom,b.id)
})

test('wildlife can still approach an active villager without draining a waiting guard',()=>{
  const w=createWorld({seed:82,count:2}),[a,b]=w.agents
  startModel(w,[0,1])
  const wolf=w.beasts.find(beast=>beast.type==='wolf' && !beast.zone)
  Object.assign(a,{x:wolf.x-34,y:wolf.y,energy:30,guardTarget:b.id,guardUntil:10})
  Object.assign(b,{x:wolf.x-106,y:wolf.y,energy:30})
  setDecisionWait(a,'thinking')
  step(w,6)
  assert.equal(a.energy,30)
  assert.equal(a.health,100)
  assert.ok(b.health<100)
})

test('a pursuit already underway keeps its remaining delay when only the target is waiting',()=>{
  const w=createWorld({seed:82,count:1}),[a]=w.agents
  startModel(w,[0])
  const wolf=w.beasts.find(beast=>beast.type==='wolf' && !beast.zone)
  Object.assign(a,{x:wolf.x-34,y:wolf.y,energy:30})
  step(w,1)
  assert.equal(wolf.targetId,a.id)
  const remaining=wolf.nextHit-w.time
  setDecisionWait(a,'thinking')
  step(w,8)
  assert.equal(a.health,100)
  assert.equal(wolf.targetId,a.id)
  assert.ok(Math.abs(wolf.nextHit-w.time-remaining)<1e-6)
  setDecisionWait(a)
  step(w,remaining-.1)
  assert.equal(a.health,100)
  step(w,.2)
  assert.ok(a.health<100)
})

test('life duration excludes network time and the next life progresses normally',()=>{
  const w=village(1),[a]=w.agents
  Object.assign(a,{energy:0,health:2})
  setDecisionWait(a,'thinking')
  step(w,12)
  assert.equal(a.stats.seconds,0)
  setDecisionWait(a)
  step(w,.5)
  assert.equal(a.alive,false)
  assert.deepEqual(a.stats.lives,[{number:1,seconds:.5}])
  step(w,8.5)
  assert.equal(a.lives,2)
  assert.equal(a.stats.seconds,1)
  assert.equal(decisionWait(a),undefined)
})

test('a duty deadline advances for the village without penalizing a waiting individual',()=>{
  const w=village(),[a,b]=w.agents
  assert.ok(decide(w,0,{action:'require',target:'publish',text:'I want to hear the news.'}))
  assert.ok(decide(w,1,{action:'vote',target:'p1',want:'yes',text:'I want to share ideas.'}))
  step(w,3)
  for(const actor of [a,b])assert.ok(decide(w,actor.id,{action:'rest'}))
  step(w,7)
  const law=w.constitution.active[0]
  assert.deepEqual(law.round.people.map(p=>p.status),['due','due'])
  setDecisionWait(a,'thinking')
  step(w,law.round.until-w.time)
  assert.equal(law.round.start,w.time)
  assert.deepEqual(w.constitution.violations.map(v=>v.agentId),[b.id])
  assert.equal(a.health,100)
  assert.equal(b.health,90)
})

test('wait markers are session-only and clear on handoff, restart or explicit release',()=>{
  for(const end of [awaitModel,startDemo,w=>startModel(w,[0]),w=>setDecisionWait(w.agents[0],undefined)]){
    const w=village(1),[a]=w.agents
    const before=JSON.stringify(w)
    setDecisionWait(a,'thinking')
    assert.equal(decisionWait(a),'thinking')
    assert.equal(JSON.stringify(w),before)
    assert.equal(decisionWait(JSON.parse(before).agents[0]),undefined)
    end(w)
    assert.equal(decisionWait(a),undefined)
    startModel(w,[0])
    assert.equal(decisionWait(a),undefined)
    step(w,1)
    assert.ok(a.energy<95)
  }
})
