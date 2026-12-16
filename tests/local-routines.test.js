import {test} from 'node:test'
import assert from 'node:assert/strict'
import {routineChoices} from '../public/local-routines.js'
import {createWorld,decide,sanitize,step} from '../public/sim.js'
import {selectLanguage} from '../public/language.js'
import {t} from '../public/i18n.js'

const item=(type,id='r-'+type)=>({type,id,x:20,y:10})
const result=(action,item,energy,more={})=>({action,item,energy,ok:true,successes:3,count:3,...more})
const route=(view={},records=[])=>{
  const choices=[]
  const option=(score,command,thought)=>{
    assert.deepEqual(sanitize(command),command)
    assert.ok(Number.isFinite(score) && thought.length<=200)
    choices.push({...command,thought,score})
  }
  routineChoices({health:77,energy:40,pack:{free:6},...view},records,option,()=>.4)
  return action=>choices.find(c=>c.action===action)
}
const source=[item('ash'),item('fern'),item('petal')]
const knowledge=[
  {item:'salt',ingredients:['ash','fern']},
  {item:'tea',ingredients:['salt','petal']}
]
const trials=[result('gather','ash',-4),result('gather','fern',-3),result('gather','petal',-5),
  result('craft','salt',-2),result('craft','tea',-2),result('eat','tea',35)]

test('personal evidence can connect three costly acquisitions through two crafts to a net gain',()=>{
  const v={resources:source,knownRecipes:knowledge,inventory:{ash:1}}
  const original=structuredClone(v)
  const plan=route(v,trials)('plan')
  assert.deepEqual(plan.steps,[
    {action:'gather',target:'r-fern'},{action:'craft',item:'salt'},
    {action:'gather',target:'r-petal'},{action:'craft',item:'tea'},{action:'eat',item:'tea'}])
  assert.match(plan.thought,/Estimate from separate trials · energy \+23/)
  assert.deepEqual(v,original)
  // The missing ash doesn't magically appear. Six steps exceed this
  // resident's planning horizon, and unseen sources aren't reachable.
  for(const extra of [{inventory:{}},{resources:source.slice(0,2)},{pack:{free:0}},
    {knownRecipes:knowledge.slice(1)},{threats:[{pursuingMe:true}]},{energy:2},
    {learning:{recent:[{action:'gather',target:'r-fern',ok:false}]}}])
    assert.equal(route({...v,...extra},trials)('plan'),undefined)
  assert.equal(route(v,[...trials.slice(0,-1),result('eat','tea',6)])('plan'),undefined)
})

test('inventory deltas do not make a gift into a source or a public recipe into a consumed meal',()=>{
  const view={resources:[item('leaf'),item('mist')],knownRecipes:[{item:'tea',ingredients:['leaf','mist']}]}
  const own=[result('gather','leaf',-2,{gained:{mist:1,leaf:1}}),result('eat','tea',30)]
  assert.equal(route(view,own)('plan'),undefined)
  const both=[own[0],result('gather','mist',-2)]
  assert.equal(route(view,both)('plan'),undefined)
  const plan=route(view,[...both,own[1]])('plan')
  assert.equal(plan.steps.length,4)
  assert.equal(plan.steps.at(-1).item,'tea')
  assert.match(plan.thought,/tested steps only/)
})

test('two non-overlapping joint outcomes can preserve context, never spanning failures or rebirth',()=>{
  const rest={action:'rest',target:'h7',energy:-3,life:1,ok:true}
  const meal={action:'eat',item:'leaf',energy:20,sheltered:true,life:1,ok:true}
  const v={inventory:{leaf:1},cottages:[{id:'h7',complete:true}]}
  const check=episodes=>route({...v,learning:{episodes}})('plan')
  assert.equal(check([meal,rest]),undefined)
  assert.equal(check([meal,rest,meal,{...rest,life:2}]),undefined)
  assert.equal(check([meal,rest,meal,{...rest,ok:false}]),undefined)
  assert.equal(check([meal,rest,{...meal,time:52,seconds:1},{...rest,time:30}]),undefined)
  const actual=check([meal,rest,meal,rest])
  assert.deepEqual(actual.steps,[{action:'rest',target:'h7'},{action:'eat',item:'leaf'}])
  assert.match(actual.thought,/Measured together · energy \+17/)
  assert.equal(check([meal,rest,{...meal,energy:-30},rest]),undefined)
})

