import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,promptFor,step} from '../public/sim.js'
import {beginRun,sent,received} from '../public/usage.js'

// Keep the villagers in sight of one another without autonomous actions.
function village(count=2){
  const w=createWorld({count,seed:71,discovery:true})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:610+68*a.id,y:535,energy:100,inventory:{},belongings:[]})
  step(w,0)
  w.beasts=[]
  return w
}
const reload=w=>JSON.parse(JSON.stringify(w))
function view(w,id=0){
  const prompt=promptFor(w,id)
  const [instructions,data]=prompt.split('\nWorld data\n')
  assert.ok(data)
  assert.doesNotMatch(instructions,/Food energy|base drain|travel cost|water halves|regrowth|capacity \d|health\/s|shelter bonus|px\/s|planning\.ifIdle|wheat|porridge|sled|bread|when hungry|you should|prioritize|survival strategy/i)
  const state=JSON.parse(data)
  for(const k of ['seed','rng','events','agents','nodes','usage','tokens','journal','stats','diary','planning','fearOfDeath','secondsUntilDeathAtZeroEnergy']){
    assert.ok(!(k in state),'Unexpected state field '+k)
  }
  for(const k of ['decisions','calls','open','cue'])assert.ok(!(k in state.learning),'Unexpected learning field '+k)
  return state
}
function observe(w,target,text,id=0){
  assert.equal(decide(w,id,{action:'observe',target,text}),true)
  step(w,2)
  return view(w,id).observations[0]
}

test('a first decision describes capabilities, personal vitals and sightings without strategies or hidden mechanics',()=>{
  const w=village(),[a,b]=w.agents
  const first=view(w)
  assert.deepEqual(first.traits,a.traits)
  assert.equal(first.health,a.health)
  assert.equal(first.energy,a.energy)
  assert.deepEqual(first.knownRecipes,[])
  assert.deepEqual(first.tools,[])
  assert.deepEqual(first.observations,[])
  assert.equal(first.learning.trials,0)
  assert.deepEqual(first.learning.results,[])
  assert.deepEqual(first.learning.recent,[])
  assert.deepEqual(first.peers,[{id:b.id,name:b.name,x:b.x,y:b.y}])
  assert.ok(first.resources.length>0 && first.resources.length<w.nodes.length)
  for(const node of first.resources)assert.deepEqual(Object.keys(node).sort(),['id','type','x','y'])
  assert.doesNotMatch(JSON.stringify(first),/ifIdle|priorities|nutrition|shelter bonus|travel cost|porridge|bread|sled/i)
  // Observer-only changes must leave the entire prompt unchanged.
  const prompt=promptFor(w,a.id)
  const record=beginRun(w,{model:'PRIVATE_REQUEST',limit:4,tokenTarget:700})
  sent(w,record,a.id)
  received(w,record,a.id,{model:'PRIVATE_PROVIDER',usage:{totalTokens:819733}})
  assert.equal(a.usage.tokens,819733)
  a.stats.counts.gather=37
  a.journal.push({source:'Local',text:'PRIVATE_STRATEGY'})
  a.planning={goal:{source:'Local',text:'PRIVATE_GOAL'},outcomes:[{text:'PRIVATE_FORECAST'}]}
  b.inventory={bread:3}
  b.notes.push({text:'PRIVATE_NOTE'})
  b.hypotheses=['PRIVATE_HYPOTHESIS']
  b.recipes=['porridge']
  w.events.push({time:0,agentId:b.id,type:'eat',text:'PRIVATE_EVENT'})
  w.diary.current.facts='PRIVATE_DRAFT'
  w.diary.entries.push({day:0,facts:'PRIVATE_DIARY'})
  assert.equal(promptFor(w,a.id),prompt)
  const before=JSON.stringify(w)
  assert.equal(promptFor(w,a.id),prompt)
  assert.equal(JSON.stringify(w),before)
})

