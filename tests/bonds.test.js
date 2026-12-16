import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,step,decide,observerLaw,promptFor,removeAgent} from '../public/sim.js'
import {opinion,noteAffinity,noteMeeting,noteRefusal,meetingEffect,acceptance} from '../public/affinity.js'
import {bondView,groupSaving} from '../public/bonds.js'
import {project} from '../public/foresight.js'
import {setParameters} from '../public/parameters.js'
import {setDecisionWait} from '../public/waiting.js'
import {discoveryView} from '../public/discovery.js'
import {learnChoice} from '../public/learner.js'
import {selectLanguage} from '../public/language.js'
import {t} from '../public/i18n.js'
import {BRIDGE_FORMAT,bridgePrompt,bridgeAction} from '../public/bridge-format.js'
import {validVillageTurn} from '../public/link-shape.js'

function group(count=3,parameters,discovery=true){
  const w=createWorld({count,seed:71,discovery,parameters})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:[444,508,476,374][a.id],y:[386,386,442,386][a.id],
    health:80,energy:80,inventory:{},belongings:[]})
  step(w,0)
  w.beasts=[]
  return w
}
const copy=w=>JSON.parse(JSON.stringify(w))
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y)
const data=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
const trade=(w,a,b)=>noteAffinity(w,a,'trade',b)

test('count encounters, not ticks, waiting time, frame rate or merely seeing a distant villager',()=>{
  const w=group(2),[a,b]=w.agents
  assert.deepEqual(opinion(w,a,b),{score:0,reasons:[]})
  step(w,4)
  assert.equal(meetingEffect(w,a,b).count,1)
  assert.deepEqual(meetingEffect(w,b,a),meetingEffect(w,a,b))
  setDecisionWait(b,'thinking')
  step(w,2)
  assert.deepEqual(bondView(w,a).nearby,[])
  setDecisionWait(b,null)
  step(w,1)
  assert.equal(meetingEffect(w,b,a).count,1)
  b.x=536
  step(w,1)
  b.x=508
  step(w,1)
  assert.equal(meetingEffect(w,a,b).count,2)
  const restored=copy(w)
  step(restored,2)
  assert.equal(meetingEffect(restored,...restored.agents).count,2)
  assert.deepEqual(bondView(w,a).friends,[])
})

test('similarity is measured at the meeting, familiarity saturates and neither alone makes friendship',()=>{
  const w=group(3,{friendship:5}),[a,b,c]=w.agents
  for(const k in a.traits){a.traits[k]=b.traits[k]=100;c.traits[k]=0}
  step(w,1)
  const first=meetingEffect(w,a,b)
  near(first.familiarity,3.24)
  near(first.bonus,3)
  near(meetingEffect(w,a,c).bonus,0)
  assert.ok(opinion(w,a,b).score>opinion(w,a,c).score)
  b.traits={...c.traits}
  assert.deepEqual(meetingEffect(w,a,b),first)
  noteMeeting(b,a)
  const second=meetingEffect(w,a,b)
  assert.equal(second.similarity,50)
  near(second.bonus,first.bonus)
  assert.ok(second.familiarity<first.familiarity*2)
  for(let i=0;i<100;i++)noteMeeting(a,b)
  step(w,1)
  assert.ok(meetingEffect(w,b,a).familiarity<=18)
  assert.deepEqual(bondView(w,a).friends,[])
  setParameters(w,{meetingGain:0,similarityGain:0})
  assert.equal(opinion(w,a,b).score,0)
})

test('only an explicit refusal lowers the proposer’s opinion, reciprocal trade and gifts have distinct effects',()=>{
  const w=group(2),[a,b]=w.agents
  a.inventory.apple=1
  b.inventory.wood=1
  const offer={action:'offer',item:'apple',want:'wood',target:'1'}
  assert.ok(decide(w,0,offer))
  assert.ok(decide(w,1,{action:'decline',target:'0'}))
  assert.ok(opinion(w,a,b).score<0)
  assert.equal(opinion(w,b,a).score,0)
  const before=acceptance(w,a,b)
  trade(w,a,b)
  assert.ok(acceptance(w,a,b)>before)
  noteAffinity(w,a,'gift',b)
  assert.ok(opinion(w,b,a).score>opinion(w,a,b).score)
  const view=opinion(w,a,b,true)
  assert.equal(Math.round(view.contributions.reduce((n,x)=>n+x,0)),view.score)
  assert.ok(view.contributions.some(x=>x<0))
  assert.equal(opinion(w,a,b).contributions,undefined)
  setParameters(w,{exchangeGain:0,refusalLoss:0})
  assert.equal(opinion(w,a,b).score,0)
  const expired=group(2),[s,r]=expired.agents
  s.inventory.apple=r.inventory.wood=1
  assert.ok(decide(expired,0,offer))
  expired.offers[0].until=.1
  step(expired,.2)
  assert.equal(opinion(expired,s,r).score,0)
})

