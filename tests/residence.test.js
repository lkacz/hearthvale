import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor,sanitize,sheltered} from '../public/sim.js'
import {shelters,roomFor,occupants} from '../public/map.js'
import {inspect} from '../public/perception.js'
import {assignHome,observerHome,homeOf,residents,vacancies} from '../public/residence.js'
import {learnChoice} from '../public/learner.js'

const first=shelters[0]
const built={id:'h1',x:444,y:386,builder:0,contributors:{0:18},progress:18,complete:true}
const settle={action:'rest',target:'s1',want:'home'}
const leave={action:'rest',want:'leave'}
const load=w=>JSON.parse(JSON.stringify(w))
const view=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
function village(discovery=true){
  const w=createWorld({count:5,seed:71,discovery})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:675+a.id*56,y:540,energy:85,health:90})
  w.houses=[structuredClone(built),{...built,id:'h2',x:493,y:738,progress:6,complete:false}]
  step(w,0)
  w.beasts=[]
  return w
}

test('homes are limited to three residents, with one address each and no state shared across villages',()=>{
  const w=village(),other=village()
  assert.equal(vacancies(w,'s1'),3)
  for(const id of [0,1,2])assert.ok(assignHome(w,id,'s1').ok)
  assert.ok(assignHome(w,3,'h1').ok)
  assert.equal(vacancies(w,'s1'),0)
  assert.equal(vacancies(w,'h1'),2)
  assert.equal(vacancies(other,'s1'),3)
  assert.equal(vacancies(w,'h2'),0)
  const before=structuredClone(w)
  for(const id of ['h2','s1','h1','s2','c1','n1','',undefined,'__proto__']){
    assert.ok(assignHome(w,3,id).error)
  }
  for(const who of [-1,0.5,'1',9,null])assert.ok(assignHome(w,who,'h1').error)
  assert.deepEqual(w,before)
  assert.ok(assignHome(w,1,'h1').ok)
  assert.deepEqual(residents(w,'s1').map(p=>p.id),[0,2])
  assert.deepEqual(residents(w,'h1').map(p=>p.id),[1,3])
  assert.ok(assignHome(w,3,'s1').ok)
  assert.equal(vacancies(w,'h1'),2)
  assert.ok(assignHome(w,3,null).ok)
  assert.equal(homeOf(w,w.agents[3]),undefined)
  const reloaded=load(w)
  step(reloaded,0)
  assert.equal(homeOf(reloaded,reloaded.agents[1]).id,'h1')
  assert.equal(vacancies(reloaded,'s1'),1)
})

test('temporary shelter and lasting residence each respect their own limit',()=>{
  const w=village()
  for(const id of [0,1,2])assert.ok(observerHome(w,id,'s1').ok)
  assert.deepEqual(occupants(w,first),[])
  const visitor=w.agents[3]
  Object.assign(visitor,first)
  assert.ok(sheltered(w,visitor))
  assert.equal(visitor.homeId,undefined)
  assert.equal(decide(w,visitor.id,settle),false)
  assert.match(visitor.memory[0].text,/resident places/)
  assert.equal(vacancies(w,'s1'),0)
  for(const id of [1,4])Object.assign(w.agents[id],first)
  assert.equal(roomFor(w,first,w.agents[0]),false)
  assert.equal(occupants(w,first).length,3)
  assert.ok(observerHome(w,0,null).ok)
  assert.equal(occupants(w,first).length,3)
  assert.equal(vacancies(w,'s1'),1)
})

test('observer edits are local, roll back on failed saves, and survive death and rebirth',()=>{
  const w=village(),[a,b]=w.agents
  const before=structuredClone(w)
  assert.ok(observerHome(w,a.id,'h1',()=>false).error)
  assert.deepEqual(w,before)
  assert.ok(observerHome(w,a.id,'s1').ok)
  assert.equal(a.learning.decisions,0)
  assert.equal(w.events[0].agentId,null)
  assert.equal(w.events[0].type,'home')
  assert.match(a.memory[0].text,/First cottage/)
  assert.deepEqual(b,before.agents[1])
  Object.assign(a,{energy:0,health:.1})
  step(w,.2)
  assert.equal(a.alive,false)
  assert.equal(vacancies(w,'s1'),2)
  const saved=load(w)
  step(saved,10)
  assert.equal(saved.agents[0].lives,2)
  assert.deepEqual(view(saved,0).home,{id:'s1',...first})
})

