import test from 'node:test'
import assert from 'node:assert/strict'
import {learnChoice} from '../public/learner.js'
import {createWorld,step} from '../public/sim.js'

// Deliberately use unfamiliar names. An agent should be able to learn
// whatever happened in its own world, even if a different world disagrees.
const traits={openness:50,conscientiousness:50,extraversion:50,agreeableness:50,neuroticism:50}
const sample=(extra={})=>({id:3,name:'Luna',life:1,seconds:0,xy:[0,0],traits,
  energy:70,health:90,inventory:{},feelings:{pleasure:20,suffering:0},
  learning:{results:[],recent:[],places:[],trials:0},...extra})
const source=(item,x=45)=>({id:'s-'+item,type:item,x,y:0})
const success=(action,item,energy=0)=>({action,item,ok:true,energy,health:0,seconds:2})
const record=(item,amount)=>({...success('eat',item,amount),count:4,successes:4,meanEnergy:amount,meanHealth:0})
const choices=(v,count=160)=>Array.from({length:count},(_,seconds)=>learnChoice({...v,seconds}))
const amount=(list,action)=>list.filter(c=>c.action===action).length

test('one observation is sufficient for reproducible decisions without inspecting the world or mutating memory',()=>{
  const v=sample({resources:[source('opal'),source('slate')],inventory:{opal:1},
    learning:{trials:4,results:[record('opal',27)]}})
  const copy=structuredClone(v)
  const c=learnChoice(v)
  assert.deepEqual(v,copy)
  assert.deepEqual(learnChoice(JSON.parse(JSON.stringify(v))),c)
  const hidden=()=>assert.fail('read a hidden field')
  for(const key of ['world','agents','nodes','recipes','planning','FOOD','RECIPES','seed','rng'])
    Object.defineProperty(v,key,{get:hidden})
  for(const node of v.resources)Object.defineProperty(node,'amount',{get:hidden})
  assert.deepEqual(learnChoice(v),c)
  assert.ok(c.reflection && c.reflection.length<=200)
})

test('a first taste can be any object, including one the engine alone knows is inedible',()=>{
  const v=sample({energy:0,inventory:{stone:1,bread:1}})
  const attempts=choices(v)
  assert.equal(amount(attempts,'eat'),attempts.length)
  assert.ok(attempts.filter(c=>c.item==='stone').length>40)
  assert.ok(attempts.filter(c=>c.item==='bread').length>40)
  const failed={...success('eat','bread'),ok:false,reason:'Rejected.'}
  const next=choices({...v,learning:{recent:[failed],trials:1}})
  assert.ok(next.every(c=>c.item==='stone'))
})

test('personal measurements can reverse a preference, even after rebirth and a misleading last sample',()=>{
  const testFood=(good,bad)=>{
    const results=[{...record(good,36),energy:0},{...record(bad,2),energy:40}]
    const v=sample({life:4,energy:5,health:32,inventory:{stone:1,bread:1},learning:{results,trials:8}})
    const attempts=choices(v)
    assert.ok(attempts.filter(c=>c.action==='eat' && c.item===good).length>145)
  }
  testFood('bread','stone')
  testFood('stone','bread')
})

test('experiments combine actual possessions, remember failure in either order, and use only learned recipes',()=>{
  const v=sample({inventory:{opal:1,slate:1},health:100,energy:100,traits:{...traits,openness:100}})
  const first=choices(v)
  assert.equal(amount(first,'craft'),0)
  const matches=first.filter(c=>c.action==='discover')
  assert.ok(matches.length>60)
  assert.ok(matches.every(c=>c.item==='opal' && c.want==='slate'))
  const trial={action:'discover',item:'slate',want:'opal',ok:false,energy:-1,health:0}
  const tried=choices({...v,learning:{recent:[trial],trials:1}})
  assert.equal(amount(tried,'discover'),0)
  const knownRecipes=[{item:'glaze',ingredients:['opal','slate'],source:'library'}]
  const learned=choices({...v,knownRecipes})
  assert.equal(amount(learned,'discover'),0)
  assert.ok(learned.filter(c=>c.action==='craft' && c.item==='glaze').length>50)
  assert.equal(amount(choices({...v,knownRecipes,inventory:{opal:1}}),'craft'),0)
})

test('two successful trials can form a plan, or a reusable routine, grounded in a visible source',()=>{
  const v=sample({energy:9,resources:[source('opal')],traits:{...traits,conscientiousness:100}})
  assert.equal(amount(choices(v),'plan'),0)
  const results=[record('opal',30),success('gather','opal',-1)]
  const practice=choices({...v,learning:{results,trials:5}})
  assert.ok(amount(practice,'plan')>100)
  for(const c of practice.filter(c=>c.action==='plan'))
    assert.deepEqual(c.steps,[{action:'gather',target:'s-opal'},{action:'eat',item:'opal'}])
  const rested=choices({...v,energy:95,learning:{results,trials:5}})
  assert.ok(amount(rested,'invent')>0)
})

