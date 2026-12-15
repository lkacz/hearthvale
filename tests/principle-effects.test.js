import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,observerLaw,reviewPrinciple,setConsequences,revokeDivine,
  promptFor,sanitize} from '../public/sim.js'
import {startModel} from '../public/control.js'
import {setDecisionWait} from '../public/waiting.js'

const load=w=>JSON.parse(JSON.stringify(w))
const civic=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1]).constitution
const immediate={penalty:{timing:'each',health:8},reward:{timing:'each',health:5}}
const daily={penalty:{timing:'daily',items:1},reward:{timing:'daily',item:'apple'}}
const actions={obey:'publish',break:'say'}
const statement={mode:'divine',kind:'charter',text:'Write down news instead of shouting it.',
  reason:'People may be resting.',criteria:actions,consequences:daily}
const publish={action:'publish',text:'The meeting has moved.'}
const speak={action:'say',text:'Is anyone here?'}
const yes=(w,id,target)=>decide(w,id,{action:'vote',target,want:'yes',text:'This matters to me.'})

function town(discovery=true){
  const w=createWorld({count:3,seed:71,discovery})
  startModel(w,[0,1,2])
  for(const a of w.agents)Object.assign(a,{x:610+a.id*35,y:535,health:68,energy:65,inventory:{},belongings:[]})
  step(w,0)
  w.beasts=[]
  return w
}

function enact(w,changes={}){
  const {entry,error}=observerLaw(w,{...statement,...changes})
  assert.ok(entry,error)
  return entry
}

test('a villager can link actions to a principle and everyone can inspect the terms before voting',()=>{
  const w=town()
  w.time=291
  const name='Help one another and respect personal possessions.'
  const proposal={action:'propose',target:' charter ',name,text:'Our homes are safer if we share freely.',
    item:'give',want:'steal',consequences:immediate}
  assert.equal(sanitize(proposal).name,name)
  assert.equal(sanitize({...proposal,name:'A'.repeat(161)}),null)
  assert.ok(decide(w,0,proposal))
  const p=civic(w,1).pending[0]
  assert.deepEqual(p.criteria,{obey:'give',break:'steal'})
  assert.deepEqual(p.consequences,{reward:{timing:'daily',pleasure:10},penalty:{timing:'each',suffering:10}})
  assert.match(p.terms,/give away.*steal.*10 suffering.*10 pleasure/)
  assert.equal(w.constitution.active.length,0)
  assert.ok(yes(w,1,p.id))
  assert.deepEqual(civic(w,2).active[0].criteria,p.criteria)
  w.agents[2].inventory={wood:1}
  assert.ok(decide(w,2,{action:'give',target:'1',item:'wood'}))
  step(w,4)
  assert.ok(decide(w,0,{action:'steal',target:'1',item:'wood'}))
  assert.equal(w.agents[0].lastConsequence.deltas.suffering,10)
  assert.equal(w.agents[2].lastConsequence,undefined)
  step(w,5)
  assert.equal(w.agents[2].lastConsequence.deltas.pleasure,10)
  assert.equal(w.agents[1].lastConsequence,undefined)
})

test('automatic principle breaches cannot contradict an active or proposed duty',()=>{
  const w=town()
  const duty={mode:'vote',kind:'duty',text:'Write down useful information.',target:'publish',reason:'Preserve what we know.'}
  assert.ok(observerLaw(w,duty).entry)
  const conflicting={obey:'say',break:'publish'}
  assert.ok(observerLaw(w,{...statement,criteria:conflicting}).error)
  const p=enact(w)
  assert.ok(setConsequences(w,p.id,immediate,conflicting).error)
  assert.deepEqual(p.rule.criteria,actions)
  assert.ok(yes(w,0,'p1'))
  assert.ok(yes(w,1,'p1'))
  assert.ok(setConsequences(w,p.id,immediate,conflicting).error)
  assert.ok(observerLaw(w,{...duty,target:'say'}).error)
  const proposal={action:'propose',target:'charter',name:'A new agreement.',text:'To help us.',item:'give'}
  for(const want of ['give','not-an-action','publish']){
    assert.equal(decide(w,2,{...proposal,want}),false)
    assert.equal(w.constitution.pending.length,0)
  }
})

