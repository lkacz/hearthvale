import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld} from '../public/sim.js'
import {setParameters,parameter} from '../public/parameters.js'
import {moodParameters,reactionsByKind,reactionKey} from '../public/mood-parameters.js'
import {moodReference,sourceLabel} from '../public/mood-reference.js'
import {experience,reactions} from '../public/personality.js'
import {feelings,feelingSources,rememberLawMood,rememberLoss} from '../public/experience.js'
import {enjoyPage,travelBenefits} from '../public/comfort.js'
import {assignHome,passiveDrain} from '../public/residence.js'

function fixture(){
  const w=createWorld({count:2,seed:555}),a=w.agents[0]
  Object.assign(a,{health:70,energy:85,inventory:{}})
  for(const key in a.traits)a.traits[key]=50
  return {w,a}
}

test('all mood controls have defaults, allow zero, and describe each locale without changing a save',()=>{
  const {w}=fixture()
  for(const [key,{base,label,help}] of Object.entries(moodParameters)){
    assert.equal(parameter(w,key),base)
    assert.ok(label[0] && label[1] && help[0] && help[1])
    setParameters(w,{[key]:0})
    assert.equal(parameter(w,key),0)
    setParameters(w,{[key]:base})
    assert.equal(w.parameters,undefined)
  }
  const before=JSON.stringify(w)
  for(const lang of ['en','pl']){
    const groups=moodReference(w,lang)
    const rows=groups.flatMap(g=>g.rows)
    assert.ok(rows.every(row=>row.length===2 && row.every(t=>typeof t==='string' && !/undefined|NaN/.test(t))))
    for(const kind of Object.keys(reactionsByKind)){
      assert.ok(rows.some(([name])=>name===sourceLabel(reactionKey(kind),lang)))
    }
  }
  assert.equal(JSON.stringify(w),before)
})

test('fatigue, injury, shock and theft weights are independent of damage and memory',()=>{
  const {w,a}=fixture()
  a.energy=10
  a.shockUntil=w.time+5
  rememberLoss(w,a,w.agents[1],{item:'apple',source:'gathered'},true)
  const baseline=feelings(w,a)
  assert.ok(baseline.suffering>80)
  setParameters(w,{painThreshold:0,injuryPain:0,shockPain:0,theftPain:0})
  const changed=feelings(w,a)
  assert.equal(changed.suffering,0)
  assert.equal(changed.pleasure,70)
  assert.ok(a.shockUntil>w.time)
  assert.equal(a.losses.length,1)
  setParameters(w,{})
  assert.deepEqual(feelings(w,a),baseline)
})

test('reweighting a reaction changes live experience without replaying or erasing the event',()=>{
  const {w,a}=fixture()
  experience(w,a,'help','help')
  experience(w,a,'alarm','alarm')
  const copy=structuredClone(a.psyche)
  const baseline=reactions(w,a)
  setParameters(w,{mood_alarm:0,mood_help:200})
  assert.deepEqual(reactions(w,a),[{...baseline[1],pleasure:22}])
  assert.deepEqual(a.psyche,copy)
  setParameters(w,{})
  assert.deepEqual(reactions(w,a),baseline)
})

test('residence, reading and exploration can each affect one dimension only',()=>{
  const {w,a}=fixture()
  assignHome(w,a.id,'s1')
  Object.assign(a.traits,{openness:100,extraversion:0})
  setParameters(w,{homePleasure:0,homeSaving:100,bookEnergy:2,bookPleasure:0,explorePleasure:0,exploreRelief:16})
  assert.equal(passiveDrain(w,a,true,false,false),0)
  assert.equal(feelings(w,a).pleasure,70)
  assert.deepEqual(enjoyPage(w,a),{energy:4,pleasure:0})
  assert.deepEqual(travelBenefits(a.traits,700,w),{pleasure:0,relief:8})
  setParameters(w,{homePleasure:5,homeSaving:0,bookEnergy:0,bookPleasure:2})
  assert.equal(passiveDrain(w,a,true,false,false),.32*1.6)
  assert.deepEqual(enjoyPage(w,a),{energy:0,pleasure:4})
  assert.equal(feelings(w,a).pleasure,79)
})

test('observer rows include concurrent causes, sum to the final display and cannot bypass collapse',()=>{
  const {w,a}=fixture()
  Object.assign(a,{energy:12,shockUntil:20})
  a.traits.openness=90
  experience(w,a,'help','help')
  experience(w,a,'alarm','alarm')
  rememberLawMood(w,a,60,30)
  rememberLawMood(w,a,-8,-21)
  enjoyPage(w,a)
  assignHome(w,a.id,'s1')
  setParameters(w,{homePleasure:80,mood_help:300,mood_alarm:300})
  const before=JSON.stringify(w)
  const rows=feelingSources(w,a),mood=feelings(w,a)
  for(const key of ['mood_help','mood_alarm','lawReward','lawPenalty','homePleasure','bookPleasure','limits']){
    assert.ok(rows.some(r=>r.key===key),key)
  }
  for(const field of ['pleasure','suffering']){
    assert.ok(Math.abs(rows.reduce((sum,row)=>sum+row[field],0)-mood[field])<1e-8)
  }
  assert.equal(JSON.stringify(w),before)
  a.energy=0
  assert.deepEqual(feelingSources(w,a),[{key:'collapse',pleasure:0,suffering:100}])
})
