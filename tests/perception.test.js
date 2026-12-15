import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor} from '../public/sim.js'
import {perceive,inspect,visible} from '../public/perception.js'
import {dutyStatus} from '../public/duties.js'
import {SIGHT,canSee} from '../public/distress.js'
import {shelters,spawns} from '../public/map.js'
import {passable} from '../public/land.js'
import {freePlot,HOUSING,housingDestination,housingSnapshot} from '../public/housing.js'
import {storageTarget,storageSnapshot} from '../public/storage.js'
import {keepObservation,observePlace} from '../public/learning.js'
import {chunk} from '../public/frontier.js'
import {spawnBeast} from '../public/wildlife.js'

function village(count=3){
  const w=createWorld({count,seed:71,discovery:true})
  w.discovery=true
  for(const a of w.agents)Object.assign(a,{controlled:true,x:650,y:465+70*a.id,
    inventory:{},belongings:[],energy:95})
  w.beasts=[]
  return w
}
const near={x:650,y:550},behindWall={x:840,y:465}
const natural=(id,point,amount=3)=>({id,type:'apple',...point,amount,growth:0,max:6})
const ballot=(w,id,target,want='yes')=>decide(w,id,{action:'vote',target,want,
  text:want==='yes'?'I want help in emergencies.':'This could cost me too much.'})

test('one sight boundary applies to people, resources, threats, storage, camps and cottages',()=>{
  const w=village(4),[a,b,c,d]=w.agents
  Object.assign(b,near)
  Object.assign(c,behindWall)
  Object.assign(d,{x:1500,y:500})
  assert.equal(visible(w,a,b),true)
  assert.equal(visible(w,a,c),false)
  assert.equal(visible(w,a,d),false)
  assert.equal(visible(w,a,a),false)
  assert.equal(visible(w,a,null),false)
  assert.equal(visible(w,a,{x:a.x,y:a.y+SIGHT}),true)
  assert.equal(visible(w,a,{x:a.x,y:a.y+SIGHT+.1}),false)
  w.nodes=[natural('n1',near),natural('n2',behindWall),natural('n3',d),natural('n4',near,0)]
  w.beasts=[spawnBeast('b1','wolf',near.x,near.y),spawnBeast('b2','spider',c.x,c.y),
    {...spawnBeast('b3','spider',near.x,near.y),health:0}]
  w.camps=[near,behindWall]
  w.houses=[{id:'h1',...behindWall,complete:false}]
  w.stores=[{id:'c1',...near,name:'Near',slots:[]},{id:'c2',...behindWall,name:'Hidden',slots:[]}]
  const view=perceive(w,a)
  assert.deepEqual(view.resources,[{id:'n1',type:'apple',...near}])
  assert.deepEqual(view.peers,[{id:b.id,name:b.name,...near}])
  assert.deepEqual(view.threats,[{id:'b1',type:'wolf',...near}])
  assert.deepEqual(view.camps,[near])
  assert.deepEqual(view.cottages,[])
  assert.ok(view.storage.every(s=>s.id!=='c2'))
  assert.equal(view.storage[0].name,'Near')
  const missing=inspect(w,a,'unknown')
  assert.ok(missing.error)
  for(const id of ['2','3','n2','n3','b2','b3','h1','c2'])
    assert.deepEqual(inspect(w,a,id),missing)
  assert.equal(inspect(w,a,'n1').amount,3)
})

test('a completed house blocks sight, but not a view of its entrance from the front',()=>{
  const w=village(2),[a,b]=w.agents
  Object.assign(a,{x:650,y:650})
  Object.assign(b,{x:650,y:518})
  assert.ok(visible(w,a,b))
  const h={id:'h1',x:650,y:620,builder:1,complete:false}
  w.houses.push(h)
  const site=inspect(w,a,'h1')
  assert.equal(site.complete,false)
  assert.ok(!('plots' in site) && !('materials' in site))
  h.complete=true
  assert.ok(!visible(w,a,b))
  assert.ok(visible(w,a,h))
  assert.equal(inspect(w,a,'h1').complete,true)
  assert.ok(inspect(w,a,'1').error)
})