test('a refusal is felt even at maximum liking, and only the harmed party discounts goodwill',()=>{
  const w=group(2,{exchangeGain:300}),[a,b]=w.agents
  for(let i=0;i<8;i++){
    noteAffinity(w,a,'gift',b)
    noteAffinity(w,b,'gift',a)
  }
  assert.equal(opinion(w,a,b).score,100)
  noteRefusal(w,a,b)
  assert.ok(opinion(w,a,b).score<100)
  noteAffinity(w,b,'assault',a)
  const injured=opinion(w,a,b).score
  assert.ok(injured<0)
  assert.equal(opinion(w,b,a).score,100)
  setParameters(w,{exchangeGain:300,grievance:0})
  assert.equal(opinion(w,a,b).score,injured+50)
  setParameters(w,{exchangeGain:300})
  step(w,1)
  noteAffinity(w,a,'gift',b)
  assert.equal(opinion(w,a,b).score,injured)
  noteAffinity(w,b,'gift',a)
  assert.equal(opinion(w,a,b).score,injured+50)
})

test('best friends are reciprocal first choices, circles require every edge and benefits never stack',()=>{
  const w=group(3,{friendship:15,drain:0}),[a,b,c]=w.agents
  trade(w,a,b)
  trade(w,b,c)
  noteAffinity(w,a,'gift',b)
  step(w,1)
  assert.equal(bondView(w,b).best,a.id)
  assert.equal(bondView(w,a).best,b.id)
  assert.equal(bondView(w,c).best,null)
  assert.deepEqual(bondView(w,b).circle,[])
  trade(w,c,a)
  step(w,1)
  for(const p of w.agents){
    const s=bondView(w,p)
    assert.equal(s.friends.length,2)
    assert.deepEqual(s.circle.slice().sort(),s.friends.slice().sort())
    near(s.energy,.45)
    assert.equal(s.pleasure,12)
  }
  const energy=a.energy
  step(w,1)
  near(a.energy,energy+.45)
  assert.ok(removeAgent(w,c.id))
  step(w,1)
  assert.deepEqual(bondView(w,a).circle,[])
  assert.deepEqual(bondView(w,a).friends,[1])
  b.energy=0
  assert.equal(bondView(w,b).energy,0)
  assert.equal(bondView(w,a).pleasure,0)
})

test('even a warm relationship loses shared benefits immediately after harm until a later repair',()=>{
  const w=group(2,{friendship:5,exchangeGain:300}),[a,b]=w.agents
  for(let i=0;i<8;i++){
    noteAffinity(w,a,'gift',b)
    noteAffinity(w,b,'gift',a)
    trade(w,a,b)
  }
  step(w,1)
  assert.equal(bondView(w,a).best,b.id)
  noteAffinity(w,a,'theft',b)
  assert.equal(bondView(w,b).energy,0)
  assert.equal(bondView(w,a).best,null)
  step(w,1)
  assert.deepEqual(bondView(w,b).friends,[])
  trade(w,b,a)
  step(w,1)
  assert.equal(bondView(w,b).best,a.id)
  assert.ok(decide(w,0,{action:'assault',target:'1'}))
  assert.equal(bondView(w,a).energy,0)
  assert.deepEqual(bondView(w,b).friends,[])
})

test('solitude affects the live energy balance and forecast after the delay and stops on contact',()=>{
  const w=group(2,{drain:0,lonelinessDelay:5,solitudeCost:.4}),[a,b]=w.agents
  a.traits.extraversion=100
  b.traits.extraversion=0
  b.x=540
  step(w,4)
  near(a.energy,80)
  assert.equal(bondView(w,a).lonely,false)
  const estimate=project(w,a,3)
  step(w,3)
  near(a.energy,estimate.energy)
  near(bondView(w,a).energy,-.6)
  near(bondView(w,b).energy,-.2)
  assert.ok(a.energy<b.energy)
  b.x=508
  step(w,1)
  assert.equal(bondView(w,a).alone,0)
  assert.equal(bondView(w,a).energy,0)
  assert.equal(bondView(w,b).lonely,false)
})

test('both travelers get the same savings at the edge of contact independent of processing order',()=>{
  const w=group(2,{drain:0,groupSaving:50,speed:40,travel:10}),[a,b]=w.agents
  a.x=512
  b.x=444
  step(w,1)
  assert.ok(decide(w,0,{action:'move',x:552,y:386}))
  assert.ok(decide(w,1,{action:'move',x:484,y:386}))
  assert.equal(groupSaving(w,a),50)
  const other=copy(w)
  other.agents[1].path=[{x:400,y:386}]
  assert.equal(groupSaving(other,other.agents[0]),0)
  step(w,.5)
  near(a.energy,b.energy)
  near(a.energy,79)
  near(a.x-b.x,68)
})

