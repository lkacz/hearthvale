import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step} from '../public/sim.js'
import {opinion} from '../public/affinity.js'
import {feelings} from '../public/experience.js'
import {visible} from '../public/visibility.js'
import {setDecisionWait} from '../public/waiting.js'
import {setParameters} from '../public/parameters.js'
import {aggressionRisk,conflictPerception,conflictRange,conflictView} from '../public/conflict.js'

function group(count=3,parameters){
  const w=createWorld({count,seed:71,discovery:true,parameters})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:[444,511,374,578,259,380][a.id],y:386,
    health:100,energy:100,inventory:{},belongings:[]})
  step(w,0)
  w.beasts=[]
  return w
}
const act={action:'assault',target:'1'}
const copy=w=>JSON.parse(JSON.stringify(w))
const acts=w=>w.events.filter(e=>e.type==='assault')

test('a demo inclination depends mostly on dislike and low agreeableness, not sociability',()=>{
  const warm={agreeableness:100},cold={agreeableness:0}
  const risk=traits=>aggressionRisk(traits,-65)
  assert.equal(aggressionRisk(cold,0),0)
  assert.equal(aggressionRisk(cold,98),0)
  assert.ok(risk(cold)>risk(warm))
  assert.ok(risk(warm)<risk({conscientiousness:100}))
  assert.ok(risk(cold)>risk({conscientiousness:0}))
  assert.ok(risk({conscientiousness:0})>risk({neuroticism:100}))
  assert.ok(risk({neuroticism:100})>risk({neuroticism:0}))
  assert.equal(risk({extraversion:0}),risk({extraversion:100}))
  assert.equal(risk({openness:0}),risk({openness:100}))
  assert.ok(aggressionRisk(warm,-65,.35)>risk(warm))
  assert.ok(aggressionRisk(cold,70,.35)<aggressionRisk(cold,0,.35))
  assert.ok(aggressionRisk(cold,-100,1)<=1)
})

test('one incident has directional consequences and a witness must see both people',()=>{
  const w=group(5),[a,b,p,q,far]=w.agents
  assert.ok(visible(w,far,a) && !visible(w,far,b))
  setDecisionWait(q,'thinking')
  assert.ok(decide(w,0,act))
  assert.equal(a.energy,94)
  assert.equal(a.until,2.4)
  assert.equal(b.health,92)
  assert.equal(a.ties[b.id].attacks,1)
  assert.equal(b.ties[a.id].attacked,1)
  assert.equal(acts(w).length,1)
  assert.equal(opinion(w,a,b).score,0)
  assert.ok(opinion(w,b,a).score<opinion(w,p,a).score)
  assert.ok(opinion(w,p,a).score<0)
  assert.equal(conflictView(w,a).recent[0].role,'actor')
  assert.equal(conflictView(w,b).recent[0].role,'victim')
  assert.equal(conflictView(w,p).recent[0].role,'witness')
  for(const viewer of [a,b])assert.equal(conflictView(w,viewer).exposure,0)
  for(const viewer of [q,far]){
    assert.equal(viewer.conflict,undefined)
    assert.equal(viewer.learning.witnessed.length,0)
    assert.equal(opinion(w,viewer,a).score,0)
  }
  assert.equal(p.learning.witnessed.length,1)
  assert.equal(p.learning.witnessed[0].who,a.id)
  assert.equal(p.learning.witnessed[0].target,b.id)
  assert.equal(conflictPerception(w,b).recent[0].damage,8)
  assert.deepEqual(conflictPerception(w,p).recent,[{time:0,role:'witness',actor:0,target:1}])
  assert.ok(feelings(w,p).suffering>0)
  assert.ok(p.journal.some(e=>e.text.includes(a.name) && e.text.includes(b.name)))
  assert.equal(conflictView(w,a).cooldown,20)
  assert.equal(w.social.total.counts.assault,1)
})

test('risk and distress decay separately after a reload and the mood settings work independently',()=>{
  const first=group(),[,,p]=first.agents
  Object.assign(p.traits,{agreeableness:100,neuroticism:100})
  assert.ok(decide(first,0,act))
  const w=copy(first),[a,,eye]=w.agents
  const report=()=>conflictView(w,eye)
  assert.deepEqual(report(),conflictView(first,p))
  assert.equal(report().suffering,14)
  assert.equal(report().pleasure,0)
  assert.equal(report().exposure,.35)
  setParameters(w,{witnessInfluence:0})
  assert.equal(report().exposure,0)
  assert.equal(report().suffering,14)
  setParameters(w,{witnessMood:0})
  assert.equal(report().exposure,.35)
  assert.equal(report().suffering,0)
  setParameters(w,{})
  w.time=20
  assert.equal(conflictView(w,a).cooldown,0)
  assert.equal(report().suffering,7)
  w.time=60
  assert.equal(report().suffering,0)
  assert.equal(report().exposure,.175)
  w.time=120
  assert.equal(report().exposure,0)
  assert.equal(report().recent.length,1)
})