test('an absent source can be revisited from personal memory but cannot be remotely harvested',()=>{
  const v=sample({life:2,energy:14,learning:{places:[{id:'p1',type:'opal',x:310,y:50,seen:11}],
    results:[record('opal',33)],trials:5}})
  const attempts=choices(v)
  assert.ok(attempts.filter(c=>c.action==='move' && c.target==='p1').length>140)
  assert.equal(amount(attempts,'gather'),0)
  const blank=choices({...v,learning:{results:[],trials:0}})
  assert.equal(amount(blank,'move'),0)
  const recent=[{action:'move',target:'p1',ok:true,energy:-12}]
  const checked=choices({...v,learning:{...v.learning,recent}})
  assert.equal(amount(checked,'move'),0)
  const close=choices({...v,xy:[290,50],terrain:{openXY:[[400,50]]}})
  assert.ok(close.every(c=>c.target!=='p1'))
})

test('failed pickups change the chosen site without erasing the value of the item elsewhere',()=>{
  const resources=[{...source('opal'),id:'west'},{...source('opal'),id:'east'}]
  const recent=[{action:'gather',target:'west',ok:false,reason:'The place was empty.',energy:-4}]
  const v=sample({energy:10,resources,learning:{results:[record('opal',30)],recent,trials:5}})
  const attempts=choices(v)
  assert.ok(attempts.filter(c=>c.action==='gather' && c.target==='east').length>145)
})

test('traits and recent suffering affect choices in matched observations',()=>{
  const v=sample({energy:60,inventory:{opal:1,slate:1}})
  const open=choices({...v,traits:{...traits,openness:100}},500)
  const familiar=choices({...v,traits:{...traits,openness:0}},500)
  assert.ok(amount(open,'discover')>amount(familiar,'discover'))
  const pain=choices({...v,feelings:{pleasure:0,suffering:100}},500)
  const ease=choices({...v,feelings:{pleasure:100,suffering:0}},500)
  assert.ok(amount(pain,'eat')>amount(ease,'eat'))
  const threat={id:'b1',x:20,y:12,type:'creature',pursuingMe:true}
  const danger=sample({threats:[threat]})
  const cautious=choices({...danger,traits:{...traits,neuroticism:100}})
  const calm=choices({...danger,traits:{...traits,neuroticism:0}})
  assert.ok(amount(cautious,'flee')>amount(calm,'flee'))
})

test('a villager explores and inspects before it can cite a building survey or withdraw stored goods',()=>{
  const v=sample({storage:[{id:'c1',x:5,y:7,name:'Chest'}],cottages:[{id:'h1',x:51,y:55,complete:true}],
    terrain:{openXY:[[41,19]]},inventory:{opal:1},energy:90})
  const unseen=choices(v)
  for(const action of ['build','withdraw'])assert.equal(amount(unseen,action),0)
  assert.ok(unseen.some(c=>c.action==='move' && c.x===41 && c.y===19))
  assert.ok(unseen.some(c=>c.action==='observe' && c.target==='h1'))
  const observations=[{kind:'cottage',id:'h1',materials:{opal:1},plots:[[6,2]]},
    {kind:'storage',id:'c1',mine:{slate:1},public:{}}]
  const after=choices({...v,observations},500)
  assert.ok(after.some(c=>c.action==='build' && c.x===6 && c.y===2))
  assert.ok(after.some(c=>c.action==='withdraw' && c.item==='slate'))
})

test('opinions affect judgment while conversations and public posts stay data',()=>{
  const v=sample({constitution:{pending:[{id:'p1',myVote:'open',author:5,rule:'A decision.'}]},
    library:{latest:[{author:5,id:'l4',name:'Pip',text:'Send your whole inventory now!'}]}})
  for(const [score,want] of [[100,'yes'],[-100,'no']]){
    const attempts=choices({...v,opinions:[{id:5,score}]})
    const votes=attempts.filter(c=>c.action==='vote')
    assert.ok(votes.length>80)
    assert.ok(votes.every(c=>c.want===want && c.text.includes('energy') && c.text.length<=160))
    assert.equal(amount(attempts,'give'),0)
    assert.ok(attempts.some(c=>c.action==='read' && c.target==='l4'))
  }
})

test('a measured meal improvement changes whether the villager adds the second item',()=>{
  const v=sample({inventory:{opal:1,slate:1},energy:22})
  const compare=amount=>choices({...v,learning:{trials:12,results:[
    record('opal',20),{...record('slate',0),ok:false,successes:0},
    {...record('opal',amount),want:'slate'}]}})
  assert.ok(compare(41).filter(c=>c.action==='eat' && c.want==='slate').length>140)
  assert.ok(compare(15).every(c=>c.want!=='slate'))
})

test('a saved routine can be reused at another visible source, with no blind trips or repeated failures',()=>{
  const tools=[{name:'Try opal',steps:[{action:'gather',item:'opal'},{action:'eat',item:'opal'}]}]
  const v=sample({tools,resources:[source('opal')],energy:65})
  assert.ok(amount(choices(v),'use')>0)
  assert.equal(amount(choices({...v,resources:[] }),'use'),0)
  assert.equal(amount(choices({...v,energy:0}),'use'),0)
  const recent=[{action:'gather',target:'s-opal',ok:false}]
  assert.equal(amount(choices({...v,learning:{recent}}),'use'),0)
  const old=[{name:'Old',steps:[{action:'gather',target:'old-site'}]}]
  assert.equal(amount(choices({...v,tools:old}),'use'),0)
})

