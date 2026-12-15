import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,promptFor,step} from '../public/sim.js'
import {openTrial,closeTrial,recallEvidence,saveNote} from '../public/learning.js'
import {modelJournal} from '../public/journal.js'

// Feed the same public commands as the bridge without spending any tokens.
function village(count=1){
  const w=createWorld({count,seed:71,discovery:true})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:610+16*a.id,y:535,energy:95,inventory:{},belongings:[]})
  step(w,0)
  w.beasts=[]
  return w
}
const view=(w,id=0)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
function act(w,id,command,seconds,report){
  assert.equal(decide(w,id,command,report),true,JSON.stringify(command))
  step(w,seconds)
}
function recall(w,id,text){
  act(w,id,{action:'observe',target:'memory',text},1.4)
  return view(w,id).observations[0]
}

test('a concurrent gift affects the inventory delta but does not rename the harvested crop',()=>{
  const w=village(2),[a,b]=w.agents
  b.inventory={apple:1}
  w.nodes.push({id:'n999',type:'wheat',x:725,y:535,amount:2,max:2,growth:0})
  assert.ok(decide(w,0,{action:'gather',target:'n999'}))
  act(w,1,{action:'give',target:'0',item:'apple'},8)
  const [record]=view(w).learning.recent
  assert.equal(record.item,'wheat')
  assert.equal(record.units,1)
  assert.equal(record.target,'n999')
  assert.deepEqual(record.gained,{apple:1,wheat:1})
  assert.equal(a.learning.results[0].item,'wheat')
})

test('long-running activities do not freeze rounded averages or retain a copy of every step',()=>{
  const w=village(),[a]=w.agents
  for(let i=0;i<1000;i++){
    openTrial(w,a,{action:'rest'})
    if(!i){a.energy++;a.health--}
    closeTrial(w,a)
    if(i===1){
      // Simulate a saved running average from before totals were retained.
      delete a.learning.results[0].totalEnergy
      delete a.learning.results[0].totalHealth
    }
  }
  const [rest]=a.learning.results
  assert.equal(rest.count,1000)
  assert.equal(rest.totalEnergy,1)
  assert.equal(rest.totalHealth,-1)
  assert.ok(Math.abs(rest.meanEnergy)<.005)
  assert.ok(Math.abs(rest.meanHealth)<.005)
  assert.equal(a.learning.recent.length,12)
  assert.equal(a.learning.examples.length,2)
  assert.equal(view(w).learning.recent.length,4)
})

test('a villager can compare earlier experiences in different conditions after immediate recall rolls over',()=>{
  const w=village(),[a]=w.agents
  Object.assign(a,{x:781,y:251,energy:25,inventory:{wheat:1,stone:1}})
  act(w,0,{action:'eat',item:'wheat'},2.6)
  Object.assign(a,{x:610,y:535,energy:25,inventory:{wheat:1}})
  act(w,0,{action:'eat',item:'wheat'},2.6)
  for(let i=0;i<16;i++)act(w,0,{action:'observe',target:'here'},1.4)
  assert.ok(a.learning.recent.every(r=>r.action==='observe'))
  const evidence=recall(w,0,'wheat')
  const meals=evidence.pastTrials.filter(t=>t.action==='eat')
  assert.equal(meals.length,2)
  assert.deepEqual(meals[0].carried,[])
  assert.deepEqual(meals[1].carried,['stone'])
  assert.equal(meals[1].sheltered,true)
  assert.ok(meals[1].energy>meals[0].energy)
  assert.doesNotMatch(JSON.stringify(evidence),/nutrition|wheat doubles|shelter bonus|potential/i)
})

test('past private notes, beliefs and forecasts survive death and reload independently of the observer journal',()=>{
  let w=village(2)
  const a=w.agents[0]
  for(let i=0;i<12;i++){
    act(w,0,{action:'remember',text:'notebook-'+i},2,
      {model:'fixture',insight:'belief-'+i,forecast:'outlook-'+i})
  }
  assert.equal(view(w).notes.length,10)
  assert.equal(view(w).ownPastBeliefs.length,3)
  a.energy=0
  a.health=.1
  step(w,11)
  assert.equal(a.lives,2)
  a.memory=[]
  a.journal=[{source:'Codex',text:'OBSERVER SECRET'}]
  a.planning.history=[{source:'Local',prediction:'LOCAL SECRET'}]
  w.diary.entries.push({day:0,facts:'SCRIBE SECRET'})
  w.events=[]
  w=JSON.parse(JSON.stringify(w))
  step(w,0)
  assert.doesNotMatch(promptFor(w,1),/notebook-|belief-|outlook-|SECRET/)
  for(const [key,text] of [['pastNotes','notebook-0'],['pastBeliefs','belief-0'],['pastForecasts','outlook-0']]){
    const [entry]=recall(w,0,text)[key]
    assert.equal(entry.life,1)
    assert.equal(entry.text,text)
    assert.ok(!recall(w,1,text)[key])
  }
  assert.doesNotMatch(JSON.stringify(recall(w,0,'secret')),/(OBSERVER|SCRIBE|LOCAL) SECRET/)
  assert.doesNotMatch(promptFor(w,1),/SECRET/)
})

