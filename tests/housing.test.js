import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor,sheltered} from '../public/sim.js'
import {shelters,spawns} from '../public/map.js'
import {passable,trail} from '../public/land.js'
import {canSee} from '../public/distress.js'
import {possessions} from '../public/experience.js'
import {chunk} from '../public/frontier.js'
import {availablePlots,freePlot,housingSnapshot,HOUSING} from '../public/housing.js'

const plot={x:444,y:386}
const build={action:'build',...plot}
const work={action:'work',target:'h1'}
const materials=()=>({wood:HOUSING.wood,stone:HOUSING.stone})
function world(count=1) {
  const w=createWorld({discovery:false,count,seed:71})
  for(const a of w.agents)Object.assign(a,{...plot,x:plot.x+190*a.id,controlled:true,energy:95,
    inventory:materials(),belongings:[]})
  step(w,0)
  w.beasts=[]
  return w
}

test('one starter cottage and a known recipe appear without granting an unearned house',()=>{
  const w=world(),[a]=w.agents
  assert.equal(shelters.length,1)
  assert.ok(sheltered(w,shelters[0]))
  assert.equal(sheltered(w,a),false)
  assert.deepEqual(w.houses,[])
  const before=structuredClone(w)
  const snapshot=JSON.parse(promptFor(w,0).split('\nWorld data\n')[1])
  assert.deepEqual(snapshot.housing,housingSnapshot(w,a))
  assert.deepEqual(snapshot.housing.recipe,{wood:2,stone:1,seconds:18,shift:6,cost:1})
  assert.ok(snapshot.housing.plots.length)
  for(const [x,y] of snapshot.housing.plots)assert.ok(freePlot(w,a,x,y))
  assert.deepEqual(w,before)
  delete w.houses
  step(w,0)
  assert.deepEqual(w.houses,[])
  assert.equal(sheltered(w,a),false)
})

test('placement considers the entire footprint, other residents, roads, supplies and wildlife',()=>{
  const w=world(2),[a,b]=w.agents
  assert.equal(freePlot(w,a,plot.x,plot.y),true)
  for(const [x,y] of [[781,251],[476,480],[757,551],[175,230],[617,108],[993,956],
      [1420,538],[265,289],[1000,130],[420,495],[205,714],[650,369]])
    assert.equal(freePlot(w,a,x,y),false,'occupied '+x+','+y)
  b.x=plot.x+50
  b.y=plot.y-90
  assert.equal(freePlot(w,a,plot.x,plot.y),false)
  b.x=690
  w.beasts=[{...plot,health:100}]
  assert.equal(freePlot(w,a,plot.x,plot.y),false)
  w.beasts=[]
  w.nodes.push({...plot,amount:0,type:'wood'})
  assert.equal(freePlot(w,a,plot.x,plot.y),false)
})

test('construction keeps rebirth points clear and cannot wall in a neighbor arriving during delivery',()=>{
  const w=world(2),[a,b]=w.agents
  const {x,y}=spawns[6]
  assert.equal(freePlot(w,a,x-45,y+20),false)
  a.y+=82
  assert.ok(decide(w,0,build))
  step(w,.5)
  Object.assign(b,{x:plot.x,y:plot.y-70})
  step(w,2)
  assert.equal(w.houses.length,0)
  assert.deepEqual(a.inventory,materials())
  assert.ok(passable(w,b.x,b.y))
  assert.match(a.memory[0].text,/occupied|unsuitable/)
})

test('a foundation immediately blocks walking and sight while leaving a clear doorstep',()=>{
  const w=world(2),[a,b]=w.agents
  Object.assign(b,{x:330,y:330})
  const across={x:554,y:b.y}
  assert.ok(canSee(w,b,across))
  assert.ok(decide(w,0,build))
  assert.ok(passable(w,a.x,a.y))
  assert.ok(canSee(w,a,{x:a.x-62,y:a.y}))
  assert.equal(canSee(w,b,across),false)
  assert.equal(passable(w,a.x,b.y),false)
  assert.equal(decide(w,1,{action:'move',x:a.x,y:b.y}),false)
  step(w,1)
  // Near enough to work, but around the corner from the door.
  Object.assign(b,{x:plot.x-51,y:plot.y-36})
  assert.ok(passable(w,b.x,b.y))
  assert.ok(decide(w,1,work))
  assert.equal(b.construction,undefined)
  assert.deepEqual(b.path.at(-1),plot)
  step(w,3)
  assert.ok(w.houses[0].contributors[b.id]>0)
})

