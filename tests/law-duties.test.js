import test from 'node:test'
import assert from 'node:assert/strict'
import {ACTIONS,TOOL_ACTIONS,createWorld,addAgent,step,decide,promptFor} from '../public/sim.js'
import {councilOptions,prohibited,ruleText} from '../public/constitution.js'
import {startModel,awaitModel} from '../public/control.js'

function village(count=3){
  const w=createWorld({discovery:false,count,seed:71})
  for(const a of w.agents){
    Object.assign(a,{controlled:true,x:610+70*a.id,y:535,energy:95,inventory:{},belongings:[]})
    for(const k of Object.keys(a.traits))a.traits[k]=50
  }
  w.beasts=[]
  return w
}
const reload=w=>JSON.parse(JSON.stringify(w))
const view=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1]).constitution
const status=(w,id=0)=>view(w,id).active[0].duty.status
const requireAction=(target='publish',options={})=>({action:'require',target,text:'I want our knowledge to circulate.',...options})
const vote=(w,id,target,want='yes')=>decide(w,id,{action:'vote',target,want,text:'I want to avoid wasting energy.'})
const rest={action:'rest'}
function enact(w,command=requireAction()){
  const id='p'+w.constitution.nextId
  assert.ok(decide(w,0,command))
  for(let i=1;i<=Math.floor(w.agents.length/2);i++)assert.ok(vote(w,i,id))
  assert.ok(w.constitution.active.some(p=>p.id===id))
  step(w,3)
  return id
}
function local(w,a){
  const choices=[]
  councilOptions(w,a,(weight,c)=>choices.push({weight,...c}),{pick:(_,list)=>list[0],distance:()=>10,random:()=>.5})
  return choices
}

test('a duty needs a majority, an explanation and a supported action with precise terms',()=>{
  assert.ok(ACTIONS.includes('require'))
  assert.ok(!TOOL_ACTIONS.includes('require'))
  for(const invalid of [
    requireAction('vote'),requireAction('anything'),requireAction('publish',{item:'apple'}),
    requireAction('read',{want:'night'}),requireAction('give',{item:'recipe:porridge'}),
    requireAction('say',{text:'yes'}),requireAction('say',{text:undefined}),
    {action:'invent',name:'Automatic',steps:[requireAction()]}
  ]){
    const w=village()
    assert.equal(decide(w,0,invalid),false)
    assert.deepEqual(w.constitution.pending,[])
    assert.deepEqual(w.constitution.active,[])
  }
  const w=village(4),command=requireAction('give',{item:'water'})
  assert.ok(decide(w,0,command))
  assert.ok(vote(w,1,'p1'))
  const [pending]=view(w,2).pending
  assert.equal(pending.needed,3)
  assert.equal(pending.reason,command.text)
  assert.match(pending.rule,/Give a villager 1 water every 120s/)
  assert.deepEqual(w.constitution.active,[])
  step(w,7)
  assert.ok(vote(w,2,'p1'))
  const [law]=w.constitution.active
  assert.equal(law.round.until,127)
  assert.equal(law.rule.required,true)
  assert.equal(law.reasons[2],'I want to avoid wasting energy.')
  assert.equal(w.constitution.history[0].round,undefined)
  assert.equal(view(w,3).active[0].required,true)
  assert.equal(prohibited(w,w.agents[2],{action:'give',item:'water'},false,false),false)
})

test('overlapping duties and bans conflict in either order, while distinct items can coexist',()=>{
  const duty=requireAction('give',{item:'water'})
  const ban={action:'propose',target:'give',text:'I want to keep my supplies.'}
  for(const [first,second] of [[ban,duty],[duty,ban],[duty,{...ban,item:'water',want:'night'}],
    [duty,requireAction('give',{item:'wood'})]]){
    const w=village()
    assert.ok(decide(w,0,first))
    assert.equal(decide(w,2,second),false)
    assert.ok(vote(w,1,'p1'))
    step(w,3)
    assert.equal(decide(w,2,second),false)
  }
  const w=village()
  enact(w,duty)
  enact(w,{...ban,item:'wood'})
  w.agents[0].inventory={wood:1,water:2}
  assert.ok(decide(w,0,{action:'give',target:'1',item:'wood'}))
  assert.equal(status(w),'due')
  assert.equal(w.agents[0].health,90)
  step(w,3)
  assert.ok(decide(w,0,{action:'give',target:'1',item:'water'}))
  assert.equal(status(w),'met')
  assert.deepEqual(w.constitution.violations.map(v=>v.rules),[['p2']])
})

