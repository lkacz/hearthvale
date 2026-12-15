import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor,sheltered} from '../public/sim.js'
import {COTTAGE_CAPACITY,occupants,atDoor,shelters} from '../public/map.js'
import {freePlot,housingSnapshot,housingOptions,availablePlots} from '../public/housing.js'
import {trail} from '../public/land.js'
import {project} from '../public/foresight.js'
import {spawnBeast} from '../public/wildlife.js'

const first=shelters[0]
const building={id:'h1',x:444,y:386,builder:0,contributors:{0:18},progress:18,complete:true}
const ids=(w,h=first)=>occupants(w,h).map(a=>a.id)
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' vs '+expected)
function world(n=4){
  const w=createWorld({discovery:false,count:n,seed:71})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:650,y:251,energy:85,health:100,
    inventory:{},belongings:[]})
  step(w,0)
  w.camps=[]
  w.beasts=[]
  return w
}
function settle(w,h=first,people=w.agents.slice(1,4)){
  people.forEach((v,i)=>Object.assign(v,{x:h.x+[-62,62,0][i],y:h.y}))
}

test('a full starter cottage blocks new commands, including coordinates and a visitor with a lower ID',()=>{
  assert.equal(COTTAGE_CAPACITY,3)
  for(const c of [{action:'move',target:'s1'},{action:'rest',target:'s1'},
    {action:'move',...first},{action:'move',x:first.x,y:first.y+64},{action:'move',target:'2'}]){
    const w=world(),[a,b]=w.agents
    settle(w)
    assert.deepEqual(ids(w),[1,2,3])
    assert.equal(sheltered(w,a),false)
    assert.ok(sheltered(w,b))
    assert.equal(decide(w,a.id,c),false)
    assert.equal(a.moving,false)
    assert.match(a.memory[0].text,/full/)
    assert.equal(decide(w,b.id,{action:'rest',target:'s1'}),true)
  }
})

test('places go to arrivals, with no advance reservation and no save-dependent change in a race',()=>{
  const w=world(),[a,b,c,d]=w.agents
  settle(w,first,[c,d])
  b.x=first.x+131
  for(const v of [b,a])assert.ok(decide(w,v.id,{action:'move',target:'s1'}))
  assert.deepEqual(ids(w),[2,3])
  step(w,1)
  const copy=JSON.parse(JSON.stringify(w))
  for(const v of [w,copy]){
    step(v,4)
    const [winner,late]=v.agents
    assert.deepEqual(ids(v),[0,2,3])
    assert.ok(atDoor(first,winner))
    assert.equal(atDoor(first,late),false)
    assert.equal(late.moving,false)
    assert.match(late.memory[0].text,/full/)
    assert.equal(sheltered(v,late),false)
  }
  assert.deepEqual(copy,w)
})

test('movement detours around a full doorway even when the path was issued before it filled',()=>{
  for(const stale of [false,true]){
    const w=world(),[a,b,c,d]=w.agents
    settle(w,first,stale?[b,c]:[b,c,d])
    if(stale)d.y=400
    const goal={x:893,y:251}
    assert.ok(decide(w,0,{action:'move',...goal}))
    if(stale){
      assert.deepEqual(a.path,[goal])
      Object.assign(d,first)
    }else assert.ok(a.path.length>1)
    for(let i=0;i<120 && a.moving;i++){
      step(w,.1)
      assert.equal(atDoor(first,a),false)
      assert.deepEqual(ids(w),[1,2,3])
    }
    assert.equal(a.moving,false)
    assert.ok(Math.hypot(a.x-goal.x,a.y-goal.y)<10)
    assert.ok(a.stats.distance>goal.x-650)
  }
})

test('walking away, death and respawn free places without stale claims or a forced eviction',()=>{
  for(const die of [false,true]){
    const w=world(),[a,,,d]=w.agents
    settle(w)
    if(die)Object.assign(d,{health:.1,energy:0})
    else assert.ok(decide(w,d.id,{action:'move',x:d.x,y:380}))
    step(w,2)
    assert.deepEqual(ids(w),[1,2])
    assert.ok(decide(w,a.id,{action:'rest',target:'s1'}))
    step(w,8)
    assert.deepEqual(ids(w),[0,1,2])
    assert.ok(sheltered(w,a))
    assert.equal(sheltered(w,d),false)
    if(die)assert.equal(d.lives,2)
  }
})