for(const discovery of [true,false]){
  const name=discovery?'discovery':'reference'
  test(name+' applies principle effects only to the actor on a successful matching action',()=>{
    const w=town(discovery),[donor,recipient,thief]=w.agents
    const p=enact(w,{text:'Respect other people’s belongings.',criteria:{obey:'give',break:'steal'},
      consequences:immediate})
    donor.inventory={wood:1}
    assert.equal(decide(w,2,{action:'steal',target:'1',item:'wood'}),false)
    assert.equal(w.constitution.violations.length,0)
    assert.equal(thief.health,68)
    assert.ok(decide(w,0,{action:'give',target:'1',item:'wood'}))
    assert.equal(donor.health,73)
    assert.deepEqual(donor.lastConsequence.rules,[p.id])
    assert.equal(donor.lastConsequence.positive,true)
    assert.equal(recipient.health,68)
    step(w,1)
    const hp=thief.health
    assert.ok(decide(w,2,{action:'steal',target:'1',item:'wood'}))
    assert.ok(Math.abs(thief.health-(hp-8))<.001)
    assert.deepEqual(thief.lastViolation.rules,[p.id])
    assert.equal(recipient.lastConsequence,undefined)
    assert.equal(w.constitution.violations.length,1)
  })

  test(name+' requires actual compliance for a daily reward and takes a breach into account across reload',()=>{
    let w=town(discovery)
    w.time=291
    w.agents[1].inventory={wood:2}
    enact(w)
    assert.ok(decide(w,0,publish))
    assert.ok(decide(w,1,speak))
    assert.ok(decide(w,2,{action:'rest'}))
    step(w,4)
    assert.ok(decide(w,0,publish))
    assert.ok(decide(w,1,publish))
    assert.equal(civic(w,0).active[0].today.met,true)
    assert.equal(civic(w,1).active[0].today.broken,true)
    assert.equal(w.agents[0].inventory.apple,undefined)
    assert.equal(w.agents[1].inventory.wood,2)
    w=load(w)
    step(w,5)
    const [obeyed,broken,neutral]=w.agents
    assert.deepEqual(obeyed.inventory,{apple:1})
    assert.deepEqual(broken.inventory,{wood:1})
    assert.equal(neutral.lastConsequence,undefined)
    assert.equal(w.constitution.outcomes.length,2)
    assert.ok(w.constitution.outcomes.every(v=>v.daily && v.day===1))
    w.time=779.9
    step(w,.1)
    assert.equal(w.constitution.outcomes.length,2)
  })
}

test('a free-text verdict records the reason, protects identities from double judgment and resets each day',()=>{
  let w=town()
  w.time=296
  const p=enact(w,{criteria:{},text:'Be considerate.',consequences:immediate})
  const good='Pip let a neighbor finish speaking.'
  const bad='Rowan interrupted the gathering.'
  assert.ok(reviewPrinciple(w,p.id,1,'obey',good).ok)
  assert.ok(reviewPrinciple(w,p.id,0,'break',bad).ok)
  assert.equal(w.agents[1].health,73)
  assert.equal(w.agents[0].health,60)
  assert.ok(w.constitution.outcomes.some(v=>v.agentId===1 && v.reason===good && v.positive))
  assert.ok(w.constitution.violations.some(v=>v.agentId===0 && v.reason===bad))
  w=load(w)
  const before=structuredClone(w)
  assert.ok(reviewPrinciple(w,p.id,0,'obey',good).error)
  assert.ok(reviewPrinciple(w,p.id,1,'obey',good).error)
  assert.deepEqual(w,before)
  step(w,4)
  assert.ok(reviewPrinciple(w,p.id,0,'obey','Rowan waited until the end.').ok)
})

test('a manual judgment can cover other conduct, with the same daily settlement as automatic evidence',()=>{
  const w=town()
  w.time=296
  const p=enact(w)
  w.agents[1].inventory={wood:2}
  assert.ok(decide(w,1,publish))
  assert.ok(reviewPrinciple(w,p.id,1,'break','The posted notice was deceptive.').ok)
  assert.ok(reviewPrinciple(w,p.id,0,'obey','Left a written message at the well.').ok)
  assert.deepEqual(w.agents[0].inventory,{})
  assert.deepEqual(w.agents[1].inventory,{wood:2})
  step(w,4)
  assert.deepEqual(w.agents[0].inventory,{apple:1})
  assert.deepEqual(w.agents[1].inventory,{wood:1})
  assert.equal(w.constitution.outcomes.length,2)
})

test('a villager remembers the reason for a reviewed reward even across a decision wait at midnight',()=>{
  const w=town()
  w.time=295
  const p=enact(w,{criteria:{}})
  const reason='Showed a neighbor the way home.'
  assert.ok(reviewPrinciple(w,p.id,0,'obey',reason).ok)
  assert.equal(civic(w,0).active[0].today.reviewReason,reason)
  assert.equal(civic(w,1).active[0].today,undefined)
  setDecisionWait(w.agents[0],'thinking')
  step(w,6)
  assert.equal(w.agents[0].inventory.apple,undefined)
  assert.ok(decide(w,0,{action:'eat',item:'apple'}))
  assert.equal(civic(w,0).myRewards[0].reviewReason,reason)
  assert.equal(civic(w,1).myRewards,undefined)
  assert.equal(w.constitution.outcomes[0].reason,reason)
  assert.equal(w.constitution.outcomes.length,1)
})

