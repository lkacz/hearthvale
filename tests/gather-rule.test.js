import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,observerLaw,setConsequences,revokeDivine,promptFor} from '../public/sim.js'
import {startModel} from '../public/control.js'
import {prohibited,healthRisk} from '../public/constitution.js'
import {nightlyOutcome} from '../public/law-consequences.js'
import {setDecisionWait} from '../public/waiting.js'
import {put} from '../public/experience.js'
import {storageOptions} from '../public/storage.js'

const each={penalty:{timing:'each',health:12},reward:{timing:'each',energy:5}}
const daily={penalty:{timing:'daily',health:9},reward:{timing:'daily',item:'apple'}}
const target={period:'day',item:'crystal',count:2}
const law={mode:'divine',kind:'charter',text:'Stock the village.',reason:'We need a reserve.',
  criteria:{obey:'gather',gather:target},consequences:each}
const source={action:'gather',target:'n1'}
const store={action:'store',target:'c1',item:'crystal'}
const save=w=>JSON.parse(JSON.stringify(w))
const civic=(w,id=0)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1]).constitution
const progress=(w,id=0)=>civic(w,id).active[0].gatherProgress
const enact=(w,criteria=law.criteria,changes={})=>{
  const {entry,error}=observerLaw(w,{...law,criteria,...changes})
  assert.ok(entry,error)
  return entry
}
function village(discovery=true){
  const w=createWorld({count:3,discovery,seed:1012})
  startModel(w,[0,1,2])
  const {x,y}=w.stores[0]
  for(const a of w.agents)Object.assign(a,{x:x+a.id*100,y,inventory:{},belongings:[],energy:65})
  Object.assign(w.nodes[0],{x,y,type:'crystal',amount:12,max:12})
  Object.assign(w.nodes[1],{x,y,type:'wood'})
  Object.assign(w.nodes[2],{x:x+100,y,type:'crystal'})
  Object.assign(w.stores[1],{x:x+100,y})
  step(w,0)
  w.beasts=[]
  return w
}
function act(w,cmd,id=0){
  assert.ok(decide(w,id,cmd),JSON.stringify(cmd))
  step(w,2.1)
}

for(const discovery of [true,false]){
  const mode=discovery?'discovery':'reference'
  test(mode+' counts units actually harvested per villager, once per day, across a save',()=>{
    let w=village(discovery)
    w.time=280
    enact(w)
    act(w,{...source,item:'crystal',target:'n2'})
    assert.equal(progress(w).gathered,0)
    act(w,{action:'gather',item:'crystal'})
    act(w,{...source,target:'n3'},1)
    assert.equal(progress(w).gathered,1)
    assert.equal(progress(w,1).gathered,1)
    assert.equal(w.constitution.outcomes,undefined)
    w=save(w)
    act(w,{...source,item:'wood'})
    act(w,source)
    assert.equal(progress(w).complete,true)
    assert.equal(w.constitution.outcomes.length,1)
    assert.equal(w.constitution.outcomes[0].agentId,0)
    assert.equal(w.constitution.outcomes[0].item,'crystal')
    step(w,300-w.time)
    assert.equal(progress(w).complete,false)
    assert.equal(progress(w,1).gathered,0)
    assert.equal(w.constitution.outcomes.length,1)
  })

  test(mode+' credits the freshly harvested units only once on actual deposit',()=>{
    let w=village(discovery)
    enact(w,{obey:'gather',gather:{...target,store:true}})
    act(w,source)
    act(w,source)
    put(w.agents[0],'crystal','gift',w.time,1)
    act(w,store)
    assert.deepEqual(progress(w),{gathered:2,stored:0,carrying:{crystal:2},complete:false})
    w=save(w)
    assert.doesNotMatch(promptFor(w,0),/gatherFor|harvestKey/)
    act(w,store)
    assert.equal(progress(w).stored,1)
    act(w,{...store,action:'withdraw'})
    act(w,store)
    assert.equal(progress(w).stored,1)
    assert.equal(w.constitution.outcomes,undefined)
    act(w,{...store,want:'public'})
    assert.deepEqual(progress(w),{gathered:2,stored:2,carrying:{},complete:true})
    assert.equal(w.constitution.outcomes.length,1)
    assert.equal(w.constitution.outcomes[0].action,'store')
    assert.ok(w.stores[0].slots.every(u=>!u.gatherFor))
  })
}