test('a visitor can hand over food from outside without taking a place',()=>{
  const w=world(),[a,,,resident]=w.agents
  settle(w)
  a.inventory.apple=1
  assert.ok(decide(w,a.id,{action:'give',target:String(resident.id),item:'apple'}))
  assert.equal(atDoor(first,a.path.at(-1)),false)
  step(w,3)
  assert.equal(resident.inventory.apple,1)
  assert.equal(sheltered(w,a),false)
  assert.equal(atDoor(first,a),false)
  assert.deepEqual(ids(w),[1,2,3])
})

test('the nearest available shelter bypasses full houses, and camps accept more than three',()=>{
  const w=world(),[a]=w.agents
  w.houses=[{...building}]
  settle(w)
  assert.ok(decide(w,0,{action:'rest',target:'shelter'}))
  assert.deepEqual(a.path.at(-1),{x:444,y:386})
  step(w,7)
  assert.ok(sheltered(w,a))
  assert.deepEqual(ids(w,w.houses[0]),[0])
  const camp={x:1832,y:623}
  w.camps=[camp]
  for(const v of w.agents)Object.assign(v,camp)
  assert.ok(w.agents.every(v=>sheltered(w,v)))
  assert.deepEqual(ids(w),[])
})

test('no free refuge is an ordinary failed destination and a vulnerable local can rest outside',()=>{
  const w=world(),[a]=w.agents
  settle(w)
  assert.equal(decide(w,0,{action:'rest',target:'shelter'}),false)
  assert.match(a.memory[0].text,/available shelter/)
  Object.assign(a,{controlled:false,health:30})
  step(w,1)
  assert.equal(a.action,'Resting')
  assert.equal(a.moving,false)
  assert.equal(sheltered(w,a),false)
})

test('no fourth place appears at completion, even for a worker or when loading a crowded save',()=>{
  const w=world(),[a,b,c,d]=w.agents
  const h={...building,progress:17.9,complete:false,contributors:{0:17.9}}
  w.houses=[h]
  settle(w,h,[a,b,c])
  Object.assign(d,{x:h.x,y:h.y+62})
  assert.ok(w.agents.every(v=>!sheltered(w,v)))
  assert.deepEqual(ids(w,h),[])
  assert.ok(decide(w,d.id,{action:'work',target:h.id}))
  const forecast=project(w,d,1)
  step(w,1)
  assert.ok(h.complete)
  assert.deepEqual(ids(w,h),[0,1,2])
  near(forecast.energy,d.energy)
  const copy=JSON.parse(JSON.stringify(w))
  const [resident,,,outside]=copy.agents
  assert.equal(sheltered(copy,outside),false)
  assert.equal(decide(copy,outside.id,{action:'move',target:'h1'}),false)
  step(copy,1)
  for(const v of [resident,outside]){
    Object.assign(v,{inventory:{apple:1},energy:40})
    assert.ok(decide(copy,v.id,{action:'eat',item:'apple'}))
  }
  near(resident.energy,40+26*1.25)
  near(outside.energy,40+26)
  copy.beasts=[spawnBeast('danger','wolf',h.x,h.y+86)]
  step(copy,1)
  near(resident.energy,40+26*1.25-.32*.45)
  near(outside.energy,40+26-.32)
  assert.equal(copy.beasts[0].targetId,outside.id)
  step(copy,1.5)
  assert.ok(decide(copy,outside.id,{action:'move',x:h.x,y:h.y+130}))
  step(copy,2)
  assert.equal(atDoor(h,outside),false)
})

test('housing prompts identify occupants and free places without exposing unfinished capacity',()=>{
  const w=world(),[a]=w.agents
  settle(w)
  w.houses=[{...building},{...building,id:'h2',x:493,y:738,progress:4,complete:false}]
  const before=structuredClone(w)
  const snapshot=JSON.parse(promptFor(w,a.id).split('\nWorld data\n')[1])
  assert.deepEqual(snapshot.housing,housingSnapshot(w,a))
  assert.equal(snapshot.housing.capacity,3)
  assert.deepEqual(snapshot.housing.starter,{id:'s1',...first,occupants:[1,2,3],available:0})
  assert.equal(snapshot.housing.nearby[0].available,3)
  assert.equal(snapshot.housing.nearby[1].available,undefined)
  assert.equal(snapshot.sheltered,false)
  assert.deepEqual(w,before)
})

