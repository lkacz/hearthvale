import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,removeAgent} from '../public/sim.js'
import {housingAction,housingTick} from '../public/housing.js'
import {storageAction} from '../public/storage.js'
import {archiveAction,publishBook} from '../public/archive.js'
import {exchangeAction} from '../public/exchange.js'
import {spawnBeast,wildlifeTick} from '../public/wildlife.js'

// Inspect the observer channel independently from the event's prose and the
// objects passed to witnesses, memory, relationships and the model.
function fixture(){
  const w=createWorld({count:3,seed:71,discovery:false})
  const events=[]
  const api={
    event(w,a,type,text,other,visibleItem,detail){
      events.push({type,actor:a.id,other:other?.id,visibleItem,detail})
    },
    activity(w,a,label){a.action=label;return true},
    observation(){},record(){},speak(){},die(){},
    reject:()=>false,walkable:()=>true,sheltered:()=>false,
    tie:(a,b)=>a.ties[b.id]??={talks:0},
    distance:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  }
  for(const a of w.agents)Object.assign(a,{x:588+a.id*10,y:550,controlled:true,inventory:{},belongings:[]})
  return {w,events,api}
}

test('only an explicit public deposit produces shared evidence, even when private stock becomes public later',()=>{
  const {w,events,api}=fixture()
  const [a,b]=w.agents
  const deposit={action:'store',target:'c1',item:'wood'}
  a.inventory.wood=2
  assert.ok(storageAction(w,a,deposit,api))
  assert.ok(storageAction(w,a,{...deposit,want:'public'},api))
  assert.equal(storageAction(w,a,{...deposit,want:'public'},api),false)
  assert.ok(removeAgent(w,a.id))
  assert.ok(storageAction(w,b,{action:'withdraw',item:'wood',target:'c1'},api))
  assert.deepEqual(events.map(e=>e.detail),[{shared:false},{shared:true},undefined])
  assert.ok(events.every(e=>e.visibleItem===undefined))
})

test('a single broadcast lists only actual recipients of each lesson',()=>{
  const {w,events,api}=fixture()
  const [a,b,c]=w.agents
  const lesson={action:'share',item:'porridge'}
  b.recipes=[]
  assert.ok(exchangeAction(w,a,lesson,api))
  assert.equal(exchangeAction(w,a,lesson,api),false)
  w.nodes=[{id:'n1',type:'wheat',amount:3,x:a.x,y:a.y}]
  assert.ok(exchangeAction(w,a,{action:'share',item:'n1'},api))
  assert.deepEqual(events.map(e=>e.detail),[
    {recipients:[b.id],knowledge:'recipe'},
    {recipients:[b.id,c.id],knowledge:'resource'}
  ])
})

test('library evidence separates books, replies, repeated reading, learning and observer authorship',()=>{
  const {w,events,api}=fixture()
  const [a,b]=w.agents
  b.recipes=[]
  const read={action:'read',target:'l1'}
  assert.ok(archiveAction(w,a,{action:'publish',name:'Meals',text:'Try wheat and water.',item:'porridge'},api))
  assert.ok(archiveAction(w,b,read,api))
  assert.ok(archiveAction(w,b,read,api))
  assert.ok(archiveAction(w,b,{action:'publish',target:'l1',text:'I tried it.'},api))
  const {post}=publishBook(w,'Notes','A'.repeat(1200))
  assert.ok(archiveAction(w,a,{action:'read',target:post.id},api))
  assert.ok(archiveAction(w,a,{action:'read',target:post.id,want:'1'},api))
  assert.deepEqual(events.map(e=>e.detail),[
    {entry:'book',recipient:null},
    {entry:'book',author:a.id,firstRead:true,learned:true},
    {entry:'book',author:a.id,firstRead:false,learned:false},
    {entry:'reply',recipient:a.id},
    {entry:'book',author:'observer',firstRead:true,learned:false},
    {entry:'book',author:'observer',firstRead:false,learned:false}
  ])
  assert.equal(events[1].other,undefined)
})

test('one finished house credits the materials payer and positive work once across departure and reload',()=>{
  const {w,api,events}=fixture()
  const [builder,worker,late]=w.agents
  Object.assign(builder,{x:444,y:386,inventory:{wood:2,stone:1}})
  assert.ok(housingAction(w,builder,{action:'build',x:444,y:386},api))
  assert.ok(removeAgent(w,builder.id))
  Object.assign(worker,{x:444,y:386})
  const work={action:'work',target:'h1'}
  for(let i=0;i<2;i++){
    assert.ok(housingAction(w,worker,work,api))
    housingTick(w,worker,6,api)
  }
  assert.ok(!events.some(e=>e.type==='house'))
  const saved=JSON.parse(JSON.stringify(w))
  const [,finisher,visitor]=saved.agents
  Object.assign(visitor,{x:444,y:386})
  assert.ok(housingAction(saved,visitor,work,api))
  assert.ok(housingAction(saved,finisher,work,api))
  housingTick(saved,finisher,6,api)
  housingTick(saved,visitor,6,api)
  assert.deepEqual(events.filter(e=>e.type==='house').map(e=>e.detail),[
    {houseId:'h1',participants:[builder.id,worker.id]}
  ])
  assert.equal(saved.houses[0].contributors[late.id],undefined)
})

test('a legacy site without a ledger gets no invented collaborators',()=>{
  const {w,api,events}=fixture()
  const [a]=w.agents
  Object.assign(a,{x:444,y:386})
  w.houses.push({id:'h1',x:444,y:386,progress:17,complete:false})
  assert.ok(housingAction(w,a,{action:'work',target:'h1'},api))
  housingTick(w,a,1,api)
  assert.deepEqual(events.at(-1).detail,{houseId:'h1',participants:[a.id]})
})

test('protected hits report only health actually saved by the helper, with no credit for self-defence',()=>{
  function hit(health,scale,help=true,self=false,shield=false){
    const {w,api,events}=fixture()
    const [a,b]=w.agents
    w.agents=[a,b]
    a.health=health
    if(self)Object.assign(a,{guardTarget:a.id,guardUntil:10})
    if(shield)a.inventory.shield=1
    if(help)Object.assign(b,{guardTarget:a.id,guardUntil:10})
    w.parameters={wildlife:scale}
    w.beasts=[spawnBeast('wolf','wolf',a.x,a.y)]
    wildlifeTick(w,.1,api)
    w.time=3
    wildlifeTick(w,.1,api)
    assert.equal(events[0].detail,undefined)
    const last=events.at(-1)
    assert.equal(last.type,'danger')
    assert.equal(last.other,help?b.id:undefined)
    return [a.health,last.detail?.prevented]
  }
  assert.deepEqual(hit(50,100),[46,8])
  assert.deepEqual(hit(5,100),[1,1])
  assert.deepEqual(hit(3,100),[0,0])
  assert.deepEqual(hit(50,0),[50,0])
  assert.deepEqual(hit(50,75,true,true,true),[48.5,.75])
  assert.deepEqual(hit(50,100,false,true),[44,undefined])
})