test('a daily breach is predicted only at the threshold, including a two-unit harvest',()=>{
  const w=village(),a=w.agents[0]
  put(a,'axe','crafted',0)
  const wood={action:'gather',target:'n2'}
  enact(w,{break:'gather',gather:{...target,item:'wood',count:3}})
  assert.equal(healthRisk(w,a,wood,false,false),0)
  act(w,wood)
  assert.equal(progress(w).gathered,2)
  assert.equal(prohibited(w,a,source,false,false),false)
  assert.equal(healthRisk(w,a,wood,false,false),12)
  act(w,wood)
  assert.equal(progress(w).complete,true)
  assert.equal(prohibited(w,a,wood,false,false),false)
  act(w,wood)
  assert.equal(w.constitution.violations.length,1)
  assert.equal(w.constitution.violations[0].item,'wood')
})

test('a loose pickup counts for each-collection rules only. A failed trip never counts',()=>{
  const w=village()
  enact(w)
  enact(w,{break:'gather',gather:{period:'each',item:'crystal'}},{text:'Limit crystal collection.'})
  act(w,{action:'gather',target:'n2'})
  assert.equal(w.constitution.violations.length,0)
  put(w.agents[0],'crystal','gift',0)
  act(w,{action:'drop',item:'crystal'})
  act(w,{action:'gather',target:w.nodes.find(n=>n.dropped).id})
  assert.equal(progress(w).gathered,0)
  assert.equal(w.constitution.violations.length,1)
  w.nodes[0].x+=80
  assert.ok(decide(w,0,source))
  assert.ok(w.agents[0].moving)
  assert.equal(progress(w).gathered,0)
  w.nodes[0].amount=0
  step(w,5)
  assert.equal(w.agents[0].moving,false)
  assert.equal(progress(w).gathered,0)
  assert.equal(w.constitution.violations.length,1)
})

test('voted gathering target takes effect on passage, missed targets settle even at zero, no charge on standby',()=>{
  const w=village()
  w.time=280
  const p=enact(w,{obey:'gather',gather:{...target,count:1,store:true,required:true}},
    {mode:'vote',consequences:daily})
  assert.match(civic(w).pending[0].terms,/crystal.*per day.*chest.*midnight/)
  assert.equal(civic(w).pending[0].gatherProgress,undefined)
  act(w,{...source,target:'n3'},1)
  for(const id of [0,2])act(w,{action:'vote',want:'yes',target:p.id,text:'We need a reserve.'},id)
  act(w,{...store,target:'c2'},1)
  assert.equal(progress(w,1).stored,0)
  act(w,source)
  act(w,store)
  w.agents[2].standby=true
  assert.equal(nightlyOutcome(p,w.agents[0]).positive,true)
  assert.equal(nightlyOutcome(p,w.agents[1]).missedGather,true)
  assert.equal(nightlyOutcome(p,w.agents[2]),undefined)
  step(w,300-w.time)
  assert.equal(w.constitution.outcomes.length,2)
  assert.equal(w.agents[0].inventory.apple,1)
  assert.equal(w.agents[1].lastConsequence.loss,9)
  assert.equal(w.agents[1].lastConsequence.missedGather,true)
  assert.equal(w.agents[2].lastConsequence,undefined)
  assert.equal(progress(w).gathered,0)
})

