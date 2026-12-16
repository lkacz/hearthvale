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

// [material scarcity, sensitivity to suffering]. The original corners define
// the calibration. Pin their effective values, including implicit defaults.
const conditions=[['heaven',0,0],['gilded',0,1],['stoics',1,0],['hell',1,1]]
test('all four conditions independently cross physical and psychological settings on every slider',()=>{
  const physical={
    travel:[1.2,4.8],load:[3,12],drain:[.1,.68],night:[1,2.4],exhaustion:[1,6],healing:[3,.3],
    restHealing:[6,.9],threshold:[10,55],shock:[0,16],shockSeconds:[0,12],respawn:[3,14],
    rebirth:[95,58],rebirthHealth:[100,78],nutrition:[165,75],growth:[280,55],nightGrowth:[100,15],
    strain:[10,225],wildlife:[10,155],web:[0,6],webSeconds:[0,7],retreatCount:[1,4]
  }
  const psychological={
    painThreshold:[15,78],energyComfortLoss:[15,85],injuryPain:[15,215],energyPain:[15,245],
    shockPain:[0,185],theftPain:[15,190],mood_missed:[20,225],mood_blocked:[20,100],
    mood_setback:[20,175],mood_conflict:[20,100],mood_wary:[15,100],mood_alarm:[15,210],
    mood_refusal:[15,155],mood_recalled:[10,235],demoHunger:[45,88],demoPain:[5,36],
    demoRelief:[25,7],demoLives:[1,8],demoWorry:[8,16],demoCaution:[100,165],demoThreat:[100,155]
  }
  for(const [id,scarce,sensitive] of conditions){
    const w=village()
    assert.ok(applyPreset(w,id),id)
    for(const [key,{base}] of Object.entries(parameters)){
      const expected=physical[key]?.[scarce]??psychological[key]?.[sensitive]??base
      assert.equal(parameter(w,key),expected,id+' '+key)
    }
  }
})

test('matched residents keep their starting state and react to the same body according to sensitivity',()=>{
  for(const start of ['village','scattered']){
    const options={seed:77,count:2,start}
    const original=createWorld(options)
    for(const [id,,sensitive] of conditions){
      const w=createWorld({...options,parameters:presetById(id).values})
      const {parameters:settings,...state}=w
      assert.deepEqual(settings,presetById(id).values)
      assert.deepEqual(state,original,id+' '+start)
      const a=w.agents[0]
      for(const trait of Object.keys(a.traits))a.traits[trait]=50
      a.energy=50
      const {pleasure,suffering}=feelings(w,a)
      assert.deepEqual([pleasure,suffering],sensitive?[69,23]:[100,0],id)
      // An existing shock may carry over when switching a running world.
      a.shockUntil=w.time+1
      assert.equal(feelings(w,a).suffering>suffering,!!sensitive,id)
    }
  }
})

test('the physical condition controls fatigue, shock injuries and the healing pause',()=>{
  for(const [id,scarce] of conditions){
    const w=village()
    applyPreset(w,id)
    w.beasts=[]
    w.decisionMode='codex'
    const [witness,patient]=w.agents
    Object.assign(witness,{controlled:true,x:610,y:550,energy:50})
    Object.assign(patient,{controlled:true,x:672,y:550,energy:0})
    step(w,.1)
    assert.equal(witness.health,scarce?84:100,id)
    assert.equal(witness.shockDuration??0,scarce?12:0,id)
    assert.equal(patient.health,scarce?99.4:99.9,id)
    assert.ok(Math.abs(witness.energy-(scarce?49.932:49.99))<1e-8,id)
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