test('a visible cottage offers a local survey only when examined',()=>{
  const w=village(1),a=w.agents[0]
  Object.assign(a,{x:689,y:282})
  const before=structuredClone(w)
  const view=perceive(w,a)
  assert.deepEqual(view.cottages,[{id:'s1',complete:true,...shelters[0]}])
  assert.doesNotMatch(JSON.stringify(view),/plots|materials|recipe|nutrition|shelterRadius|ifIdle|prediction/)
  const ground=inspect(w,a,'here')
  assert.equal(ground.kind,'ground')
  assert.deepEqual(ground.openXY,view.terrain.openXY)
  assert.ok(!('plots' in ground) && !('materials' in ground))
  const detail=inspect(w,a,'s1')
  assert.deepEqual(detail.materials,{wood:HOUSING.wood,stone:HOUSING.stone})
  assert.ok(detail.plots.length>0 && detail.plots.length<=3)
  for(const [x,y] of detail.plots){
    assert.ok(canSee(w,a,{x,y}))
    assert.ok(freePlot(w,a,x,y))
  }
  assert.deepEqual(w,before)
  Object.assign(a,{x:1200,y:800})
  assert.deepEqual(inspect(w,a,'s1'),inspect(w,a,'absent'))
  assert.deepEqual(perceive(w,a).cottages,[])
})

test('open ground examples are visible, locally walkable and accepted by navigation',()=>{
  const w=village(10)
  for(const a of w.agents)Object.assign(a,spawns[a.id])
  step(w,0)
  for(const a of w.agents){
    const {openXY}=perceive(w,a).terrain
    assert.ok(openXY.length>0 && openXY.length<=8)
    for(const [x,y] of openXY){
      assert.ok(visible(w,a,{x,y}))
      assert.ok(passable(w,x,y))
      const copy=structuredClone(w)
      assert.ok(decide(copy,a.id,{action:'move',x,y}))
    }
  }
})

test('a private pack, chest, memory or prediction cannot be read even by inspecting someone nearby',()=>{
  const w=village(),[a,b,c]=w.agents
  Object.assign(b,{...near,inventory:{secret:3},recipes:['secret'],notes:[{text:'secret'}],
    memory:[{text:'secret'}],planning:{goal:{text:'secret'}}})
  Object.assign(c,behindWall)
  w.stores=[{id:'c1',name:'Near',...near,capacity:24,slots:[
    {owner:1,item:'secret'},{owner:0,item:'stone'},{owner:null,item:'berries'}
  ]}]
  w.nodes=[natural('private',behindWall,2),natural('n1',near,1)]
  w.diary.current.test='secret'
  w.events.unshift({text:'secret'})
  a.stats.secret=99
  const view=perceive(w,a)
  const look=inspect(w,a,1)
  const chest=inspect(w,a,'c1')
  assert.deepEqual(chest.mine,{stone:1})
  assert.deepEqual(chest.public,{berries:1})
  assert.doesNotMatch(JSON.stringify([view,look,chest]),/secret|private|recipes|delivery|suffering|capacity|inventory/)
  w.nodes[0].amount=6
  w.nodes[1].amount=2
  b.inventory={}
  b.health=33
  w.stores[0].slots.shift()
  assert.deepEqual(perceive(w,a),view)
  assert.deepEqual(inspect(w,a,1),look)
  assert.deepEqual(inspect(w,a,'c1'),chest)
  assert.equal(inspect(w,a,'n1').amount,2)
})

test('personal opinions and incoming offers persist without disclosing a distant peer’s current state',()=>{
  const w=village(),[a,b,c]=w.agents
  b.inventory={apple:1}
  assert.ok(decide(w,1,{action:'give',target:'0',item:'apple'}))
  Object.assign(b,behindWall)
  Object.assign(c,{x:1060,y:850})
  const offer={from:1,to:0,item:'wood',want:'stone',until:20}
  w.offers=[offer,{...offer,to:2},{...offer,from:0,to:1},{...offer,until:0}]
  const view=perceive(w,a)
  assert.deepEqual(view.peers,[])
  assert.equal(view.opinions.length,1)
  assert.equal(view.opinions[0].name,b.name)
  assert.match(view.opinions[0].reasons[0],/gave me an apple/)
  assert.deepEqual(view.offers,[{from:1,item:'wood',want:'stone',secondsLeft:20}])
  assert.deepEqual(inspect(w,a,'1'),inspect(w,a,'absent'))
})

