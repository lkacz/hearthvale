import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor} from '../public/sim.js'
import {visible} from '../public/visibility.js'
import {storageReceipts,storageTarget,storageSnapshot} from '../public/storage.js'
import {freePlot,availablePlots,housingDestination} from '../public/housing.js'
import {observePlace} from '../public/learning.js'
import {atDoor} from '../public/map.js'
import {chunk} from '../public/frontier.js'

function village(count=2){
  const w=createWorld({count,seed:71,discovery:true})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:1046,y:460,energy:95,inventory:{},belongings:[]})
  step(w,0)
  w.beasts=[]
  return w
}
const view=(w,id=0)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
function finish(w,a){
  for(let t=0;t<45&&!a.ready;t++)step(w,1)
  assert.ok(a.ready && a.alive)
}
function act(w,id,command){
  assert.ok(decide(w,id,command),command.action)
  finish(w,w.agents[id])
}

test('a visible entrance does not reveal who or what is behind the trees on the plot',()=>{
  const w=village(),[a,b]=w.agents
  Object.assign(a,{x:430,y:150,inventory:{wood:2,stone:1}})
  const site={x:490,y:330},hidden={x:490,y:250},build={action:'build',...site}
  assert.ok(visible(w,a,site))
  assert.ok(!visible(w,a,hidden))
  const plots=availablePlots(w,a,3)
  assert.ok(plots.some(p=>p.x===site.x && p.y===site.y))
  assert.ok(freePlot(w,a,site.x,site.y))
  const sameSurvey=()=>{
    assert.deepEqual(availablePlots(w,a,3),plots)
    assert.deepEqual(housingDestination(w,a,build),site)
    assert.ok(!freePlot(w,a,site.x,site.y))
  }
  w.beasts.push({...hidden,home:hidden,health:100})
  sameSurvey()
  w.beasts.pop()
  w.nodes.push({...hidden,id:'d999',type:'wheat',dropped:true,amount:1,max:1,until:90})
  sameSurvey()
  w.nodes.pop()
  Object.assign(b,hidden)
  sameSurvey()
  assert.ok(decide(w,0,build) && a.moving)
  finish(w,a)
  assert.ok(visible(w,a,b))
  assert.equal(w.houses.length,0)
  assert.match(a.learning.recent[0].reason,/occupied or unsuitable/)
  assert.deepEqual(a.inventory,{wood:2,stone:1})
  assert.equal(decide(w,0,build),false)
})

function siteWorld(complete){
  const w=village(4),[a,...peers]=w.agents
  const h={id:'h1',x:444,y:386,builder:0,progress:complete?18:6,began:0,contributors:{0:6},complete}
  w.houses=[h]
  peers.forEach((v,i)=>Object.assign(v,{x:444+(i-1)*15,y:398}))
  observePlace(w,a,{id:h.id,x:h.x,y:h.y,type:'cottage'})
  assert.ok(!visible(w,a,h))
  return w
}

test('an unfinished site remembered from afar can be approached even after others finish and occupy it',()=>{
  const work={action:'work',target:'h1'},open=siteWorld(false),closed=siteWorld(true)
  const [builder]=open.agents,[visitor]=closed.agents
  assert.ok(decide(open,0,work) && builder.moving)
  assert.ok(decide(closed,0,work) && visitor.moving)
  assert.deepEqual(builder.path.at(-1),visitor.path.at(-1))
  finish(open,builder)
  finish(closed,visitor)
  assert.equal(open.houses[0].progress,12)
  assert.equal(closed.houses[0].progress,18)
  assert.ok(visible(closed,visitor,closed.houses[0]))
  assert.ok(!atDoor(closed.houses[0],visitor))
  assert.match(visitor.learning.recent[0].reason,/unfinished house/)
})

test('guessing distant coordinates inside a cottage or its roof cannot reveal occupancy before travel',()=>{
  for(const y of [345,386]){
    const w=siteWorld(true),[a]=w.agents,[h]=w.houses
    a.learning.places=[]
    assert.ok(decide(w,0,{action:'move',x:444,y}) && a.moving)
    assert.ok(!visible(w,a,h))
    finish(w,a)
    assert.ok(visible(w,a,h))
    assert.ok(!atDoor(h,a))
    assert.match(a.learning.recent[0].reason,/full|No path/)
  }
})

