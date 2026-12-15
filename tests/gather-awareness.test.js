import test from 'node:test'
import assert from 'node:assert/strict'
import {learnChoice} from '../public/learner.js'
import {createWorld,observerLaw,promptFor} from '../public/sim.js'

const source=(id,type,extra={})=>({id,type,x:25,y:10,...extra})
const resources=[source('r1','crystal'),source('r2','apple'),source('d1','crystal',{loose:true})]
const gather={item:'crystal',period:'day',count:2}
const law={id:'p1',action:'charter',criteria:{obey:'gather',gather},
  consequences:{reward:{timing:'each',health:40},penalty:{timing:'each',health:100}}}
const sample=(active,extra={})=>Array.from({length:160},(_,seconds)=>learnChoice({
  id:1,energy:80,health:60,seconds,resources,constitution:{active:[active]},...extra}))
const attempts=(choices,target)=>choices.filter(c=>c.action==='gather' && c.target===target).length

test('local discovery considers only the requested resource and stops valuing completed daily harvests',()=>{
  const baseline=sample({...law,criteria:{}})
  assert.ok(attempts(sample(law),'r1')>attempts(baseline,'r1'))
  assert.deepEqual(sample({...law,gatherProgress:{complete:true}}),baseline)
  const wrong={resources:resources.slice(1)}
  assert.deepEqual(sample(law,wrong),sample({...law,criteria:{}},wrong))
  const each={...law,criteria:{obey:'gather',gather:{period:'each',item:'crystal'}}}
  assert.ok(attempts(sample(each,wrong),'d1')>attempts(sample(law,wrong),'d1'))
})

test('a lethal gathering threshold affects the predicted triggering harvest only',()=>{
  const limit={...law,criteria:{break:'gather',gather}}
  const close=sample({...limit,gatherProgress:{gathered:1}})
  assert.ok(attempts(sample(limit),'r1')>0)
  assert.equal(attempts(close,'r1'),0)
  assert.ok(attempts(close,'r2')>0 && attempts(close,'d1')>0)
  const practiced={learning:{results:[{action:'gather',item:'crystal',units:2,ok:true}]}}
  assert.equal(attempts(sample(limit,practiced),'r1'),0)
  const tools=[{name:'Collect twice',steps:[{action:'gather',target:'r1'},{action:'gather',item:'crystal'}]}]
  assert.ok(sample({...limit,criteria:{}},{tools}).some(c=>c.action==='use'))
  assert.ok(sample(limit,{tools}).every(c=>c.action!=='use'))
})

test('a single eligible unit can motivate a chest visit without revealing hidden storage or treating gifts as gathered',()=>{
  const active={...law,criteria:{obey:'gather',gather:{...gather,store:true,required:true}},
    consequences:{penalty:{timing:'each',health:100},reward:{timing:'daily'}},
    gatherProgress:{gathered:2,stored:1,carrying:{crystal:1}}}
  const view={inventory:{crystal:1},resources:[]}
  const stores=(law,extra)=>sample(law,{...view,...extra}).filter(c=>c.action==='store')
  assert.deepEqual(stores(active),[])
  const chest=source('c1','storage')
  for(const known of [{storage:[chest]},{learning:{places:[chest]}}]){
    const choices=stores(active,known)
    assert.ok(choices.length>20 && choices.every(c=>c.target==='c1' && c.item==='crystal'))
    assert.deepEqual(stores({...active,gatherProgress:{gathered:1,stored:1,carrying:{}}},known),[])
    assert.deepEqual(stores({...active,gatherProgress:{complete:true}},known),[])
  }
})

test('the compact ballot and local judgments draw on matching personal experience',()=>{
  const w=createWorld({count:2,seed:13,discovery:true})
  const results=[{action:'gather',item:'apple',meanEnergy:27},{action:'gather',item:'crystal',meanEnergy:-22}]
    .map(t=>({...t,count:3,successes:3,meanHealth:0}))
  w.agents[0].learning.results=results
  assert.ok(observerLaw(w,{mode:'vote',kind:'charter',text:'Gather for the village.',
    reason:'To keep a reserve.',criteria:law.criteria}).entry)
  const ballot=id=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1]).constitution.pending[0]
  assert.deepEqual(ballot(0).criteria,law.criteria)
  assert.match(ballot(0).myExperience.join(' '),/gather crystal/)
  assert.doesNotMatch(ballot(0).myExperience.join(' '),/apple/)
  assert.equal(ballot(1).myExperience,undefined)
  const pending=[ballot(0)]
  const votes=sample(law,{constitution:{pending},resources:[],learning:{results}}).filter(c=>c.action==='vote')
  assert.ok(votes.length>0 && votes.every(c=>c.want==='no' && c.text.includes('-22')))
})
