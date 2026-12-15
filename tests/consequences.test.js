import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,step,decide,observerLaw,setConsequences,revokeDivine,promptFor} from '../public/sim.js'
import {startModel} from '../public/control.js'
import {setDecisionWait} from '../public/waiting.js'
import {healthRisk} from '../public/constitution.js'
import {feelings,possessions} from '../public/experience.js'

function town(count=3,discovery=true){
  const w=createWorld({count,seed:71,discovery})
  startModel(w,w.agents.map(a=>a.id))
  for(const a of w.agents)Object.assign(a,{x:610+25*a.id,y:535,health:72,energy:95,inventory:{},belongings:[]})
  w.beasts=[]
  step(w,0)
  return w
}
const restore=w=>JSON.parse(JSON.stringify(w))
const view=(w,id=0)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1]).constitution
const speak={action:'say',text:'Good morning.'}
const rest={action:'rest'}
const post={action:'publish',text:'New notes.'}
const daily={penalty:{timing:'daily',health:13,items:1},reward:{timing:'daily',energy:20,item:'water'}}
const instant={penalty:{timing:'each',health:7,energy:11,suffering:27,pleasure:13,items:'all'},reward:{timing:'daily'}}
const gift={penalty:{timing:'each'},reward:{timing:'each',health:3,pleasure:14,item:'apple'}}
function enact(w,consequences,overrides={}){
  const result=observerLaw(w,{mode:'divine',kind:'ban',target:'say',text:'A quiet day.',reason:'Let us listen.',consequences,...overrides})
  assert.ok(result.entry,result.error)
  return result.entry
}
const duty=(w,terms)=>enact(w,terms,{kind:'duty',target:'publish',text:'Report your findings.'})
const yes=(w,id,target)=>decide(w,id,{action:'vote',target,want:'yes',text:'I want to hear the forest.'})

test('custom immediate penalty follows a successful action, includes mood and affects only the offender',()=>{
  const w=town()
  const [a,b]=w.agents
  Object.assign(a,{inventory:{wood:2,water:1}})
  const p=enact(w,instant)
  const before=feelings(w,a)
  assert.equal(healthRisk(w,a,speak,false,false),7)
  assert.equal(decide(w,0,{action:'say',text:''}),false)
  assert.equal(w.constitution.violations.length,0)
  step(w,3)
  const hp=a.health,energy=a.energy
  assert.ok(decide(w,0,speak))
  assert.equal(a.health,hp-7)
  assert.ok(Math.abs(a.energy-(energy-11))<.001)
  assert.equal(possessions(a).length,0)
  assert.deepEqual(a.inventory,{})
  assert.equal(a.lastConsequence.loss,7)
  assert.deepEqual(a.lastConsequence.deltas.items,{water:-1,wood:-2})
  assert.ok(feelings(w,a).suffering>before.suffering+20)
  assert.ok(feelings(w,a).pleasure<before.pleasure)
  assert.deepEqual(a.lastViolation.rules,[p.id])
  assert.equal(b.lastViolation,undefined)
  assert.equal(b.lastConsequence,undefined)
  assert.equal(w.constitution.violations.length,1)
  assert.equal(w.events.filter(e=>e.type==='violation').length,1)
})

for(const discovery of [true,false]){
  test((discovery?'discovery':'reference')+' daily ban settles one consequence per active life and law at midnight across reload',()=>{
    let w=town(3,discovery)
    w.time=291
    w.agents[0].inventory={wood:3}
    enact(w,daily)
    assert.equal(healthRisk(w,w.agents[0],speak,false,false),0)
    assert.ok(decide(w,0,speak))
    assert.ok(decide(w,1,rest))
    step(w,4)
    assert.ok(decide(w,0,speak))
    assert.equal(w.agents[0].inventory.wood,3)
    assert.equal(w.agents[0].lastViolation.loss,0)
    assert.equal(w.agents[0].lastViolation.deferred,true)
    assert.equal(w.constitution.violations.length,2)
    assert.equal(view(w).active[0].today.broken,true)
    assert.equal(view(w,1).active[0].today.broken,false)
    assert.equal(view(w,2).active[0].today,undefined)
    w=restore(w)
    step(w,4.9)
    const [a,b,c]=w.agents
    const hp=a.health
    assert.equal(a.lastConsequence,undefined)
    step(w,.1)
    assert.equal(a.health,hp-13)
    assert.deepEqual(a.inventory,{wood:2})
    assert.equal(a.lastConsequence.positive,false)
    assert.equal(a.lastConsequence.day,1)
    assert.equal(b.lastConsequence.positive,true)
    assert.deepEqual(b.inventory,{water:1})
    assert.equal(c.lastConsequence,undefined)
    assert.equal(w.constitution.outcomes.length,2)
    assert.equal(view(w).active[0].today,undefined)
    w=restore(w)
    w.time=779.9
    step(w,.1)
    assert.equal(w.constitution.outcomes.length,2)
    assert.equal(w.agents[0].inventory.wood,2)
  })
}

test('repeated duty completions in one round grant exactly one immediate reward, never to an exempt villager',()=>{
  const w=town()
  const [a]=w.agents
  const p=duty(w,gift)
  assert.ok(decide(w,0,post))
  assert.equal(a.health,75)
  assert.equal(a.inventory.apple,1)
  assert.equal(p.round.people[0].status,'met')
  step(w,4)
  assert.ok(decide(w,0,post))
  assert.equal(a.inventory.apple,1)
  assert.equal(w.constitution.outcomes.length,1)
  w.time=119.9
  step(w,.1)
  assert.ok(decide(w,0,post))
  assert.equal(a.inventory.apple,2)
  assert.equal(w.constitution.outcomes.length,2)
  assert.ok(w.constitution.outcomes.every(v=>v.agentId===0 && v.positive && !v.daily))
})