test('a ballot retrieves the voter’s own measurements beyond the latest four activities and keeps them private',()=>{
  const w=village(4),[author,voter,other]=w.agents
  const matching={action:'eat',item:'apple',meanEnergy:24,meanHealth:-1,count:3}
  voter.learning.results.push(...Array.from({length:6},(_,i)=>({action:'observe',target:'n'+i,count:2})),matching)
  const motion={action:'propose',target:'eat',item:'apple',text:'I want to save apples for later.'}
  assert.ok(decide(w,author.id,motion))
  const snapshot=a=>JSON.parse(promptFor(w,a.id).split('\nWorld data\n')[1])
  const view=snapshot(voter)
  assert.ok(view.learning.results.every(r=>r.action!=='eat'))
  assert.deepEqual(view.constitution.pending[0].myExperience,
    ['eat apple ×3 · mean energy change 24 · mean health change -1'])
  assert.equal(snapshot(other).constitution.pending[0].myExperience,undefined)
  assert.equal(snapshot(author).constitution.pending[0].myExperience,undefined)
  assert.equal(w.constitution.pending[0].myExperience,undefined)
  assert.ok(ballot(w,voter.id,'p1','no'))
  assert.equal(snapshot(voter).constitution.pending[0].myExperience,undefined)
})

test('public proposals, votes, existing laws, recalls and reading survive distance without surplus forecasts',()=>{
  const w=village(4),[a,b,c,d]=w.agents
  Object.assign(a,{x:1440,y:530})
  Object.assign(b,{x:1060,y:850})
  const law={action:'propose',target:'steal',text:'I want to keep my supplies.'}
  assert.ok(decide(w,0,law))
  assert.ok(ballot(w,2,'p1','no'))
  const vote=perceive(w,c).constitution.pending[0]
  assert.equal(vote.myVote,'no')
  assert.equal(vote.reason,law.text)
  assert.equal(vote.myReason,'This could cost me too much.')
  assert.equal(perceive(w,b).constitution.pending[0].myVote,'open')
  assert.ok(ballot(w,1,'p1'))
  assert.ok(ballot(w,3,'p1'))
  step(w,3)
  const election={action:'nominate',item:'apple',name:'Mayor',want:'travel',text:'I want a reliable daily supply.'}
  assert.ok(decide(w,0,election))
  const before=perceive(w,d).constitution
  assert.equal(before.active[0].reason,law.text)
  assert.equal(before.pending[0].nomination.holder,0)
  assert.equal(before.pending[0].reason,election.text)
  assert.doesNotMatch(JSON.stringify(before),/dailySurplus|grant|transfers|20%|stock|deliveries/)
  for(const n of w.nodes)if(n.type==='apple')n.amount=0
  assert.deepEqual(perceive(w,d).constitution,before)
  assert.ok(ballot(w,1,'p2'))
  assert.ok(ballot(w,2,'p2'))
  assert.equal(perceive(w,b).constitution.titles[0].holder,0)
  assert.ok(decide(w,3,{action:'repeal',target:'p2',text:'I want to reconsider the title.'}))
  assert.equal(perceive(w,b).constitution.pending[0].repeal,'p2')
  step(w,3)
  a.recipes=['porridge']
  assert.ok(decide(w,0,{action:'publish',item:'porridge',text:'I recorded a discovery.'}))
  const {library}=perceive(w,b)
  assert.equal(library.latest[0].recipe,'porridge')
  assert.doesNotMatch(JSON.stringify(library),/wheat|water|energy/)
  assert.ok(decide(w,1,{action:'read',target:'l1'}))
  assert.match(perceive(w,b).library.reading.recipe,/wheat.*water/)
})

