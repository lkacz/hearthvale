import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor} from '../public/sim.js'
import {FORMULAS,canCraft,recipeTier,knownFormulas} from '../public/exchange.js'
import {spawnBeast} from '../public/wildlife.js'
import {shelters} from '../public/map.js'
import {project} from '../public/foresight.js'
import {packSize} from '../public/experience.js'
import {learnChoice} from '../public/learner.js'

function village(...bags){
  const w=createWorld({count:bags.length,seed:71,discovery:true})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:444+20*a.id,y:386,energy:80,
    inventory:bags[a.id],belongings:[]})
  step(w,0)
  w.beasts=[]
  return w
}
const combine=(w,id,item,want)=>{
  assert.ok(decide(w,id,{action:'discover',item,want}),item+' + '+want)
  step(w,3.1)
  assert.ok(packSize(w.agents[id])<=6)
}

test('combinations form three levels, including products of two already combined items',()=>{
  assert.deepEqual([1,2,3].map(n=>Object.keys(FORMULAS).filter(k=>recipeTier(k)===n).length),[78,11,4])
  assert.equal(recipeTier('fiber'),0)
  assert.equal(recipeTier('caravan'),3)
  assert.equal(recipeTier('granary'),3)
})

test('two villagers can create a caravan from raw goods via separate discoveries, then teach its recipe',()=>{
  const w=village({wood:2,stone:1,crystal:1},{wood:1,fiber:2,wheat:1})
  const [a,b]=w.agents
  assert.doesNotMatch(promptFor(w,0),/chariot|caravan|wagon|basket|granary/)
  combine(w,0,'wood','stone')
  assert.equal(a.sledRemaining,3000)
  assert.equal(decide(w,0,{action:'discover',item:'crystal',want:'sled'}),false)
  assert.equal(a.sledRemaining,3000)
  assert.equal(a.inventory.crystal,1)
  step(w,1)
  combine(w,0,'crystal','wood')
  assert.ok(canCraft(a,'chariot'))
  assert.deepEqual(a.inventory,{axe:1})
  a.sledRemaining=130
  combine(w,0,'axe','sled')
  assert.equal(a.sledRemaining,0)
  assert.deepEqual(a.inventory,{chariot:1})
  // Seeing a neighbor's ride does not reveal the formula or the next upgrade.
  const observed=promptFor(w,1)
  assert.match(observed,/"riding":"chariot"/)
  assert.doesNotMatch(observed.replace('"riding":"chariot"',''),/chariot|caravan/)
  assert.ok(!b.recipes.includes('chariot'))
  combine(w,1,'wood','fiber')
  combine(w,1,'wheat','fiber')
  combine(w,1,'basket','cart')
  assert.ok(decide(w,1,{action:'give',item:'wagon',target:'0'}))
  step(w,3)
  assert.deepEqual(b.inventory,{})
  assert.ok(canCraft(a,'caravan'))
  combine(w,0,'wagon','chariot')
  assert.deepEqual(a.inventory,{caravan:1})
  assert.ok(!a.recipes.includes('wagon'))
  assert.ok(!b.recipes.includes('caravan'))
  assert.ok(decide(w,0,{action:'share',item:'caravan',target:'1'}))
  const saved=JSON.parse(JSON.stringify(w))
  step(saved,3)
  const lesson=knownFormulas(saved.agents[1]).find(k=>k.item==='caravan')
  assert.equal(lesson.source,'shared')
  assert.deepEqual(lesson.ingredients,['wagon','chariot'])
  assert.equal(canCraft(saved.agents[1],'caravan'),false)
  assert.deepEqual(saved.agents[1].inventory,{})
})

test('a worn-out sled is spent and cannot be combined, and missing parts do not reveal the result',()=>{
  const w=village({axe:1}),[a]=w.agents
  a.sledRemaining=0
  assert.equal(canCraft(a,'chariot'),false)
  assert.equal(decide(w,0,{action:'discover',item:'sled',want:'axe'}),false)
  assert.deepEqual(a.inventory,{axe:1})
  assert.doesNotMatch(promptFor(w,0),/chariot/)
})

test('higher transport tiers confer a real benefit in a wildlife encounter',()=>{
  const encounter=item=>{
    const w=village(item?{[item]:1}:{}),[a]=w.agents
    const creature=spawnBeast('b1','wolf',a.x+20,a.y)
    w.beasts.push(creature)
    assert.ok(decide(w,0,{action:'fight',target:creature.id}))
    assert.equal(a.energy,77)
    return creature.health
  }
  assert.ok(encounter('chariot')<encounter('axe'))
  assert.equal(encounter('caravan'),encounter('chariot'))
  assert.equal(encounter('wagon'),encounter(null))
})