test('map badge, hover label and inspector identify the same occupants and exclude unfinished buildings',async t=>{
  const w=world(),[a]=w.agents
  settle(w)
  const h={...building,began:0,completed:18}
  const site={...h,id:'h2',complete:false,progress:6}
  w.houses=[h,site]
  Object.assign(a,{x:h.x,y:h.y})
  const before=structuredClone(w)
  const texts=[],container={}
  const ctx={save(){},restore(){},roundRect(){},beginPath(){},stroke(){},fill(){},arc(){},
    fillRect(){},drawImage(){},fillText(text){texts.push(text)}}
  const original={Image:globalThis.Image,document:globalThis.document}
  t.after(()=>{
    for(const [key,value] of Object.entries(original)){
      if(value===undefined)delete globalThis[key]
      else globalThis[key]=value
    }
  })
  globalThis.Image=class {}
  globalThis.document={getElementById:()=>container,
    createElement:()=>({getContext:()=>ctx,toDataURL:()=>''})}
  const {drawOccupancy,cottageLabel,housingView}=await import('../public/housing-view.js')
  const targets=[first,h,site].map((house,i)=>({x:100+i*180,y:200,w:100,h:90,house}))
  drawOccupancy(ctx,w,targets,700,400)
  assert.deepEqual(texts,['3/3','1/3'])
  assert.match(cottageLabel(w,first),/First cottage.*3\/3 full/)
  assert.match(cottageLabel(w,h),/1\/3 inside/)
  assert.match(cottageLabel(w,site),/6s worked/)
  let html
  housingView(w,{},(_,body)=>{html=body},first)
  assert.match(html,/data-site="s1" aria-current="true"/)
  assert.match(html,/3\/3 occupied · Full.*Pip.*Fern.*Luna/)
  assert.match(html,/1\/3 occupied · 2 places free.*Rowan/)
  assert.match(html,/3 places when finished/)
  assert.deepEqual(w,before)
})

test('a full frontier cottage blocks trail shortcuts and opens again as people leave',()=>{
  const w=world(),[a]=w.agents
  Object.assign(a,{x:1760,y:735})
  step(w,0)
  const location=availablePlots(w,a).find(p=>p.x>1536)
  assert.ok(location)
  const h={...building,...location}
  w.houses=[h]
  settle(w,h)
  Object.assign(a,{x:h.x-85,y:h.y+20})
  assert.equal(trail(w,a,h),null)
  assert.equal(decide(w,a.id,{action:'rest',target:'h1'}),false)
  const goal={x:h.x+85,y:a.y}
  const path=trail(w,a,goal)
  assert.ok(path && path.length>1)
  let p=a
  for(const q of path){
    for(let i=0;i<=100;i++)assert.equal(atDoor(h,{x:p.x+(q.x-p.x)*i/100,y:p.y+(q.y-p.y)*i/100}),false)
    p=q
  }
  w.agents[2].y+=140
  assert.ok(trail(w,a,h))
})

test('new plots leave clearance for stores, and housing demand can resume by a full house',()=>{
  const w=world(),[a]=w.agents
  Object.assign(a,{x:444,y:386,inventory:{wood:2,stone:1},controlled:false})
  for(const b of w.agents.slice(1))b.x=960
  assert.ok(freePlot(w,a,444,386))
  w.stores=[{id:'c4',x:535,y:386,slots:[]}]
  assert.equal(freePlot(w,a,444,386),false)
  w.stores=[]
  w.houses=[{...building}]
  settle(w,building)
  a.x+=100
  const choices=[]
  const run=()=>housingOptions(w,a,(_,choice)=>choices.push(choice),{sheltered,route:()=>[]})
  w.agents[1].y+=200
  run()
  assert.deepEqual(choices,[])
  w.agents[1].y-=200
  run()
  assert.equal(choices[0].action,'build')
})
