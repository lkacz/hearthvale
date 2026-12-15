import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor} from '../public/sim.js'
import {applyTraits} from '../public/personality.js'
import {feelings} from '../public/experience.js'
import {comfort,walked,farthestDistance,travelBenefits,bookBenefits,EXPLORATION_SECONDS,BOOK_SECONDS} from '../public/comfort.js'
import {publishBook} from '../public/archive.js'
import {WELL,solids} from '../public/map.js'

function town(discovery=true,openness=100){
  const w=createWorld({count:1,discovery,seed:71})
  const [a]=w.agents
  Object.assign(a,{controlled:true,x:850,y:540,health:52,energy:85,inventory:{},belongings:[]})
  Object.assign(a.traits,{openness,extraversion:50})
  w.beasts=[]
  step(w,0)
  return w
}
const restore=w=>JSON.parse(JSON.stringify(w))
const view=w=>JSON.parse(promptFor(w,0).split('\nWorld data\n')[1])
function walk(w,x){
  const [a]=w.agents
  assert.ok(decide(w,0,{action:'move',x,y:540}))
  for(let i=0;i<200 && !a.ready;i++)step(w,.1)
  assert.ok(a.ready)
  assert.equal(a.x,x)
  assert.equal(a.y,540)
}
const snapshot=w=>comfort(w,w.agents[0])
const radius=(x,y)=>Math.hypot(x-WELL.x,y-WELL.y)

test('the physical well sets the origin and benefits increase with openness and distance',()=>{
  const [l,t,r,b]=solids[1]
  assert.deepEqual(WELL,{x:(l+r)/2,y:(t+b)/2})
  assert.deepEqual(travelBenefits({openness:50},1200),{pleasure:0,relief:0})
  assert.deepEqual(bookBenefits({openness:90,extraversion:10}),{energy:8,pleasure:14})
  for(const field of ['pleasure','relief']){
    const score=(o,d)=>travelBenefits({openness:o},d)[field]
    assert.ok(score(100,3000)>score(100,1000))
    assert.ok(score(100,1000)>score(100,250))
    assert.ok(score(100,1000)>score(70,1000))
    assert.ok(score(70,1000)>score(55,1000))
    assert.ok(score(100,1e9)<35)
  }
})

for(const discovery of [true,false]){
  test((discovery?'discovery':'reference')+' actual travel affects mood, while its ordinary health and energy costs are preserved',()=>{
    const w=town(discovery),other=town(discovery,50)
    const [a]=w.agents,[b]=other.agents
    assert.deepEqual(snapshot(w),{reading:0,exploring:0,relief:0})
    walk(w,1000)
    walk(other,1000)
    assert.equal(a.health,b.health)
    assert.equal(a.energy,b.energy)
    assert.ok(Math.abs(a.stats.distance-150)<1e-8)
    assert.equal(farthestDistance(a),radius(1000,540))
    assert.ok(feelings(w,a).pleasure>feelings(other,b).pleasure)
    assert.ok(feelings(w,a).suffering<feelings(other,b).suffering)
    assert.ok(feelings(w,a).reasons.some(s=>s.includes('Exploring')))
    assert.ok(a.journal.some(entry=>entry.text.includes('village well')))
    assert.equal(a.stats.counts.explore,undefined)
    assert.equal(snapshot(other).relief,0)
    const previous=snapshot(w)
    walk(w,1400)
    assert.ok(snapshot(w).exploring>previous.exploring)
    assert.ok(snapshot(w).relief>previous.relief)
    if(discovery){
      const evidence=view(w).learning.recent[0]
      assert.equal(evidence.newGround,Math.round(radius(1400,540)-radius(1000,540)))
      assert.equal(evidence.travel,400)
      assert.ok(evidence.pleasure>0)
      assert.ok(evidence.suffering<0)
    }
  })
}

test('reloading, approaching the well and retracing steps cannot refresh the boost',()=>{
  let w=town()
  walk(w,1130)
  const best={...w.agents[0].exploration}
  const before=restore(w)
  view(w)
  view(w)
  assert.deepEqual(restore(w),before)
  w=restore(w)
  walk(w,850)
  walk(w,1130)
  assert.deepEqual(w.agents[0].exploration,best)
  assert.ok(snapshot(w).exploring>0)
  step(w,EXPLORATION_SECONDS)
  assert.deepEqual(snapshot(w),{reading:0,exploring:0,relief:0})
  assert.equal(farthestDistance(w.agents[0]),best.farthest)
  walk(w,1400)
  assert.ok(snapshot(w).exploring>0)
})

test('old saves, lateral movement, crowd separation and a distant respawn do not generate free exploration',()=>{
  const w=town(),[a]=w.agents
  delete a.exploration
  Object.assign(a,{x:WELL.x+1500,y:WELL.y})
  const segment=(x,y=0)=>{
    walked(w,a,WELL.x+x,WELL.y+y)
    Object.assign(a,{x:WELL.x+x,y:WELL.y+y})
  }
  segment(0,1500)
  segment(1400)
  segment(1500)
  assert.equal(snapshot(w).exploring,0)
  a.x+=3
  segment(1500)
  segment(1503)
  assert.equal(snapshot(w).exploring,0)
  segment(1550)
  assert.ok(snapshot(w).relief>0)
  a.lives++
  a.x=WELL.x+2200
  assert.equal(snapshot(w).relief,0)
  segment(2170)
  segment(2200)
  assert.equal(snapshot(w).exploring,0)
  segment(2201)
  assert.ok(snapshot(w).exploring<2)
  segment(2250)
  assert.ok(snapshot(w).exploring>16)
})

test('a trait edit does not pay out old ground, and time, health and death bound both benefits',()=>{
  const w=town(true,45),[a]=w.agents
  walk(w,1000)
  assert.ok(applyTraits(w,a,{...a.traits,openness:100,extraversion:0}))
  assert.equal(snapshot(w).exploring,0)
  walk(w,1130)
  publishBook(w,'Stories','A traveler looks up.')
  assert.ok(decide(w,0,{action:'read',target:'l1'}))
  const live=snapshot(w)
  assert.equal(live.reading,18)
  assert.ok(live.exploring>0)
  a.health=100
  assert.equal(feelings(w,a).pleasure,100)
  assert.equal(feelings(w,a).suffering,0)
  a.energy=0
  assert.equal(feelings(w,a).suffering,100)
  assert.equal(feelings(w,a).pleasure,0)
  a.energy=90
  step(w,BOOK_SECONDS)
  assert.equal(snapshot(w).reading,0)
  assert.ok(snapshot(w).exploring>0)
  step(w,EXPLORATION_SECONDS-BOOK_SECONDS)
  assert.equal(snapshot(w).exploring,0)
})

test('death ends both mood boosts but keeps the exploration record and the book page familiar',()=>{
  const w=town(),[a]=w.agents
  walk(w,1400)
  const record=farthestDistance(a)
  publishBook(w,'A tale','A distant village.')
  assert.ok(decide(w,0,{action:'read',target:'l1'}))
  assert.ok(snapshot(w).reading>0 && snapshot(w).exploring>0)
  Object.assign(a,{health:.1,energy:0})
  step(w,11)
  assert.equal(a.lives,2)
  assert.equal(farthestDistance(a),record)
  assert.deepEqual(snapshot(w),{reading:0,exploring:0,relief:0})
  const energy=a.energy
  assert.ok(decide(w,0,{action:'read',target:'l1'}))
  assert.equal(a.energy,energy)
  assert.equal(snapshot(w).reading,0)
})