test('archived notes and ideas are bounded, paged, and duplicate guesses do not crowd out distinct beliefs',()=>{
  const w=village(),[a]=w.agents
  for(let i=0;i<40;i++){
    saveNote(w,a,'note-'+i)
    modelJournal(w,a,{insight:'idea-'+i,forecast:'guess-'+i})
  }
  modelJournal(w,a,{insight:'idea-39',forecast:'guess-39'})
  assert.equal(a.notes.length,10)
  assert.equal(a.earlierNotes.length,14)
  assert.equal(a.beliefHistory.length,24)
  assert.equal(a.forecastHistory.length,12)
  const notes=[],ideas=[],guesses=[]
  for(let page=0;page<=7;page++){
    const result=recallEvidence(a,()=>true,page)
    assert.equal(!!result.moreEvidence,page<7)
    notes.push(...result.pastNotes)
    ideas.push(...result.pastBeliefs)
    guesses.push(...(result.pastForecasts||[]))
  }
  assert.equal(new Set(notes.map(e=>e.text)).size,24)
  assert.equal(new Set(ideas.map(e=>e.text)).size,24)
  assert.equal(new Set(guesses.map(e=>e.text)).size,12)
  assert.equal(notes.at(-1).text,'note-16')
  assert.deepEqual(recallEvidence(a,()=>true,8),{})
})

test('looking up successive pages does not fill them with the lookup actions themselves',()=>{
  const w=village(),[a]=w.agents
  for(let i=0;i<16;i++){
    openTrial(w,a,{action:'observe',target:'n'+i})
    closeTrial(w,a)
  }
  const seen=[]
  for(let i=0;i<4;i++){
    act(w,0,{action:'observe',target:'memory',want:String(i)},1.4)
    const result=view(w).observations[0]
    if(i<3)assert.equal(result.nextPage,i+1)
    seen.push(...result.pastTrials.map(t=>t.target))
  }
  assert.deepEqual(seen,Array.from({length:16},(_,i)=>'n'+(15-i)))
  assert.deepEqual(a.learning.results.filter(r=>r.target==='memory').map(r=>r.count),[4])
})

test('earlier daily interpretations belong to the author and exclude offline prose and model metadata',()=>{
  const w=village(2),[a]=w.agents
  a.planning={history:[
    {life:1,source:'Local',text:'My demo orchard.',prediction:'A demo orchard prediction.'},
    {life:1,source:'Codex',text:'Find an orchard.',prediction:'The orchard might be north.',status:'Interrupted'}
  ]}
  a.meaning.entries=[
    {day:3,life:1,source:'Codex',text:'My current direction.'},
    {day:2,life:1,source:'Local',text:'Old orchard in a demo.'},
    {day:1,life:1,source:'Codex',text:'A day in the orchard.',kind:'gather',evidence:'I picked apples.',model:'private provider'}
  ]
  const own=recall(w,0,'orchard')
  assert.deepEqual(own.pastMeanings,[
    {day:1,life:1,text:'A day in the orchard.',kind:'gather',evidence:'I picked apples.'}
  ])
  assert.deepEqual(own.pastGoals,[{life:1,text:'Find an orchard.',status:'Interrupted'}])
  assert.deepEqual(own.pastForecasts,[{life:1,text:'The orchard might be north.'}])
  const other=recall(w,1,'orchard')
  assert.ok(!other.pastMeanings && !other.pastGoals && !other.pastForecasts)
})

test('reading retains attributed claims while recipe learning requires a real attachment and explicit read',()=>{
  const w=village(3),[reader,writer,other]=w.agents
  writer.inventory={wheat:1,water:1}
  act(w,1,{action:'discover',item:'wheat',want:'water'},3.2)
  act(w,1,{action:'publish',item:'porridge',text:'I suspect that crystal and salt yield a potion.'},3.2)
  const post=w.library.posts[0]
  assert.ok(view(w).library.latest.some(p=>p.id===post.id))
  act(w,0,{action:'observe',target:'library',text:'crystal'},1.4)
  assert.deepEqual(reader.recipes,[])
  assert.deepEqual(post.readers,[])
  assert.ok(!recallEvidence(reader,()=>true).readPosts)
  act(w,0,{action:'read',target:post.id},2.2)
  assert.deepEqual(reader.recipes,['porridge'])
  assert.equal(reader.recipeSources.porridge.source,'library')
  assert.equal(reader.recipeSources.porridge.post,post.id)
  act(w,1,{action:'publish',text:'Another field report.'},3.2)
  act(w,0,{action:'read',target:w.library.posts[0].id},2.2)
  w.library.posts=[] // simulate expiry of the public copies
  const [claim]=recall(w,0,'crystal').readPosts
  assert.equal(claim.id,post.id)
  assert.equal(claim.author,writer.id)
  assert.equal(claim.life,reader.lives)
  assert.equal(claim.text,post.text)
  assert.ok(!('readers' in claim))
  assert.ok(!reader.hypotheses?.length)
  assert.deepEqual(other.recipes,[])
  assert.ok(!recall(w,2,'crystal').readPosts)
})

test('only actual listeners remember broadcast speech and a shared discovery when reflecting on the day',()=>{
  const w=village(3),[a,b,c]=w.agents
  c.x=1280
  a.inventory={wheat:1,water:1}
  act(w,0,{action:'say',text:'Meet under the oak.'},2.8)
  act(w,0,{action:'discover',item:'wheat',want:'water'},3.2)
  act(w,0,{action:'share',item:'porridge'},2.8)
  const {heard,learned}=b.meaning.current.experiences
  assert.equal(heard.peer,a.name)
  assert.equal(heard.count,1)
  assert.match(heard.text,/under the oak/)
  assert.equal(learned.peer,a.name)
  assert.equal(learned.count,1)
  assert.match(learned.text,/porridge/)
  assert.ok(!c.meaning.current.experiences.heard)
  assert.ok(!c.meaning.current.experiences.learned)
  assert.ok(!a.meaning.current.experiences.heard)
  assert.ok(!a.meaning.current.experiences.learned)
})
