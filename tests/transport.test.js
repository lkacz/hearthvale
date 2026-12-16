import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor} from '../public/sim.js'
import {tripCost} from '../public/foresight.js'
import {packSize,packPossessions,possessions,take,put,fitsPack} from '../public/experience.js'
import {vehicle,availableVehicles,preferVehicle} from '../public/transport.js'
import {travelSeconds,walkDistance} from '../public/benefits.js'
import {recipeTier} from '../public/exchange.js'
import {selectLanguage} from '../public/language.js'
import {t} from '../public/i18n.js'

function setup(...bags){
  const w=createWorld({count:bags.length,seed:71,discovery:true})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:444+20*a.id,y:386,energy:85,
    inventory:bags[a.id],belongings:[]})
  w.beasts=[]
  step(w,0)
  return w
}
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,'expected '+y+', got '+x)
const api={distance:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),load:packSize}
const view=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])

test('a bicycle is discoverable in two stages and travels with a gift without teaching the recipient',()=>{
  const w=setup({wood:1,fiber:1,ore:1},{stone:6})
  const [a,b]=w.agents
  assert.doesNotMatch(promptFor(w,0),/bicycle/)
  assert.equal(recipeTier('bicycle'),2)
  assert.ok(decide(w,0,{action:'discover',item:'fiber',want:'wood'}))
  step(w,3.1)
  assert.equal(vehicle(a),'cart')
  assert.equal(packSize(a),1)
  assert.ok(decide(w,0,{action:'discover',item:'ore',want:'cart'}))
  step(w,3.1)
  assert.equal(vehicle(a),'bicycle')
  assert.deepEqual(a.inventory,{bicycle:1})
  assert.equal(possessions(a).length,1)
  assert.deepEqual(packPossessions(a),[])
  assert.equal(view(w,0).transport.equipped,'bicycle')
  assert.equal(view(w,0).pack.free,6)
  assert.ok(decide(w,0,{action:'give',target:'1',item:'bicycle'}))
  assert.equal(vehicle(a),undefined)
  assert.equal(vehicle(b),'bicycle')
  assert.equal(packSize(b),6)
  assert.equal(view(w,1).pack.free,0)
  assert.ok(!b.recipes.includes('bicycle'))
  assert.equal(possessions(b).find(u=>u.item==='bicycle').from,0)
  assert.equal(fitsPack(b,'cart'),false)
  assert.equal(fitsPack(b,'wood','bicycle'),false)
  assert.equal(fitsPack(b,'cart','bicycle'),true)
  assert.equal(fitsPack(b,'wood','stone'),true)
})

test('neighbors see the mount, never its range or spare vehicles, and cannot see it during rest',()=>{
  const w=setup({bicycle:1,stone:1},{})
  const [a]=w.agents
  a.sledRemaining=31
  const seen=()=>view(w,1).peers.find(other=>other.id===a.id)
  assert.equal(seen().riding,'bicycle')
  assert.doesNotMatch(JSON.stringify(seen()),/sled|stone/)
  preferVehicle(a,'sled')
  assert.equal(seen().riding,'sled')
  assert.doesNotMatch(JSON.stringify(seen()),/bicycle|sledRemaining/)
  a.action='Resting'
  assert.equal(seen().riding,undefined)
  assert.equal(view(w,0).transport.sledRemaining,31)
})

test('the selected ride survives saves, consumes one transport slot and clears when the last unit leaves',()=>{
  const w=setup({apple:1,bicycle:2,caravan:1})
  const [a]=w.agents
  a.sledRemaining=255
  assert.deepEqual(availableVehicles(a),['caravan','bicycle','sled'])
  assert.equal(vehicle(a),'caravan')
  assert.equal(preferVehicle(a,'ore'),false)
  assert.equal(preferVehicle(a,'cart'),false)
  assert.equal(preferVehicle(a,'bicycle'),true)
  const copy=JSON.parse(JSON.stringify(w)).agents[0]
  assert.equal(vehicle(copy),'bicycle')
  assert.deepEqual(packPossessions(copy).map(u=>u.item),['apple','bicycle','caravan','sled'])
  assert.equal(packSize(copy),4)
  take(copy,'bicycle')
  assert.equal(vehicle(copy),'bicycle')
  take(copy,'bicycle')
  assert.equal(vehicle(copy),'caravan')
  assert.equal(copy.preferredVehicle,undefined)
  put(copy,'bicycle','found',0)
  preferVehicle(copy,'sled')
  assert.deepEqual(packPossessions(copy).map(u=>u.item),['apple','caravan','bicycle'])
  assert.equal(vehicle(copy),'sled')
  preferVehicle(copy,undefined)
  assert.equal(vehicle(copy),'caravan')
})