test('a duty cannot be triggered by an unseen peer, blocked source or hidden recipe knowledge',()=>{
  for(const target of ['share','say']){
    const w=village(2),[a,b]=w.agents
    Object.assign(b,behindWall)
    w.nodes=[natural('n1',behindWall)]
    a.recipes=['porridge']
    b.recipes=[]
    assert.ok(decide(w,0,{action:'require',target,text:'I want to hear from neighbors.'}))
    assert.ok(ballot(w,1,'p1'))
    step(w,3)
    assert.ok(decide(w,0,{action:'rest'}))
    const [p]=w.constitution.active
    assert.equal(dutyStatus(w,p,a),'waiting')
    step(w,7)
    Object.assign(b,near)
    if(target==='share'){
      assert.ok(decide(w,0,{action:'rest'}))
      assert.equal(dutyStatus(w,p,a),'waiting')
      step(w,7)
      Object.assign(w.nodes[0],near)
    }
    assert.ok(decide(w,0,{action:'rest'}))
    assert.equal(dutyStatus(w,p,a),'due')
    const {duty}=perceive(w,a).constitution.active[0]
    assert.equal(duty.status,'due')
    assert.ok(!('opportunity' in duty))
  }
})

test('a guessed chest ID cannot launch a trip or reveal stock, a remembered location can be revisited',()=>{
  const w=village(2),[a,b]=w.agents
  const s={id:'c2',...behindWall,name:'Hidden',capacity:1,slots:[]}
  w.stores=[s]
  w.camps=[]
  a.inventory.apple=1
  const withdraw={action:'withdraw',item:'apple',target:s.id},store={...withdraw,action:'store'}
  const missing=storageTarget(w,a,{...store,target:'unknown'})
  assert.ok(missing.error)
  for(const c of [withdraw,store,{...store,target:null},{...withdraw,target:null}])
    assert.deepEqual(storageTarget(w,a,c),missing)
  assert.equal(decide(w,a.id,store),false)
  assert.equal(a.moving,false)
  assert.deepEqual(storageSnapshot(w,a),[])
  observePlace(w,a,{id:s.id,type:'storage',x:s.x+1,y:s.y})
  assert.deepEqual(storageTarget(w,a,store),missing)
  Object.assign(a,{x:s.x,y:s.y})
  const detail=inspect(w,a,s.id)
  assert.equal(detail.kind,'storage')
  assert.deepEqual(storageSnapshot(w,a),[{id:s.id,xy:[s.x,s.y]}])
  assert.ok(storageTarget(w,a,withdraw).error)
  keepObservation(w,a,detail)
  Object.assign(a,{x:650,y:465})
  const address={id:s.id,x:s.x,y:s.y}
  for(const unit of [null,{item:'apple',owner:b.id},{item:'apple',owner:null}]){
    s.slots=unit?[unit]:[]
    assert.deepEqual(storageTarget(w,a,withdraw),address)
    assert.deepEqual(storageTarget(w,a,store),address)
    assert.deepEqual(storageTarget(w,a,{...withdraw,target:null}),address)
    assert.deepEqual(storageSnapshot(w,a),[])
    assert.deepEqual(inspect(w,a,s.id),inspect(w,a,'unknown'))
  }
  Object.assign(a,{x:s.x,y:s.y})
  assert.match(storageTarget(w,a,store).error,/full/)
  assert.equal(storageTarget(w,a,withdraw),s)
})

test('a remembered camp remains a waypoint while its empty chest is unloaded',()=>{
  const w=village(1),[a]=w.agents
  const {x,y}=chunk(w.seed,-16,-12).camps[0],id='c'+x+','+y
  Object.assign(a,{x,y})
  step(w,0)
  const s=inspect(w,a,id)
  assert.equal(s.kind,'storage')
  observePlace(w,a,{id,type:'storage',x,y})
  a.x+=1300
  step(w,0)
  assert.ok(!w.camps.some(c=>c.x===x && c.y===y))
  const before=structuredClone(w)
  assert.deepEqual(storageTarget(w,a,{action:'withdraw',item:'apple',target:id}),{id,x,y})
  assert.deepEqual(w,before)
})

