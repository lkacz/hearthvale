import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,sheltered} from '../public/sim.js'
import {shelters} from '../public/map.js'
import {project,tripCost} from '../public/foresight.js'
import {outlook,setLocal} from '../public/plans.js'
import {futureWeight,reconsider} from '../public/deliberation.js'
import {survivalAction,survivalState} from '../public/survival.js'

// Each fixture begins just after the election. No wildlife or autonomous
// decisions intervene while checking the isolated effects of the title.
function fixture(want){
  const w=createWorld({discovery:false,count:2,seed:71})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:690,y:535+120*a.id,
    inventory:{},belongings:[],energy:80,health:42})
  step(w,0)
  w.beasts=[]
  w.constitution.titles=[{id:'p1',rule:{action:'title',name:'Mayor',holder:0,holderName:'Rowan',want}}]
  return w
}
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' vs '+expected)
const api={
  distance:(p,q)=>Math.hypot(p.x-q.x,p.y-q.y),
  load:a=>Object.values(a.inventory).reduce((sum,n)=>sum+n,0),capacity:6,sheltered,
  route:(w,a,n)=>[n]
}

test('travel benefits multiply the actual walking cost and end immediately on removal mid-trip',()=>{
  const w=fixture('travel'),[a,b]=w.agents
  for(const v of w.agents){
    Object.assign(v,{inventory:{wood:3},hydratedUntil:35,sledRemaining:300})
    assert.ok(decide(w,v.id,{action:'move',x:v.x+92,y:v.y}))
  }
  const walking=46*.032*.75*.5
  step(w,1)
  near(a.x,b.x)
  near(a.energy,80-.32-walking*.8)
  near(b.energy,80-.32-walking)
  near(a.sledRemaining,254)
  w.constitution.titles=[]
  const before=a.energy
  step(w,1)
  near(a.energy,before-.32-walking)
  near(a.stats.distance,92)
  near(b.stats.distance,92)
})

test('travel forecasts discount only movement, preserving the pack, hydration, sled and darkness effects',()=>{
  const w=fixture('travel'),[a]=w.agents
  Object.assign(a,{inventory:{stone:2},webbedUntil:1,hydratedUntil:1,sledRemaining:46})
  const path=[{x:782,y:a.y}]
  const start=structuredClone(w)
  const trip=tripCost(w,a,path,true,api)
  const walking=.032*(.75*(46-.5*34.5)+1.16*46)
  const drain=.32*1.6*(2.25+1.8)
  near(trip.seconds,2.25)
  near(trip.cost,walking*.8+drain)
  assert.deepEqual(w,start)
  w.constitution.titles=[]
  near(tripCost(w,a,path,true,api).cost,walking+drain)
})

test('rest heals an extra point per second for the holder only and forecasts stop the benefit on removal',()=>{
  const w=fixture('rest'),[a,b]=w.agents
  for(const v of w.agents)assert.ok(decide(w,v.id,{action:'rest'}))
  assert.equal(project(w,a,8).health,62) // six seconds of rest, then two idle
  assert.equal(project(w,b,8).health,56)
  step(w,3)
  assert.equal(a.health,51)
  assert.equal(b.health,48)
  assert.equal(a.energy,b.energy)
  w.constitution.titles=[]
  assert.equal(project(w,a,5).health,59)
  step(w,5)
  assert.equal(a.health,59)
  assert.equal(b.health,56)
})

test('rest benefits respect shock, low energy, exhaustion, the health cap and the end of rest',()=>{
  for(const [changes,expected] of [
    [{shockUntil:3},42],[{energy:35},42],[{energy:0},34],[{health:99},100]
  ]){
    const w=fixture('rest'),[a]=w.agents
    Object.assign(a,changes)
    assert.ok(decide(w,0,{action:'rest'}))
    assert.equal(project(w,a,2).health,expected)
    step(w,2)
    assert.equal(a.health,expected)
  }
  const w=fixture('rest'),[a]=w.agents
  assert.ok(decide(w,0,{action:'rest'}))
  step(w,8)
  assert.equal(a.health,62)
})

test('meal benefits multiply the milled, cooked and sheltered gain before capping energy',()=>{
  const w=fixture('meals'),[a,b]=w.agents
  for(const v of w.agents){
    Object.assign(v,shelters[0],{inventory:{stone:1,wood:1,wheat:1},energy:0})
    v.x+=v.id?36:-36
    assert.ok(decide(w,v.id,{action:'eat',item:'wheat',want:'wood'}))
    assert.deepEqual(v.inventory,{stone:1})
  }
  assert.equal(a.energy,55)
  assert.equal(b.energy,50)
  assert.match(a.journal[0].text,/milling.*cooking.*shelter.*title.*55/)
  assert.doesNotMatch(b.journal[0].text,/title/)
  step(w,3)
  Object.assign(a,{energy:95,inventory:{bread:1}})
  assert.ok(decide(w,0,{action:'eat',item:'bread'}))
  assert.equal(a.energy,100)
  assert.match(a.journal[0].text,/5 energy.*50 unused/)
  step(w,3)
  w.constitution.titles=[]
  Object.assign(a,{energy:10,inventory:{bread:1}})
  assert.ok(decide(w,0,{action:'eat',item:'bread'}))
  near(a.energy,60)
})

test('drinking water never receives a meal benefit or spends cooking fuel',()=>{
  const w=fixture('meals'),[a]=w.agents
  Object.assign(a,shelters[0],{inventory:{water:1,wood:1},energy:30})
  setLocal(w,a,{item:'water',text:'Drink.',tasks:[{action:'eat',item:'water',label:'Drink water'}]})
  assert.match(outlook(w,a).prediction,/gain 10 energy from water/)
  assert.ok(decide(w,0,{action:'eat',item:'water',want:'wood'}))
  assert.equal(a.energy,40)
  assert.equal(a.hydratedUntil,35)
  assert.deepEqual(a.inventory,{wood:1})
  assert.doesNotMatch(a.journal.find(e=>e.kind==='insight').text,/title/)
})

test('a meal plan estimates the actual benefit and can postpone wasting it',()=>{
  const w=fixture('meals'),[a]=w.agents
  Object.assign(a,{energy:20,inventory:{porridge:1}})
  const meal={action:'eat',item:'porridge'}
  setLocal(w,a,{item:meal.item,text:'Eat.',tasks:[{...meal,label:'Eat porridge'}]})
  assert.match(outlook(w,a).prediction,/gain 59\.4 energy from porridge here\.$/)
  a.energy=72
  assert.match(outlook(w,a).prediction,/gain 28 energy.*exceed/)
  const view={need:0,planning:1}
  assert.equal(reconsider(w,a,{},false,api,view),undefined)
  assert.equal(futureWeight(w,a,meal,null,view,false,api),.25)
  w.constitution.titles=[]
  assert.deepEqual(reconsider(w,a,{},false,api,view).command,meal)
  assert.equal(futureWeight(w,a,meal,null,view,false,api),1)
})

test('a modest meal benefit can change which source is worth the walk in the local demo',()=>{
  const w=fixture('meals'),[a]=w.agents
  a.energy=20
  w.nodes=[{id:'n1',x:a.x,y:a.y,amount:1,type:'water'},
    {id:'n2',x:a.x+140,y:a.y,amount:1,type:'wheat'}]
  const choice=()=>survivalAction(w,a,survivalState(w,a),false,api)
  assert.deepEqual(choice(),{action:'gather',target:'n2'})
  w.constitution.titles=[]
  assert.deepEqual(choice(),{action:'gather',target:'n1'})
})
