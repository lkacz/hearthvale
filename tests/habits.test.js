import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,step,decide,promptFor,sanitize} from '../public/sim.js'
import {startModel,awaitModel} from '../public/control.js'
import {signal} from '../public/learning.js'

const look={action:'observe',target:'here'}
const rest={action:'rest'}
const habit=(...steps)=>({action:'plan',want:'habit',steps})
const view=w=>JSON.parse(promptFor(w,0).split('\nWorld data\n')[1])
function village(discovery=true){
  const w=createWorld({count:1,seed:71,discovery})
  startModel(w,[0])
  const [a]=w.agents
  Object.assign(a,{x:588,y:550,inventory:{},belongings:[],energy:95})
  Object.assign(a.traits,{extraversion:100,conscientiousness:0,openness:50})
  w.beasts=[]
  return w
}

test('only explicit habits allow singleton plans and advertise them on compatible servers',()=>{
  assert.deepEqual(sanitize(habit(look)),habit(look))
  assert.equal(sanitize({action:'plan',steps:[look]}),null)
  assert.equal(sanitize({action:'plan',want:'repeat:2',steps:[look]}),null)
  for(const steps of [[],Array(7).fill(look),[rest,habit(look)],[{action:'vote'}],[{action:'publish'}]])
    assert.equal(sanitize(habit(...steps)),null)
  for(const want of ['habit:200','infinite','habit ',['habit']])
    assert.equal(sanitize({...habit(look),want}),null)
  for(const discovery of [true,false]){
    const w=village(discovery)
    assert.match(promptFor(w,0),/want=habit/)
    assert.doesNotMatch(promptFor(w,0,{habits:false}),/want=habit/)
  }
})

test('a single model turn can execute 64 actions and returns control without an extra decision',()=>{
  const w=village(),[a]=w.agents,follow=[]
  assert.ok(decide(w,0,habit(look),{model:'example'}))
  step(w,80,(_,c,ok)=>{assert.ok(ok);follow.push(c)})
  assert.deepEqual(follow,Array(63).fill(look))
  assert.equal(a.learning.decisions,1)
  assert.equal(a.learning.trials,64)
  assert.equal(a.lastSequence.status,'Completed')
  assert.equal(a.lastSequence.round,64)
  assert.equal(a.ready,true)
  const state=view(w)
  assert.equal(state.lastPlan.habit,true)
  assert.deepEqual(state.lastPlan.steps,[look])
  assert.equal(state.learning.sequenceChange.steps,64)
  assert.match(state.focus,/action limit/)
})

test('repeated storage choices spend real time, revalidate stock and stop at first failure',()=>{
  const w=village(),[a]=w.agents
  a.inventory.apple=1
  const store={action:'store',item:'apple',target:'c1'}
  const withdraw={...store,action:'withdraw'}
  assert.ok(decide(w,0,habit(store,withdraw)))
  const steps=[]
  step(w,15,(_,c,ok)=>{
    assert.ok(ok)
    steps.push(c.action)
    if(steps.length===3)awaitModel(w)
  })
  assert.deepEqual(steps,['withdraw','store','withdraw'])
  assert.equal(a.inventory.apple,1)
  assert.equal(w.stores[0].slots.length,0)
  assert.equal(a.sequence,undefined)
  assert.match(a.lastSequence.reason,/run ended/)
  startModel(w,[0])
  assert.ok(decide(w,0,habit(store)))
  step(w,15)
  assert.equal(a.ready,true)
  assert.equal(a.lastSequence.status,'Interrupted')
  assert.equal(a.lastSequence.round,2)
  assert.equal(a.learning.recent[0].ok,false)
  assert.equal(w.stores[0].slots.length,1)
  assert.equal(a.learning.decisions,2)
})

test('habits in both worlds settle at a time limit before a budget can run indefinitely',()=>{
  for(const discovery of [true,false]){
    const w=village(discovery),[a]=w.agents
    assert.ok(decide(w,0,habit(rest)))
    step(w,121)
    assert.ok(a.ready)
    assert.equal(a.lastSequence.ended,120)
    assert.match(a.lastSequence.reason,/time limit/)
    if(discovery)assert.equal(a.learning.trials,20)
  }
})

