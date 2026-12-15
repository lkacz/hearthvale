import test from 'node:test'
import assert from 'node:assert/strict'
import {addAgent,createWorld,decide,promptFor,step} from '../public/sim.js'
import {startDemo,startModel,awaitModel} from '../public/control.js'
import {acceptMeaning,closeMeaningDay,meaningSnapshot,personalEvent,MEANING_DAYS} from '../public/meaning.js'

const snapshot=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
const answer=(text,experience='1')=>({text,experience})
function village(count=2){
  const w=createWorld({count,seed:71})
  startModel(w,w.agents.map(a=>a.id))
  for(const a of w.agents)Object.assign(a,{x:780+22*a.id,y:251,inventory:{},belongings:[],energy:95})
  w.beasts=[]
  return w
}

test('midnight separates the day’s actual events from the first actions of tomorrow',()=>{
  const w=village(),[a,b]=w.agents
  a.inventory.apple=1
  assert.ok(decide(w,0,{action:'give',target:'1',item:'apple'}))
  step(w,299.95)
  assert.equal(meaningSnapshot(a),undefined)
  assert.deepEqual(b.meaning.pending,[])
  const saved=JSON.parse(JSON.stringify(w))
  for(const copy of [w,saved])step(copy,.05)
  assert.deepEqual(saved,w)
  assert.equal(a.meaning.pending[0].day,1)
  assert.equal(a.meaning.pending[0].time,300)
  assert.deepEqual(a.meaning.entries,[])
  const me=snapshot(w,0).meaning.due
  assert.equal(me.experiences.length,1)
  assert.equal(me.experiences[0].kind,'gift')
  assert.equal(me.experiences[0].peer,'Pip')
  assert.equal(snapshot(w,1).meaning.due.experiences[0].kind,'received')
  assert.ok(decide(w,1,{action:'eat',item:'apple'}))
  assert.equal(b.meaning.current.experiences.eat.count,1)
  assert.equal(b.meaning.pending[0].experiences.length,1)
  closeMeaningDay(w,1)
  assert.equal(b.meaning.pending.length,1)
  assert.ok(b.meaning.current.experiences.eat)
})

test('the first authorized model turn can sign one finished day without changing its action or exposing the private statement',()=>{
  const w=village(3),[a,b]=w.agents
  w.time=295
  assert.ok(decide(w,0,{action:'say',text:'Anyone awake?',target:'1'}))
  step(w,5)
  w.diary.current.test='PRIVATE SCRIBE'
  w.diary.entries[0].facts='SECRET OBSERVER NOTE'
  const other=snapshot(w,2).meaning.due
  assert.deepEqual(other.experiences.map(e=>e.kind),['quiet'])
  assert.equal(snapshot(w,1).meaning.due.experiences[0].kind,'heard')
  assert.ok(promptFor(w,0).includes('lifeMeaning'))
  assert.doesNotMatch(promptFor(w,0),/PRIVATE SCRIBE|SECRET OBSERVER NOTE/)
  const text='Speaking in the dark left me unsure what I want beyond being heard.'
  assert.ok(decide(w,0,{action:'publish',text:'The sky is clear.'},
    {model:'example',meaningDay:1,lifeMeaning:answer(text),goalUpdate:'set',goal:'Wait for the sunrise'}))
  assert.equal(w.library.posts[0].text,'The sky is clear.')
  assert.equal(a.planning.goal.text,'Wait for the sunrise')
  assert.equal(a.meaning.entries[0].evidence,'Rowan to Pip “Anyone awake?”')
  assert.equal(a.meaning.entries[0].source,'Codex')
  assert.equal(a.meaning.entries[0].model,'example')
  assert.equal(a.meaning.entries[0].time,300)
  assert.equal(a.meaning.pending.length,0)
  assert.equal(snapshot(w,0).meaning.previous.text,text)
  assert.equal(snapshot(w,0).meaning.due,undefined)
  assert.doesNotMatch(promptFor(w,0),/complete lifeMeaning/)
  assert.equal(acceptMeaning(a,1,answer('A duplicate.'),'example'),false)
  for(const view of [promptFor(w,1),promptFor(w,2),w.events,b.memory,w.library,w.diary,a.notes,a.journal]){
    assert.equal(JSON.stringify(view).includes(text),false)
  }
})

test('a late ordinary response, an invalid reference and a stale day cannot write a new page',()=>{
  const w=village(1),[a]=w.agents
  w.time=299.95
  assert.equal(snapshot(w,0).meaning,undefined)
  step(w,.05)
  assert.ok(decide(w,0,{action:'rest'},{model:'a',lifeMeaning:answer('Future event')}))
  assert.deepEqual(a.meaning.entries,[])
  assert.equal(acceptMeaning(a,2,answer('Incorrect day.'),'a'),false)
  for(const invalid of [null,answer(''),answer('  '),answer('Missing event','2'),answer('Bad index','0'),answer('Bad type',1)]){
    assert.equal(acceptMeaning(a,1,invalid,'a'),false)
  }
  assert.equal(a.meaning.pending.length,1)
  assert.equal(acceptMeaning(a,1,answer('I have no answer yet.'),'a'),true)
  assert.equal(a.meaning.entries[0].text,'I have no answer yet.')
})