test('a witness may feel satisfaction only with a prior reason for disliking the victim',()=>{
  const w=group(4),[,target,p,q]=w.agents
  for(const observer of [p,q])Object.assign(observer.traits,{agreeableness:0,neuroticism:0})
  p.ties[target.id]={lost:4}
  p.health=75
  const baseline=feelings(w,p).pleasure
  assert.ok(decide(w,0,act))
  assert.ok(conflictView(w,p).pleasure>0)
  assert.equal(conflictView(w,p).suffering,0)
  assert.ok(feelings(w,p).pleasure>baseline)
  assert.equal(conflictView(w,q).pleasure,0)
  assert.ok(conflictView(w,q).suffering>0)
  delete p.ties[target.id]
  assert.ok(conflictView(w,p).pleasure>0)
  p.traits.agreeableness=100
  assert.equal(conflictView(w,p).pleasure,0)
  assert.ok(conflictView(w,p).suffering>0)
  p.lives++
  assert.equal(conflictView(w,p).suffering,0)
  assert.equal(conflictView(w,p).exposure,0)
  assert.equal(conflictView(w,p).recent.length,1)
})

test('impossible or disabled actions have no cost, injury, evidence or counter increments',()=>{
  for(const prepare of [
    w=>setParameters(w,{aggression:0}),
    (w,a)=>a.energy=5,
    (w,a,b)=>b.energy=0,
    (w,a,b)=>b.x=a.x+conflictRange+1,
    (w,a,b)=>b.awaitingFirstRun=true,
    (w,a,b)=>b.alive=false,
    (w,a,b)=>setDecisionWait(b,'thinking'),
    (w,a,b)=>setDecisionWait(b,'queued')
  ]){
    const w=group(),[a,b,p]=w.agents
    prepare(w,a,b)
    const before=a.energy
    assert.equal(decide(w,0,act),false)
    assert.equal(a.energy,before)
    assert.equal(b.health,100)
    assert.equal(acts(w).length,0)
    assert.ok(!a.conflict && !b.conflict && !p.conflict)
    assert.equal(w.social.total.counts.assault,undefined)
  }
  for(const target of ['0','b1','99',undefined]){
    const w=group()
    assert.equal(decide(w,0,{action:'assault',target}),false)
  }
})

test('damage, cost and cooldown affect separate aspects of an incident, including noninjuring conflict',()=>{
  const w=group(3,{assaultCost:4,assaultDamage:0,assaultCooldown:12})
  assert.ok(decide(w,0,act))
  const saved=copy(w),[a,b,p]=saved.agents
  assert.equal(a.energy,96)
  assert.equal(b.health,100)
  assert.equal(conflictView(saved,a).cooldown,12)
  assert.equal(conflictView(saved,p).exposure,.35)
  step(saved,3)
  assert.equal(conflictView(saved,a).cooldown,9)
  const before=a.energy
  assert.equal(decide(saved,0,act),false)
  assert.equal(a.energy,before)
  assert.equal(acts(saved).length,1)
  setParameters(saved,{assaultCooldown:1,assaultDamage:3})
  step(saved,1)
  assert.ok(decide(saved,0,act))
  assert.equal(b.health,97)
  assert.equal(acts(saved).length,2)
  assert.equal(conflictView(saved,p).recent.length,2)
})

test('death records actual health lost, retains first-hand evidence and preserves victims’ memories after rebirth',()=>{
  const w=group(),[a,b,p]=w.agents
  b.health=3.25
  assert.ok(decide(w,a.id,act))
  assert.equal(b.health,0)
  assert.equal(b.alive,false)
  assert.equal(b.lastDeath.cause,'assault')
  assert.equal(conflictView(w,b).recent[0].damage,3.25)
  assert.equal(conflictView(w,p).recent[0].target,b.id)
  assert.equal(w.events.filter(e=>e.type==='death' && e.agentId===b.id).length,1)
  const saved=copy(w)
  step(saved,8.5)
  const returned=saved.agents[b.id]
  assert.equal(returned.lives,2)
  assert.ok(opinion(saved,returned,saved.agents[a.id]).score<0)
  assert.equal(conflictView(saved,returned).recent[0].life,1)
})