test('completed trials, a personal forecast and a belief reach the next decision while witnesses see only the activity',()=>{
  const w=village(),[a,b]=w.agents
  a.inventory={wheat:1,water:1}
  assert.ok(decide(w,a.id,{action:'discover',item:'wheat',want:'water'},{
    model:'PRIVATE_MODEL',reflection:'PRIVATE_JOURNAL',insight:'My tentative idea',
    goalUpdate:'set',goal:'My experiment',forecast:'My expectation'
  }))
  assert.ok(a.learning.open)
  assert.equal(view(w).learning.trials,0)
  step(w,4)
  const self=view(w),peer=view(w,b.id)
  assert.equal(self.learning.trials,1)
  const sample=self.learning.recent[0]
  assert.equal(sample.action,'discover')
  assert.equal(sample.ok,true)
  assert.deepEqual(sample.lost,{water:1,wheat:1})
  assert.deepEqual(sample.gained,{porridge:1})
  assert.equal(self.goal.text,'My experiment')
  assert.equal(self.goal.forecast,'My expectation')
  assert.deepEqual(self.ownPastBeliefs,['My tentative idea'])
  assert.deepEqual(peer.knownRecipes,[])
  assert.deepEqual(peer.witnessed,[{time:0,who:a.id,name:a.name,action:'discover'}])
  assert.doesNotMatch(JSON.stringify(peer),/My tentative idea|My experiment|My expectation|porridge|wheat/)
  assert.doesNotMatch(JSON.stringify([self,peer]),/PRIVATE_|\+54|54 energy|nutrition|shelter bonus/)
  assert.deepEqual(view(reload(w)),self)
})

test('a meal near full energy reveals just the actual gain and the circumstances of that trial',()=>{
  const w=village(1),[a]=w.agents
  Object.assign(a,{x:781,y:251,inventory:{stone:1,wheat:1,wood:1},energy:99})
  assert.ok(decide(w,0,{action:'eat',item:'wheat',want:'wood'}))
  assert.equal(a.energy,100)
  step(w,3)
  assert.ok(decide(w,0,{action:'rest'}))
  step(w,7)
  const state=view(w)
  const [rest,meal]=state.learning.recent
  assert.equal(meal.sheltered,true)
  assert.deepEqual(meal.lost,{wood:1,wheat:1})
  assert.ok(meal.carried.includes('stone'))
  assert.ok(meal.energy>0 && meal.energy<=1)
  assert.ok(state.recent.some(text=>text.includes('+1 energy')))
  assert.equal(rest.action,'rest')
  assert.ok(rest.energy<0)
  assert.doesNotMatch(JSON.stringify([state,a.journal]),/nutrition|bonus|doubles|potential|base energy|slows the drain|25%|\+10/i)
})

test('library search finds older public text without reading it or exposing private notes and reader records',()=>{
  const w=village(),[reader,author]=w.agents
  const text='Star chart '+'.'.repeat(100)+'A distant beacon.'
  for(const message of [text,'Spring','Summer','Autumn','Winter','New year']){
    assert.ok(decide(w,author.id,{action:'publish',text:message}))
    step(w,3)
  }
  const post=w.library.posts.at(-1)
  assert.equal(post.text,text)
  assert.ok(!view(w).library.latest.some(p=>p.id===post.id))
  assert.ok(decide(w,author.id,{action:'remember',text:'Star chart PRIVATE_NOTE'}))
  const found=observe(w,'library','  STAR CHART  ')
  assert.equal(found.kind,'library')
  assert.deepEqual(found.posts,[{id:post.id,author:author.id,excerpt:text.slice(0,72)}])
  assert.equal(reader.reading,undefined)
  assert.deepEqual(post.readers,[])
  assert.doesNotMatch(promptFor(w,reader.id),/PRIVATE_NOTE|distant beacon/)
  assert.doesNotMatch(promptFor(w,author.id),/"query"/)
  assert.deepEqual(view(reload(w)).observations[0],found)
  assert.deepEqual(observe(w,'library','PRIVATE_NOTE').posts,[])
  assert.deepEqual(observe(w,'library',post.id).posts,found.posts)
  assert.ok(decide(w,reader.id,{action:'read',target:post.id}))
  assert.equal(view(w).library.reading.text,text)
  assert.deepEqual(post.readers,[reader.id])
})