test('an unfinished page survives death, standby, reload and rebirth while the two days remain distinct',()=>{
  const w=village(1),[a]=w.agents
  w.time=299
  Object.assign(a,{health:1,energy:0})
  step(w,1)
  assert.equal(a.alive,false)
  const day=a.meaning.pending[0]
  assert.equal(day.life,1)
  assert.ok(day.experiences.some(e=>e.kind==='death'))
  awaitModel(w)
  const copy=JSON.parse(JSON.stringify(w))
  startModel(copy,[])
  step(copy,11)
  const back=copy.agents[0]
  assert.equal(back.lives,2)
  // Isolate this return. Without food, a full day on standby would bring
  // further deaths before the next midnight.
  Object.assign(back,{x:780,y:251,energy:100})
  step(copy,469)
  assert.equal(back.lives,2)
  assert.equal(back.standby,true)
  assert.deepEqual(back.meaning.pending.map(d=>d.day),[1,2])
  assert.equal(back.meaning.pending[1].startLife,1)
  assert.ok(back.meaning.pending[1].experiences.some(e=>e.kind==='respawn'))
  assert.deepEqual(back.meaning.entries,[])
  startModel(copy,[0])
  const prior=snapshot(copy,0).meaning.due
  const cause=prior.experiences.find(e=>e.kind==='death')
  assert.ok(decide(copy,0,{action:'rest'},{model:'example',meaningDay:1,lifeMeaning:answer('My first life mattered.',cause.id)}))
  assert.equal(back.meaning.entries[0].life,1)
  step(copy,6)
  const next=snapshot(copy,0).meaning
  assert.equal(next.previous.text,'My first life mattered.')
  assert.equal(next.due.day,2)
  assert.ok(decide(copy,0,{action:'rest'},{model:'example',meaningDay:2,lifeMeaning:answer('I remember what I lost.')}))
  assert.deepEqual(back.meaning.entries.map(e=>[e.day,e.life]),[[2,2],[1,1]])
})

test('rolling memory and journal loss cannot erase a day’s important personal experiences',()=>{
  const w=village(2),[a,b]=w.agents
  personalEvent(w,a,'shock','Rowan saw Pip collapse.',b)
  for(let i=0;i<275;i++)personalEvent(w,a,'gather','Rowan gathered wheat.')
  for(const kind of ['give','eat','build','read','work','house','discover','vote','explore','craft','say'])
    personalEvent(w,a,kind,'Test '+kind)
  a.memory=[];a.journal=[];w.events=[]
  w.time=299.9
  step(w,.1)
  const due=snapshot(w,0).meaning.due
  assert.ok(due.experiences.length<=8)
  assert.ok(due.experiences.some(e=>e.kind==='shock'))
  assert.ok(!JSON.stringify(snapshot(w,1).meaning).includes('Rowan saw Pip collapse'))
  assert.ok(due.experiences.every((e,i)=>e.id===String(i+1)))
})

test('each demo villager writes once nightly even after joining late, and model turns never inherit local prose',()=>{
  const w=createWorld({count:3,seed:71})
  startDemo(w)
  step(w,300)
  assert.ok(w.agents.every(a=>a.meaning.entries.length===1 && a.meaning.entries[0].day===1))
  const newcomer=addAgent(w)
  assert.deepEqual(newcomer.meaning.entries,[])
  step(w,480)
  assert.deepEqual(newcomer.meaning.entries.map(e=>e.day),[2])
  assert.deepEqual(w.agents[0].meaning.entries.map(e=>e.day),[2,1])
  for(const a of w.agents)for(const e of a.meaning.entries){
    assert.ok(e.evidence && e.text)
    assert.equal(e.source,'Local')
    assert.ok(Array.from(e.text).length<=240)
  }
  const exact=structuredClone(newcomer.meaning.entries)
  startModel(w,[newcomer.id])
  assert.equal(snapshot(w,newcomer.id).meaning,undefined)
  assert.deepEqual(newcomer.meaning.entries,exact)
})

test('a long wait stays bounded, leaves the world RNG intact and never signs another person’s page',()=>{
  const w=village(2),[a,b]=w.agents
  const rng=w.rng
  for(let day=1;day<=MEANING_DAYS+6;day++){
    w.time=300+(day-1)*480
    closeMeaningDay(w,day)
    assert.ok(acceptMeaning(a,day,answer('Personal statement for day '+day),'example'))
  }
  assert.equal(w.rng,rng)
  assert.equal(a.meaning.entries.length,MEANING_DAYS)
  assert.equal(b.meaning.pending.length,MEANING_DAYS)
  assert.equal(a.meaning.entries.at(-1).day,7)
  assert.equal(b.meaning.pending[0].day,7)
  assert.equal(b.meaning.entries.length,0)
  assert.equal(b.meaning.current.day,MEANING_DAYS+7)
})

test('legacy saves recover direct events for the open day only',()=>{
  const w=village(2),[a,b]=w.agents
  w.time=301
  w.events=[
    {time:301,type:'gift',text:'Pip gave water to Rowan.',agentId:1,otherId:0},
    {time:300,type:'shock',text:'Pip saw Rowan dying.',agentId:1,otherId:0},
    {time:299,type:'say',text:'Another day.',agentId:0,otherId:1},
  ]
  delete a.meaning
  delete b.meaning
  step(w,0)
  assert.deepEqual(Object.keys(a.meaning.current.experiences),['received'])
  assert.deepEqual(Object.keys(b.meaning.current.experiences),['shock','gift'])
  assert.equal(a.meaning.current.day,2)
  assert.equal(a.meaning.entries.length,0)
})
