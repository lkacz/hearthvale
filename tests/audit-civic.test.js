import test from 'node:test'
import assert from 'node:assert/strict'
import {addAgent,createWorld,decide,promptFor,step} from '../public/sim.js'
import {setDecisionWait} from '../public/waiting.js'
import {dutyOpportunities,dutyStatus} from '../public/duties.js'
import {learnChoice} from '../public/learner.js'

function village(){
  const w=createWorld({count:3,seed:71,discovery:true})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:610+25*a.id,y:535,energy:95,inventory:{},belongings:[]})
  step(w,0)
  w.beasts=[]
  return w
}
const view=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
function pass(w,command){
  assert.ok(decide(w,0,command))
  const ballot=w.constitution.pending[0]
  assert.ok(decide(w,1,{action:'vote',target:ballot.id,want:'yes',text:'I think this would improve my life.'}))
  assert.equal(ballot.status,'passed')
  step(w,3)
  return ballot
}
const mandate=target=>({action:'require',target,text:'I want to exchange observations.'})
const plan={action:'plan',steps:[{action:'rest'},{action:'observe',target:'here'}]}
function dispatch(w,id){
  promptFor(w,id)
  const a=w.agents[id]
  const report={dueAtDispatch:{duties:dutyOpportunities(w,a)}}
  setDecisionWait(a,'thinking')
  return report
}

for(const change of ['new law','new round','new opportunity']){
  test('a decision in flight creates no retroactive duty after a '+change,()=>{
    const w=village(),a=w.agents[2]
    let p
    if(change!=='new law')p=pass(w,mandate(change==='new round'?'publish':'read'))
    const report=dispatch(w,2)
    if(change==='new law')p=pass(w,mandate('publish'))
    if(change==='new round')step(w,121)
    if(change==='new opportunity')assert.ok(decide(w,0,{action:'publish',text:'I noticed a cottage.'}))
    assert.ok(decide(w,2,change==='new round'?plan:{action:'rest'},report))
    assert.equal(dutyStatus(w,p,a),'waiting')
    step(w,Math.ceil(p.round.until-w.time)+1)
    assert.equal(a.lastViolation,undefined)
    // The next informed choice can make that same duty binding.
    assert.ok(decide(w,2,{action:'rest'},dispatch(w,2)))
    assert.equal(dutyStatus(w,p,a),'due')
    step(w,Math.ceil(p.round.until-w.time)+1)
    assert.equal(a.lastViolation.missed,true)
    assert.deepEqual(a.lastViolation.rules,[p.id])
    assert.equal(a.lastViolation.loss,10)
  })
}

test('elections announce the service without teaching the hidden numerical effect',()=>{
  const w=village()
  const p=pass(w,{action:'nominate',name:'Guide',want:'travel',text:'I often travel.'})
  addAgent(w)
  for(const a of w.agents){
    const state=view(w,a.id)
    assert.equal(state.constitution.titles[0].want,'travel')
    assert.doesNotMatch(JSON.stringify(state),/20%/)
  }
  for(const target of ['council',p.id]){
    assert.ok(decide(w,2,{action:'observe',target}))
    assert.doesNotMatch(JSON.stringify(view(w,2).observations[0]),/20%/)
    step(w,2)
  }
})

test('a local voter can favor a liked nominee and oppose that same person’s recall',()=>{
  const w=village()
  const nomination={action:'nominate',target:'1',name:'Guide',want:'travel',text:'My neighbor often travels.'}
  assert.ok(decide(w,0,nomination))
  const election=view(w,2)
  assert.ok(decide(w,1,{action:'vote',target:'p1',want:'yes',text:'I often travel.'}))
  step(w,3)
  assert.ok(decide(w,0,{action:'repeal',target:'p1',text:'I changed my mind about this office.'}))
  const recall=view(w,2)
  for(const [ballot,liked,disliked] of [[election,'yes','no'],[recall,'no','yes']]){
    ballot.traits.agreeableness=100
    for(const [score,vote] of [[100,liked],[-100,disliked]]){
      const options={}
      learnChoice({...ballot,opinions:[{id:1,score}]},options)
      const command=options.constitution.command
      assert.equal(command.action,'vote')
      assert.equal(command.want,vote)
    }
  }
})

const restriction=(item,target='eat')=>({action:'propose',target,item,text:'I want to save this supply.'})
test('a law cannot confirm an unseen recipe, another person’s pack or a written guess',()=>{
  const w=village(),[a,b]=w.agents
  b.inventory.porridge=1
  b.recipes=['porridge']
  assert.ok(decide(w,1,{action:'publish',text:'I wonder about porridge.'}))
  let error
  for(const [item,target] of [['imaginary','eat'],['porridge','eat'],['bread','eat'],['sled','craft'],['porridge','eat']]){
    assert.equal(decide(w,0,restriction(item,target)),false)
    error??=a.memory[0].text
    assert.equal(a.memory[0].text,error)
    step(w,1)
  }
  assert.equal(w.constitution.pending.length,0)
  assert.ok(decide(w,1,{action:'publish',item:'porridge',text:'Here is my recipe.'}))
  assert.deepEqual(a.recipes,[])
  assert.ok(decide(w,0,restriction('porridge')))
  assert.equal(w.constitution.pending[0].rule.item,'porridge')
  assert.deepEqual(a.recipes,[])
})

test('law filters admit directly experienced products and public evidence after a save',()=>{
  const w=village()
  w.agents[0].inventory.porridge=1
  assert.ok(decide(w,0,{action:'eat',item:'porridge'}))
  step(w,4)
  assert.deepEqual(w.agents[0].inventory,{})
  const restored=JSON.parse(JSON.stringify(w))
  pass(restored,restriction('porridge'))
  assert.ok(decide(restored,2,restriction('porridge','give')))
})

test('a malformed condition cannot silently widen a motion into a blanket rule',()=>{
  for(const c of [restriction(['apple']),{...restriction('apple'),want:3},{...mandate('give'),item:true}]){
    const w=village()
    assert.equal(decide(w,0,c),false)
    assert.deepEqual(w.constitution.pending,[])
  }
  const w=village()
  assert.ok(decide(w,0,{...restriction(null),want:null}))
  assert.equal(w.constitution.pending[0].rule.when,'always')
})

test('council lookup explains personal duties without exposing recipients, and repeal clears them',()=>{
  const w=village()
  assert.doesNotMatch(promptFor(w,2),/feasible choice|recipient.s pack/)
  const p=pass(w,mandate('say'))
  const duty=()=>view(w,2).constitution.active[0]?.duty
  assert.match(duty().rule,/direct message/i)
  assert.equal(duty().status,'waiting')
  assert.ok(decide(w,2,{action:'observe',target:'council'}))
  const terms=view(w,2).observations[0].procedures.require
  assert.match(terms,/120s/)
  assert.match(terms,/15s/)
  assert.match(terms,/10 HP/)
  assert.equal(duty().status,'due')
  assert.ok(!('opportunity' in duty()))
  pass(w,{action:'repeal',target:p.id,text:'I need time alone.'})
  assert.equal(duty(),undefined)
  step(w,120)
  assert.deepEqual(w.constitution.violations,[])
})