test('working on the same house discounts real labor, an idle neighbor does not',()=>{
  const w=group(2,{drain:0,groupSaving:25,work:2},false),[a,b]=w.agents
  b.x=634
  a.inventory={wood:2,stone:1}
  assert.ok(decide(w,0,{action:'build',x:444,y:386}))
  step(w,6)
  b.x=506
  step(w,1)
  assert.ok(decide(w,0,{action:'work',target:'h1'}))
  assert.equal(groupSaving(w,a),0)
  assert.ok(decide(w,1,{action:'work',target:'h1'}))
  assert.equal(groupSaving(w,a),25)
  const start=[a.energy,b.energy]
  step(w,1)
  near(start[0]-a.energy,1.5)
  near(start[1]-b.energy,1.5)
  assert.equal(w.houses[0].progress,8)
})

test('a witness has first-hand evidence, never the victim’s opinion or the observer’s coefficients',()=>{
  const w=group(3,{friendship:15}),[a,b,c]=w.agents
  trade(w,b,c)
  step(w,1)
  assert.ok(decide(w,a.id,{action:'assault',target:String(b.id)}))
  const p=data(w,c.id)
  assert.equal(p.company.bestFriend,b.id)
  assert.deepEqual(p.company.withFriends,[b.id])
  assert.equal(p.conflict.recent[0].role,'witness')
  assert.equal(p.conflict.recent[0].damage,undefined)
  assert.ok(p.opinions.find(x=>x.id===a.id).score<0)
  assert.doesNotMatch(JSON.stringify(p),/contributions|similarityGain|friendship|meetingGain|assaulted|attacked me|exchanges|conflictWeight/)
  assert.equal(data(w,b.id).conflict.recent[0].damage,8)
})

test('a locally chosen conflict competes with other actions, and the same law binds any controller',()=>{
  const w=group(2,{bias_assault:10,aggression:300}),[a,b]=w.agents
  for(let i=0;i<4;i++)noteRefusal(w,a,b)
  noteAffinity(w,b,'theft',a)
  const command=learnChoice(discoveryView(w,a,false),[])
  assert.equal(command.action,'assault')
  assert.equal(command.target,'1')
  const {entry,error}=observerLaw(w,{mode:'divine',kind:'ban',text:'Keep the peace.',target:'assault'})
  assert.ok(entry,error)
  assert.ok(decide(w,0,command))
  assert.equal(a.health,70)
  assert.equal(b.health,72)
  assert.equal(w.social.total.counts.assault,1)
  assert.equal(w.social.people[0].assaults,1)
  assert.equal(w.social.people[1].attacked,1)
  setParameters(w,{aggression:0,bias_assault:10})
  assert.equal(data(w,1).conflictsDisabled,true)
  assert.notEqual(learnChoice(discoveryView(w,b,false),[]).action,'assault')
})

test('conflict, meeting, welfare and diary text is localized without changing stored evidence',()=>{
  const lines=[
    'We have met in person.','We seem alike.','Finn 2 attacked me.','I saw Finn 2 attack someone.',
    'Finn 2 attacked Pip (−8 HP).','attacked Pip (−0.5 HP).','I saw Finn 2 attack Pip.',
    'Do not attack villagers','I have been attacked. I want to feel safe here.',
    'I rested at camp for 8 seconds. I gained 1.04 energy.',
    'Attacks on residents · 3. Friendships at midnight · 4.',
    'I want to understand what I gain or lose when anger shapes my choices.'
  ]
  selectLanguage('pl',false)
  for(const s of lines)assert.notEqual(t(s),s,s)
  assert.equal(t('Do not attack villagers'),'Nie atakuj mieszkańców')
  assert.match(t(lines[5]),/0,5 PZ/)
  assert.doesNotMatch(t(lines[10]),/Attacks|Friendships/)
  selectLanguage('en',false)
  for(const s of lines)assert.equal(t(s),s)
})

test('a running version 4 bridge accepts only its exact compatibility message and keeps plans distinct',()=>{
  for(const discovery of [true,false]){
    const w=group(3,{friendship:36},discovery)
    step(w,1)
    const current=promptFor(w,0)
    const old=bridgePrompt(current,4)
    assert.ok(validVillageTurn({prompt:current},BRIDGE_FORMAT))
    assert.ok(validVillageTurn({prompt:old},4))
    assert.ok(!validVillageTurn({prompt:old},BRIDGE_FORMAT))
    assert.ok(!validVillageTurn({prompt:old.replace('resident:ID','other:ID')},4))
    assert.equal(old.split('\nWorld data\n')[1],current.split('\nWorld data\n')[1])
    const cmd={action:'fight',target:'resident:1'}
    const wildlife={action:'fight',target:'wolf'}
    const plan={action:'plan',steps:[cmd,wildlife]}
    assert.deepEqual(bridgeAction(plan,4).steps,[{action:'assault',target:'1'},wildlife])
    assert.deepEqual(bridgeAction(plan,BRIDGE_FORMAT),plan)
    const hp=w.agents[1].health
    assert.ok(decide(w,0,bridgeAction(cmd,4)))
    assert.equal(w.agents[1].health,hp-8)
  }
})