test('social learning transfers a reusable method, not the location or the author’s estimated reward',()=>{
  const own=[result('gather','leaf',-1),result('eat','leaf',25)]
  const resources=[item('leaf')]
  const invented=route({resources},own)('invent')
  assert.deepEqual(invented.steps,[{action:'gather',item:'leaf'},{action:'eat',item:'leaf'}])
  const tool={name:invented.name,steps:invented.steps,uses:1}
  const v={tools:[tool],resources,peers:[{id:2,name:'Ari'}]}
  const unfamiliar=route(v)
  assert.match(unfamiliar('use').thought,/measure the result/)
  assert.equal(unfamiliar('teach'),undefined)
  const episodes=[own[1],own[0]]
  const ownSteps=route({...v,learning:{episodes}},own)
  assert.equal(ownSteps('teach').target,'2')
  assert.equal(ownSteps('invent'),undefined)
  assert.equal(route({...v,learning:{episodes:[{...ownSteps('teach'),ok:true},...episodes]}},own)('teach'),undefined)
  const retry=(seconds,ok)=>route({...v,seconds,learning:{episodes,
    lessons:[{target:'2',name:tool.name,ok,time:10}]}},own)('teach')
  assert.equal(retry(90,false),undefined)
  assert.equal(retry(300,true),undefined)
  assert.equal(retry(300,false).target,'2')
  const law={action:'eat',item:'leaf',consequences:{penalty:{timing:'each',health:100}}}
  const prohibited=route({...v,constitution:{active:[law]}},own)
  assert.equal(prohibited('use'),undefined)
  assert.equal(prohibited('plan'),undefined)
})

test('a time-limited offer can seed a plan but not a reusable trade on stale terms',()=>{
  const view={offers:[{item:'birch',want:'fern',from:2,secondsLeft:24}],peers:[{id:2,name:'Ari'}],resources:source}
  const choices=route(view,trials)
  assert.deepEqual(choices('plan').steps,[{action:'gather',target:'r-fern'},{action:'accept',target:'2'}])
  assert.equal(choices('invent'),undefined)
  assert.equal(route({...view,offers:[{...view.offers[0],secondsLeft:1}]},trials)('plan'),undefined)
  assert.equal(route({...view,peers:[]},trials)('plan'),undefined)
})

test('survey, available sources and pack space constrain material requests including repeated inputs',()=>{
  const demand={materials:{fern:2,petal:1},plots:[[61,52]]}
  const view={observations:[demand],inventory:{petal:1},resources:source}
  assert.equal(route(view,trials)('plan'),undefined)
  const options=route({...view,resources:[...source,item('fern','farm')]},trials)
  assert.deepEqual(options('plan').steps,[{action:'gather',target:'r-fern'},{action:'gather',target:'farm'},
    {action:'build',x:61,y:52}])
  assert.equal(options('invent'),undefined)
})

test('a project can start before finding a plot and resume after an interrupted survey',()=>{
  const view={cottagePlan:{needs:{fern:2,petal:1}},inventory:{fern:2},resources:source,
    xy:[20,10],energy:92}
  const choices=route(view,trials)
  assert.deepEqual(choices('plan').steps,[{action:'gather',target:'r-petal'},{action:'observe',target:'plot'}])
  assert.equal(choices('observe').target,'plot')
  assert.equal(choices('build'),undefined)
  const ready={...view,inventory:{fern:2,petal:1}}
  const observed={kind:'survey',materials:view.cottagePlan.needs,x:20,y:10,plots:[[63,11]]}
  const site={...ready,observations:[observed]}
  assert.equal(route(site)('build').x,63)
  const rejected={...site,learning:{recent:[{action:'build',x:63,y:11,ok:false}]}}
  assert.equal(route(rejected)('build'),undefined)
  assert.equal(route(rejected)('observe').target,'plot')
  const distant={...site,xy:[800,900],resources:[]}
  assert.equal(route(distant)('build'),undefined)
  assert.equal(route(distant)('observe').target,'plot')
  assert.equal(route({...site,observations:[{...observed,plots:[]},observed]})('build'),undefined)
})

