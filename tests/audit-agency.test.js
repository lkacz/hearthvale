import test from 'node:test'
import assert from 'node:assert/strict'
import {ACTIONS,createWorld,decide,offersAtDecision,promptFor,sanitize,step} from '../public/sim.js'
import {startModel} from '../public/control.js'

const restore=w=>JSON.parse(JSON.stringify(w))
function village(n=3){
  const w=createWorld({count:n,seed:71})
  startModel(w,w.agents.map(a=>a.id))
  for(const a of w.agents)Object.assign(a,{x:610+a.id*35,y:535,energy:88,inventory:{},belongings:[]})
  w.beasts=[]
  step(w,0)
  return w
}
const view=(w,id=0)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
function act(w,id,command,seconds=3.2,report){
  assert.equal(decide(w,id,command,report),true,JSON.stringify([command,w.agents[id].memory[0]]))
  step(w,seconds)
}
function lookup(w,target,text,page,id=0){
  act(w,id,{action:'observe',target,text,want:page==null?undefined:String(page)},1.4)
  return view(w,id).observations[0]
}

test('discovery advertises the complete action vocabulary and isolates hidden state, including in an established world',()=>{
  const w=village(),[a,b]=w.agents
  act(w,0,{action:'remember',text:'My own recollection.'})
  const first=promptFor(w,0)
  for(const action of ACTIONS)assert.match(first.split('\nWorld data\n')[0],new RegExp('\\b'+action+'\\b'))
  b.inventory={bread:3}
  b.hypotheses=['PRIVATE_THEORY']
  b.notes=[{text:'PRIVATE_IDEA'}]
  b.tools=[{name:'PRIVATE_TOOL',steps:[{action:'rest'}]}]
  b.recipes=['porridge']
  b.health=9
  b.energy=8
  b.affinities={0:{score:-100,reason:'PRIVATE_OPINION'}}
  w.diary.entries.push({text:'SCRIBE_ONLY'})
  w.events.unshift({type:'PRIVATE_EVENT'})
  w.offers.push({from:2,to:1,item:'bread',want:'wood',until:w.time+18})
  w.nodes.push({id:'secret',type:'stone',amount:3,x:a.x+800,y:a.y})
  assert.equal(promptFor(w,0),first)
  for(const target of ['memory','library','council',String(b.id)]){
    const detail=lookup(w,target)
    assert.doesNotMatch(JSON.stringify(detail),/PRIVATE_|SCRIBE_ONLY|secret|porridge|bread/)
  }
})

test('library search reaches every post, distinguishes l1 from l10, and follows nested replies and authors',()=>{
  const w=village(),[,b]=w.agents
  for(let i=1;i<=19;i++){
    const target=i===2||i===4?'l1':i===3?'l2':undefined
    act(w,i===3?2:1,{action:'publish',target,text:'Logbook '+i+' '+'.'.repeat(80)+'END_OF_ENTRY'})
  }
  const ids=result=>result.posts.map(p=>p.id)
  const pages=[0,1,2].map(n=>lookup(w,'library','LOGBOOK',n))
  assert.deepEqual(pages.map(p=>p.nextPage),[1,2,undefined])
  assert.deepEqual(pages.flatMap(ids),w.library.posts.map(p=>p.id))
  assert.deepEqual(ids(lookup(w,'library','L1')),['l1'])
  assert.deepEqual(ids(lookup(w,'library','thread:l3')),['l4','l3','l2','l1'])
  assert.deepEqual(ids(lookup(w,'library','by:2')),['l3'])
  assert.deepEqual(ids(lookup(w,'library','by:'+b.name,2)),['l2','l1'])
  assert.equal(w.agents[0].reading,undefined)
  assert.ok(w.library.posts.every(p=>!p.readers.length))
  assert.doesNotMatch(promptFor(w,0),/END_OF_ENTRY/)
  act(w,0,{action:'read',target:'l1'})
  assert.match(view(w).library.reading.text,/END_OF_ENTRY/)
})

test('old council reasons, repeals and statements are reachable without exposing an open vote',()=>{
  const w=village()
  for(let i=1;i<=8;i++){
    const c=i%2?{action:'propose',target:'say'}:{action:'repeal',target:'p'+(i-1)}
    assert.ok(decide(w,0,{...c,text:'Experiment '+i+' with speech.'}))
    act(w,1,{action:'vote',target:'p'+i,want:'yes',text:'Witnessed consequences '+i+'.'})
  }
  assert.equal(lookup(w,'council').nextPage,1)
  assert.deepEqual(lookup(w,'council','',1).recent.map(p=>p.id),['p2','p1'])
  assert.equal(lookup(w,'council','experiment 2').recent[0].repeal,'p1')
  const record=lookup(w,'p1')
  assert.equal(record.statements[1].reason,'Witnessed consequences 1.')
  assert.equal(w.constitution.active.length,0)
  assert.equal(decide(w,0,{action:'observe',target:'memory',want:'-1'}),false)
  step(w,1)
  assert.ok(w.agents[0].ready)
})

test('memory pages keep old personal events in order and never recursively echo other lookups',()=>{
  const w=village()
  for(let i=1;i<=11;i++)act(w,0,{action:'remember',text:'Field observation '+i})
  const expected=w.agents[0].memory.map(e=>e.text)
  const pages=[0,1,2].map(n=>lookup(w,'memory',undefined,n))
  assert.deepEqual(pages.flatMap(p=>p.events),expected)
  assert.equal(pages[1].pastNotes[0].text,'Field observation 8')
  assert.deepEqual(pages[2].inspections,[])
  const last=lookup(restore(w),'memory','field observation',3)
  assert.deepEqual(last.pastNotes.map(n=>n.text),['Field observation 2','Field observation 1'])
})