for(const discovery of [true,false]){
  const mode=discovery?'discovery':'reference'
  test(mode+' checks vacancies on arrival, keeps the losing applicant’s old home and supports release',()=>{
    const w=village(discovery),[a,b]=w.agents
    Object.assign(a,{x:675,y:275})
    Object.assign(b,{x:899,y:275})
    for(const id of [2,3])assert.ok(assignHome(w,id,'s1').ok)
    assert.ok(assignHome(w,1,'h1').ok)
    for(const p of [a,b])assert.ok(decide(w,p.id,settle))
    assert.ok(a.moving && b.moving)
    assert.equal(vacancies(w,'s1'),1)
    const saved=load(w)
    step(saved,4)
    assert.equal(saved.agents[0].homeId,'s1')
    assert.equal(saved.agents[1].homeId,'h1')
    assert.match(saved.agents[1].memory[0].text,/resident places/)
    assert.equal(vacancies(saved,'s1'),0)
    step(saved,6)
    assert.ok(decide(saved,0,leave))
    assert.equal(saved.agents[0].homeId,undefined)
    assert.ok(sheltered(saved,saved.agents[0]))
    assert.ok(decide(saved,1,settle))
    step(saved,3)
    assert.equal(saved.agents[1].homeId,'s1')
    assert.equal(vacancies(saved,'h1'),3)
    const snap=view(saved,1)
    assert.deepEqual(snap.home,{id:'s1',...first})
    if(!discovery)assert.deepEqual(snap.housing.residentSlotsFree,{s1:0,h1:3})
  })
}

test('discovery sees personal addresses and can return home without sensing remote occupants or vacancies',()=>{
  const w=village(),[a,b]=w.agents
  Object.assign(a,{x:675,y:275})
  assert.equal(inspect(w,a,'s1').residentSlotsFree,3)
  assert.ok(observerHome(w,b.id,'s1').ok)
  assert.equal(inspect(w,a,'s1').residentSlotsFree,2)
  assert.ok(!('home' in view(w,0)))
  Object.assign(a,{x:688,y:540})
  assert.ok(observerHome(w,a.id,'s1').ok)
  const snap=view(w,0)
  assert.deepEqual(snap.home,{id:'s1',...first})
  assert.ok(!snap.cottages.some(c=>c.id==='s1'))
  assert.ok(inspect(w,a,'s1').error)
  const prior=promptFor(w,0)
  assert.ok(observerHome(w,b.id,null).ok)
  assert.equal(promptFor(w,0),prior)
  assert.ok(decide(w,a.id,{action:'rest',target:'s1'}))
  step(w,15)
  assert.ok(sheltered(w,a))
  assert.equal(a.homeVersion,1)
})

test('a late model answer or an old journey cannot replace a more recent observer assignment',()=>{
  const w=village(),[a]=w.agents
  Object.assign(a,{x:675,y:275})
  assert.ok(decide(w,a.id,settle))
  assert.equal(a.moving,true)
  assert.ok(observerHome(w,a.id,'h1').ok)
  step(w,4)
  assert.equal(a.homeId,'h1')
  assert.match(a.memory[0].text,/assignment changed/)
  assert.equal(decide(w,a.id,leave,{model:'test',dueAtDispatch:{homeVersion:0}}),false)
  assert.equal(a.homeId,'h1')
  step(w,1)
  assert.ok(decide(w,a.id,leave,{model:'test',dueAtDispatch:{homeVersion:1}}))
  assert.equal(a.homeId,undefined)
})

test('visiting never assigns a home, and routines cannot force a change of residence',()=>{
  const w=village(),[a]=w.agents
  Object.assign(a,first)
  assert.ok(decide(w,a.id,{action:'rest',target:'s1'}))
  step(w,7)
  assert.equal(a.homeId,undefined)
  for(const action of ['invent','plan'])for(const request of [settle,leave,{...leave,want:' leave '}]){
    assert.equal(sanitize({action,name:'visit',steps:[{action:'rest'},request]}),null)
  }
  assert.equal(decide(w,0,{...settle,target:'shelter'}),false)
  step(w,1)
  Object.assign(a,{x:w.houses[1].x,y:w.houses[1].y})
  assert.equal(decide(w,0,{...settle,target:'h2'}),false)
  assert.equal(a.homeId,undefined)
})

test('offline discovery can try residence after inspecting a vacancy without assuming its rewards',()=>{
  const choices=(slots,home)=>{
    const view={id:0,energy:80,health:90,xy:[first.x,first.y],home,cottages:[{...first,id:'s1',complete:true}],
      observations:[{kind:'cottage',id:'s1',residentSlotsFree:slots}],traits:{openness:95}}
    return Array.from({length:120},(_,seconds)=>learnChoice({...view,seconds})).filter(c=>c.want==='home')
  }
  const options=choices(2)
  assert.ok(options.length>0)
  assert.ok(options.every(c=>c.action==='rest' && c.target==='s1' && !/energy|pleasure/i.test(c.reflection)))
  assert.deepEqual(choices(0),[])
  assert.deepEqual(choices(2,{id:'h1'}),[])
})
