import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,step} from '../public/sim.js'
import {parameters,normalizeValue,overrides,parameter,setParameters} from '../public/parameters.js'
import {worldPresets,standardPreset,presetById,activePreset,presetChanges,applyPreset,restoreBeforePreset} from '../public/world-presets.js'
import {experience,reactions} from '../public/personality.js'
import {feelings} from '../public/experience.js'
import {enjoyPage} from '../public/comfort.js'

const village=()=>createWorld({count:2,seed:77,discovery:true})
const reload=w=>JSON.parse(JSON.stringify(w))
const custom={travel:0,drain:.73,nightGrowth:0,bias_read:-3.2,mood_help:0}

test('all profiles have unique IDs, bilingual descriptions, valid highlights and exact slider values',()=>{
  assert.equal(new Set(worldPresets.map(p=>p.id)).size,worldPresets.length)
  assert.deepEqual(standardPreset.values,{})
  for(const p of worldPresets){
    assert.equal(presetById(p.id),p)
    for(const text of [p.name,p.description,p.question]){
      assert.equal(text.length,2)
      assert.ok(text.every(s=>s.trim().length))
    }
    assert.ok(p.highlights.length)
    for(const key of p.highlights)assert.ok(Object.hasOwn(parameters,key),p.id+' '+key)
    for(const [key,value] of Object.entries(p.values)){
      assert.equal(normalizeValue(key,value),value,p.id+' '+key)
      assert.ok(!key.startsWith('bias_'),'Presets cannot direct a specific action')
    }
    assert.deepEqual(overrides(p.values),p.values,p.id)
    assert.equal(activePreset({parameters:p.values}),p)
  }
})

test('every preset replaces prior overrides and its preview lists exactly the affected controls',()=>{
  for(const first of worldPresets)for(const next of worldPresets){
    const w={}
    setParameters(w,first.values)
    const original=structuredClone(w)
    const delta=presetChanges(w,next)
    assert.deepEqual(w,original)
    const expected=[]
    for(const [key,{base}] of Object.entries(parameters)){
      const from=first.values[key]??base,to=next.values[key]??base
      if(from!==to)expected.push({key,from,to})
    }
    assert.deepEqual(delta,expected)
    assert.equal(applyPreset(w,next.id),first!==next)
    assert.deepEqual(w.parameters||{},next.values)
    assert.equal(activePreset(w),next)
    const applied=structuredClone(w)
    assert.equal(applyPreset(w,next.id),false)
    assert.deepEqual(w,applied)
    assert.equal(restoreBeforePreset(w),first!==next)
    assert.deepEqual(w,original)
  }
})

test('neutral is the original world, an unknown profile does nothing and a manual edit is detected',()=>{
  const w=village(),initial=structuredClone(w)
  assert.equal(activePreset(w),standardPreset)
  assert.equal(applyPreset(w,standardPreset.id),false)
  assert.equal(applyPreset(w,'unknown'),false)
  assert.equal(restoreBeforePreset(w),false)
  assert.deepEqual(w,initial)
  applyPreset(w,'winter')
  const winter=presetById('winter')
  setParameters(w,{...w.parameters,bias_read:1})
  assert.equal(activePreset(w),undefined)
  assert.deepEqual(presetChanges(w,winter),[{key:'bias_read',from:1,to:0}])
  setParameters(w,winter.values)
  assert.equal(activePreset(w),winter)
  assert.equal(applyPreset(w,standardPreset.id),true)
  assert.equal('parameters' in w,false)
  assert.deepEqual(w.beforePreset,{})
  assert.ok(restoreBeforePreset(w))
  assert.deepEqual(w,initial)
})

test('preset switches and restoration affect only settings, keeping simulation history across a save',()=>{
  const w=village()
  setParameters(w,custom)
  experience(w,w.agents[0],'alarm','An earlier encounter')
  w.agents[0].memory.push({time:w.time,text:'I remember this place.'})
  const {parameters:original,...rest}=structuredClone(w)
  assert.equal(activePreset(w),undefined)
  for(const p of worldPresets){
    assert.ok(applyPreset(w,p.id))
    const {parameters:current,beforePreset,...simulation}=w
    assert.deepEqual(beforePreset,original)
    assert.deepEqual(current||{},p.values)
    assert.deepEqual(simulation,rest)
  }
  const atSave=activePreset(w),saved=reload(w)
  assert.equal(activePreset(saved),atSave)
  saved.time+=20
  saved.agents[0].memory.push({time:saved.time,text:'Something changed after the switch.'})
  saved.agents[0].traits.openness=99
  const {parameters:current,beforePreset,...progress}=structuredClone(saved)
  assert.deepEqual(current||{},atSave.values)
  assert.deepEqual(beforePreset,original)
  setParameters(saved,{growth:0})
  assert.ok(applyPreset(saved,'library'))
  assert.ok(restoreBeforePreset(saved))
  assert.deepEqual(saved,{...progress,parameters:original})
  assert.equal(restoreBeforePreset(saved),false)
  assert.equal(activePreset(saved),undefined)
})

test('matched worlds have independent live fatigue, pain and regrowth without sharing mutable presets',()=>{
  const gentle=village(),harsh=village(),neutral=village()
  for(const w of [gentle,harsh,neutral]){
    w.decisionMode='codex'
    for(const a of w.agents)Object.assign(a,{controlled:true,health:72,energy:50})
    w.nodes.find(n=>n.type==='water').amount=0
  }
  applyPreset(gentle,'heaven')
  applyPreset(harsh,'hell')
  assert.notEqual(gentle.parameters,presetById('heaven').values)
  assert.equal(parameter(neutral,'drain'),parameters.drain.base)
  const pain=w=>feelings(w,w.agents[0]).suffering
  assert.ok(pain(gentle)<pain(neutral) && pain(neutral)<pain(harsh))
  for(const w of [gentle,harsh,neutral])step(w,1)
  const energy=w=>w.agents[0].energy
  const growing=w=>w.nodes.find(n=>n.type==='water').growth
  assert.ok(energy(gentle)>energy(neutral) && energy(neutral)>energy(harsh))
  assert.ok(growing(gentle)>growing(neutral) && growing(neutral)>growing(harsh))
  assert.equal(activePreset(neutral),standardPreset)
})

test('a change in incentives reweights the same experience while preserving individual traits',()=>{
  const w=village(),[a,b]=w.agents
  Object.assign(a.traits,{openness:100,extraversion:0})
  Object.assign(b.traits,{openness:0,extraversion:100})
  a.energy=b.energy=15
  experience(w,a,'help','I shared what I knew.')
  const traits=structuredClone(w.agents.map(person=>person.traits))
  const original=structuredClone(a.psyche)
  const reward=()=>reactions(w,a)[0]?.pleasure||0
  const base=reward()
  applyPreset(w,'commons')
  assert.ok(reward()>base)
  applyPreset(w,'silence')
  assert.ok(reward()<base)
  assert.deepEqual(a.psyche,original)
  applyPreset(w,'library')
  assert.ok(enjoyPage(w,a).energy>2*parameters.bookEnergy.base)
  assert.deepEqual(enjoyPage(w,b),{energy:0,pleasure:0})
  assert.deepEqual(w.agents.map(person=>person.traits),traits)
})
