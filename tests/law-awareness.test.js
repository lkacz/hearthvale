import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,observerLaw,promptFor,setConsequences,step} from '../public/sim.js'
import {learnChoice} from '../public/learner.js'
import {startModel} from '../public/control.js'

function town(discovery=true){
  const w=createWorld({count:3,seed:71,discovery})
  startModel(w,[0,1,2])
  w.beasts=[]
  for(const a of w.agents)Object.assign(a,{x:610+25*a.id,y:535,energy:85,inventory:{},belongings:[]})
  step(w,0)
  return w
}
const view=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
const law={mode:'divine',kind:'ban',target:'say',text:'Keep quiet.',reason:'I want to work in peace.'}
const terms=(penalty,reward={})=>({penalty:{timing:'each',...penalty},reward:{timing:'daily',...reward}})
const speak={action:'say',text:'Can anyone hear me?'}

test('terms are public before the vote, daily standing and measured outcomes stay personal',()=>{
  const w=town()
  const consequences=terms({timing:'daily',energy:5,items:'all'},{item:'apple'})
  const p=observerLaw(w,{...law,mode:'vote',consequences}).entry
  for(const id of [0,1]){
    const pending=view(w,id).constitution.pending[0]
    assert.deepEqual(pending.consequences,consequences)
    assert.match(pending.terms,/midnight/i)
    assert.ok(decide(w,id,{action:'vote',target:p.id,want:'yes',text:'I need some quiet.'}))
  }
  step(w,4)
  w.time=295
  w.agents[0].inventory.wood=3
  assert.ok(decide(w,0,speak))
  assert.ok(decide(w,1,{action:'rest'}))
  const first=view(w,0).constitution
  assert.equal(first.active[0].today.broken,true)
  assert.equal(first.lastViolation.deferred,true)
  assert.equal(first.myPenalties,undefined)
  assert.equal(view(w,1).constitution.active[0].today.broken,false)
  assert.equal(view(w,2).constitution.active[0].today,undefined)
  step(w,3)
  assert.ok(decide(w,0,speak))
  step(w,5)
  const saved=JSON.parse(JSON.stringify(w))
  const [a,b,c]=saved.agents.map(agent=>view(saved,agent.id).constitution)
  assert.equal(a.myPenalties.length,1)
  assert.deepEqual(a.myPenalties[0].deltas,{energy:-5,items:{wood:-3}})
  assert.equal(a.myPenalties[0].daily,true)
  assert.equal(a.myRewards,undefined)
  assert.deepEqual(b.myRewards[0].deltas,{items:{apple:1}})
  assert.equal(b.myPenalties,undefined)
  assert.equal(c.myPenalties,undefined)
  assert.equal(c.myRewards,undefined)
  assert.ok(decide(saved,2,{action:'repeal',target:p.id,text:'I want to hear my neighbors.'}))
  const appeal=id=>view(saved,id).constitution.pending[0].myExperience[0]
  assert.match(appeal(0),/wood/)
  assert.match(appeal(1),/apple/)
  assert.doesNotMatch(appeal(0),/health/)
})

test('immediate effects are remembered without inventing health damage or a theft',()=>{
  const w=town()
  const consequences=terms({energy:6,items:1,pleasure:12})
  const p=observerLaw(w,{...law,consequences}).entry
  const a=w.agents[0]
  a.inventory.stone=1
  assert.ok(decide(w,0,speak))
  const {lastViolation,myPenalties}=view(w,0).constitution
  assert.equal(lastViolation.loss,0)
  assert.match(lastViolation.summary,/6 energy/)
  assert.deepEqual(myPenalties[0].deltas,{energy:-6,pleasure:-12,items:{stone:-1}})
  assert.equal(a.losses?.length||0,0)
  assert.doesNotMatch(JSON.stringify(a.psyche.concerns),/cost me health/)
  assert.ok(decide(w,1,{action:'observe',target:p.id}))
  const publicView=view(w,1).observations[0]
  assert.match(publicView.terms,/6 energy/)
  assert.doesNotMatch(JSON.stringify(publicView),/stone/)
})

for(const discovery of [true,false]){
  test((discovery?'discovery':'reference')+' plans reconsider revised consequences before the next step',()=>{
    const w=town(discovery)
    const p=observerLaw(w,law).entry
    const plan={action:'plan',steps:[{action:'rest'},speak]}
    assert.ok(decide(w,0,plan))
    assert.ok(setConsequences(w,p.id,terms({energy:15})).entry)
    step(w,8)
    assert.equal(w.agents[0].lastSequence.status,'Interrupted')
    assert.equal(w.constitution.violations.length,0)
    assert.ok(decide(w,1,plan))
    step(w,10)
    assert.equal(w.agents[1].lastSequence.status,'Completed')
    assert.equal(w.constitution.violations.length,1)
    if(discovery){
      const {revision}=view(w,2).constitution.active[0]
      assert.equal(revision,p.revision)
      assert.ok(decide(w,2,{action:'observe',target:revision}))
      const amendment=view(w,2).observations[0]
      assert.equal(amendment.amends,p.id)
      assert.match(amendment.terms,/15 energy/)
      assert.deepEqual(amendment.statements,[])
    }
  })
}

test('a starving reference villager distinguishes lethal, deferred and non-health penalties',()=>{
  for(const penalty of [{health:20},{health:20,timing:'daily'},{suffering:10}]){
    const w=createWorld({count:1,seed:71,discovery:false})
    w.beasts=[]
    const lethal=!!penalty.health && !penalty.timing
    const a=Object.assign(w.agents[0],{energy:0,inventory:{apple:1},belongings:[],health:lethal?15:4})
    assert.ok(observerLaw(w,{...law,target:'eat',text:'Fasting.',consequences:terms(penalty)}).entry)
    step(w,.1)
    assert.equal(a.alive,true)
    assert.equal(a.energy>0,!lethal)
    assert.deepEqual(a.inventory,lethal?{apple:1}:{})
  }
})

test('offline discovery values an earned daily principle reward while it is still at risk',()=>{
  const view={id:0,energy:60,health:72,peers:[{id:1,name:'Pip',x:10,y:15}],feelings:{pleasure:40,suffering:0}}
  function choose(criteria,today){
    const law={id:'p1',action:'charter',criteria,consequences:terms({},{health:20,energy:35}),today}
    return Array.from({length:200},(_,seconds)=>learnChoice({...view,seconds,constitution:{active:[law]}}))
      .filter(c=>c.action==='say').length
  }
  const base=choose({})
  assert.ok(choose({obey:'say'})>base)
  assert.equal(choose({obey:'say'},{met:true}),base)
  assert.ok(choose({break:'say'},{met:true})<base)
  assert.equal(choose({break:'say'},{met:true,broken:true}),base)
})

test('offline experiments respond to a posted reward only while it can be earned',()=>{
  const v={id:0,energy:60,health:72,peers:[{id:1,name:'Pip',x:10,y:15}],feelings:{pleasure:40,suffering:0}}
  function choose(reward,today,status='waiting'){
    const law={id:'p1',action:'say',required:true,consequences:terms({},reward),duty:{status},today}
    return Array.from({length:200},(_,seconds)=>learnChoice({...v,seconds,constitution:{active:[law]}}))
      .filter(c=>c.action==='say').length
  }
  const reward={energy:35,health:20}
  const base=choose({})
  assert.ok(choose(reward)>base)
  assert.equal(choose(reward,{met:true}),base)
  assert.equal(choose(reward,{broken:true}),base)
  assert.equal(choose(reward,null,'exempt'),base)
})
