import test from 'node:test'
import assert from 'node:assert/strict'
import {consequences,comparison,measuredReflection} from '../public/local-experience.js'
import {selectLanguage} from '../public/language.js'
import {t} from '../public/i18n.js'
import {relationships} from '../public/local-relations.js'
import {learnChoice} from '../public/learner.js'
import {createWorld,step,decide,promptFor} from '../public/sim.js'
import {openTrial,closeTrial} from '../public/learning.js'
import {startDemo} from '../public/control.js'
import {discoveryView} from '../public/discovery.js'

const state=(episodes=[],extra={})=>({id:0,seconds:50,life:2,health:90,energy:32,xy:[0,0],
  learning:{trials:episodes.length,episodes},...extra})
const picked={action:'gather',item:'sunroot',ok:true,gained:{sunroot:1},energy:-2,life:1,time:40,seconds:3}
const used={action:'eat',item:'sunroot',ok:true,lost:{sunroot:1},energy:40,life:1,time:42,seconds:2}

test('recent outcomes are conditioned on need, time of day and shelter, not just an action name',()=>{
  const past=[{...used,startEnergy:32,night:true,sheltered:true},{...used,startEnergy:92,energy:-30,night:false}]
  const estimate=extra=>consequences(state(past,extra)).evaluate(used,used.item)
  const near=estimate({inside:true,night:true})
  const outside=estimate({inside:false,night:false})
  assert.equal(near.n,2)
  assert.ok(near.direct>outside.direct)
  assert.ok(estimate({energy:92,night:false,inside:false}).direct<0)
  assert.equal(consequences(state(past)).evaluate(used,'unknown').n,0)
})

test('a series of failures tempers similar experiments without giving the answer away',()=>{
  const assess=(count,successes,openness=50)=>{
    const v=state([],{learning:{results:[{action:'discover',item:'x',want:'y',count,successes}]},traits:{openness}})
    return consequences(v).evaluate({action:'discover',want:'b'},'a')
  }
  assert.equal(assess(1,0).caution,0)
  assert.equal(assess(8,4).caution,0)
  assert.ok(assess(8,1).caution>0)
  assert.ok(assess(8,1,100).caution<assess(8,1,0).caution)
  assert.equal(assess(8,1).n,0)
})

test('later payoffs are discounted and links do not bridge missing time or death',()=>{
  // Move has no product price of its own. Isolate delayed attribution
  // from a separate estimate of the worth of a consumed ingredient.
  const walk={action:'move',target:'p1',life:1,time:40,ok:true}
  const after=t=>consequences(state([t,walk])).evaluate(walk).future
  assert.ok(after(used)>0)
  assert.equal(after({...used,life:2}),0)
  assert.equal(after({...used,time:48}),0)
  assert.ok(after({...used,health:-42})<0)
  const linked=consequences(state([used,picked]))
  assert.ok(linked.itemValue('sunroot')>0)
  assert.equal(linked.itemValue('other'),0)
  assert.ok(linked.evaluate(picked,'sunroot').future>after(used))
})

test('a witness suggests an experiment without earning a personal success or multiplying one source',()=>{
  const event={who:4,action:'gather',item:'sunroot',time:45}
  const signal=(score,witnessed)=>consequences(state([],{witnessed,opinions:[{id:4,score}]})).evaluate(picked,'sunroot')
  const watched=signal(80,[event])
  assert.equal(watched.n,0)
  assert.equal(watched.confidence,0)
  assert.ok(watched.example>signal(-60,[event]).example)
  assert.deepEqual(watched,signal(80,[event,event]))
  assert.equal(signal(80,[{...event,time:-20}]).example,0)
  assert.equal(signal(80,[{...event,item:'other'}]).example,0)
})

test('unseen possessions never become targets, and a public chest requires personal inspection',()=>{
  const peer={id:1,name:'Kai',x:10,y:15}
  Object.defineProperty(peer,'inventory',{get(){assert.fail('read a private pack')}})
  const choices=(extra={},trust=0)=>{
    const rows=[]
    relationships(state([],{peers:[peer],storage:[{id:'b1',x:10,y:0}],inventory:{slate:2},...extra}),
      (weight,c)=>rows.push({...c,weight}),{opinion:()=>trust,useful:()=>0,worth:()=>0,needed:new Set(),
        items:['slate'],alarm:0,curiosity:.6,kindness:.8,outgoing:.4,worry:.3})
    return rows
  }
  assert.ok(!choices().some(c=>c.action==='steal'||c.action==='store'))
  const seen={witnessed:[{who:1,time:45,item:'opal',action:'gather'}],observations:[{kind:'storage',id:'b1'}]}
  const options=choices(seen)
  assert.ok(options.some(c=>c.action==='steal' && c.item==='opal'))
  assert.ok(options.some(c=>c.action==='store' && c.want==='public'))
  assert.ok(!choices({witnessed:[{...seen.witnessed[0],time:10}]}).some(c=>c.action==='steal'))
  const deal={offers:[{item:'opal',want:'slate',from:1}]}
  assert.ok(choices(deal,1).some(c=>c.action==='accept'))
  assert.ok(!choices(deal,-1).some(c=>c.action==='accept'))
})

