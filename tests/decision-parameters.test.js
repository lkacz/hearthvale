import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,step,promptFor,ACTIONS} from '../public/sim.js'
import {setParameters,parameters} from '../public/parameters.js'
import {actionParameters,decisionParameters} from '../public/decision-parameters.js'
import {startDemo} from '../public/control.js'
import {discoveryView} from '../public/discovery.js'
import {learnChoice} from '../public/learner.js'
import {signal} from '../public/learning.js'
import {decisionReference,descriptions} from '../public/decision-reference.js'
import {consequences} from '../public/local-experience.js'

test('all controls have labels or an explanation, valid defaults and isolated reset behavior',()=>{
  const w=createWorld({count:2,seed:3,discovery:true})
  const base={}
  for(const [k,s] of Object.entries(parameters)){
    assert.ok(s.base>=s.min && s.base<=s.max && s.step>0,k)
    const details=s.help||descriptions[k]||actionParameters[k]?.label
    assert.ok(details?.[0] && details?.[1],k)
    base[k]=s.base
  }
  assert.deepEqual(Object.keys(actionParameters).map(k=>k.slice(5)).sort(),ACTIONS.filter(x=>x!=='remember').sort())
  setParameters(w,base)
  assert.ok(!w.parameters)
  const copy=structuredClone(w)
  for(const lang of ['en','pl']){
    const guide=decisionReference(w,lang)
    assert.ok(guide.flatMap(g=>g.rows).length>=15)
    assert.doesNotMatch(JSON.stringify(guide),/undefined|NaN/)
  }
  assert.deepEqual(w,copy)
})

test('observer bias acts on actual local choices without changing private observations or issuing orders to Codex',()=>{
  const w=createWorld({count:2,seed:39,discovery:true})
  startDemo(w)
  const a=w.agents[0]
  const before=promptFor(w,0)
  const settings=Object.fromEntries(Object.keys(actionParameters).map(k=>[k,-10]))
  setParameters(w,{...settings,bias_rest:10,demoDraw:0,demoBalance:0})
  assert.equal(promptFor(w,0),before)
  assert.equal(discoveryView(w,a,true).preferences,undefined)
  const receipt={}
  assert.equal(learnChoice(discoveryView(w,a,false),null,receipt).action,'rest')
  assert.equal(receipt.ranked[0].bias,10)
  assert.equal(receipt.ranked[0].draw,0)
  const restored=JSON.parse(JSON.stringify(w))
  step(restored,3)
  assert.equal(restored.agents[0].learning.calls[0].action,'rest')
  assert.equal(restored.agents[0].learning.localChoice.ranked[0].bias,10)
  setParameters(w,{...settings,bias_observe:10,demoDraw:0})
  assert.equal(learnChoice(discoveryView(w,a,false)).action,'observe')
  setParameters(w,{})
  assert.equal(discoveryView(w,a,false).preferences,undefined)
})

test('weight controls target specific score components, leaving stored observations untouched',()=>{
  const v={energy:70,health:90,id:0,seconds:10,inventory:{fruit:1},
    witnessed:[{action:'eat',who:1,time:8,item:'fruit'}],
    learning:{episodes:[{time:5,life:1,action:'eat',item:'fruit',ok:true,energy:12}]}}
  const copy=structuredClone(v)
  const score=overrides=>{
    const receipt={}
    learnChoice({...v,preferences:{bias_eat:10,demoDraw:0,...overrides}},null,receipt)
    return receipt.ranked.find(t=>t.action==='eat')
  }
  assert.ok(score({}).memory>0 && score({}).social>0)
  assert.equal(score({demoMemory:0}).memory,0)
  assert.equal(score({demoExamples:0}).social,0)
  assert.equal(score({demoExamples:0}).memory,score({}).memory)
  assert.deepEqual(v,copy)
  const walk={action:'move',target:'p1',time:4,life:1,ok:true}
  const learning={episodes:[{...v.learning.episodes[0],seconds:1},walk]}
  const future=demoHorizon=>consequences({...v,learning,preferences:{demoHorizon}}).evaluate(walk).future
  assert.ok(future(1)>0)
  assert.equal(future(0),0)
})

test('the attention threshold affects new cues but cannot suppress a crisis or an explicit stop condition',()=>{
  const w=createWorld({count:1,discovery:true})
  const a=w.agents[0]
  setParameters(w,{attention:99})
  signal(w,a,'message','A message')
  assert.equal(a.learning.cue,undefined)
  a.sequence={watch:'message'}
  signal(w,a,'message','I asked for this')
  assert.equal(a.learning.cue.score,99)
  signal(w,a,'crisis','No energy')
  assert.equal(a.learning.cue.score,100)
  delete a.sequence
  delete a.learning.cue
  setParameters(w,{attention:decisionParameters.attention.min})
  a.traits.extraversion=100
  signal(w,a,'message','A message')
  assert.equal(a.learning.cue.kind,'message')
})
