import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,addAgent,step,promptFor,decide,sanitize} from '../public/sim.js'
import {salience,signal,stateOf} from '../public/learning.js'
import {startModel} from '../public/control.js'
import {bridgePrompt,bridgeAction} from '../public/bridge-format.js'

const look={action:'observe',target:'here'}
const speak={action:'say',text:'Good morning.'}
const sleep={action:'rest'}
const plan=(...steps)=>({action:'plan',steps})
const view=w=>JSON.parse(promptFor(w,0).split('\nWorld data\n')[1])
const restore=w=>JSON.parse(JSON.stringify(w))
function setup(n=1){
  const w=createWorld({count:n,seed:71})
  startModel(w,w.agents.map(b=>b.id))
  w.beasts=[]
  for(const a of w.agents)Object.assign(a,{x:588+64*a.id,y:550,inventory:{},belongings:[],energy:70})
  return w
}

test('discovery is the default, with a much smaller opening message and no gifted knowledge',()=>{
  const w=createWorld({seed:71}),reference=createWorld({discovery:false,seed:71})
  assert.equal(w.discovery,true)
  for(const a of w.agents){
    const baseline=reference.agents[a.id]
    assert.equal(a.recipes.length,0)
    assert.ok(baseline.recipes.length)
    assert.deepEqual(a.traits,baseline.traits)
    assert.deepEqual(a.inventory,baseline.inventory)
    assert.ok(promptFor(w,a.id).length<promptFor(reference,a.id).length*.3)
  }
  assert.equal(addAgent(w).learning.trials,0)
  assert.deepEqual(w.agents.at(-1).recipes,[])
})

test('old saves keep lived experience and drop only unearned starter recipes in untouched villages',()=>{
  for(const time of [0,15]){
    const w=createWorld({seed:1,count:1,discovery:false})
    delete w.discovery
    w.time=time
    const a=w.agents[0],known=[...a.recipes]
    a.notes=[{text:'My observations',time}]
    const saved=restore(w)
    step(saved,0)
    assert.equal(saved.discovery,true)
    assert.deepEqual(saved.agents[0].recipes,time?known:[])
    assert.deepEqual(saved.agents[0].notes,a.notes)
    assert.ok(saved.agents[0].learning)
  }
})

test('one reflection can run 24 measured actions, without more decisions or changing the itinerary',()=>{
  const w=setup(),a=w.agents[0],follow=[]
  const c={...plan(...Array(6).fill(look)),want:'repeat:4'}
  assert.equal(stateOf(a),'Reflection')
  assert.ok(decide(w,0,c,{model:'test-model'}))
  assert.equal(stateOf(a),'Execution')
  assert.equal(decide(w,0,speak),false)
  step(w,31,(_,command,ok)=>{assert.ok(ok);follow.push(command)})
  assert.equal(follow.length,23)
  assert.equal(a.learning.trials,24)
  assert.equal(a.learning.recent.length,12)
  assert.equal(a.learning.results[0].count,24)
  assert.equal(a.learning.decisions,1)
  assert.equal(view(w).focus,'Plan completed')
  assert.equal(view(w).lastPlan.round,4)
  assert.equal(view(w).learning.sequenceChange.steps,24)
  assert.equal(stateOf(a),'Reflection')
  assert.ok(decide(w,0,sleep,{model:'test-model'}))
  assert.equal(a.learning.calls[0].reason,'Plan completed')
  assert.equal(a.learning.calls[0].source,'test-model')
})

test('the villager can opt into an early stop at a chosen energy level',()=>{
  const w=setup(),a=w.agents[0]
  a.energy=70.2
  assert.ok(decide(w,0,{...plan(sleep,speak),target:'energy<70'}))
  step(w,5)
  assert.equal(a.ready,true)
  assert.equal(a.learning.trials,1)
  assert.equal(a.learning.recent[0].ok,false)
  assert.ok(a.learning.recent[0].seconds<6)
  assert.match(a.lastSequence.reason,/energy<70/)
  assert.equal(a.stats.counts.say,undefined)
  assert.equal(a.learning.decisions,1)
  for(const target of ['energy<200','health<-5','energy<1.5','other','a.energy','message()'])
    assert.equal(sanitize({...plan(sleep,speak),target}),null)
  for(const want of ['repeat:5','repeat:0','infinite',['repeat:2']])
    assert.equal(sanitize({...plan(sleep,speak),want}),null)
})

test('the same interruption has different effects by temperament or personal stop condition',()=>{
  for(const kind of ['quiet','outgoing','requested']){
    const w=setup(2),[a]=w.agents
    Object.assign(a.traits,{extraversion:kind==='outgoing'?100:0,neuroticism:0,agreeableness:70,conscientiousness:50})
    const c=plan(look,speak)
    if(kind==='requested')c.target='message'
    assert.ok(decide(w,0,c))
    assert.ok(decide(w,1,{action:'say',target:'0',text:'Have you been here before?'}))
    assert.equal(salience(a.traits,'message')>=55,kind==='outgoing')
    step(w,5)
    assert.equal(a.stats.counts.say||0,kind==='quiet'?1:0)
    assert.equal(a.lastSequence.status,kind==='quiet'?'Completed':'Interrupted')
    if(kind!=='quiet')assert.match(view(w).focus,/message/)
    assert.equal(a.learning.decisions,1)
    assert.ok(a.ready)
  }
})

test('a change while the model is thinking is still new when the committed steps begin',()=>{
  const w=setup(),a=w.agents[0]
  const context={reason:'First observation',cue:a.learning.cue}
  signal(w,a,'shock','A collapse nearby')
  assert.ok(decide(w,0,plan(look,speak),{context}))
  step(w,2)
  assert.equal(a.learning.calls[0].reason,'First observation')
  assert.equal(view(w).focus,'A collapse nearby')
  assert.equal(a.stats.counts.say,undefined)
})

