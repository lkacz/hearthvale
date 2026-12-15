import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor} from '../public/sim.js'
import {startModel} from '../public/control.js'
import {shelters} from '../public/map.js'
import {CAPACITY,packSize} from '../public/experience.js'
import {gatherUnits} from '../public/gather-rule.js'
import {grow,passable,stream} from '../public/land.js'
import {chunk} from '../public/frontier.js'
import {perceive,visible} from '../public/perception.js'
import {activePumps,bakeSurplus,deviceAt,prepareEconomy,pumpRadius} from '../public/industry.js'

function world(count=1){
  const w=createWorld({count,seed:71,discovery:true})
  startModel(w,w.agents.map(a=>a.id))
  for(const a of w.agents)Object.assign(a,shelters[0],{inventory:{},belongings:[],energy:78})
  step(w,0)
  w.beasts=[]
  return w
}
const fit=(item,target='s1')=>({action:'drop',item,target})
const view=w=>JSON.parse(promptFor(w,0).split('\nWorld data\n')[1])
const discover=(item,want)=>({action:'discover',item,want})

for(const [product,first,second] of [['pump','wood','ore'],['mill','stone','ore'],['cart','wood','fiber']]){
  test(product+' can be discovered, taught and manufactured without a starting blueprint',()=>{
    const w=world(2),[a,b]=w.agents
    for(const villager of [a,b])villager.inventory={[first]:1,[second]:1}
    assert.deepEqual(view(w).knownRecipes,[])
    assert.equal(view(w).mountable,undefined)
    assert.equal(decide(w,1,{action:'craft',item:product}),false)
    assert.ok(decide(w,0,discover(second,first)))
    assert.deepEqual(a.inventory,{[product]:1})
    step(w,3.2)
    assert.equal(view(w).mountable?.[0],product==='cart'?undefined:product)
    assert.equal(b.recipes.includes(product),false)
    assert.ok(decide(w,0,{action:'share',item:product,target:'1'}))
    assert.ok(b.recipes.includes(product))
    assert.ok(decide(w,1,{action:'craft',item:product}))
    assert.deepEqual(b.inventory,{[product]:1})
  })
}

test('one slot per cottage, revalidated after travel, with no charge to the late installer',()=>{
  const w=world(2),[a,b]=w.agents
  Object.assign(a,{y:a.y+110,inventory:{mill:1}})
  b.inventory.pump=1
  assert.ok(decide(w,0,fit('mill')))
  assert.equal(deviceAt(w,'s1'),undefined)
  assert.ok(decide(w,1,fit('pump')))
  step(w,4)
  assert.equal(deviceAt(w,'s1'),'pump')
  assert.equal(a.inventory.mill,1)
  assert.equal(b.inventory.pump,undefined)
  assert.equal(view(w).cottages.find(h=>h.id==='s1').device,'pump')
  assert.equal(activePumps(w)[0].pump.builder,b.id)
})

test('only a completed second cottage creates another workshop, retained across a save',()=>{
  const w=world(),[a]=w.agents
  a.inventory={mill:1,pump:1,wood:2,stone:1}
  assert.ok(decide(w,0,fit('mill')))
  step(w,4.2)
  const plot={x:444,y:386}
  Object.assign(a,plot)
  assert.ok(decide(w,0,{action:'build',...plot}))
  step(w,6.2)
  assert.equal(decide(w,0,fit('pump','h1')),false)
  assert.equal(a.inventory.pump,1)
  step(w,1)
  for(let i=0;i<2;i++){
    assert.ok(decide(w,0,{action:'work',target:'h1'}))
    step(w,6.2)
  }
  assert.ok(w.houses[0].complete)
  assert.ok(decide(w,0,fit('pump','h1')))
  const copy=JSON.parse(JSON.stringify(w))
  step(copy,5)
  assert.equal(deviceAt(copy,'s1'),'mill')
  assert.equal(deviceAt(copy,'h1'),'pump')
  assert.equal(activePumps(copy)[0].house.id,'h1')
  assert.deepEqual(copy.agents[0].inventory,{})
})

test('a mill serves other occupants and a full pack gains only the bread that fits',()=>{
  const w=world(2),[a,b]=w.agents
  a.inventory.mill=1
  b.inventory={wheat:2,wood:CAPACITY-2}
  assert.ok(decide(w,0,fit('mill')))
  assert.ok(decide(w,1,{action:'eat',item:'wheat'}))
  assert.equal(packSize(b),CAPACITY)
  assert.equal(b.inventory.bread,1)
  assert.equal(b.inventory.wheat,1)
  step(w,3)
  b.y+=80
  assert.ok(decide(w,1,{action:'eat',item:'wheat'}))
  assert.equal(b.inventory.bread,1)
  assert.equal(w.workshops.s1.mill.uses,1)
})

test('a mill processes real local grain into a single public loaf, kept until someone collects it',()=>{
  const w=world(2),[a]=w.agents
  const wheat=w.nodes.find(n=>n.type==='wheat' && n.x===1203)
  const tray=w=>w.nodes.filter(n=>n.millId==='s1' && n.amount)
  a.inventory.mill=1
  assert.ok(decide(w,0,fit('mill')))
  step(w,59.95)
  assert.equal(tray(w).length,0)
  step(w,.05)
  assert.equal(wheat.amount,wheat.max-1)
  assert.equal(tray(w).length,1)
  const copy=JSON.parse(JSON.stringify(w))
  step(copy,100)
  assert.deepEqual(tray(copy),tray(w))
  assert.equal(copy.workshops.s1.mill.uses,1)
  const [loaf]=tray(copy)
  assert.ok(decide(copy,1,{action:'gather',target:loaf.id}))
  step(copy,.8) // Walk the last few steps to the tray after the occupants spread out.
  assert.equal(copy.agents[1].inventory.bread,1)
  assert.equal(copy.agents[1].belongings[0].source,'mill')
  assert.equal(tray(copy).length,0)
  step(copy,1)
  assert.equal(copy.workshops.s1.mill.uses,2)
  assert.equal(tray(copy).length,1)
  assert.notEqual(tray(copy)[0].id,loaf.id)
})