test('a private deposit remains findable after old sightings expire, death and reload, without exposing public stock',()=>{
  const w=village(),[a]=w.agents
  const address={id:'c1',x:588,y:550}
  Object.assign(a,{x:address.x,y:address.y,inventory:{apple:1,wood:1,wheat:1}})
  for(const item of ['apple','wood'])act(w,0,{action:'store',item,target:address.id})
  const expected=storageReceipts(a)
  assert.deepEqual(expected,[{...address,mine:{apple:1,wood:1},at:expected[0].at}])
  act(w,0,{action:'store',item:'wheat',want:'public',target:address.id})
  assert.deepEqual(storageReceipts(a),expected)
  a.health=.1
  a.energy=0
  step(w,11)
  assert.equal(a.lives,2)
  Object.assign(a,{x:1046,y:460,energy:95,memory:[]})
  a.learning.places=[]
  a.learning.observations=[]
  const copy=JSON.parse(JSON.stringify(w)),[owner,peer]=copy.agents
  assert.deepEqual(view(copy).stored,expected)
  assert.equal(view(copy,peer.id).stored,undefined)
  assert.deepEqual(storageReceipts(peer),[])
  assert.ok(!storageSnapshot(copy,owner).some(s=>s.id===address.id))
  storageReceipts(owner)[0].mine.wood=99
  copy.stores[0].slots.push({item:'stone',owner:null,by:peer.id})
  assert.deepEqual(view(copy).stored,expected)
  const withdraw={action:'withdraw',item:'apple',target:address.id}
  assert.deepEqual(storageTarget(copy,owner,withdraw),address)
  act(w,0,{action:'move',target:address.id})
  assert.equal(a.x,address.x)
  assert.equal(a.y,address.y)
  assert.ok(decide(copy,0,withdraw) && owner.moving)
  assert.deepEqual(owner.inventory,{})
  finish(copy,owner)
  assert.deepEqual(storageReceipts(owner)[0].mine,{wood:1})
  act(copy,0,{...withdraw,item:'wood'})
  assert.deepEqual(owner.inventory,{apple:1,wood:1})
  assert.deepEqual(storageReceipts(owner),[])
  assert.equal(view(copy).stored,undefined)
  assert.deepEqual(copy.stores[0].slots.map(u=>u.item),['wheat','stone'])
})

test('older private deposits can be searched and paged after their camp unloads',()=>{
  const w=village(1),[a]=w.agents
  const camps=[...chunk(w.seed,-1,-1).camps,...chunk(w.seed,-2,1).camps]
  assert.equal(camps.length,2)
  const sites=[...camps.map(p=>({...p,id:'c'+p.x+','+p.y})),...w.stores]
  a.inventory={wheat:5}
  for(const {x,y,id} of sites){
    Object.assign(a,{x,y})
    step(w,0)
    w.beasts=[]
    act(w,0,{action:'store',target:id,item:'wheat'})
  }
  assert.ok(!w.camps.some(c=>c.x===sites[0].x && c.y===sites[0].y))
  const all=storageReceipts(a)
  assert.equal(all.length,5)
  assert.deepEqual(view(w).stored,all.slice(0,4))
  act(w,0,{action:'observe',target:'memory',text:'wheat',want:'1'})
  assert.deepEqual(view(w).observations[0].stored,all.slice(4))
  act(w,0,{action:'observe',target:'memory',text:sites[0].id})
  assert.deepEqual(view(w).observations[0].stored,all.slice(4))
})

test('a pre-receipt save restores only documented private deposits, once',()=>{
  const w=village(),[a,b]=w.agents,[s]=w.stores
  delete w.receiptVersion
  assert.ok(!visible(w,a,s) && !visible(w,b,s))
  w.time=15
  s.slots.push(
    {item:'wood',by:a.id,owner:a.id,stored:2},
    {item:'wood',by:a.id,owner:a.id,stored:4},
    {item:'apple',by:b.id,owner:b.id,stored:3},
    {item:'fish',by:a.id,owner:null,stored:8},
    {item:'stone',by:b.id,owner:a.id,stored:9},
    {item:'water',owner:a.id,stored:10},
    {item:'berries',by:a.id,owner:a.id,stored:30})
  step(w,0)
  const address={id:s.id,x:s.x,y:s.y}
  assert.deepEqual(view(w).stored,[{...address,mine:{wood:2},at:4}])
  assert.deepEqual(view(w,1).stored,[{...address,mine:{apple:1},at:3}])
  w.time=50
  w.stores[1].slots.push({item:'apple',by:a.id,owner:a.id,stored:43})
  const copy=JSON.parse(JSON.stringify(w))
  step(copy,0)
  assert.deepEqual(view(copy).stored,[{...address,mine:{wood:2},at:4}])
})

test('a real gathering experiment can lead to a negotiated lesson, without giving nearby witnesses the recipe',()=>{
  const w=village(),[a,b]=w.agents
  Object.assign(a,{x:588,y:550})
  Object.assign(b,{x:620,y:550,inventory:{apple:1}})
  w.nodes.push({id:'n900',x:588,y:550,type:'wheat',amount:3,max:3,growth:0},
    {id:'n901',x:579,y:535,type:'water',amount:3,max:3,growth:0})
  assert.deepEqual(view(w).knownRecipes,[])
  for(const target of ['n900','n901'])act(w,0,{action:'gather',target})
  act(w,0,{action:'discover',item:'wheat',want:'water'})
  assert.deepEqual(a.inventory,{porridge:1})
  assert.equal(view(w).knownRecipes[0].source,'discovered')
  assert.deepEqual(view(w,1).knownRecipes,[])
  act(w,0,{action:'offer',item:'recipe:porridge',want:'apple',target:'1'})
  assert.deepEqual(view(w,1).knownRecipes,[])
  act(w,1,{action:'accept',target:'0'})
  const [lesson]=view(w,1).knownRecipes
  assert.equal(lesson.source,'trade')
  assert.equal(lesson.by,a.id)
  assert.deepEqual(lesson.ingredients,['wheat','water'])
  assert.deepEqual(a.inventory,{porridge:1,apple:1})
  assert.deepEqual(b.inventory,{})
})
