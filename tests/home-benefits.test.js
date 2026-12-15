import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,step,decide} from '../public/sim.js'
import {shelters} from '../public/map.js'
import {assignHome,HOME_PLEASURE,HOME_NIGHT_SAVING} from '../public/residence.js'
import {feelings} from '../public/experience.js'
import {project,tripCost} from '../public/foresight.js'

function town(time=0,inside=false){
  const w=createWorld({count:2,seed:77})
  w.time=time
  for(const a of w.agents)Object.assign(a,{controlled:true,x:690,y:535,inventory:{},energy:80,health:55},
    inside?shelters[0]:{})
  step(w,0)
  w.beasts=[]
  return w
}

test('a home gives its resident pleasure even while away, respecting the happiness cap and collapse',()=>{
  const w=town(),[a,b]=w.agents
  const before=feelings(w,a),other=feelings(w,b)
  assert.ok(assignHome(w,a.id,'s1').ok)
  const after=feelings(w,a)
  assert.equal(after.pleasure,before.pleasure+HOME_PLEASURE)
  assert.equal(after.suffering,before.suffering)
  assert.ok(after.reasons.some(reason=>reason.includes('Having a home')))
  assert.deepEqual(feelings(w,b),other)
  a.health=99
  assert.equal(feelings(w,a).pleasure,100)
  a.energy=0
  assert.equal(feelings(w,a).pleasure,0)
  assert.equal(feelings(w,a).suffering,100)
})

test('ending a residence immediately restores the prior mood and projected night costs',()=>{
  const w=town(250),[a]=w.agents
  const before=feelings(w,a),cost=project(w,a)
  assert.ok(assignHome(w,a.id,'s1').ok)
  assert.ok(project(w,a).energy>cost.energy)
  assert.ok(assignHome(w,a.id,null).ok)
  assert.deepEqual(feelings(w,a),before)
  assert.deepEqual(project(w,a),cost)
  // An older save can reference a house that no longer exists.
  a.homeId='h99'
  assert.deepEqual(feelings(w,a),before)
  assert.deepEqual(project(w,a),cost)
})

test('nighttime savings stack with rest and shelter and match forecasts through dusk and dawn',()=>{
  for(const time of [0,218,250,418]){
    for(const inside of [false,true]){
      const w=town(time,inside),[a,b]=w.agents
      assert.ok(assignHome(w,a.id,'s1').ok)
      if(inside)for(const person of w.agents)assert.ok(decide(w,person.id,{action:'rest'}))
      const snapshot=structuredClone(w)
      const forecast=project(w,a,4)
      assert.deepEqual(w,snapshot)
      step(w,4)
      assert.ok(Math.abs(forecast.energy-a.energy)<.00501)
      if(time===0)assert.equal(a.energy,b.energy)
      else assert.ok(a.energy>b.energy)
      if(time===250){
        const base=4*.32*1.6*(inside ? .45*.3 : 1)
        assert.ok(Math.abs(80-b.energy-base)<1e-8)
        assert.ok(Math.abs(80-a.energy-base*(1-HOME_NIGHT_SAVING/100))<1e-8)
      }
    }
  }
})

test('trip estimates discount only nighttime passive drain, leaving the cost of carrying goods intact',()=>{
  const w=town(),[a]=w.agents
  const route=[{x:a.x+92,y:a.y}]
  const api={distance:(p,q)=>Math.hypot(p.x-q.x,p.y-q.y),load:()=>2}
  const day=tripCost(w,a,route,false,api),night=tripCost(w,a,route,true,api)
  assert.ok(assignHome(w,a.id,'s1').ok)
  assert.deepEqual(tripCost(w,a,route,false,api),day)
  const reduced=tripCost(w,a,route,true,api)
  assert.equal(reduced.seconds,night.seconds)
  const saving=(night.seconds+1.8)*.32*1.6*HOME_NIGHT_SAVING/100
  assert.ok(Math.abs(night.cost-reduced.cost-saving)<1e-8)
})