test('a real choice creates one obligation, with one recorded loss at the deadline and a fresh round',()=>{
  const w=village()
  enact(w)
  const before=reload(w.constitution)
  for(let i=0;i<3;i++)assert.equal(status(w,1),'waiting')
  assert.deepEqual(w.constitution,before)
  assert.ok(decide(w,0,rest))
  assert.equal(status(w,0),'due')
  assert.deepEqual(view(w,0).active[0].duty.opportunity,{action:'publish'})
  assert.ok(decide(w,1,{action:'publish',text:'What I saw today.'}))
  assert.equal(status(w,1),'met')
  step(w,116.95)
  assert.deepEqual(w.constitution.violations,[])
  assert.equal(status(w,2),'exempt')
  const copy=reload(w)
  for(const v of [w,copy]){
    step(v,.05)
    assert.equal(v.constitution.active[0].round.until,240)
    assert.equal(status(v,0),'waiting')
    assert.equal(status(v,1),'waiting')
    const [violation]=v.constitution.violations
    assert.equal(violation.agentId,0)
    assert.equal(violation.loss,10)
    assert.equal(v.agents[0].health,90)
    assert.equal(v.agents[1].health,100)
    assert.equal(violation.missed,true)
    assert.equal(violation.offered,3)
    assert.equal(violation.deadline,120)
    assert.equal(v.agents[0].lastViolation,violation)
    step(v,120)
    assert.equal(v.constitution.violations.length,1)
  }
  assert.deepEqual(copy.constitution,w.constitution)
})

test('each duty has a feasible example and only its completed action earns credit',()=>{
  for(const action of ['say','give','read','work','publish','share']){
    const w=village(),a=w.agents[0]
    if(action==='read')assert.ok(decide(w,2,{action:'publish',text:'Notes from my trip.'}))
    if(action==='give')a.inventory={water:2}
    if(action==='work')w.houses.push({id:'h1',x:a.x,y:a.y,builder:1,progress:3,contributors:{1:3},complete:false})
    enact(w,requireAction(action))
    const {opportunity}=view(w,0).active[0].duty
    assert.equal(opportunity.action,action)
    if(['say','publish'].includes(action))opportunity.text='A short report from the village.'
    assert.ok(decide(w,0,opportunity),action)
    assert.equal(status(w),'met',action)
    assert.equal(w.constitution.violations.length,0)
  }
})

test('broadcasts, failed actions and reading one’s own post do not count as compliance',()=>{
  const w=village()
  enact(w,requireAction('say'))
  assert.ok(decide(w,0,{action:'say',text:'Anyone here?'}))
  assert.equal(status(w),'due')
  step(w,3)
  assert.equal(decide(w,0,{action:'say',target:'1'}),false)
  assert.equal(status(w),'due')
  step(w,2)
  assert.ok(decide(w,0,{action:'invent',name:'Greetings',steps:[{action:'say',target:'1',text:'Hello!'}]}))
  step(w,3)
  assert.ok(decide(w,0,{action:'use',name:'Greetings'}))
  assert.equal(status(w),'due')
  step(w,.5)
  assert.equal(status(w),'met')
  const v=village()
  assert.ok(decide(v,0,{action:'publish',text:'My own post.'}))
  step(v,3)
  enact(v,requireAction('read'))
  assert.ok(decide(v,0,{action:'read',target:'l1'}))
  assert.equal(status(v),'waiting')
})

test('the absence of resources, capacity, a site, a peer or a readable post excuses a missed round',()=>{
  for(const [action,setup] of [
    ['give',w=>w.agents[0].inventory={apple:1}],
    ['give',w=>{w.agents[0].inventory={apple:2};w.agents[1].inventory={stone:6}}],
    ['work',()=>{}],['read',()=>{}],['say',()=>{}],['share',()=>{}],
    ['publish',w=>w.agents[0].energy=20],
    ['publish',w=>w.agents[0].health=20]
  ]){
    const w=village(action==='give'?2:1)
    enact(w,requireAction(action))
    setup(w)
    assert.equal(view(w,0).active[0].duty.opportunity,undefined,action)
    assert.ok(decide(w,0,rest))
    assert.equal(status(w),'waiting')
    step(w,117)
    assert.equal(w.constitution.violations.length,0,action)
  }
})