test('memory searches retrieve older personal events and observed evidence without refreshing remote information or nesting searches',()=>{
  const w=village(),[a,b]=w.agents
  const {id}=view(w).resources[0]
  const past=observe(w,id)
  assert.ok(past.amount>0)
  const original='Landmark '+id+' was here.'
  a.memory.push(...Array.from({length:6},()=>({time:w.time,text:'Later event.'})),{time:0,text:original})
  b.memory.push({time:0,text:'Landmark '+id+' PRIVATE_PEER'})
  w.events.push({time:0,agentId:b.id,type:'say',text:'Landmark '+id+' PRIVATE_EVENT'})
  w.diary.entries.push({day:0,facts:'Landmark '+id+' PRIVATE_DIARY'})
  a.journal.push({text:'Landmark '+id+' PRIVATE_JOURNAL'})
  assert.ok(!view(w).recent.includes(original))
  w.nodes.find(p=>p.id===id).amount=0
  const restored=reload(w)
  const result=observe(restored,'memory',id.toUpperCase())
  assert.deepEqual(result.events,[original])
  assert.deepEqual(result.inspections,[past])
  assert.ok(result.results.some(r=>r.action==='observe' && r.target===id))
  assert.ok(result.places.some(p=>p.id===id))
  assert.doesNotMatch(promptFor(restored,a.id),/PRIVATE_/)
  observe(restored,'council')
  observe(restored,'library')
  const all=observe(restored,'memory')
  assert.deepEqual(all.inspections,[past])
  assert.doesNotMatch(JSON.stringify(all),/PRIVATE_/)
})

test('council observation exposes procedures, the proposal and vote counts while each voter gets their own reason',()=>{
  const w=village(4)
  const reason='I want to keep my goods.'
  assert.ok(decide(w,0,{action:'propose',target:'steal',text:reason}))
  const ballot=w.constitution.pending[0]
  assert.ok(decide(w,1,{action:'vote',target:ballot.id,want:'no',text:'PRIVATE_VOTE'}))
  const details=observe(w,'council',undefined,2)
  assert.equal(details.kind,'council')
  for(const key of ['decision','propose','require','nominate','repeal'])assert.ok(details.procedures[key])
  const voter=view(w,1).constitution.pending[0]
  assert.equal(voter.myVote,'no')
  assert.equal(voter.myReason,'PRIVATE_VOTE')
  const another=view(w,2).constitution.pending[0]
  assert.equal(another.reason,reason)
  assert.equal(another.yes,1)
  assert.equal(another.no,1)
  assert.equal(another.myVote,'open')
  for(const id of [0,2,3])assert.doesNotMatch(promptFor(w,id),/PRIVATE_VOTE|"votes"|"electorate"/)
})

test('a private daily reflection draws only on personal evidence and excludes observer and local demo records',()=>{
  const w=village(),[a,b]=w.agents
  assert.ok(decide(w,a.id,{action:'remember',text:'Personal note'},{insight:'Personal evidence'}))
  assert.ok(decide(w,b.id,{action:'remember',text:'PRIVATE_OTHER_NOTE'},{insight:'PRIVATE_OTHER_INSIGHT'}))
  step(w,3)
  w.time=299.5
  step(w,1)
  assert.equal(w.diary.entries[0].day,1)
  w.diary.entries[0].psychology='PRIVATE_SCRIBE'
  a.meaning.entries.push({day:0,source:'Local',text:'PRIVATE_DEMO',evidence:'PRIVATE_LOCAL'})
  const state=view(w)
  assert.equal(state.meaning.due.day,1)
  assert.ok(state.meaning.due.experiences.some(p=>p.text.includes('Personal evidence')))
  assert.equal(state.meaning.previous,undefined)
  assert.deepEqual(state.notes,['Personal note'])
  assert.doesNotMatch(promptFor(w,a.id),/PRIVATE_/)
  assert.doesNotMatch(promptFor(w,b.id),/Personal evidence|Personal note|PRIVATE_SCRIBE/)
  const restored=reload(w)
  assert.ok(decide(restored,0,{action:'observe',target:'here'},{
    model:'PRIVATE_MODEL',meaningDay:1,lifeMeaning:{text:'What I learned',experience:'1'}
  }))
  assert.equal(view(restored).meaning.previous.text,'What I learned')
  assert.doesNotMatch(promptFor(restored,0),/PRIVATE_/)
  assert.doesNotMatch(promptFor(restored,1),/What I learned/)
})

test('guessed private targets fail exactly like missing objects and never disclose their content',()=>{
  const w=village()
  w.diary.entries.push({day:0,facts:'PRIVATE_SCRIBE'})
  const reject=target=>{
    assert.equal(decide(w,0,{action:'observe',target}),false)
    step(w,1)
    const state=view(w)
    assert.deepEqual(state.observations,[])
    assert.doesNotMatch(JSON.stringify(state),/PRIVATE_/)
    return state.learning.recent[0].reason
  }
  const absent=reject('unknown')
  assert.ok(absent)
  for(const target of ['diary','journal','history','usage','1.memory'])assert.equal(reject(target),absent)
})
