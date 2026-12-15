import test from 'node:test'
import assert from 'node:assert/strict'
import {addAgent,clock,createWorld,decide,promptFor,step} from '../public/sim.js'
import {awaitModel,startDemo,startModel} from '../public/control.js'
import {setDecisionWait} from '../public/waiting.js'
import {NIGHT_HISTORY,nightOf,recordNight} from '../public/night.js'

const view=(w,id=0)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
const rest={action:'rest'}
const nightReview={constitution:'I need time to weigh this vote.',library:'I have no news for the library.'}
const report={night:1,nightReview,model:'low-cost'}
function village(count=1,discovery=true){
  const w=createWorld({count,discovery,seed:71})
  startModel(w,w.agents.map(a=>a.id))
  for(const a of w.agents)Object.assign(a,{energy:95,inventory:{},belongings:[]})
  w.beasts=[]
  return w
}

test('night opens once at 20:00 for every villager, including standby and new arrivals after midnight',()=>{
  const w=village(3)
  startModel(w,[0,1])
  w.time=219.95
  assert.equal(view(w).nightReview,undefined)
  assert.doesNotMatch(promptFor(w,0),/Nightly review/)
  step(w,.05)
  assert.equal(nightOf(clock(w)),1)
  for(const a of w.agents)assert.deepEqual(a.nights.pending,[1])
  assert.deepEqual(view(w).nightReview,{night:1})
  assert.match(promptFor(w,0),/nightReview\.constitution and nightReview\.library/)
  assert.ok(decide(w,0,rest,report))
  step(w,80)
  assert.equal(clock(w).hour,0)
  assert.equal(view(w).nightReview,undefined)
  assert.equal(view(w,2).nightReview.night,1)
  assert.deepEqual(addAgent(w).nights.pending,[1])
  const copy=JSON.parse(JSON.stringify(w))
  awaitModel(copy)
  step(copy,0)
  assert.deepEqual(copy.agents.map(a=>a.nights.pending),[[],[1],[1],[1]])
  copy.time=420
  assert.equal(nightOf(clock(copy)),0)
  assert.deepEqual(addAgent(copy).nights.pending,[])
  assert.deepEqual(view(copy,1).nightReview,{night:1,deferred:true})
  copy.time=699.95
  step(copy,.05)
  assert.deepEqual(copy.agents.map(a=>a.nights.pending),[[2],[2,1],[2,1],[2,1],[2]])
  assert.deepEqual(view(copy,0).nightReview,{night:2,previous:{night:1,...nightReview}})
  assert.equal(view(copy,1).nightReview.previous,undefined)
})

for(const discovery of [true,false]){
  test('private reviews use public information and leave actions voluntary in '+(discovery?'discovery':'reference mode'),()=>{
    const w=village(4,discovery),[a]=w.agents
    w.time=212
    assert.ok(decide(w,1,{action:'propose',target:'steal',text:'I want to protect my supplies.'}))
    assert.ok(decide(w,2,{action:'publish',text:'Who has seen the stream?'}))
    step(w,8)
    w.diary.current.test='OBSERVER ONLY'
    w.agents[2].notes.push({time:w.time,text:'PERSONAL NOTE'})
    const s=view(w)
    assert.equal(s.constitution.pending[0].reason,'I want to protect my supplies.')
    assert.equal(s.constitution.pending[0].myVote,'open')
    assert.equal(s.library.latest[0].text,'Who has seen the stream?')
    assert.doesNotMatch(promptFor(w,0),/OBSERVER ONLY|PERSONAL NOTE/)
    assert.equal(decide(w,0,rest,report),true)
    assert.equal(a.action,'Resting')
    assert.equal(w.constitution.pending[0].votes[0],undefined)
    assert.equal(w.library.posts.length,1)
    assert.deepEqual(a.nights.entries,[{night:1,at:220,action:'rest',source:'Codex',...nightReview}])
    for(const text of Object.values(nightReview)){
      for(const value of [w.events,w.library,w.diary,a.notes,a.journal,w.agents[1],promptFor(w,1)]){
        assert.ok(!JSON.stringify(value).includes(text))
      }
    }
    const ballot={action:'vote',target:'p1',want:'yes',text:'My last loss still hurts.'}
    const review={constitution:'I will vote to protect my pack.',library:'I can leave the question for later.'}
    assert.ok(decide(w,3,ballot,{...report,nightReview:review}))
    assert.equal(w.constitution.pending[0].reasons[3],ballot.text)
    assert.equal(w.agents[3].nights.entries[0].action,'vote')
    assert.equal(w.agents[3].nights.entries[0].constitution,review.constitution)
  })

  test('all ten local villagers review once a night in '+(discovery?'discovery':'reference mode'),()=>{
    const w=createWorld({count:10,seed:71,discovery})
    startDemo(w)
    w.time=219.95
    step(w,.1)
    for(const a of w.agents){
      assert.deepEqual(a.nights.pending,[])
      assert.equal(a.nights.entries.length,1)
      const entry=a.nights.entries[0]
      assert.equal(entry.source,'Local')
      assert.equal(entry.night,1)
      assert.ok(entry.at>=220 && entry.library && entry.constitution && entry.action)
    }
    step(w,85)
    for(const a of w.agents)assert.equal(a.nights.entries.length,1)
    startModel(w,[0])
    w.time=700
    assert.deepEqual(view(w).nightReview,{night:2})
  })
}