test('a fulfilled duty earns its daily reward unless another eligible deadline was missed, including one at midnight',()=>{
  const w=town()
  w.time=60
  const p=duty(w,daily)
  assert.ok(decide(w,0,post))
  assert.ok(decide(w,1,post))
  w.time=179.9
  step(w,.1)
  assert.ok(decide(w,0,rest))
  assert.ok(decide(w,1,post))
  assert.equal(p.round.people[0].status,'due')
  w.time=299.9
  step(w,.1)
  assert.equal(w.agents[0].lastConsequence.loss,13)
  assert.equal(w.agents[0].lastViolation.missed,true)
  assert.equal(w.agents[1].inventory.water,1)
  assert.equal(w.agents[2].lastConsequence,undefined)
  assert.equal(w.constitution.outcomes.length,2)
})

test('overlapping immediate sanctions take the strongest amount in each category once',()=>{
  const w=town()
  const [a]=w.agents
  enact(w,undefined)
  enact(w,{penalty:{timing:'each',health:17,energy:9},reward:{timing:'daily'}},{want:'day'})
  enact(w,{penalty:{timing:'each',energy:12},reward:{timing:'daily'}},{want:'outside'})
  assert.equal(healthRisk(w,a,speak,false,false),17)
  assert.ok(decide(w,0,speak))
  assert.equal(a.health,55)
  assert.equal(a.energy,83)
  assert.equal(a.lastViolation.rules.length,3)
  assert.equal(w.constitution.violations.length,1)
})

test('a delayed charge waits for its own model turn, then settles before spending an item',()=>{
  const w=town()
  w.time=292
  const [a,b]=w.agents
  a.inventory={water:1}
  enact(w,daily)
  assert.ok(decide(w,0,speak))
  assert.ok(decide(w,1,rest))
  step(w,6)
  setDecisionWait(a,'thinking')
  const hp=a.health
  step(w,3)
  assert.equal(a.health,hp)
  assert.equal(b.inventory.water,1)
  assert.equal(a.inventory.water,1)
  assert.equal(decide(w,0,{action:'eat',item:'water'}),false)
  assert.equal(a.health,hp-13)
  assert.equal(a.inventory.water,undefined)
  step(w,1)
  assert.equal(w.constitution.outcomes.length,2)
})

test('fatal charges use ordinary simulated death. Prior-life compliance or debt does not transfer',()=>{
  const w=town()
  w.time=283
  enact(w,daily)
  enact(w,{penalty:{timing:'each',health:100},reward:{timing:'daily'}},{target:'publish'})
  assert.ok(decide(w,0,speak))
  step(w,3)
  assert.ok(decide(w,0,post))
  const a=w.agents[0]
  assert.equal(a.alive,false)
  assert.equal(a.lastDeath.cause,'constitution')
  step(w,14)
  assert.equal(a.lives,2)
  assert.equal(a.health,100)
  assert.equal(w.constitution.outcomes,undefined)
})

test('new terms preserve the original vote, prevent privilege escalation, clear pending effects and remain repealable',()=>{
  let w=town()
  w.time=288
  const p=enact(w,daily,{mode:'vote'})
  assert.ok(yes(w,0,p.id))
  assert.ok(yes(w,1,p.id))
  assert.ok(decide(w,2,speak))
  w=restore(w)
  const before=restore(w.constitution)
  assert.ok(setConsequences(w,p.id,instant.reward).error)
  assert.ok(setConsequences(w,p.id,gift).error)
  assert.ok(setConsequences(w,p.id,daily).error)
  assert.deepEqual(w.constitution,before)
  const {entry}=setConsequences(w,p.id,instant)
  assert.equal(entry.amends,p.id)
  assert.equal(w.constitution.active[0].id,p.id)
  assert.equal(w.constitution.active[0].divine,undefined)
  assert.deepEqual(w.constitution.history[1].rule.consequences,daily)
  assert.deepEqual(w.constitution.active[0].rule.consequences,instant)
  assert.equal(w.constitution.active[0].daily,undefined)
  step(w,12)
  assert.equal(w.constitution.outcomes,undefined)
  assert.ok(decide(w,0,{action:'repeal',target:p.id,text:'The terms changed.'}))
  assert.ok(yes(w,2,w.constitution.pending[0].id))
  assert.equal(w.constitution.active.length,0)
  assert.ok(decide(w,1,{action:'propose',target:'say',text:'Silence matters.',consequences:instant}))
  assert.equal(w.constitution.pending[0].rule.consequences,undefined)
})

test('revocation cancels the day, a changed duty resets its deadline and principles accept their own terms',()=>{
  const w=town()
  w.time=292
  const p=enact(w,daily)
  const q=duty(w,daily)
  assert.ok(decide(w,0,speak))
  assert.equal(q.round.people[0].status,'due')
  step(w,4)
  assert.ok(revokeDivine(w,p.id).entry)
  assert.ok(setConsequences(w,q.id,gift).entry)
  assert.equal(q.round.until,416)
  assert.equal(q.round.people[0].status,'waiting')
  assert.equal(q.divine,true)
  assert.equal(decide(w,1,{action:'repeal',target:q.id,text:'I want different terms.'}),false)
  step(w,4)
  assert.equal(w.constitution.outcomes,undefined)
  const principle={mode:'divine',kind:'charter',text:'A voluntary custom.'}
  assert.ok(observerLaw(w,{...principle,consequences:instant}).entry)
  const {entry}=observerLaw(w,{...principle,text:'A second custom.'})
  assert.ok(setConsequences(w,entry.id,instant).entry)
})