test('observer judgments reject wrong laws, invalid verdicts, unreasoned claims, dead and waiting villagers',()=>{
  const w=town()
  const p=enact(w,{criteria:{},consequences:immediate})
  const {entry:ban}=observerLaw(w,{mode:'divine',kind:'ban',target:'give',text:'Keep your goods.'})
  w.agents[1].alive=false
  setDecisionWait(w.agents[2],'thinking')
  const reason='I saw this happen.'
  const before=structuredClone(w)
  for(const args of [[ban.id,0,'break',reason],['p999',0,'obey',reason],[p.id,0,'maybe',reason],
    [p.id,1,'break',reason],[p.id,2,'obey',reason],[p.id,0,'obey','  '],[p.id,44,'break',reason]]){
    assert.ok(reviewPrinciple(w,...args).error,JSON.stringify(args))
  }
  assert.deepEqual(w,before)
  assert.equal(sanitize({action:'reviewPrinciple',target:p.id,want:'obey',text:reason}),null)
  setDecisionWait(w.agents[2])
  assert.ok(reviewPrinciple(w,p.id,2,'obey',reason).ok)
  assert.ok(revokeDivine(w,p.id).entry)
  assert.ok(reviewPrinciple(w,p.id,0,'obey',reason).error)
})

test('revocation cancels a pending reward and the next life cannot collect an earlier life’s earnings',()=>{
  const w=town()
  w.time=283
  const p=enact(w)
  const q=enact(w,{text:'Look after your neighbors.',criteria:{}})
  assert.ok(decide(w,0,publish))
  assert.ok(reviewPrinciple(w,q.id,1,'obey','Walked a neighbor home.').ok)
  assert.ok(revokeDivine(w,q.id).entry)
  const fatal=enact(w,{text:'Protect the last harvest.',criteria:{},
    consequences:{penalty:{timing:'each',health:100},reward:{timing:'daily'}}})
  assert.ok(reviewPrinciple(w,fatal.id,0,'break','Took the final seed.').ok)
  assert.equal(w.agents[0].alive,false)
  assert.equal(w.agents[0].lastDeath.cause,'constitution')
  step(w,17)
  assert.equal(w.agents[0].lives,2)
  assert.ok(w.constitution.active.some(v=>v.id===p.id))
  assert.ok(w.agents.every(a=>!a.inventory.apple))
  assert.ok(!(w.constitution.outcomes||[]).some(v=>v.positive))
})

test('a voted principle can change criteria without rewriting its vote, paying stale rewards or gaining divine status',()=>{
  let w=town()
  w.time=283
  const p=enact(w,{mode:'vote'})
  assert.ok(reviewPrinciple(w,p.id,0,'break','A premature judgment.').error)
  assert.ok(yes(w,0,p.id))
  assert.ok(yes(w,1,p.id))
  assert.ok(decide(w,2,publish))
  w=load(w)
  const swapped={obey:'say',break:'publish'}
  assert.ok(setConsequences(w,p.id,daily,swapped).entry)
  const actual=w.constitution.active[0]
  assert.deepEqual(actual.rule.criteria,swapped)
  assert.deepEqual(w.constitution.history.find(h=>h.id===p.id).rule.criteria,actions)
  assert.equal(actual.divine,undefined)
  step(w,17)
  assert.equal(w.agents[2].lastConsequence,undefined)
  assert.ok(decide(w,0,publish))
  assert.deepEqual(w.agents[0].lastViolation.rules,[p.id])
  assert.ok(decide(w,1,{action:'repeal',target:p.id,text:'The terms have changed.'}))
  assert.ok(yes(w,2,w.constitution.pending[0].id))
  assert.equal(w.constitution.active.length,0)
})

test('an earlier save without criteria or effects stays neutral until evidence, and invalid criteria leave no changes',()=>{
  const original=town()
  original.time=296
  const p=enact(original)
  delete p.rule.criteria
  delete p.rule.consequences
  const w=load(original)
  step(w,0)
  const before=structuredClone(w.constitution)
  for(const criteria of [{obey:'say',break:'say'},{obey:'__proto__'},{break:'reviewPrinciple'}]){
    assert.ok(observerLaw(w,{...statement,text:'Another principle.',criteria}).error)
    assert.ok(setConsequences(w,p.id,immediate,criteria).error)
  }
  assert.deepEqual(w.constitution,before)
  assert.ok(decide(w,0,speak))
  step(w,4)
  assert.equal(w.agents[0].lastConsequence,undefined)
  assert.ok(setConsequences(w,p.id,immediate,{obey:'say'}).entry)
  assert.ok(decide(w,0,speak))
  assert.equal(w.agents[0].lastConsequence.positive,true)
})
