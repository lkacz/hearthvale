import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,step,promptFor} from '../public/sim.js'
import {parameter,setParameters,overrides,parameters} from '../public/parameters.js'
import {perceive,inspect} from '../public/perception.js'
import {validVillageTurn} from '../public/link-shape.js'
import {selectLanguage} from '../public/language.js'

function idle(parameters={}){
  const w=createWorld({count:1,seed:77,parameters})
  w.decisionMode='codex'
  w.agents[0].controlled=true
  return w
}
const marker='\nWorld data\n'
const snapshot=prompt=>JSON.parse(prompt.split(marker)[1])
test('only normalized non-default coefficients are persisted, with no cross-village state',()=>{
  const a=idle(),b=idle()
  const defaults=Object.fromEntries(Object.entries(parameters).map(([k,r])=>[k,r.base]))
  assert.deepEqual(overrides(defaults),{})
  assert.equal('parameters' in b,false)
  setParameters(a,{travel:0,drain:.553,speed:-3,respawn:999,work:Infinity,rebirth:null,
    healing:'0',unknown:'x',nightGrowth:106,shock:8})
  assert.deepEqual(a.parameters,{travel:0,drain:.55,speed:10,respawn:120,nightGrowth:105})
  assert.equal(parameter(JSON.parse(JSON.stringify(a)),'travel'),0)
  assert.equal(parameter(b,'travel'),3.2)
  setParameters(a,defaults)
  assert.deepEqual(a,b)
})
test('regrowth can freeze, resume and accelerate without changing progress already earned',()=>{
  const w=idle({drain:0,growth:0})
  const well=w.nodes.find(n=>n.type==='water')
  well.amount=0
  step(w,12)
  assert.equal(well.growth,0)
  assert.equal(well.amount,0)
  setParameters(w,{growth:200,nightGrowth:0})
  step(w,4)
  assert.ok(Math.abs(well.growth-8/11)<1e-6)
  const earned=well.growth
  w.time=230
  step(w,15)
  assert.equal(well.growth,earned)
  setParameters(w,{growth:200,nightGrowth:25})
  step(w,6.1)
  assert.equal(well.amount,1)
  assert.ok(Math.abs(w.growthTime-11.05)<1e-6)
})
test('death sets the deadline once and rebirth uses the current energy level',()=>{
  const w=idle({drain:0,respawn:3,rebirth:25})
  const a=w.agents[0]
  Object.assign(a,{energy:0,health:.1})
  step(w,.1)
  assert.equal(a.alive,false)
  assert.equal(a.respawnAt,3.1)
  setParameters(w,{drain:0,respawn:0,rebirth:80})
  step(w,2.9)
  assert.equal(a.alive,false)
  step(w,.2)
  assert.equal(a.alive,true)
  assert.equal(a.energy,80)
  assert.equal(a.lives,2)
  Object.assign(a,{energy:0,health:.1})
  step(w,.1)
  assert.equal(a.respawnAt,w.time)
  step(w,.1)
  assert.equal(a.lives,3)
})
test('settings stay out of discovery prompts, but the visible state of a collapsed peer is accurate',()=>{
  const w=createWorld({count:2,seed:77,discovery:true})
  const [a,b]=w.agents
  Object.assign(a,{x:550,y:535})
  Object.assign(b,{x:580,y:535})
  const initial=promptFor(w,0)
  setParameters(w,{travel:0,exhaustion:0,nutrition:150,speed:28})
  assert.equal(promptFor(w,0),initial)
  b.energy=0
  assert.ok(perceive(w,a).peers[0].collapsed)
  assert.equal(inspect(w,a,b.id).dying,undefined)
  const prompt=promptFor(w,0)
  assert.ok(validVillageTurn({prompt}))
  assert.equal(snapshot(prompt).parameters,undefined)
  setParameters(w,{})
  assert.ok(inspect(w,a,b.id).dying)
})
test('paired reference turns validate against the current coefficients in both languages',()=>{
  try{
    for(const lang of ['en','pl']){
      selectLanguage(lang,false)
      const w=createWorld({count:2,seed:77,discovery:false,parameters:{
        travel:0,drain:.15,nutrition:175,exhaustion:0,healing:2,respawn:40,web:0,wildlife:60
      }})
      w.agents[0].recipes=['porridge','caravan','balsam']
      const prompt=promptFor(w,0)
      const data=snapshot(prompt)
      assert.deepEqual(data.parameters,w.parameters)
      assert.ok(Array.isArray(data.collapsedInSight))
      assert.ok(validVillageTurn({prompt}))
      const header=prompt.split(marker)[0]
      for(const params of [{drain:.66},{travel:'text'},{extra:10},{travel:1000},{travel:.333}]){
        const altered={...data,parameters:{...data.parameters,...params}}
        assert.equal(validVillageTurn({prompt:header+marker+JSON.stringify(altered)}),false)
      }
      setParameters(w,{})
      const defaultPrompt=promptFor(w,0)
      assert.equal(snapshot(defaultPrompt).parameters,undefined)
      assert.ok(validVillageTurn({prompt:defaultPrompt}))
      assert.ok(validVillageTurn({prompt}))
    }
  }finally{selectLanguage('en',false)}
})
