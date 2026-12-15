import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor,FOOD} from '../public/sim.js'
import {startModel} from '../public/control.js'
import {ALTAR} from '../public/map.js'
import {put,possessions,packSize,CAPACITY} from '../public/experience.js'

// Keep real travel, inventory, observation and settlement, with no autonomous
// choices between commands. The second villager can see the altar, the third cannot.
function village({seed=123,discovery=true,count=1,offset=0}={}){
  const w=createWorld({count,seed,discovery})
  startModel(w,w.agents.map(a=>a.id))
  for(const a of w.agents)Object.assign(a,{
    x:ALTAR.x+[offset,90,320][a.id],y:ALTAR.y,energy:29,health:43,inventory:{},belongings:[]
  })
  step(w,0)
  w.beasts=[]
  return w
}
const reload=w=>JSON.parse(JSON.stringify(w))
const view=(w,id=0)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
const place=item=>({action:'drop',target:ALTAR.id,item})
const ground=w=>w.nodes.filter(n=>n.dropped)

function restored(w,free){
  const [a]=w.agents
  assert.equal(a.health,100)
  assert.equal(a.energy,100)
  assert.equal(packSize(a),CAPACITY)
  assert.equal(w.altar.count,1)
  const meals=possessions(a).filter(p=>p.source==='altar')
  assert.equal(meals.length,free)
  for(const p of meals){
    assert.ok(Object.hasOwn(FOOD,p.item) && p.item!=='water')
    assert.equal(p.time,w.altar.lastAt)
  }
  return meals
}

for(const discovery of [true,false]){
  test((discovery?'discovery':'reference')+' restores both meters and fills only free slots after one offering',()=>{
    for(const item of ['crystal','amber','pearl']){
      const w=village({discovery}),a=w.agents[0]
      put(a,'ore','gathered',0)
      put(a,'water','starting',0)
      put(a,item,'gift',0,1)
      const kept=structuredClone(possessions(a))
      put(a,item,'gathered',0)
      assert.ok(decide(w,0,{action:'drop',item}))
      restored(w,CAPACITY-kept.length)
      assert.deepEqual(possessions(a).filter(p=>p.source!=='altar'),kept)
      assert.deepEqual(ground(w),[])
      assert.equal(a.stats.counts.drop,1)
      assert.equal(w.altar.lastAt,w.time)
    }
  })
}

test('a targeted drop at exactly 32 units rescues an exhausted villager with a full pack immediately',()=>{
  const w=village({offset:32}),a=w.agents[0]
  for(let i=1;i<CAPACITY;i++)put(a,'stone','gathered',0)
  put(a,'amber','gathered',0)
  a.energy=0
  step(w,.1)
  assert.ok(a.distress)
  assert.ok(decide(w,0,place('amber')))
  assert.equal(a.moving,false)
  assert.equal(a.x,ALTAR.x+32)
  restored(w,1)
  assert.equal(a.inventory.stone,CAPACITY-1)
  assert.equal(a.inventory.amber,undefined)
  assert.equal(a.distress,undefined)
  assert.equal(a.stats.counts.relief,1)
})

test('targeted placement pays only on arrival, reproduces across a mid-trip save and varies with the seed',()=>{
  const draws=new Set()
  for(const seed of [0,7,90,198]){
    const w=village({offset:165,seed}),a=w.agents[0]
    put(a,'crystal','gathered',0)
    assert.ok(decide(w,0,place('crystal')))
    step(w,1)
    assert.ok(a.moving && a.energy<29)
    assert.equal(a.inventory.crystal,1)
    assert.equal(w.altar,undefined)
    const replay=reload(w)
    for(const world of [w,replay]){
      for(let t=0;t<80 && !world.altar;t++)step(world,.1)
      const meals=restored(world,CAPACITY)
      draws.add(meals.map(m=>m.item).join(','))
      assert.equal(world.agents[0].inventory.crystal,undefined)
      assert.deepEqual(ground(world),[])
      step(world,4)
      assert.equal(world.altar.count,1)
    }
    assert.deepEqual(replay.altar,w.altar)
    assert.deepEqual(replay.agents[0].belongings,a.belongings)
    assert.equal(replay.rng,w.rng)
  }
  assert.ok(draws.size>1)
})

test('neither a fresh prompt nor a close inspection discloses the accepted goods or the effect',()=>{
  const w=village({count:3})
  assert.doesNotMatch(promptFor(w,2),/altar|landmark/i)
  const [instructions]=promptFor(w,0).split('\nWorld data\n')
  assert.doesNotMatch(instructions,/altar|pearl|amber|crystal|sacrifice|offering|blessing|refill/i)
  assert.deepEqual(view(w).landmarks,[{id:ALTAR.id,x:ALTAR.x,y:ALTAR.y}])
  assert.ok(decide(w,0,{action:'observe',target:ALTAR.id}))
  step(w,1.5)
  const [detail]=view(w).observations
  assert.equal(detail.kind,'landmark')
  assert.equal(detail.id,ALTAR.id)
  assert.doesNotMatch(JSON.stringify(detail),/pearl|amber|crystal|health|energy|food|sacrifice|offering|refill/i)
  assert.equal(w.altar,undefined)
})