test('introversion and conscientiousness independently bring forward a review of the same net losses',()=>{
  const elapsed=(extraversion,conscientiousness)=>{
    const w=village(),[a]=w.agents
    Object.assign(a.traits,{extraversion,conscientiousness})
    assert.ok(decide(w,0,habit(look)))
    step(w,85)
    assert.equal(a.learning.decisions,1)
    assert.equal(a.learning.recent.every(r=>r.action==='observe'),true)
    if(a.lastSequence.status==='Interrupted')assert.match(a.lastSequence.reason,/energy or health/)
    return a.lastSequence.ended
  }
  const baseline=elapsed(100,0),both=elapsed(0,100)
  for(const time of [elapsed(0,0),elapsed(100,100)])assert.ok(both<time && time<baseline)
})

test('unexpected outcomes wake reflective villagers and an explicit watch wins regardless of traits',()=>{
  for(const [extraversion,watch,stop] of [[0,false,true],[100,false,false],[100,true,true]]){
    const w=village(),[a]=w.agents
    Object.assign(a.traits,{extraversion,conscientiousness:50})
    const command=habit(look)
    if(watch)command.target='discrepancy'
    assert.ok(decide(w,0,command))
    signal(w,a,'discrepancy','Unexpected result')
    step(w,2)
    assert.equal(a.ready,stop)
    if(stop)assert.match(a.lastSequence.reason,/Unexpected result/)
    else assert.equal(a.sequence.round,2)
  }
})

test('a sudden decline or a model-selected energy threshold can interrupt a habit',()=>{
  for(const energy of [72,7]){
    const w=village(),[a]=w.agents
    const command=habit(rest)
    if(energy===72)command.target='energy<75'
    assert.ok(decide(w,0,command))
    step(w,1)
    a.energy=energy
    step(w,1)
    assert.equal(a.ready,true)
    assert.equal(a.learning.decisions,1)
    assert.match(a.lastSequence.reason,energy===72?/energy<75/:/critical/)
  }
})

test('habits yield to a new night and a new daily reflection while older unserved entries stay pending',()=>{
  const w=village(),[a]=w.agents
  w.time=218
  assert.ok(decide(w,0,habit(look)))
  step(w,4)
  assert.match(a.lastSequence.reason,/nightly review/)
  assert.deepEqual(a.nights.pending,[1])
  w.time=298
  assert.ok(decide(w,0,habit(look)))
  step(w,4)
  assert.match(a.lastSequence.reason,/daily reflection/)
  assert.equal(a.meaning.pending[0].day,1)
  assert.ok(decide(w,0,habit(look)))
  step(w,14)
  assert.ok(a.sequence.round>4)
  assert.equal(a.learning.decisions,3)
})

test('a date crossed in flight prompts a new review after the first authorized action',()=>{
  for(const [time,reason] of [[221,/nightly review/],[301,/daily reflection/]]){
    const w=village(),[a]=w.agents
    w.time=time-2
    step(w,2)
    const dueAtDispatch={night:time===221?0:1,day:0}
    assert.ok(decide(w,0,habit(look),{dueAtDispatch}))
    step(w,3)
    assert.equal(a.learning.trials,1)
    assert.equal(a.learning.decisions,1)
    assert.match(a.lastSequence.reason,reason)
  }
})

test('a memory inspection is safe before any learning record exists in reference mode',()=>{
  const w=village(false),[a]=w.agents
  assert.equal(a.learning,undefined)
  assert.ok(decide(w,0,{action:'observe',target:'memory'}))
  assert.equal(a.learning.observations[0].kind,'memory')
  assert.deepEqual(a.learning.observations[0].results,[])
  step(w,2)
  assert.ok(a.ready)
})

test('malformed decisions and plans already at their stop condition create no duty opportunity',()=>{
  for(const command of [undefined,null,{action:'missing'},habit(),{...habit(rest),target:'energy<100'}]){
    const w=village(),[a]=w.agents
    assert.ok(decide(w,0,{action:'require',target:'publish',text:'I want to share news.'}))
    step(w,4)
    const duty=w.constitution.active[0].round.people[0]
    assert.equal(duty.status,'waiting')
    assert.equal(decide(w,0,command),false)
    assert.equal(duty.status,'waiting')
    step(w,1)
    if(!sanitize(command))assert.match(view(w).focus,/rejected/)
    assert.equal(a.ready,true)
    assert.ok(decide(w,0,rest))
    assert.equal(duty.status,'due')
  }
})