test('a bicycle goes 50% faster with 65% savings per distance, matching trip costs with partial hydration and webs',()=>{
  for(const web of [0,.4,3]){
    const w=setup({stone:3,bicycle:1}),[a]=w.agents,n=w.nodes[0]
    Object.assign(a,{webbedUntil:web,hydratedUntil:.35,sledRemaining:200})
    const length=69*(1-.25*Math.min(1,web)),wet=69*(.35-.25*Math.min(.35,web))
    Object.assign(n,{x:a.x+length,y:a.y})
    const trip=tripCost(w,a,[n],false,api)
    near(trip.seconds,1)
    near(trip.cost,(length-.5*wet)*.032*.35+.32*2.8)
    const start=a.energy
    assert.ok(decide(w,0,{action:'gather',target:n.id}))
    step(w,2.9)
    near(a.stats.distance,length)
    near(start-a.energy,trip.cost+.032)
    assert.equal(a.sledRemaining,200)
    assert.equal(a.learning.recent[0].ride,'bicycle')
    assert.equal(a.learning.recent[0].load,4)
  }
})

test('a selected sled wears out partway through a tick and hands the remainder to the bicycle',()=>{
  const w=setup({bicycle:1}),[a]=w.agents,n=w.nodes[0]
  Object.assign(a,{webbedUntil:.3,hydratedUntil:.6,sledRemaining:8.75})
  preferVehicle(a,'sled')
  const length=8.75+(46*(1-.3*.25)-8.75)*1.5
  const wet=8.75+(46*(.6-.3*.25)-8.75)*1.5
  near(walkDistance(1,.3,w,a),length)
  near(travelSeconds(length,.3,w,a),1)
  Object.assign(n,{x:a.x+length,y:a.y})
  const trip=tripCost(w,a,[n],false,api)
  near(trip.seconds,1)
  near(trip.cost,.032*(8.75*.75*.5+(length-wet+(wet-8.75)*.5)*.35)+.32*2.8)
  const start=a.energy
  assert.ok(decide(w,0,{action:'gather',target:n.id}))
  step(w,2.8)
  near(a.stats.distance,length)
  near(start-a.energy,trip.cost)
  assert.equal(a.sledRemaining,0)
  assert.equal(a.preferredVehicle,undefined)
  assert.equal(vehicle(a),'bicycle')
})

test('a full pack can recover a dropped bicycle but no second one, and storage removes the travel benefit',()=>{
  const w=setup({bicycle:2},{wood:6})
  const [a,b]=w.agents
  for(let i=0;i<2;i++){
    assert.ok(decide(w,0,{action:'drop',item:'bicycle'}))
    step(w,2)
  }
  assert.equal(vehicle(a),undefined)
  const node=w.nodes.find(n=>n.dropped&&n.type==='bicycle')
  assert.ok(decide(w,1,{action:'gather',target:node.id}))
  step(w,2)
  assert.equal(vehicle(b),'bicycle')
  assert.equal(node.amount,1)
  assert.equal(decide(w,1,{action:'gather',target:node.id}),false)
  step(w,1)
  const chest=w.stores[0]
  Object.assign(b,{x:chest.x,y:chest.y})
  assert.ok(decide(w,1,{action:'store',item:'bicycle',target:chest.id}))
  assert.equal(vehicle(b),undefined)
  step(w,2)
  assert.ok(decide(w,1,{action:'withdraw',item:'bicycle',target:chest.id}))
  assert.equal(vehicle(b),'bicycle')
  assert.equal(packSize(b),6)
})

test('Polish captions describe cycling without changing inventory keys',()=>{
  selectLanguage('pl',false)
  try{
    assert.equal(t('Bicycle'),'Rower')
    assert.equal(t('bicycle'),'rower')
    assert.equal(t('cart + ore = bicycle'),'wózek + ruda = rower')
    assert.match(t('I set out on my bicycle. Over 69 px, my energy fell from 85 to 84.'),/na rowerze/)
  }finally{selectLanguage('en',false)}
})
