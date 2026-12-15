import test from 'node:test'
import assert from 'node:assert/strict'
import {applyEffect,effectText,hasEffect,normalizeConsequences,rewardItems} from '../public/law-effects.js'
import {CAPACITY,LAW_MOOD_SECONDS,feelings,packSize,possessions,put} from '../public/experience.js'

function villager(){
  const a={id:0,lives:1,alive:true,health:60,energy:70,inventory:{},belongings:[],
    traits:{neuroticism:50,conscientiousness:50,agreeableness:50}}
  return {a,w:{time:6,agents:[a],offers:[]}}
}
const reload=w=>JSON.parse(JSON.stringify(w))

test('old laws default to 10 HP, while explicit empty terms remain empty',()=>{
  const defaults=normalizeConsequences()
  assert.deepEqual(defaults,{penalty:{timing:'each',health:10},reward:{timing:'daily'}})
  assert.equal(effectText(defaults.penalty),'−10 HP')
  assert.ok(hasEffect(defaults.penalty))
  assert.equal(hasEffect(defaults.reward),false)
  defaults.penalty.health=70
  assert.equal(normalizeConsequences().penalty.health,10)
  const empty={penalty:{timing:'daily'},reward:{timing:'daily'}}
  assert.deepEqual(normalizeConsequences(empty),empty)
  const {w,a}=villager(),before=reload(w)
  assert.equal(effectText(empty.penalty),'None')
  assert.deepEqual(applyEffect(w,a,empty.penalty),{loss:0,summary:'No change',deltas:{}})
  assert.deepEqual(w,before)
})

test('validated effect bundles are independent and every-fulfillment rewards require a duty',()=>{
  const terms={penalty:{timing:'daily',health:100,energy:1,suffering:2,pleasure:3,items:'all'},
    reward:{timing:'each',item:'apple',health:40,energy:5,pleasure:4,suffering:2}}
  assert.equal(normalizeConsequences(terms,false),null)
  const saved=normalizeConsequences(terms,true)
  assert.deepEqual(saved,terms)
  terms.penalty.health=3
  terms.reward.energy=12
  assert.equal(saved.penalty.health,100)
  assert.equal(saved.reward.energy,5)
  assert.equal(effectText(saved.reward,true),'+40 HP, +5 energy, +4 pleasure, −2 suffering, +1 apple')
  assert.match(effectText(saved.penalty),/−100 HP, −1 energy, −3 pleasure, \+2 suffering, .*all carried items/)
  for(const item of rewardItems)assert.ok(normalizeConsequences({
    penalty:{timing:'daily',items:CAPACITY},reward:{timing:'daily',item}}))
})

test('rejects malformed or unknown terms without accepting a partial rule',()=>{
  const {penalty,reward}=normalizeConsequences()
  for(const input of [null,0,[],{},false,{penalty},{reward},{penalty,reward,author:'observer'},
    {penalty:null,reward},{penalty,reward:[]},{penalty:{},reward},{penalty,reward:{}},
    {penalty:{timing:'immediately'},reward},{penalty,reward:{timing:true}},
    {penalty:{...penalty,item:'apple'},reward},{penalty,reward:{...reward,items:'all'}},
    {penalty:{...penalty,points:3},reward},{penalty,reward:{...reward,item:'__proto__'}},
    {penalty,reward:{...reward,item:['apple']}},{penalty,reward:{...reward,item:'tart'}},
    {penalty:JSON.parse('{"timing":"each","__proto__":{}}'),reward}]){
    assert.equal(normalizeConsequences(input,true),null)
  }
  for(const key of ['health','energy','pleasure','suffering','items']){
    for(const n of [undefined,null,true,false,0,-1,'1',.5,NaN,Infinity,101,{},[]]){
      assert.equal(normalizeConsequences({penalty:{...penalty,[key]:n},reward}),null)
      assert.equal(normalizeConsequences({penalty,reward:{...reward,[key]:n}}),null)
    }
  }
  assert.equal(normalizeConsequences({penalty:{...penalty,items:CAPACITY+1},reward}),null)
})

test('only actual HP and energy changes are reported at physical limits',()=>{
  const {w,a}=villager()
  const result=applyEffect(w,a,{health:90,energy:35},true)
  assert.deepEqual(result,{loss:0,summary:'+40 HP, +30 energy',deltas:{health:40,energy:30}})
  assert.equal(a.health,100)
  assert.equal(a.energy,100)
  a.health=2.125
  a.energy=4
  const damage=applyEffect(w,a,{health:20,energy:20})
  assert.equal(a.health,0)
  assert.equal(a.energy,0)
  assert.equal(damage.loss,2.125)
  assert.deepEqual(damage.deltas,{health:-2.125,energy:-4})
  assert.equal(a.alive,true) // The simulation owns death and witnesses.
  assert.deepEqual(applyEffect(w,a,{health:50},true).deltas,{})
  assert.equal(a.health,0)
})