test('mills cannot process loose or distant grain, share the same wheat stock and leave its last unit',()=>{
  const w=world()
  w.houses.push({id:'h1',x:925,y:535,complete:true})
  w.workshops={s1:{mill:{time:0,uses:0}},h1:{mill:{time:0,uses:0}}}
  w.time=100
  const wheat={x:850,y:350,type:'wheat',amount:2}
  w.nodes=[{...wheat,x:2400,amount:10},{...wheat,dropped:true,amount:8},wheat]
  bakeSurplus(w)
  assert.deepEqual(w.nodes.map(n=>n.amount),[10,8,1,1])
  assert.equal(w.nodes[3].type,'bread')
  assert.equal(w.workshops.h1.mill.uses,0)
})

test('pumps speed up food only, with a radius and no stacking or extra stock',()=>{
  const w=world(),[a]=w.agents
  a.inventory.pump=1
  assert.ok(decide(w,0,fit('pump')))
  const pumps=activePumps(w)
  const node=(type,x=pumpRadius)=>({type,x:a.x+x,y:a.y,growth:0,max:3,amount:0})
  const crop=node('wheat'),far=node('apple',pumpRadius+1),stone=node('stone'),water=node('water')
  const overlap=[...pumps,...pumps]
  for(const n of [crop,far,stone,water])grow(n,9,overlap)
  assert.equal(crop.growth,18/34)
  assert.equal(far.growth,9/34)
  assert.equal(stone.growth,9/53)
  assert.equal(water.growth,9/11)
  grow(crop,8,overlap)
  assert.equal(crop.amount,1)
  assert.equal(pumps[0].pump.uses,1)
})

test('repeated local harvest slows replenishment until a full source lies fallow',()=>{
  const local={type:'apple',growth:0,amount:0,max:1}
  const wild={...local,zone:'-1,0'},water={...local,type:'water'}
  for(const n of [local,wild]){grow(n,34);n.amount--;grow(n,34)}
  assert.equal(local.amount,0)
  assert.equal(wild.amount,1)
  assert.equal(wild.strain,undefined)
  grow(water,11)
  assert.equal(water.strain,undefined)
  grow(local,10)
  assert.equal(local.amount,1)
  assert.ok(local.strain>0)
  grow(local,100)
  assert.equal(local.strain,undefined)
  assert.equal(local.amount,local.max)
})

test('double frontier harvest needs two units and two free slots, excluding water and loose goods',()=>{
  const a={inventory:{}},node={type:'fish',zone:'0,-1',amount:3}
  assert.equal(gatherUnits(a,node),2)
  for(const override of [{zone:undefined},{amount:1},{dropped:true},{type:'water'},{type:'ore'}])
    assert.equal(gatherUnits(a,{...node,...override}),1)
  a.inventory.ore=CAPACITY-1
  assert.equal(gatherUnits(a,node),1)
})

test('a loaded cart saves half the walking cost of an empty pack, independently of a sled',()=>{
  const cost=(inventory,sled=0)=>{
    const w=world(),[a]=w.agents
    Object.assign(a,{inventory,sledRemaining:sled})
    assert.ok(decide(w,0,{action:'move',x:a.x,y:a.y+125}))
    step(w,1)
    assert.ok(a.stats.distance>45)
    return 78-a.energy
  }
  const base=cost({}),loaded=cost({stone:5}),cart=cost({stone:5,cart:1})
  assert.ok(Math.abs((base-cart)*.8-(loaded-base))<.00001)
  assert.equal(cost({cart:1},3000),cart)
})

test('path suggestions stay within sight and do not reveal the destination region',()=>{
  const w=world(),[a]=w.agents
  Object.assign(a,{x:617,y:75})
  const paths=perceive(w,a).terrain.paths
  assert.ok(paths.some(p=>p.y<0))
  for(const p of paths){
    assert.deepEqual(Object.keys(p),['x','y'])
    assert.ok(visible(w,a,p))
    assert.ok(passable(w,p.x,p.y))
  }
})

test('migration protects remembered, harvested and dormant stocks but upgrades unseen buffered regions',()=>{
  const w=world(),[a]=w.agents
  delete w.economyVersion
  const keys=['9,9','10,9','11,9','12,9']
  w.live=keys
  w.nodes=keys.map((zone,i)=>({...chunk(0,9+i,9,false).resources[2],id:'r'+zone+':2',zone,growth:0}))
  w.seed=0
  for(const n of w.nodes)n.amount=n.max
  a.learning.places.push({...w.nodes[1]})
  w.nodes[2].amount--
  w.sleeping={'2,9':{at:0,stocks:{},beasts:[]}}
  prepareEconomy(w)
  assert.equal(w.nodes[0].type,'pearl')
  assert.deepEqual(w.legacyRegions,{'10,9':true,'11,9':true,'2,9':true})
  assert.equal(w.nodes[2].amount,w.nodes[2].max-1)
  const saved=structuredClone(w)
  prepareEconomy(w)
  assert.deepEqual(w,saved)
  Object.assign(a,{x:11*512+200,y:9*512+200})
  stream(w)
  assert.equal(w.nodes.find(n=>n.id==='r11,9:2').amount,saved.nodes[2].amount)
})