test('a journey already in progress detours around new walls, including across a reload',()=>{
  const w=world(2),[a,b]=w.agents
  const start={x:330,y:330},goal={x:554,y:330}
  Object.assign(b,start)
  assert.ok(decide(w,1,{action:'move',...goal}))
  assert.deepEqual(b.path,[goal])
  step(w,.3)
  assert.ok(decide(w,0,build))
  const copy=JSON.parse(JSON.stringify(w))
  for(const v of [w,copy]){
    const walker=v.agents[1]
    step(v,.1)
    assert.ok(walker.path.length>1)
    assert.deepEqual(walker.path.at(-1),goal)
    for(let i=0;i<100 && walker.moving;i++){
      step(v,.1)
      assert.ok(passable(v,walker.x,walker.y))
    }
    assert.equal(walker.x,goal.x)
    assert.equal(walker.y,goal.y)
    assert.ok(walker.stats.distance>goal.x-start.x)
    step(v,2)
    assert.ok(decide(v,1,{action:'move',...start}))
    assert.ok(walker.path.length>1)
  }
  assert.deepEqual(copy,w)
  assert.ok(passable(world(),a.x,330),'no geometry leaked into another world')
})

test('unavailable materials, energy, plots and site IDs never charge the villager',()=>{
  for(const [command,changes] of [
    [build,{inventory:{wood:1,stone:1}}],[build,{inventory:{wood:2}}],
    [build,{energy:0}],[{...build,x:444.9},{}],[{...build,y:Infinity},{}],
    [{...build,x:2300},{}],[{action:'build'},{}],[{action:'build',...shelters[0]},{}],[work,{}]
  ]){
    const w=world(),[a]=w.agents
    Object.assign(a,changes)
    const inventory={...a.inventory}
    assert.equal(decide(w,0,command),false)
    assert.equal(a.moving,false)
    assert.deepEqual(a.inventory,inventory)
    assert.equal(w.houses.length,0)
    assert.equal(a.construction,undefined)
  }
})

test('a started shift charges actual seconds and persists across a reload without giving shelter early',()=>{
  const w=world(),[a]=w.agents
  a.inventory.apple=1
  assert.ok(decide(w,0,build))
  assert.deepEqual(a.inventory,{apple:1})
  assert.deepEqual(possessions(a).map(p=>p.item),['apple'])
  const [h]=w.houses
  assert.equal(h.progress,0)
  assert.equal(h.complete,false)
  assert.equal(decide(w,0,work),false)
  step(w,2.5)
  assert.equal(h.progress,2.5)
  assert.equal(h.contributors[0],2.5)
  assert.ok(Math.abs(a.energy-(95-2.5*(1+.32)))<1e-6)
  assert.equal(sheltered(w,a),false)
  const restored=JSON.parse(JSON.stringify(w))
  for(const v of [w,restored]){
    step(v,4)
    assert.equal(v.houses[0].progress,6)
    assert.equal(v.agents[0].construction,undefined)
    assert.ok(decide(v,0,work))
    step(v,6)
    assert.equal(v.houses[0].progress,12)
    assert.ok(decide(v,0,work))
    step(v,5.9)
    assert.equal(sheltered(v,v.agents[0]),false)
    step(v,.1)
    assert.ok(sheltered(v,v.agents[0]))
    assert.ok(v.houses[0].complete)
    assert.equal(v.houses[0].contributors[0],18)
    assert.equal(v.events.filter(e=>e.type==='house').length,1)
    assert.equal(decide(v,0,work),false)
  }
  assert.deepEqual(restored,w)
  assert.equal(h.completed,18.5)
  assert.deepEqual(housingSnapshot(w,a).nearby[0],{id:'h1',...plot,builder:0,progress:18,complete:true,
    occupants:[0],available:2})
})

test('helpers share the labor, and a completed house is a move and shelter destination for everyone',()=>{
  const w=world(2),[a,b]=w.agents
  b.inventory={}
  assert.ok(decide(w,0,build))
  step(w,6)
  b.x=plot.x+62
  assert.ok(decide(w,0,work))
  assert.ok(decide(w,1,work))
  step(w,6)
  const [h]=w.houses
  assert.deepEqual(h.contributors,{0:12,1:6})
  assert.equal(a.construction,undefined)
  assert.equal(b.construction,undefined)
  assert.equal(h.complete,true)
  assert.equal(sheltered(w,b),true)
  assert.equal(w.events.filter(e=>e.type==='house').length,1)
  b.x=plot.x+136
  assert.ok(decide(w,1,{action:'move',target:'h1'}))
  assert.deepEqual(b.path.at(-1),plot)
  step(w,5)
  assert.equal(sheltered(w,b),true)
  b.x=plot.x+136
  assert.ok(decide(w,1,{action:'rest',target:'shelter'}))
  assert.deepEqual(b.path.at(-1),plot)
})

