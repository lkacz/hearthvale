import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor} from '../public/sim.js'
import {startModel} from '../public/control.js'
import {shelters} from '../public/map.js'
import {put} from '../public/experience.js'
import {activePumps,bakeSurplus,deviceAt,pumpRadius} from '../public/industry.js'
import {grow,stream,preview} from '../public/land.js'
import {chunk} from '../public/frontier.js'

function village(count=1){
  const w=createWorld({count,seed:71,discovery:true})
  startModel(w,w.agents.map(a=>a.id))
  for(const a of w.agents)Object.assign(a,shelters[0],{inventory:{},belongings:[],energy:78})
  step(w,0)
  w.beasts=[]
  return w
}
const reload=w=>JSON.parse(JSON.stringify(w))
const view=w=>JSON.parse(promptFor(w,0).split('\nWorld data\n')[1])
const install=item=>({action:'drop',item,target:'s1'})
const tray=w=>w.nodes.find(n=>n.millId==='s1' && n.amount)

test('a granary can be built through all three tiers from raw materials in a six-slot pack',()=>{
  const w=village(),[a]=w.agents
  for(const item of ['stone','stone','ore','ore','ore','wood'])put(a,item,'gathered',w.time)
  const make=(item,want)=>{
    assert.ok(decide(w,0,want?{action:'discover',item,want}:{action:'craft',item}))
    step(w,3.2)
  }
  assert.deepEqual(view(w).knownRecipes,[])
  make('stone','ore')
  make('mill')
  make('wood','ore')
  make('pump','mill')
  for(const item of ['fiber','wheat'])put(a,item,'gathered',w.time)
  make('fiber','wheat')
  make('basket','mill')
  make('bakery','greenhouse')
  assert.deepEqual(a.inventory,{granary:1})
  assert.deepEqual(view(w).mountable,['granary'])
  assert.equal(view(w).knownRecipes.find(r=>r.item==='granary').source,'discovered')
  assert.ok(decide(w,0,install('granary')))
  const saved=reload(w)
  assert.equal(deviceAt(saved,'s1'),'granary')
  assert.deepEqual(saved.agents[0].inventory,{})
  assert.equal(view(saved).cottages.find(h=>h.id==='s1').device,'granary')
  step(saved,4.2)
  put(saved.agents[0],'clinic','crafted',saved.time)
  assert.equal(decide(saved,0,install('clinic')),false)
  assert.equal(saved.agents[0].inventory.clinic,1)
  assert.equal(deviceAt(saved,'s1'),'granary')
})

for(const [kind,factor,interval,capacity] of [
  ['greenhouse',2,60,1],['bakery',1,30,2],['granary',3,30,3],['clinic',2,0,0]
]){
  test(kind+' shares its services with visitors, processes surplus and respects the tray limit',()=>{
    const w=village(2),[maker,guest]=w.agents
    put(maker,kind,'crafted',0)
    assert.ok(decide(w,0,install(kind)))
    assert.equal(deviceAt(w,'s1'),kind)
    put(guest,'wheat','gathered',0)
    assert.ok(decide(w,1,{action:'eat',item:'wheat'}))
    assert.equal(guest.inventory.bread||0,capacity?1:0)
    step(w,3)
    Object.assign(guest,shelters[0])
    const source={type:'wheat',x:shelters[0].x+pumpRadius,y:shelters[0].y,amount:6,max:8,growth:0}
    grow(source,5,activePumps(w))
    assert.equal(source.growth,5*factor/34)
    const distant={...source,x:source.x+1,growth:0}
    const loose={...source,dropped:true,amount:10}
    w.nodes=[source,distant,loose]
    if(interval){
      w.time=interval-.01
      bakeSurplus(w)
      assert.equal(tray(w),undefined)
    }
    for(let i=1;i<=4;i++){
      w.time=i*(interval||60)
      bakeSurplus(w)
      const loaves=Math.min(i,capacity)
      assert.equal(tray(w)?.amount||0,loaves)
      assert.equal(source.amount,6-loaves)
      assert.equal(distant.amount,6)
      assert.equal(loose.amount,10)
      assert.equal(w.nodes.filter(n=>n.millId).length,capacity?1:0)
    }
    if(!capacity)return
    const saved=reload(w)
    assert.equal(tray(saved).millKind,kind)
    assert.equal(tray(saved).max,capacity)
    assert.ok(decide(saved,1,{action:'gather',target:tray(saved).id}))
    assert.equal(saved.agents[1].inventory.bread,2)
    assert.equal(tray(saved)?.amount||0,capacity-1)
    step(saved,1)
    assert.equal(tray(saved).amount,capacity)
    assert.equal(saved.workshops.s1[kind].breadMade,capacity+2)
  })
}