test('a failed attempt ends a loop, and a working routine runs without a replacement decision',()=>{
  const w=setup(),a=w.agents[0]
  const eat={action:'eat',item:'apple'}
  a.inventory.apple=1
  assert.ok(decide(w,0,{...plan(eat,look),want:'repeat:3'}))
  step(w,12)
  assert.equal(a.learning.decisions,1)
  assert.equal(a.learning.trials,3)
  assert.match(a.lastSequence.reason,/Missing food/)
  assert.equal(a.lastSequence.round,2)
  assert.equal(a.learning.recent[0].ok,false)
  assert.equal(a.stats.counts.eat,1)
  assert.ok(decide(w,0,{action:'invent',name:'routine',steps:[look,speak]}))
  step(w,3)
  assert.ok(decide(w,0,{action:'use',name:'routine'}))
  assert.equal(a.sequence.tool,'routine')
  step(w,6)
  assert.equal(a.stats.counts.say,1)
  assert.equal(a.learning.decisions,3)
  assert.equal(view(w).focus,'Routine completed')
  assert.equal(a.queue.length,0)
})

test('urgent interruptions break travel, preserve evidence and never choose a substitute meal',()=>{
  let w=setup()
  const a=w.agents[0]
  a.inventory={apple:1}
  assert.ok(decide(w,0,plan({action:'move',x:588,y:465},speak)))
  step(w,.3)
  a.energy=0
  step(w,.3)
  assert.equal(a.inventory.apple,1)
  assert.equal(a.stats.counts.say,undefined)
  assert.equal(a.learning.recent[0].ok,false)
  assert.equal(a.learning.recent[0].action,'move')
  assert.ok(a.learning.recent[0].travel>0)
  assert.equal(a.learning.decisions,1)
  step(w,38)
  w=restore(w)
  const b=w.agents[0]
  assert.equal(b.lives,2)
  assert.equal(b.learning.recent[0].life,1)
  assert.equal(b.learning.decisions,1)
  assert.equal(b.sequence,undefined)
  assert.equal(view(w).focus,'Returned after death')
})

test('hidden and stale resources require a real sighting and travel before stock can be checked',()=>{
  const w=setup(),a=w.agents[0]
  const patch=w.nodes.find(n=>n.id==='n2')
  Object.assign(patch,{x:610,y:533,amount:1})
  assert.ok(decide(w,0,{action:'observe',target:'n2'}))
  step(w,1.5)
  Object.assign(a,{x:610,y:803})
  patch.amount=0
  patch.growth=0
  assert.ok(decide(w,0,{action:'gather',target:'n2'}))
  assert.ok(a.moving)
  step(w,12)
  assert.ok(a.learning.recent[0].travel>200)
  assert.equal(a.learning.recent[0].ok,false)
  assert.equal(a.learning.observations[0].amount,1)
  assert.equal(decide(w,0,{action:'gather',target:'n1'}),false)
})

test('asking about a speculative product is allowed, but it cannot settle without real goods',()=>{
  const w=setup(2),[a,b]=w.agents
  a.inventory={apple:1}
  assert.ok(decide(w,0,{action:'offer',item:'apple',want:'recipe:invented',target:'1'}))
  step(w,1)
  assert.equal(w.offers.length,1)
  assert.equal(decide(w,1,{action:'accept',target:'0'}),false)
  assert.equal(a.inventory.apple,1)
  assert.deepEqual(b.recipes,[])
})

test('reloading an ongoing choice preserves deterministic trial outcomes, plans and memories',()=>{
  const w=setup()
  assert.ok(decide(w,0,{...plan(look,sleep),want:'repeat:2'}))
  step(w,3)
  const restored=restore(w)
  step(w,14)
  step(restored,14)
  assert.deepEqual(restore(restored),restore(w))
  assert.equal(view(restored).learning.trials,4)
})

test('the previous transport can encode an observation even in a multi-action plan',()=>{
  const w=setup()
  assert.match(bridgePrompt(promptFor(w,0),2),/Encode observe/)
  assert.deepEqual(bridgeAction(plan({action:'say',target:'here',name:'observe'},sleep),2),plan(look,sleep))
})

test('a remembered occupied house is checked on arrival, even when it filled out of sight',()=>{
  const w=setup(4),[a,...others]=w.agents
  Object.assign(a,{x:633,y:405})
  assert.ok(decide(w,0,{action:'observe',target:'s1'}))
  step(w,1.3)
  Object.assign(a,{x:588,y:550})
  for(const [i,p] of others.entries())Object.assign(p,{x:740+40*i,y:270})
  assert.ok(decide(w,0,{action:'move',target:'s1'}))
  assert.ok(a.moving)
  step(w,15)
  assert.ok(a.learning.recent[0].travel>190)
  assert.match(a.learning.recent[0].reason,/full/)
  assert.equal(a.learning.trials,2)
})

test('law experiences follow the affected villager and a completed vote can be studied separately',()=>{
  const w=setup(3),[a,b]=w.agents
  a.inventory.apple=1
  assert.ok(decide(w,0,{action:'propose',target:'drop',text:'Objects are disappearing.'}))
  assert.ok(decide(w,1,{action:'vote',target:'p1',want:'yes',text:'I lost an apple.'}))
  step(w,4)
  assert.ok(decide(w,0,{action:'drop',item:'apple'}))
  step(w,2)
  assert.equal(view(w).constitution.myPenalties[0].loss,10)
  assert.equal(b.learning.penalties,undefined)
  assert.ok(decide(w,0,{action:'observe',target:'p1'}))
  step(w,1.5)
  assert.equal(view(w).observations[0].statements[1].reason,'I lost an apple.')
})