test('a confiscation uses pack order and newest matching units, never stored goods or third-party offers',()=>{
  const {w,a}=villager()
  put(a,'apple','gathered',1)
  put(a,'water','trade',2,1)
  put(a,'water','found',3)
  w.offers=[{from:0,item:'water'},{from:1,item:'water'},{from:0,item:'apple'},{from:0,item:'recipe:cordial'}]
  w.stores=[{slots:[{owner:0,item:'water'}]}]
  const before=reload(w)
  assert.deepEqual(applyEffect(w,a,{items:1}).deltas,{items:{water:-1}})
  assert.deepEqual(possessions(a),before.agents[0].belongings.slice(0,2))
  assert.deepEqual(w.offers,before.offers)
  assert.equal(applyEffect(w,a,{items:1}).summary,'−1 water')
  assert.deepEqual(w.offers,before.offers.slice(1))
  assert.deepEqual(a.inventory,{apple:1})
  put(a,'stone','found',4)
  const result=applyEffect(w,a,{items:'all'})
  assert.deepEqual(result.deltas,{items:{stone:-1,apple:-1}})
  assert.deepEqual(w.offers,[before.offers[1],before.offers[3]])
  assert.deepEqual(w.stores,before.stores)
  assert.deepEqual(a.inventory,{})
  assert.deepEqual(a.belongings,[])
  assert.equal(applyEffect(w,a,{items:1}).summary,'Pack empty')
})

test('reward items record their source, respect pack capacity and keep legacy provenance intact',()=>{
  const {w,a}=villager()
  a.inventory={apple:CAPACITY-1}
  delete a.belongings
  assert.deepEqual(applyEffect(w,a,{item:'apple'},true).deltas,{items:{apple:1}})
  assert.deepEqual(possessions(a).at(-1),{item:'apple',source:'reward',time:w.time})
  assert.equal(packSize(a),CAPACITY)
  const result=applyEffect(w,a,{item:'water',energy:5},true)
  assert.equal(result.summary,'+5 energy, Pack full')
  assert.deepEqual(result.deltas,{energy:5})
  assert.equal(packSize(a),CAPACITY)
  applyEffect(w,a,{items:1})
  assert.ok(possessions(a).every(p=>p.source==='carried'))
  assert.equal(packSize(a),CAPACITY-1)
})

test('mood rewards and penalties have separate 90-second clocks and are deterministic across reloads',()=>{
  const {w,a}=villager()
  assert.equal(LAW_MOOD_SECONDS,90)
  const baseline=feelings(w,a)
  const result=applyEffect(w,a,{pleasure:20,suffering:10})
  assert.deepEqual(result.deltas,{pleasure:-20,suffering:10})
  assert.ok(feelings(w,a).reasons.includes('Constitutional penalty'))
  w.time+=45
  assert.equal(feelings(w,a).pleasure,baseline.pleasure-10)
  assert.equal(feelings(w,a).suffering,baseline.suffering+5)
  const reward=applyEffect(w,a,{pleasure:30,suffering:20},true)
  assert.deepEqual(reward.deltas,{pleasure:30,suffering:-20})
  const copy=reload(w),b=copy.agents[0]
  assert.deepEqual(feelings(copy,b),feelings(w,a))
  assert.ok(feelings(copy,b).reasons.includes('Constitutional reward'))
  assert.deepEqual(copy,w)
  copy.time+=45
  assert.equal(feelings(copy,b).pleasure,baseline.pleasure+15)
  assert.equal(feelings(copy,b).suffering,baseline.suffering-10)
  copy.time+=45
  assert.deepEqual(feelings(copy,b),baseline)
  applyEffect(copy,b,{pleasure:20,suffering:10})
  assert.equal(b.lawMood.length,1)
})

test('only dying reaches 100 suffering and no active mood leaks into a later life',()=>{
  const {w,a}=villager(),baseline=feelings(w,a)
  const result=applyEffect(w,a,{pleasure:100,suffering:100})
  assert.equal(feelings(w,a).suffering,99)
  assert.equal(feelings(w,a).pleasure,0)
  assert.equal(result.deltas.suffering,99-baseline.suffering)
  assert.equal(result.deltas.pleasure,-baseline.pleasure)
  a.energy=0
  const reward=applyEffect(w,a,{pleasure:100,suffering:100},true)
  assert.deepEqual(reward.deltas,{})
  assert.equal(feelings(w,a).suffering,100)
  assert.equal(feelings(w,a).pleasure,0)
  a.lives++
  a.energy=70
  assert.deepEqual(feelings(w,a),baseline)
  const capped=applyEffect(w,a,{pleasure:100,suffering:100},true)
  assert.equal(capped.deltas.pleasure,100-baseline.pleasure)
  assert.equal(capped.deltas.suffering,-baseline.suffering)
  a.lives++
  assert.deepEqual(feelings(w,a),baseline)
})
