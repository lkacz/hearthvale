import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,addAgent,step} from '../public/sim.js'
import {spawns} from '../public/map.js'
import {home,passable,trail} from '../public/land.js'
import {comfort} from '../public/comfort.js'
import {withinNotice} from '../public/wildlife.js'

const positions=w=>w.agents.map(({x,y})=>({x,y}))
const residents=w=>w.agents.map(({name,traits,inventory,energy,health})=>({name,traits,inventory,energy,health}))
const scattered=(seed,count=10)=>createWorld({seed,count,start:'scattered'})

test('omitting the start option preserves the original village positions and seeded world',()=>{
  const w=createWorld({seed:77})
  assert.deepEqual(positions(w),spawns)
  assert.deepEqual(createWorld({seed:77,start:'village'}),w)
})

test('scattering uses the seed without changing the villagers or consuming their random stream',()=>{
  assert.notDeepEqual(positions(scattered(0)),positions(scattered(1)))
  for(const discovery of [true,false]){
    const options={seed:0xffffffff,discovery}
    const village=createWorld(options)
    const outside=createWorld({...options,start:'scattered'})
    assert.deepEqual(positions(outside),positions(scattered(options.seed)))
    assert.deepEqual(residents(outside),residents(village))
    assert.equal(outside.rng,village.rng)
  }
})

test('scattered villagers have distinct walkable starts outside town and local supplies, even at capacity',()=>{
  for(const [seed,count] of [[0,1],[77,10],[216,100]]){
    const w=scattered(seed,count),zones=new Set()
    assert.equal(w.agents.length,count)
    for(const [i,a] of w.agents.entries()){
      assert.ok(!home(a.x,a.y))
      assert.ok(passable(w,a.x,a.y))
      assert.ok(!w.beasts.some(b=>withinNotice(b,a)))
      for(const b of w.agents.slice(0,i))assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=64)
      const zone=Math.floor(a.x/512)+','+Math.floor(a.y/512)
      zones.add(zone)
      assert.ok(w.nodes.some(n=>n.zone===zone && n.amount>0 && trail(w,a,n)))
    }
    assert.ok(zones.size>=Math.min(count,10))
  }
})

test('arrival events and memories use the real start without credit for walking or exploration',()=>{
  const w=scattered(17)
  for(const a of w.agents){
    const join=w.events.find(e=>e.type==='join' && e.agentId===a.id)
    assert.deepEqual([join.x,join.y],[Math.floor(a.x),Math.floor(a.y)])
    assert.match(join.text,/wilderness/)
    assert.ok(a.memory.some(m=>m.text===join.text))
    assert.deepEqual(a.learning.places,[])
    assert.deepEqual(a.recipes,[])
    assert.equal(a.stats.distance,0)
    assert.ok(!a.stats.counts.explore)
    const {exploring,relief}=comfort(w,a)
    assert.equal(exploring,0)
    assert.equal(relief,0)
  }
})

test('a saved start is not rolled again, and scattering does not change later arrivals or rebirths',()=>{
  const original=scattered(71,1)
  const w=JSON.parse(JSON.stringify(original))
  step(w,0)
  assert.deepEqual(positions(w),positions(original))
  const [a]=w.agents
  Object.assign(a,{alive:false,respawnAt:.1})
  step(w,.1)
  assert.equal(a.lives,2)
  assert.ok(home(a.x,a.y))
  const newcomer=addAgent(w)
  assert.ok(home(newcomer.x,newcomer.y))
})