test('each-breach penalties for a missed delivery apply at midnight and respect a model wait',()=>{
  const w=village()
  const [a,b,c]=w.agents
  w.time=296
  enact(w,{obey:'gather',gather:{...target,count:1,store:true,required:true}})
  act(w,source)
  setDecisionWait(b,'thinking')
  step(w,300-w.time)
  assert.equal(a.health,88)
  assert.equal(c.health,88)
  assert.equal(b.health,100)
  assert.ok(decide(w,1,{action:'rest'}))
  assert.equal(b.health,88)
  assert.equal(b.lastConsequence.day,1)
  act(w,store)
  assert.equal(progress(w).stored,0)
  assert.equal(w.constitution.outcomes.length,3)
})

test('one crystal gathered and stored by a plan satisfies a lethal daily principle',()=>{
  const w=village()
  w.time=291
  const [delivered,kept,unselected]=w.agents
  unselected.standby=true
  enact(w,{obey:'gather',gather:{...target,count:1,store:true,required:true}},
    {consequences:{penalty:{timing:'each',health:100},reward:{timing:'daily',item:'apple'}}})
  assert.ok(decide(w,0,{action:'plan',steps:[source,store]}))
  assert.ok(decide(w,1,{...source,target:'n3'}))
  step(w,6)
  assert.equal(progress(w).complete,true)
  assert.equal(progress(w,1).complete,false)
  assert.equal(w.stores[0].slots.length,1)
  step(w,3)
  assert.ok(delivered.alive && delivered.inventory.apple===1)
  assert.equal(kept.alive,false)
  assert.equal(kept.lastDeath.cause,'constitution')
  assert.ok(kept.learning.penalties[0].missedGather)
  assert.equal(kept.learning.penalties[0].item,'crystal')
  assert.ok(unselected.alive)
  step(w,9)
  assert.ok(kept.alive && kept.lives===2)
  assert.equal(progress(w,1).gathered,0)
})

test('the reference policy can consider depositing a single qualifying unit',()=>{
  const w=village(false)
  const choices=()=>{
    const options=[]
    storageOptions(w,w.agents[0],(weight,c)=>{if(weight>0)options.push(c)})
    return options
  }
  enact(w,{obey:'gather',gather:{...target,count:1,store:true}})
  act(w,source)
  assert.ok(choices().some(c=>c.action==='store' && c.item==='crystal'))
  act(w,store)
  assert.ok(!choices().some(c=>c.action==='store'))
})

test('gathering terms can be changed independently and revoked without carrying over old deliveries',()=>{
  const w=village()
  const criteria={obey:'gather',gather:{...target,store:true,required:true}}
  const p=enact(w,criteria)
  act(w,source)
  assert.ok(setConsequences(w,p.id,each,criteria).error)
  const next={...criteria,gather:{...criteria.gather,count:1}}
  assert.ok(setConsequences(w,p.id,each,next).entry)
  next.gather.count=10
  assert.equal(p.rule.criteria.gather.count,1)
  act(w,store)
  assert.equal(progress(w).complete,false)
  assert.equal(progress(w).stored,0)
  assert.equal(w.constitution.history.at(-1).rule.criteria.gather.count,2)
  assert.ok(revokeDivine(w,p.id).entry)
  w.time=299
  step(w,1)
  assert.equal(w.constitution.outcomes,undefined)
})

test('invalid or contradictory gathering conditions never enter the constitution',()=>{
  const w=village()
  for(const gather of [null,[],{...target,item:'bread'},{...target,item:'__proto__'},
    {...target,period:'week'},{...target,store:1},{...target,extra:true},{period:'each',count:2},
    ...[0,-1,'1',1.5,NaN,Infinity,1000,undefined].map(count=>({...target,count}))]){
    assert.ok(observerLaw(w,{...law,criteria:{obey:'gather',gather}}).error)
  }
  for(const criteria of [{obey:'say',gather:target},{break:'gather',gather:{...target,required:true}},
    {obey:'gather',break:'store',gather:{...target,store:true}}]){
    assert.ok(observerLaw(w,{...law,criteria}).error)
  }
  assert.equal(w.constitution.active.length,0)
})