test('overlapping pumps and advanced devices select the strongest complete workshop in range',()=>{
  const w=village()
  w.houses=['h1','h2','h3'].map((id,i)=>({...shelters[0],id,complete:i!==2}))
  w.workshops={s1:{pump:{uses:0}},h1:{clinic:{uses:0}},h2:{granary:{uses:0}},h3:{granary:{uses:0}}}
  const source={...shelters[0],type:'berries',amount:0,max:6,growth:0}
  const sites=activePumps(w)
  assert.equal(sites.length,3)
  for(const list of [sites,sites.slice().reverse()]){
    const n={...source}
    grow(n,34/3,list)
    assert.equal(n.amount,1)
    assert.equal(n.growth,0)
    for(const type of ['water','ore','wood','pearl']){
      const regular={...source,type},nearby={...regular}
      grow(regular,8)
      grow(nearby,8,list)
      assert.deepEqual(nearby,regular)
    }
  }
  assert.equal(w.workshops.h2.granary.irrigated,2)
  assert.equal(w.workshops.h1.clinic.uses,0)
  assert.equal(w.workshops.s1.pump.uses,0)
})

test('sleeping fields use the strongest device and atlas previews never advance workshop counters',()=>{
  const w=village(),[a]=w.agents
  const zone='7,4'
  const tile=chunk(w.seed,7,4)
  const i=tile.resources.findIndex(r=>['apple','wheat','berries','mushroom'].includes(r.type))
  assert.ok(i>=0)
  const {x,y}=tile.resources[i]
  w.houses=[{id:'h1',x:x+90,y,complete:true},{id:'h2',x:x-90,y,complete:true}]
  w.workshops={h1:{pump:{uses:0}},h2:{granary:{uses:0}}}
  w.sleeping[zone]={at:0,stocks:{[i]:{amount:0,growth:0}},beasts:[]}
  w.growthTime=12
  const saved=structuredClone(w)
  const field=nodes=>nodes.find(n=>n.id==='r'+zone+':'+i)
  const projected=field(preview(w,x-1,y-1,x+1,y+1).nodes)
  assert.equal(projected.amount,1)
  assert.deepEqual(w,saved)
  Object.assign(a,{x,y})
  stream(w)
  assert.deepEqual(field(w.nodes),projected)
  assert.equal(w.workshops.h2.granary.irrigated,1)
  assert.equal(w.workshops.h1.pump.uses,0)
  stream(w)
  assert.equal(w.workshops.h2.granary.irrigated,1)
})

test('old single-service totals are preserved when collecting separate workshop statistics',()=>{
  const w=village()
  w.workshops={s1:{pump:{uses:9,time:0}}}
  const field={...shelters[0],type:'wheat',amount:3,max:5,growth:0}
  grow(field,17,activePumps(w))
  assert.equal(w.workshops.s1.pump.irrigated,10)
  assert.equal(w.workshops.s1.pump.uses,10)
  w.workshops={s1:{mill:{uses:4,time:0}}}
  w.nodes=[field]
  w.time=60
  bakeSurplus(w)
  assert.equal(w.workshops.s1.mill.breadMade,5)
  assert.equal(w.workshops.s1.mill.uses,5)
})