test('a late response cannot accept a new price, or an offer absent from the prompt',()=>{
  const w=village(),[a,b]=w.agents
  a.inventory={water:1,stone:1}
  b.inventory={wood:1}
  const sell=want=>act(w,1,{action:'offer',item:'wood',target:'0',want},4)
  const empty=offersAtDecision(w,a)
  sell('water')
  const first=offersAtDecision(w,a)
  sell('stone')
  for(const offers of [empty,first]){
    assert.equal(decide(w,0,{action:'accept',target:'1'},{dueAtDispatch:{offers}}),false)
    assert.match(a.memory[0].text,/Offer changed/)
    step(w,1)
  }
  assert.deepEqual(a.inventory,{water:1,stone:1})
  assert.deepEqual(b.inventory,{wood:1})
  act(w,0,{action:'accept',target:'1'})
  assert.deepEqual(a.inventory,{water:1,wood:1})
  assert.deepEqual(b.inventory,{stone:1})
})

test('plans, tools and travel preserve a reviewed price through save and reload',()=>{
  for(const mode of ['plan','tool','travel']){
    let w=village(2)
    const [buyer,seller]=w.agents
    buyer.inventory={water:1,stone:1}
    seller.inventory={wood:1}
    const accept={action:'accept',target:'1'}
    const steps=[{action:'rest'},accept]
    if(mode==='tool')act(w,0,{action:'invent',name:'Later',steps})
    if(mode==='travel')seller.x=buyer.x+170
    act(w,1,{action:'offer',item:'wood',want:'water',target:'0'},4)
    assert.ok(decide(w,0,mode==='plan'?{action:'plan',steps}:mode==='tool'?{action:'use',name:'Later'}:accept))
    if(mode==='travel')assert.ok(buyer.moving)
    w=restore(w)
    act(w,1,{action:'offer',item:'wood',want:'stone',target:'0'},8)
    assert.deepEqual(w.agents[0].inventory,{water:1,stone:1})
    assert.equal(w.offers[0].want,'stone')
    assert.ok(w.agents[0].memory.some(m=>m.text.includes('Offer changed')) || w.agents[0].lastSequence?.status==='Interrupted')
  }
})

test('only the author sees and can withdraw their outstanding offer, without a refusal penalty',()=>{
  const w=village(),[a,b]=w.agents
  a.inventory={water:1}
  b.inventory={wood:1}
  act(w,0,{action:'offer',item:'water',want:'wood',target:'1'},4)
  assert.equal(view(w).outgoingOffers[0].to,1)
  assert.equal(view(w,2).outgoingOffers,undefined)
  assert.equal(view(w,2).offers.length,0)
  assert.equal(decide(w,1,{action:'decline',want:'cancel',target:'0'}),false)
  a.x+=500
  act(w,0,{action:'decline',want:'cancel',target:'1'})
  assert.equal(w.offers.length,0)
  assert.equal(view(w).outgoingOffers,undefined)
  assert.equal(w.events[0].type,'withdrawOffer')
})

test('a two-item trial requires both items and records actual consumption',()=>{
  const w=village(),[a]=w.agents
  a.inventory={wheat:2,water:1}
  assert.equal(decide(w,0,{action:'eat',item:'wheat',want:'wood'}),false)
  assert.equal(a.inventory.wheat,2)
  step(w,1)
  act(w,0,{action:'eat',item:'wheat',want:'water'})
  assert.equal(a.learning.recent[0].secondConsumed,false)
  assert.equal(a.inventory.water,1)
  a.inventory.wood=1
  act(w,0,{action:'eat',item:'wheat',want:'wood'})
  assert.equal(a.learning.recent[0].secondConsumed,true)
  assert.deepEqual(a.inventory,{water:1})
})

test('multilingual notes and public text use whole Unicode characters at their limits',()=>{
  const w=village()
  for(const [action,size] of [['publish',480],['remember',160]]){
    const text='🔎'.repeat(size-1)+'村'
    assert.equal(sanitize({action,text:text+'!'}).text,text)
    act(w,0,{action,text})
    assert.equal(action==='publish'?w.library.posts[0].text:w.agents[0].notes[0].text,text)
  }
})

test('a prediction stays paired with its own measured plan, including a failed step, without grading its truth',()=>{
  let w=village()
  w.agents[0].inventory={apple:1}
  const forecast='An apple might make me feel better.'
  const steps=[{action:'eat',item:'apple'},{action:'drop',item:'water'}]
  assert.ok(decide(w,0,{action:'plan',steps},{forecast}))
  w=restore(w)
  step(w,4)
  const review=view(w).forecastReview
  assert.equal(review.prediction,forecast)
  assert.equal(review.measured.action,'plan')
  assert.equal(review.measured.steps,2)
  assert.ok(review.measured.energy>0)
  assert.match(review.measured.stopped,/Missing item/)
  assert.ok(!('correct' in review))
  assert.doesNotMatch(promptFor(w,1),/might make me feel better/)
  act(w,0,{action:'rest'},7)
  assert.equal(view(w).forecastReview,undefined)
  assert.deepEqual(lookup(w,'memory','might make').pastForecasts[0].measured,review.measured)
})

test('witnesses see a consumed item without learning its effect, a recipe or the rest of the pack',()=>{
  const w=village(),[a,,c]=w.agents
  c.x=a.x+500
  a.inventory={porridge:1,crystal:1}
  act(w,0,{action:'eat',item:'porridge'})
  assert.deepEqual(view(w,1).witnessed,[{time:0,name:a.name,who:0,action:'eat',item:'porridge'}])
  assert.deepEqual(view(w,1).knownRecipes,[])
  assert.doesNotMatch(promptFor(w,2),/porridge/)
  assert.equal(lookup(w,'memory','porridge',0,1).sightings[0].action,'eat')
})