test('a mobile camp protects the traveller and resting companions without stacking with a tent',()=>{
  const w=village({wood:2,stone:1,amber:1,fiber:1},{},{tent:1},{})
  const [a,b,c,d]=w.agents
  combine(w,0,'amber','fiber')
  combine(w,0,'cloak','wood')
  combine(w,0,'wood','stone')
  combine(w,0,'tent','sled')
  assert.deepEqual(a.inventory,{pavilion:1})
  assert.equal(a.sledRemaining,0)
  w.time=225
  d.x=a.x+90
  for(const p of w.agents){
    p.energy=80
    assert.ok(decide(w,p.id,{action:'rest'}))
  }
  const estimate=project(w,b,5)
  step(w,5)
  const base=5*.32*1.6*.3
  for(const p of [a,b,c])assert.ok(Math.abs((80-p.energy)-base*.4*.6)<1e-8)
  assert.ok(Math.abs((80-d.energy)-base)<1e-8)
  assert.equal(estimate.energy,+b.energy.toFixed(2))
})

test('new experiments can plan intermediate crafts based only on the personal recipe book and visible goods',()=>{
  const v={id:0,inventory:{glider:1,opal:1},energy:100,health:100,pack:{free:4},traits:{openness:95},
    resources:[{id:'p1',type:'clay',x:10,y:15}],knownRecipes:[
      {item:'glider',ingredients:['cloth','frame']},{item:'frame',ingredients:['reed','branch']},
      {item:'glaze',ingredients:['clay','opal']}]}
  const first=structuredClone(v)
  const plans=view=>Array.from({length:120},(_,seconds)=>learnChoice({...view,seconds}))
    .filter(c=>c.action==='plan' && c.steps.at(-1).want==='glaze')
  const attempts=plans(v)
  assert.ok(attempts.length)
  assert.deepEqual(attempts[0].steps,[{action:'gather',target:'p1'},{action:'craft',item:'glaze'},
    {action:'discover',item:'glider',want:'glaze'}])
  assert.deepEqual(v,first)
  assert.equal(plans({...v,knownRecipes:v.knownRecipes.slice(0,2)}).length,0)
  assert.equal(plans({...v,resources:[]}).length,0)
  assert.equal(plans({...v,pack:{free:0}}).length,0)
  assert.equal(plans({...v,learning:{recent:[{action:'discover',item:'glaze',want:'glider',ok:false}]}}).length,0)
})

test('remedies and rations restore actual health and energy up to the cap, consuming one dose',()=>{
  for(const [item,hp,energy] of [['tonic',70,65],['balsam',35,15],['ration',0,78]]){
    for(const level of [10,95]){
      const w=village({[item]:1}),[a]=w.agents
      Object.assign(a,{health:level,energy:level})
      assert.ok(decide(w,0,{action:'eat',item}))
      assert.equal(a.health,Math.min(100,level+hp))
      assert.equal(a.energy,Math.min(100,level+energy))
      assert.deepEqual(a.inventory,{})
    }
  }
})

test('one feast benefits nearby living villagers once, within sight and range',()=>{
  const w=village({tart:1,chowder:1},{},{},{},{})
  combine(w,0,'chowder','tart')
  const [a,b,c,d,e]=w.agents
  for(const p of w.agents)p.energy=10
  b.energy=90
  c.x=a.x+85
  d.x=a.x+86
  e.alive=false
  assert.ok(decide(w,0,{action:'eat',item:'feast'}))
  assert.deepEqual(w.agents.map(p=>p.energy),[100,100,35,10,10])
  assert.deepEqual(a.inventory,{})
})

test('clinic healing at low energy matches the forecast and respects shock, exhaustion and capacity',()=>{
  const w=village({},{},{},{}),[a,b,c,d]=w.agents
  w.workshops={s1:{clinic:{builder:0,time:0,uses:0}}}
  for(const p of w.agents)Object.assign(p,{...shelters[0],energy:20,health:45})
  b.shockUntil=5
  const next=project(w,a,2)
  step(w,2)
  assert.equal(a.health,47)
  assert.equal(a.health,next.health)
  assert.equal(b.health,45)
  assert.equal(c.health,47)
  assert.equal(d.health,45)
  a.energy=0
  step(w,1)
  assert.ok(a.health<47)
})