test('a personal trial records the offering and its outcome, while witnesses see only the visible drop',()=>{
  const w=village({count:3}),[a]=w.agents
  put(a,'pearl','gathered',0)
  assert.ok(decide(w,0,{action:'drop',item:'pearl'}))
  step(w,2.1)
  const saved=reload(w)
  const [sample]=view(saved).learning.recent
  assert.equal(sample.action,'drop')
  assert.equal(sample.target,ALTAR.id)
  assert.equal(sample.item,'pearl')
  assert.equal(sample.ok,true)
  assert.ok(sample.health>0 && sample.energy>0)
  assert.deepEqual(sample.lost,{pearl:1})
  assert.deepEqual(sample.gained,a.inventory)
  const near=view(saved,1),far=view(saved,2)
  assert.deepEqual(near.witnessed,[{time:0,who:0,name:a.name,action:'drop',item:'pearl'}])
  assert.deepEqual(near.learning.recent,[])
  assert.equal(far.witnessed,undefined)
  assert.doesNotMatch(JSON.stringify([near,far]),/pack filled|reached 100|"source":"altar"|"lastAt"|blessing/i)
  assert.doesNotMatch(JSON.stringify(far),/altar|pearl/i)
})

test('guessed landmark IDs give the same failure as absent IDs, even when carrying a valuable',()=>{
  const reject=target=>{
    const w=village({offset:320}),a=w.agents[0]
    put(a,'crystal','gathered',0)
    assert.equal(decide(w,0,{...place('crystal'),target}),false)
    assert.equal(a.moving,false)
    assert.equal(w.altar,undefined)
    assert.deepEqual(a.inventory,{crystal:1})
    assert.deepEqual(ground(w),[])
    assert.deepEqual(view(w).learning.places.filter(p=>p.type==='landmark'),[])
    return view(w).learning.recent[0].reason
  }
  assert.equal(reject(ALTAR.id),reject('unseen'))
})

test('missing goods have no effect and ordinary placements remain recoverable on the ground',()=>{
  const w=village(),a=w.agents[0]
  put(a,'ore','gathered',0)
  assert.equal(decide(w,0,place('pearl')),false)
  assert.deepEqual(a.inventory,{ore:1})
  step(w,1)
  const before=[a.health,a.energy,w.rng]
  assert.ok(decide(w,0,place('ore')))
  assert.deepEqual([a.health,a.energy,w.rng],before)
  assert.equal(w.altar,undefined)
  assert.deepEqual(a.inventory,{})
  assert.equal(ground(w).length,1)
  const [loose]=ground(w)
  assert.equal(loose.type,'ore')
  step(w,2)
  assert.ok(decide(w,0,{action:'gather',target:loose.id}))
  assert.deepEqual(a.inventory,{ore:1})
})

test('ordinary drops and offerings of the same item are learned as separate outcomes',()=>{
  const w=village({offset:33}),a=w.agents[0]
  put(a,'amber','gathered',0)
  put(a,'amber','gathered',0)
  assert.ok(decide(w,0,{action:'drop',item:'amber'}))
  assert.equal(w.altar,undefined)
  assert.equal(ground(w)[0].type,'amber')
  step(w,2)
  assert.ok(decide(w,0,place('amber')))
  step(w,6)
  const drops=a.learning.results.filter(r=>r.action==='drop' && r.item==='amber')
  assert.equal(drops.length,2)
  assert.ok(drops.some(r=>r.target===ALTAR.id && r.meanEnergy>0))
  assert.ok(drops.some(r=>!r.target && r.meanEnergy<0))
  assert.equal(ground(w)[0].amount,1)
})

test('a remembered site remains usable, but a stolen offering is rechecked on arrival',()=>{
  const w=village({count:2}),[a,b]=w.agents
  assert.ok(decide(w,0,{action:'observe',target:ALTAR.id}))
  step(w,2)
  a.x=ALTAR.x+320
  b.x=a.x+65
  a.energy=80
  put(a,'pearl','gathered',w.time)
  assert.equal(view(w).landmarks,undefined)
  assert.ok(decide(w,0,place('pearl')))
  assert.ok(a.moving)
  assert.ok(decide(w,1,{action:'steal',item:'pearl',target:'0'}))
  step(w,10)
  assert.ok(a.ready && !a.moving)
  assert.deepEqual(b.inventory,{pearl:1})
  assert.deepEqual(a.inventory,{})
  assert.equal(w.altar,undefined)
  assert.equal(view(w).learning.recent[0].ok,false)
})