test('a late night response and daily meaning can share one turn without cancelling a plan',()=>{
  const w=village(),[a]=w.agents
  w.time=218
  const plan={action:'plan',steps:[rest,rest]}
  assert.ok(decide(w,0,plan))
  step(w,9)
  assert.equal(a.sequence.index,1)
  assert.deepEqual(a.nights.pending,[1])
  step(w,5)
  assert.equal(a.lastSequence.status,'Completed')
  setDecisionWait(a,'thinking')
  const energy=a.energy
  step(w,68)
  assert.deepEqual(a.nights.pending,[1])
  assert.equal(a.energy,energy)
  const prompt=view(w)
  assert.equal(prompt.nightReview.night,1)
  assert.equal(prompt.meaning.due.day,1)
  const lifeMeaning={text:'I had a quiet day.',experience:'1'}
  assert.ok(decide(w,0,plan,{...report,meaningDay:1,lifeMeaning}))
  assert.equal(a.nights.entries[0].action,'rest')
  assert.equal(a.nights.entries[0].at,300)
  assert.equal(a.meaning.entries[0].text,lifeMeaning.text)
  assert.equal(a.sequence.index,0)
  assert.equal(view(w).nightReview,undefined)
})

test('incomplete, stale, duplicate or unrequested assessments cannot clear the queue',()=>{
  const w=village(),[a]=w.agents
  w.time=220
  step(w,0)
  const apply=(night,review)=>recordNight(w,a,night,review,rest,'Codex')
  assert.equal(apply(undefined,nightReview),false)
  assert.equal(apply(2,nightReview),false)
  for(const bad of [null,{},'library',{library:'hello'},{...nightReview,constitution:'\u200B   '},
    {...nightReview,library:'🌱'.repeat(201)}])assert.equal(apply(1,bad),false)
  assert.deepEqual(a.nights.pending,[1])
  w.time=700
  step(w,0)
  assert.equal(apply(1,nightReview),true)
  assert.equal(apply(1,nightReview),false)
  assert.deepEqual(a.nights.pending,[2])
  assert.equal(apply(2,nightReview),true)
  assert.deepEqual(a.nights.entries.map(e=>e.night),[2,1])
  assert.deepEqual(a.nights.pending,[])
})

test('death, standby and old saves at night keep the correct review due without unbounded data',()=>{
  const w=village(2),[a,b]=w.agents
  w.time=219.95
  Object.assign(a,{health:.1,energy:0})
  step(w,.1)
  assert.equal(a.alive,false)
  assert.equal(decide(w,0,rest,report),false)
  step(w,10)
  assert.ok(a.alive && a.lives===2)
  assert.deepEqual(a.nights.pending,[1])
  assert.ok(decide(w,0,rest,report))
  delete b.nights
  awaitModel(w)
  step(w,0)
  assert.deepEqual(b.nights,{pending:[1],entries:[]})
  const rng=w.rng
  for(let n=2;n<=NIGHT_HISTORY+5;n++){
    w.time=220+(n-1)*480
    step(w,0)
    assert.ok(recordNight(w,a,n,nightReview,rest,'Codex'))
    step(w,0)
  }
  assert.equal(a.nights.entries.length,NIGHT_HISTORY)
  assert.equal(b.nights.pending.length,NIGHT_HISTORY)
  assert.equal(b.nights.pending.at(-1),6)
  assert.equal(recordNight(w,b,5,nightReview,rest,'Codex'),false)
  assert.equal(w.rng,rng)
})