test('three concurrent shifts stop at completion and the new shelter supplies the real meal bonus',()=>{
  const w=world(3),[a,b,c]=w.agents
  assert.ok(decide(w,0,build))
  step(w,6)
  b.x=plot.x+62
  c.x=plot.x-62
  for(const person of w.agents)assert.ok(decide(w,person.id,work))
  step(w,4)
  const [h]=w.houses
  assert.equal(h.progress,18)
  assert.deepEqual(h.contributors,{0:10,1:4,2:4})
  assert.ok(w.agents.every(p=>p.ready && !p.construction))
  assert.equal(w.events.filter(e=>e.type==='house').length,1)
  a.energy=30
  a.inventory.apple=1
  assert.ok(decide(w,a.id,{action:'eat',item:'apple'}))
  assert.equal(a.energy,30+26*1.25)
})

test('a model command authorizes one shift and never automatically chooses the next',()=>{
  const w=world(),[a]=w.agents
  w.decisionMode='codex'
  a.energy=23
  assert.ok(decide(w,0,build))
  step(w,13)
  assert.equal(w.houses[0].progress,6)
  assert.ok(a.ready)
  assert.equal(a.stats.counts.work,undefined)
  assert.ok(decide(w,0,work))
  step(w,8)
  assert.equal(w.houses[0].progress,12)
  assert.equal(a.stats.counts.work,1)
  assert.equal(sheltered(w,a),false)
})

test('auto-walk rechecks occupancy and materials at the entrance before spending',()=>{
  const w=world(2),[a,b]=w.agents
  Object.assign(a,{x:444,y:448})
  Object.assign(b,{x:307,y:537})
  assert.ok(decide(w,0,build))
  assert.ok(decide(w,1,build))
  assert.deepEqual(w.houses,[])
  assert.deepEqual(a.inventory,materials())
  assert.deepEqual(b.inventory,materials())
  step(w,6)
  assert.equal(w.houses.length,1)
  assert.equal(w.houses[0].builder,0)
  assert.deepEqual(a.inventory,{})
  assert.deepEqual(b.inventory,materials())
  assert.match(b.memory[0].text,/occupied|unsuitable/)
  assert.equal(freePlot(w,a,plot.x+90,plot.y),false)

  const v=world(2),[victim,neighbor]=v.agents
  Object.assign(victim,{x:444,y:468})
  Object.assign(neighbor,{x:376,y:468,inventory:{}})
  assert.ok(decide(v,0,build))
  assert.ok(decide(v,1,{action:'steal',target:'0',item:'wood'}))
  step(v,3)
  assert.equal(v.houses.length,0)
  assert.deepEqual(victim.inventory,{wood:1,stone:1})
  assert.deepEqual(neighbor.inventory,{wood:1})
})

test('a collapse and rebirth leave unfinished labor on site without running phantom shifts',()=>{
  const w=world(),[a]=w.agents
  assert.ok(decide(w,0,build))
  step(w,1)
  a.energy=.2
  step(w,.3)
  const [h]=w.houses
  assert.ok(h.progress>1 && h.progress<1.2)
  assert.equal(a.energy,0)
  assert.equal(a.construction,undefined)
  assert.equal(sheltered(w,h),false)
  const saved=h.progress
  a.health=.1
  step(w,10)
  assert.equal(a.lives,2)
  assert.equal(h.progress,saved)
  assert.equal(h.complete,false)
  assert.equal(a.construction,undefined)
})

test('a frontier house survives terrain unloading and its roof never overlaps features or trails',()=>{
  const w=world(),[a]=w.agents
  Object.assign(a,{x:1760,y:735})
  step(w,0)
  const tile=chunk(w.seed,3,1)
  for(const p of [...tile.roads,...tile.features,...tile.lairs,...tile.resources])
    assert.equal(freePlot(w,a,Math.round(p.x),Math.round(p.y)),false)
  const location=availablePlots(w,a).find(p=>p.x>1536)
  assert.ok(location)
  Object.assign(a,location)
  step(w,0)
  w.beasts=[]
  const west={alive:true,x:a.x-60,y:a.y-55},east={x:a.x+60,y:west.y}
  assert.ok(canSee(w,west,east))
  assert.deepEqual(trail(w,west,east),[east])
  assert.ok(decide(w,0,{action:'build',...location}))
  assert.equal(canSee(w,west,east),false)
  assert.ok(trail(w,west,east).length>1)
  step(w,6)
  for(let i=0;i<2;i++){
    assert.ok(decide(w,0,work))
    step(w,6)
  }
  Object.assign(a,{x:-5000,y:-8000})
  step(w,0)
  assert.ok(w.houses[0].complete)
  assert.ok(!w.live.includes('3,1'))
  const copy=JSON.parse(JSON.stringify(w))
  Object.assign(copy.agents[0],location)
  step(copy,0)
  assert.ok(sheltered(copy,location))
  assert.ok(passable(copy,location.x,location.y))
  assert.equal(passable(copy,location.x,west.y),false)
  assert.equal(canSee(copy,west,east),false)
  assert.ok(trail(copy,west,east).length>1)
  assert.equal(freePlot(copy,copy.agents[0],location.x,location.y),false)
})
