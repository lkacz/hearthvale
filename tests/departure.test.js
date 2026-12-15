import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,addAgent,removeAgent,step,decide,promptFor,observerLaw} from '../public/sim.js'
import {startDemo,startModel} from '../public/control.js'
import {roster} from '../public/roster.js'
import {assignHome,vacancies} from '../public/residence.js'
import {canVote,tally} from '../public/constitution.js'
import {put} from '../public/experience.js'
import {setDecisionWait} from '../public/waiting.js'

function village(count=3){
  const w=createWorld({count,seed:71,discovery:true})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:588+a.id*10,y:550,inventory:{},belongings:[],energy:95})
  w.beasts=[]
  return w
}
const reload=w=>JSON.parse(JSON.stringify(w))
const ids=w=>roster(w).map(a=>a.id)
const vote=(w,id,target)=>decide(w,id,{action:'vote',target,want:'yes',text:'Good for the people I live with.'})

test('departure retires a stable ID and frees homes, pack goods, private storage and offers once',()=>{
  const w=village(),[a,b,c]=w.agents
  assert.ok(assignHome(w,1,'s1').ok)
  put(b,'wood','gathered',1)
  put(b,'water','starting',0)
  put(b,'basket','crafted',0)
  assert.ok(decide(w,1,{action:'store',item:'wood',target:'c1'}))
  step(w,2)
  assert.ok(decide(w,1,{action:'offer',item:'basket',want:'stone',target:'0'}))
  assert.equal(w.stores[0].slots[0].owner,1)
  assert.equal(w.offers.length,1)
  assert.equal(removeAgent(w,1),true)
  assert.equal(removeAgent(w,1),false)
  assert.equal(removeAgent(w,-1),false)
  assert.equal(removeAgent(w,'0'),false)
  assert.deepEqual(ids(w),[0,2])
  assert.equal(vacancies(w,'s1'),3)
  assert.ok(assignHome(w,1,'s1').error)
  assert.equal(w.stores[0].slots[0].owner,null)
  assert.equal(w.offers.length,0)
  assert.equal(w.nodes.filter(n=>n.dropped && n.type==='basket').length,1)
  assert.equal(w.nodes.filter(n=>n.dropped && n.type==='water').length,0)
  assert.equal(decide(w,1,{action:'rest'}),false)
  assert.throws(()=>promptFor(w,1),/Unknown agent/)
  assert.ok(decide(w,0,{action:'withdraw',item:'wood',target:'c1'}))
  step(w,2)
  assert.equal(a.inventory.wood,1)
  assert.equal(w.agents[c.id],c)
  const later=reload(w)
  step(later,15)
  assert.deepEqual(ids(later),[0,2])
  assert.equal(later.agents[1].alive,false)
  assert.equal(later.events.filter(e=>['death','respawn','shock'].includes(e.type)).length,0)
  const next=addAgent(later)
  assert.equal(next.id,3)
  assert.deepEqual(ids(later),[0,2,3])
  assert.equal(later.agents[2].name,c.name)
})

test('voting keeps the original roll call but later votes use actual IDs and current majority',()=>{
  const w=village()
  assert.ok(decide(w,0,{action:'propose',target:'steal',text:'I want to safeguard possessions.'}))
  const p=w.constitution.pending[0]
  removeAgent(w,0)
  assert.equal(p.electorate,3)
  assert.equal(canVote(p,w.agents[0]),false)
  assert.ok(vote(w,2,p.id))
  assert.equal(w.constitution.active[0].id,p.id)
  assert.equal(w.constitution.history[0].votes[0],'yes')
  const {entry}=observerLaw(w,{mode:'vote',kind:'ban',target:'drop',text:'Keep the streets tidy.',reason:'We need clean paths.'})
  assert.deepEqual(entry.electors,[1,2])
  assert.equal(tally(entry).needed,2)
  assert.ok(canVote(entry,w.agents[2]))
  const newcomer=addAgent(w)
  assert.equal(canVote(entry,newcomer),false)
  step(w,3)
  assert.ok(vote(w,1,entry.id))
  assert.ok(vote(w,2,entry.id))
  assert.equal(entry.status,'passed')
})

test('office benefits end and no pending election can put a departed person back into office',()=>{
  for(const passed of [true,false]){
    const w=village()
    assert.ok(decide(w,0,{action:'nominate',target:'1',name:'Mayor',want:'travel',text:'She makes the longest trips.'}))
    const p=w.constitution.pending[0]
    if(passed)assert.ok(vote(w,2,p.id))
    removeAgent(w,1)
    assert.deepEqual(w.constitution.titles,[])
    assert.deepEqual(w.constitution.pending,[])
    assert.equal(w.constitution.history[0].status,passed?'passed':'expired')
    assert.equal(decide(w,1,{action:'rest'}),false)
    step(w,3)
    assert.equal(decide(w,0,{action:'nominate',target:'1',name:'Mayor',want:'travel',text:'She knows the way.'}),false)
  }
})

test('an empty village survives reload, midnight and restart without reactivating a retired identity',()=>{
  const w=village(1)
  startModel(w,[0])
  setDecisionWait(w.agents[0],'thinking')
  removeAgent(w,0)
  const saved=reload(w)
  startDemo(saved)
  step(saved,490)
  assert.deepEqual(ids(saved),[])
  assert.ok(observerLaw(saved,{mode:'vote',kind:'ban',target:'drop',text:'No litter.',reason:'Keep paths clean.'}).error)
  const person=addAgent(saved)
  step(saved,45)
  assert.deepEqual(ids(saved),[1])
  assert.ok(person.learning.trials>0)
  assert.equal(saved.agents[0].alive,false)
  assert.ok(!saved.events.some(e=>e.agentId===0 && e.type==='respawn'))
})