test('hidden worksites and unsurveyed ground cannot be probed by id or coordinates',()=>{
  const w=village(1),[a]=w.agents
  const site={id:'h1',...behindWall,complete:false}
  w.houses=[site]
  const work={action:'work',target:site.id},build={action:'build',x:444,y:386}
  const missing=housingDestination(w,a,{...work,target:'h999'})
  assert.ok(missing.error)
  assert.deepEqual(housingDestination(w,a,work),missing)
  assert.deepEqual(housingSnapshot(w,a),{nearby:[]})
  assert.doesNotMatch(housingDestination(w,a,build).error,/wood|stone|\d/)
  a.inventory={wood:2,stone:1}
  assert.ok(housingDestination(w,a,{action:'build',...behindWall}).error)
  observePlace(w,a,{...site,type:'cottage'})
  assert.deepEqual(housingDestination(w,a,work),behindWall)
  site.complete=true
  assert.deepEqual(housingDestination(w,a,work),behindWall)
  Object.assign(a,{x:840,y:465})
  assert.deepEqual(housingDestination(w,a,work),missing)
  Object.assign(a,{x:689,y:282})
  const report=inspect(w,a,'s1')
  const [x,y]=report.plots[0],command={action:'build',x,y}
  assert.deepEqual(housingDestination(w,a,command),{x,y})
  Object.assign(a,{x:x+300,y})
  assert.ok(housingDestination(w,a,command).error)
  keepObservation(w,a,report)
  assert.deepEqual(housingDestination(w,a,command),{x,y})
  w.houses.push({id:'h2',x,y,complete:false})
  assert.deepEqual(housingDestination(w,a,command),{x,y})
  Object.assign(a,{x,y})
  assert.match(housingDestination(w,a,command).error,/occupied|unsuitable/)
})

const promptData=w=>JSON.parse(promptFor(w,0).split('\nWorld data\n')[1])
function act(w,command){
  const [a]=w.agents
  assert.ok(decide(w,a.id,command),command.action)
  for(let t=0;t<45 && !a.ready;t++)step(w,1)
  assert.ok(a.ready && a.alive)
}

test('a discovery prompt obtains a survey through observation and a builder can later return from out of sight',()=>{
  const w=village(1),[a]=w.agents
  Object.assign(a,{x:689,y:282,energy:100,inventory:{wood:2,stone:1}})
  assert.doesNotMatch(JSON.stringify(promptData(w)),/materials|plots|worker-seconds/)
  act(w,{action:'observe',target:'s1'})
  const report=promptData(w).observations[0]
  assert.equal(report.kind,'cottage')
  assert.deepEqual(report.materials,a.inventory)
  const [x,y]=report.plots[0]
  act(w,{action:'build',x,y})
  const [h]=w.houses
  assert.equal(h.progress,HOUSING.shift)
  assert.deepEqual(a.inventory,{})
  act(w,{action:'move',x:1046,y:460})
  assert.ok(!promptData(w).cottages.some(p=>p.id===h.id))
  assert.ok(a.learning.places.some(p=>p.id===h.id && p.type==='cottage'))
  act(w,{action:'work',target:h.id})
  assert.equal(h.progress,2*HOUSING.shift)
  act(w,{action:'work',target:h.id})
  assert.ok(h.complete)
})

test('a remembered chest leads to a real trip after reload, with stock checked on arrival',()=>{
  const w=village(1),[a]=w.agents,[s]=w.stores
  Object.assign(a,{x:s.x,y:s.y,inventory:{apple:1}})
  act(w,{action:'observe',target:s.id})
  act(w,{action:'store',target:s.id,item:'apple',want:'public'})
  act(w,{action:'move',x:1046,y:460})
  assert.ok(!promptData(w).storage.some(p=>p.id===s.id))
  for(const empty of [true,false]){
    const copy=JSON.parse(JSON.stringify(w))
    const [visitor]=copy.agents
    if(empty)copy.stores[0].slots=[]
    assert.ok(decide(copy,0,{action:'withdraw',item:'apple',target:s.id}))
    assert.ok(visitor.moving)
    assert.deepEqual(visitor.inventory,{})
    for(let i=0;i<45 && visitor.moving;i++)step(copy,1)
    assert.ok(!visitor.moving)
    assert.deepEqual(visitor.inventory,empty?{}:{apple:1})
    assert.deepEqual(copy.stores[0].slots,[])
  }
})
