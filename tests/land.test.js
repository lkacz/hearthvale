import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,step,decide,promptFor,sheltered} from '../public/sim.js'
import {chunk,regionAt} from '../public/frontier.js'
import {passable,stream,preview,trail,waypoints} from '../public/land.js'

function wanderer(seed=33) {
  const w=createWorld({discovery:false,count:1,seed})
  Object.assign(w.agents[0],{controlled:true,inventory:{},energy:100})
  return w
}
function validatePath(w,a,b) {
  const path=trail(w,a,b)
  assert.ok(path,'No path from '+JSON.stringify(a)+' to '+JSON.stringify(b))
  let p=a
  for(const q of path) {
    const n=Math.ceil(Math.hypot(p.x-q.x,p.y-q.y))
    for(let i=1;i<=n;i++)assert.ok(passable(w,p.x+i*(q.x-p.x)/n,p.y+i*(q.y-p.y)/n))
    p=q
  }
  assert.equal(p.x,b.x)
  assert.equal(p.y,b.y)
}

test('all five village exits connect to the regional paths in both directions',()=>{
  const gates=[[0,230,-1,0],[0,716,-1,1],[1536,535,3,1],[617,0,1,-1],[993,1024,1,2]]
  for(const seed of [0,71,355]) {
    const w=wanderer(seed)
    for(const [x,y,i,j] of gates){
      const center=chunk(seed,i,j).center
      assert.ok(passable(w,x,y))
      validatePath(w,w.agents[0],center)
      const entry=waypoints(w,center).find(p=>regionAt(seed,p.x,p.y)==='Hearthvale')
      assert.ok(entry)
      validatePath(w,center,entry)
    }
  }
})

test('successive decisions actually traverse distant regions, with finite active state',()=>{
  const w=wanderer()
  const [a]=w.agents
  for(let i=1;i<=16;i++) {
    // Isolate navigation from hunger and encounters for this journey.
    a.energy=100
    a.health=100
    const to=chunk(w.seed,1,-i).center
    assert.ok(decide(w,0,{action:'move',...to}))
    for(let t=0;t<500 && !a.ready;t++){
      step(w,.1)
      assert.ok(passable(w,a.x,a.y))
    }
    assert.ok(a.ready)
    assert.ok(Math.hypot(a.x-to.x,a.y-to.y)<10)
    assert.ok(a.energy<100)
    assert.ok(w.live.length<=9)
    assert.ok(w.nodes.length<=18+9*6)
  }
  assert.ok(a.y< -7500)
  assert.ok(a.stats.counts.explore>1)
  assert.ok(a.stats.distance>8000)
  assert.ok(!decide(w,0,{action:'move',x:10**12,y:0}))
})

test('the atlas cannot change stocks, creature state, available actions or randomness',()=>{
  const w=wanderer(71)
  const before=JSON.stringify(w)
  const view=preview(w,543190,-733401,545100,-731000)
  assert.ok(view.nodes.some(n=>n.x>543190))
  assert.ok(view.beasts.some(b=>b.y< -731000))
  assert.equal(JSON.stringify(w),before)
  const saved=JSON.parse(before)
  step(w,10)
  step(saved,10)
  assert.deepEqual(w,saved)
})

test('depleted sources regrow while sleeping and a retreating beast stays absent across save and return',()=>{
  const w=wanderer()
  const [a]=w.agents
  const p=w.nodes.find(n=>n.zone && n.type!=='water')
  const beast=w.beasts.find(b=>b.zone)
  p.amount=0
  p.growth=.3
  beast.health=0
  beast.returnAt=125
  const to=preview(w,-8270,8800,-6900,10120).camps.find(c=>c.x< -6500)
  assert.ok(to)
  Object.assign(a,{x:to.x,y:to.y})
  stream(w)
  assert.ok(!w.nodes.some(n=>n.id===p.id))
  assert.ok(!w.beasts.some(b=>b.id===beast.id))
  step(w,46)
  const copy=JSON.parse(JSON.stringify(w))
  Object.assign(copy.agents[0],{x:633,y:405})
  stream(copy)
  assert.equal(copy.nodes.find(n=>n.id===p.id).amount,1)
  assert.equal(copy.beasts.find(b=>b.id===beast.id).health,0)
  step(copy,84)
  assert.equal(copy.beasts.find(b=>b.id===beast.id).health,100)
})

test('legacy saves add terrain, personal knowledge and nearby camp shelter without losing the journal',()=>{
  const w=wanderer(71)
  const [a]=w.agents
  a.journal=[{text:'A remembered observation'}]
  w.nodes=w.nodes.filter(n=>!n.zone)
  for(const k of ['live','beasts','camps','sleeping','growthTime','footprint'])delete w[k]
  delete a.recipes
  delete a.tips
  step(w,0)
  assert.ok(a.recipes.includes('porridge'))
  assert.ok(w.beasts.length>=2)
  assert.ok(w.camps.length)
  Object.assign(a,{x:w.camps[0].x,y:w.camps[0].y})
  assert.ok(sheltered(w,a))
  const prompt=promptFor(w,0)
  assert.match(prompt,/Wildlife/)
  assert.match(prompt,/porridge/)
  assert.ok(a.journal.some(e=>e.text==='A remembered observation'))
  assert.equal(JSON.parse(prompt.split('\nWorld data\n')[1]).region,regionAt(w.seed,a.x,a.y))
})