test('a legacy mood record provides only one measured sample and new totals survive a reload',()=>{
  const w=createWorld({count:1,discovery:true}),a=w.agents[0]
  startDemo(w)
  a.learning.results=[{action:'rest',count:80,successes:80,meanEnergy:4,meanHealth:0,pleasure:20,suffering:10}]
  openTrial(w,a,{action:'rest'},true)
  closeTrial(w,a)
  const r=a.learning.results[0]
  assert.equal(r.count,81)
  assert.equal(r.moodCount,2)
  assert.equal(r.meanPleasure,10)
  assert.equal(r.meanSuffering,5)
  assert.equal(r.meanEnergy,3.95)
  const copy=JSON.parse(JSON.stringify(w)),b=copy.agents[0]
  for(let i=0;i<60;i++){
    openTrial(copy,b,{action:'rest'},false)
    closeTrial(copy,b)
  }
  assert.equal(b.learning.results[0].meanPleasure,.32)
  assert.equal(b.learning.episodes.length,28)
  assert.equal(b.learning.episodes[0].night,false)
})

test('only tested impossible pairings and tastes persist after ordinary records expire',()=>{
  const w=createWorld({count:1,discovery:true}),a=w.agents[0]
  startDemo(w)
  const attempt=c=>{
    a.ready=true
    assert.equal(decide(w,0,c),false)
  }
  a.inventory={axe:1}
  attempt({action:'discover',item:'axe',want:'stone'})
  assert.equal(a.learning.findings,undefined)
  a.inventory.stone=1
  attempt({action:'discover',item:'axe',want:'stone'})
  attempt({action:'eat',item:'stone'})
  assert.deepEqual(a.learning.findings,{pair:['axe|stone'],taste:['stone']})
  const v=state([],{inventory:{stone:1,axe:1},learning:{findings:a.learning.findings}})
  const attempts=Array.from({length:120},(_,seconds)=>learnChoice({...v,seconds}))
  assert.ok(!attempts.some(c=>c.action==='discover'||c.action==='eat' && c.item==='stone'))
  assert.ok(attempts.some(c=>c.action==='eat' && c.item==='axe'))
})

test('a prior lesson is remembered per listener and per formula',()=>{
  const v=state([],{health:100,energy:90,knownRecipes:[{item:'soup',ingredients:['x','y']}],
    peers:[{id:1,name:'Kai',x:2,y:5},{id:2,name:'Lee',x:5,y:2}],learning:{findings:{listener:['1|soup']}}})
  const choices=Array.from({length:220},(_,seconds)=>learnChoice({...v,seconds})).filter(c=>c.action==='share')
  assert.ok(choices.length && choices.every(c=>c.item==='soup' && c.target==='2'))
})

test('comparisons hold draws fixed and include contenders outside the visible top three',()=>{
  const row=(action,final,memory,social)=>({command:{action},final,memory,social,future:0})
  const options=[row('eat',5,1,1),row('rest',4.9,1,1),row('work',4.8,1,1),row('read',4.7,1,0),row('move',4.6,0,1)]
  const result=comparison(options,options[0],{})
  assert.equal(result.experience.action,'move')
  assert.equal(result.social.action,'read')
  assert.deepEqual(comparison(options.slice(0,3),options[0],{}),{})
})

test('local reflections can show a measured divergence without inventing legacy mood observations',()=>{
  const choice={command:{action:'gather'},item:'berries'}
  const sample={count:5,ok:true,energy:-20,meanEnergy:-7.1,pleasure:90,meanPleasure:90}
  const line=measuredReflection(choice,sample)
  assert.match(line,/energy change for gather \(berries\) averaged -7.1 over 5 attempts.*-20/)
  assert.equal(measuredReflection(choice,{...sample,count:1}),undefined)
  assert.match(measuredReflection(choice,{...sample,moodCount:5}),/pleasure/)
  selectLanguage('pl',false)
  try{
    assert.match(t(line),/jagody.*energii -7,1, ostatnio -20/)
  }finally{selectLanguage('en',false)}
})

test('choice scores reproduce the selected action, survive JSON and stay out of remote inputs',()=>{
  const w=createWorld({count:3,seed:123,discovery:true})
  startDemo(w)
  step(w,65)
  const a=w.agents[0],view=discoveryView(w,a,false),snapshot=structuredClone(view)
  assert.ok(view.learning.episodes.length>0)
  const first={},again={}
  const choice=learnChoice(view,undefined,first)
  assert.deepEqual(view,snapshot)
  assert.deepEqual(learnChoice(JSON.parse(JSON.stringify(view)),undefined,again),choice)
  assert.deepEqual(first,again)
  assert.equal(first.ranked[0].action,choice.action)
  assert.ok(first.count>=3 && first.ranked.length===3)
  for(const [i,c] of first.ranked.entries()){
    if(i)assert.ok(c.score<=first.ranked[i-1].score)
    assert.ok(Math.abs(c.score-c.base-c.memory-c.future-c.social-c.terms-c.draw)<.04)
  }
  assert.doesNotMatch(JSON.stringify(discoveryView(w,a,true)),/"(episodes|findings|localChoice)"/)
  assert.doesNotMatch(JSON.stringify(promptFor(w,a.id)),/"(episodes|findings|localChoice)"/)
})