test('a remembered supply is worth revisiting, but not harvesting blind or revisiting on a loop',()=>{
  const p={...item('petal'),x:170,seen:4}
  const view={cottagePlan:{needs:{fern:2,petal:1}},inventory:{fern:2},xy:[10,0],seconds:14,
    learning:{places:[p]},energy:80}
  const choices=route(view,trials)
  assert.equal(choices('plan'),undefined)
  assert.equal(choices('move').target,p.id)
  const recent=[{action:'move',target:p.id,ok:true}]
  assert.equal(route({...view,learning:{places:[p],recent}},trials)('move'),undefined)
  assert.equal(route({...view,pack:{free:0}},trials)('move'),undefined)
})

test('anyone can help finish a site, but personal investment and current needs matter',()=>{
  const house={id:'h7',x:7,y:15,complete:false}
  const view={cottages:[house],energy:80}
  const own={...view,learning:{recent:[{action:'build',x:7,y:15,ok:true}]}}
  const invested=route(own)('work')
  assert.equal(invested.target,'h7')
  assert.ok(invested.score>route(view)('work').score)
  assert.ok(invested.score>route({...own,energy:28})('work').score)
  assert.equal(route({...own,cottages:[{...house,complete:true}]})('work'),undefined)
  assert.equal(route({...own,learning:{recent:[{action:'work',target:'h7',ok:false}]}})('work'),undefined)
  assert.equal(route({...own,threats:[{pursuingMe:true}]})('work'),undefined)
})

test('an inferred plan executes through ordinary controls, keeps the measured costs and feeds its maker',()=>{
  const w=createWorld({count:1,seed:77,discovery:true})
  const a=w.agents[0]
  Object.assign(a,{controlled:true,x:610,y:535,energy:43,health:90,inventory:{},belongings:[]})
  w.beasts=[]
  step(w,0)
  const node=w.nodes.find(n=>n.type==='apple')
  Object.assign(node,{x:a.x+2,y:a.y+2,amount:1})
  const food=[result('gather','apple',-2),result('eat','apple',22)]
  const plan=route({resources:[item('apple',node.id)]},food)('plan')
  assert.ok(decide(w,0,plan))
  step(w,6)
  assert.equal(a.lastSequence.status,'Completed')
  assert.ok(a.energy>43)
  assert.deepEqual(a.learning.recent.slice(0,2).map(r=>r.action),['eat','gather'])
})

test('the Polish interface translates estimates without changing action or item IDs',()=>{
  const entry=route({resources:[item('apple')]},[result('gather','apple',-1),result('eat','apple',23)])
  const plan=entry('plan'),tool=entry('invent')
  selectLanguage('pl',false)
  try{
    assert.match(t(plan.thought),/zbieranie \(jabłko\) → posiłek \(jabłko\).*energia \+22/)
    assert.match(t(tool.thought),/Mogę to zapisać/)
    assert.equal(plan.steps[1].item,'apple')
    const building=route({inventory:{wood:2},cottagePlan:{needs:{wood:2,stone:1}},
      resources:[item('stone')],cottages:[{id:'h7',complete:false}]},[result('gather','stone',-3)])
    assert.match(t(building('observe').thought),/2\/3 materiałów/)
    assert.match(t(building('plan').thought),/rozejrzeć się za działką/)
    assert.match(t(building('work').thought),/budowa h7/)
  }finally{selectLanguage('en',false)}
})