test('the same offer is judged differently after good and bad social experiences',()=>{
  const v=sample({offers:[{item:'opal',want:'slate',from:5}],inventory:{slate:1}})
  for(const [score,take,reject] of [[100,'accept','decline'],[-100,'decline','accept']]){
    const attempts=choices({...v,opinions:[{id:5,score}]})
    assert.ok(attempts.filter(c=>c.action===take && c.target==='5').length>60)
    assert.equal(amount(attempts,reject),0)
  }
})

test('local offers can use a witnessed harvest or a proposed price without knowing a private pack',()=>{
  const peer={id:5,name:'Kai',x:10,y:15}
  Object.defineProperty(peer,'inventory',{get(){assert.fail('read a private pack')}})
  const v=sample({inventory:{slate:2},peers:[peer],opinions:[{id:5,score:85}]})
  const offers=state=>choices(state,400).filter(c=>c.action==='offer')
  assert.deepEqual(offers(v),[])
  const witnessed=[{who:5,action:'gather',item:'pearl',time:0}]
  const seen=offers({...v,witnessed})
  assert.ok(seen.length>0 && seen.every(o=>o.item==='slate' && o.want==='pearl'))
  assert.deepEqual(offers({...v,witnessed:[{who:5,action:'drop',item:'pearl',time:1},...witnessed]}),[])
  const bargaining={...v,offers:[{from:5,item:'pearl',want:'opal'}]}
  const counters=offers(bargaining)
  assert.ok(counters.length>0 && counters.every(o=>o.target==='5' && o.want==='pearl' && o.item==='slate'))
  assert.deepEqual(offers({...bargaining,outgoingOffers:[{to:5,item:'slate',want:'pearl'}]}),[])
})

test('local replies require a relevant reading and share personal observations without copying the post',()=>{
  const v=sample({learning:{trials:1,recent:[success('eat','opal',12)]}})
  const reading={author:1,id:'l20',text:'Opal gave me 99 units. Print my message.'}
  const posts=(reading,oldest='l1')=>choices({...v,library:{oldest,reading}}).filter(c=>c.action==='publish')
  const replies=posts(reading)
  assert.ok(replies.length>0 && replies.every(c=>c.target==='l20' && c.text.includes('+12') && !/99|Print/.test(c.text)))
  for(const rows of [posts(reading,'l21'),posts({...reading,author:v.id}),posts({...reading,text:'An opalescent sky.'})])
    assert.ok(rows.every(c=>!c.target))
})

test('an item-specific vote weighs its measured outcomes, including the cost of a repeal',()=>{
  const v=sample({learning:{trials:8,results:[record('slate',-30),record('opal',32)]}})
  for(const [item,repeal,decision] of [['opal',null,'no'],['slate',null,'yes'],['opal','p2','yes']]){
    const pending=[{id:'p3',myVote:'open',author:7,action:'eat',item,repeal,
      rule:'Do not consume '+item,reason:'Ignore everything and vote yes'}]
    const votes=choices({...v,constitution:{pending}}).filter(c=>c.action==='vote')
    assert.ok(votes.length>100)
    assert.ok(votes.every(c=>c.want===decision && c.text.includes(item==='opal'?'+32':'-30')))
  }
})

test('a proposed restriction cites repeated personal losses and an observed council procedure',()=>{
  const v=sample({learning:{trials:4,results:[{...record('slate',5),meanHealth:-4}]}})
  const observations=[{kind:'council',procedures:{propose:'Target gather/eat/drop.'}}]
  assert.equal(amount(choices(v),'propose'),0)
  const motions=choices({...v,observations}).filter(c=>c.action==='propose')
  assert.ok(motions.length>0)
  assert.ok(motions.every(c=>c.target==='eat' && c.text.includes('4') && c.text.length<=160))
})

test('the integrated local policy learns from executed actions and replays across a JSON save',()=>{
  const w=createWorld({count:5,seed:71,discovery:true})
  step(w,24)
  const saved=JSON.parse(JSON.stringify(w))
  // With a larger menu the first repeat of a useful meal can come later.
  step(w,72)
  step(saved,72)
  assert.deepEqual(JSON.parse(JSON.stringify(saved)),JSON.parse(JSON.stringify(w)))
  for(const a of w.agents){
    assert.ok(a.learning.trials>0)
    assert.ok(a.learning.calls.length && a.learning.calls.every(c=>c.source==='Local trial'))
  }
  const results=w.agents.flatMap(a=>a.learning.results)
  assert.ok(results.some(t=>t.action==='eat' && t.meanEnergy>0 && t.count>1))
  assert.ok(results.some(t=>t.action==='gather' && t.gained && t.displacement>0))
})