test('a first opportunity too close to the deadline, stasis, a late arrival and rebirth are exempt',()=>{
  const w=village()
  enact(w)
  const late=addAgent(w)
  startModel(w,[0,1,2,late.id])
  assert.ok(decide(w,late.id,rest))
  assert.equal(status(w,late.id),'exempt')
  assert.ok(decide(w,0,rest))
  assert.ok(decide(w,1,rest))
  Object.assign(w.agents[1],{health:.1,energy:0})
  startModel(w,[1,2,late.id])
  step(w,102)
  assert.equal(w.agents[1].lives,2)
  assert.ok(decide(w,1,rest))
  assert.ok(decide(w,2,rest))
  for(const a of w.agents)assert.equal(status(w,a.id),'exempt')
  step(w,15)
  assert.deepEqual(w.constitution.violations,[])
  assert.equal(status(w,1),'waiting')
  assert.equal(status(w,late.id),'waiting')
  assert.equal(status(w,0),'exempt')
  assert.ok(decide(w,2,{action:'publish',text:'An observation.'}))
  awaitModel(w)
  assert.equal(status(w,2),'met')
})

test('one choice exposes at most one new duty and a successful repeal releases it immediately',()=>{
  const w=village()
  enact(w)
  enact(w,requireAction('say'))
  assert.ok(decide(w,2,rest))
  assert.deepEqual(view(w,2).active.map(p=>p.duty.status),['due','waiting'])
  assert.ok(decide(w,0,{action:'repeal',target:'p1',text:'I need more time for rest.'}))
  assert.ok(vote(w,1,'p3'))
  assert.deepEqual(view(w,2).active.map(p=>p.id),['p2'])
  step(w,120)
  assert.ok(!w.constitution.violations.some(v=>v.rules.includes('p1') || v.agentId===2))
})

test('an unpaid duty can end a life and a new life owes no old debt',()=>{
  const w=village(1),a=w.agents[0]
  enact(w)
  assert.ok(decide(w,0,rest))
  step(w,116.9)
  a.health=6
  step(w,.1)
  assert.equal(a.alive,false)
  assert.equal(a.lastDeath.cause,'constitution')
  assert.equal(w.constitution.violations[0].loss,6)
  step(w,11)
  assert.equal(status(w),'exempt')
  assert.ok(a.alive && a.lives===2)
})

test('offline villagers can propose, deliberate, comply and oppose a duty after being penalized',()=>{
  const w=village(),[a,b,c]=w.agents
  step(w,31)
  const motion=local(w,a).find(o=>o.action==='require')
  assert.ok(motion?.text && motion.weight>0)
  assert.ok(decide(w,0,motion))
  const support=()=>local(w,b).find(o=>o.action==='vote' && o.want==='yes')
  const healthy=support().weight
  b.energy=30
  assert.ok(support().weight<healthy)
  b.energy=90
  assert.ok(decide(w,1,support()))
  step(w,3)
  const choice=local(w,c).find(o=>o.action===motion.target)
  assert.ok(choice?.weight>0)
  assert.ok(decide(w,2,choice))
  assert.equal(status(w,2),'met')
  assert.ok(decide(w,1,rest))
  step(w,117)
  const appeal=local(w,b).find(o=>o.action==='repeal')
  assert.match(appeal.text,/cost me health/)
  assert.match(ruleText(w.constitution.active[0].rule),/every 120s/)
})

test('storage restrictions charge for the actual transferred item, never a failed attempt',()=>{
  const w=village(),a=w.agents[0]
  for(const target of ['store','withdraw'])
    enact(w,{action:'propose',target,item:'wood',text:'I want space in the chests.'})
  Object.assign(a,{x:w.stores[0].x,y:w.stores[0].y,inventory:{wood:1,apple:1}})
  assert.equal(decide(w,0,{action:'withdraw',item:'wood'}),false)
  step(w,2)
  assert.ok(decide(w,0,{action:'store',item:'apple'}))
  assert.equal(a.health,100)
  step(w,2)
  for(const action of ['store','withdraw']){
    const before=a.health
    assert.ok(decide(w,0,{action,item:'wood'}))
    assert.equal(a.health,before-10)
    step(w,2)
  }
  assert.deepEqual(w.constitution.violations.map(v=>v.action),['withdraw','store'])
})
