import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step} from '../public/sim.js'
import {startModel} from '../public/control.js'
import {FORMULAS,FOOD} from '../public/exchange.js'
import {gatherResources,gatherUnits} from '../public/gather-rule.js'
import {materialPairs,gear,extraEffect,polish,accusative} from '../public/materials.js'
import {packSize} from '../public/experience.js'
import {project,tripCost} from '../public/foresight.js'
import {language,selectLanguage} from '../public/language.js'
import {t} from '../public/i18n.js'

const plot={x:444,y:386}
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,expected+' expected, got '+actual)
const api={distance:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),load:packSize}
const products=Object.keys(materialPairs)

// Begin each measurement with a product this villager has physically made.
function craft(item){
  const [left,right]=materialPairs[item]
  const w=createWorld({count:1,seed:71,discovery:true}),[a]=w.agents
  startModel(w,[0])
  Object.assign(a,{...plot,inventory:{[left]:1,[right]:1},belongings:[],energy:95})
  step(w,0)
  w.beasts=[]
  assert.ok(decide(w,0,{action:'discover',item:right,want:left}),item)
  assert.deepEqual(a.recipes,[item])
  assert.deepEqual(a.inventory,{[item]:1})
  step(w,3)
  return {w,a}
}

test('all 78 unordered pairs of gatherable materials have exactly one distinct product',()=>{
  assert.equal(gatherResources.length,13)
  assert.equal(new Set(gatherResources).size,13)
  const results=new Set()
  for(const [i,left] of gatherResources.entries())for(const right of gatherResources.slice(i+1)){
    const matches=Object.entries(FORMULAS).filter(([,parts])=>
      parts.length===2 && parts.includes(left) && parts.includes(right))
    assert.equal(matches.length,1,left+' + '+right)
    const [[item]]=matches
    assert.ok(!gatherResources.includes(item))
    results.add(item)
  }
  assert.equal(results.size,78)
  assert.equal(products.length,62)
  assert.deepEqual(products.filter(k=>!results.has(k)),[])
  assert.deepEqual(Object.keys(gear).sort(),[...products].sort())
})

test('all extra goods have distinct Polish names, inflected labels, recipes and bilingual effects',context=>{
  const prior=language()
  context.after(()=>selectLanguage(prior,false))
  selectLanguage('pl',false)
  assert.equal(new Set(products.map(t)).size,products.length)
  for(const item of products){
    const [left,right]=materialPairs[item]
    assert.ok(polish[item] && polish[item]!==item,item)
    assert.equal(t(item),polish[item])
    assert.equal(t('Carrying '+item),'Niesie '+accusative[item])
    assert.equal(t(left+' + '+right+' = '+item),t(left)+' + '+t(right)+' = '+polish[item])
    const en=extraEffect(item),pl=extraEffect(item,true)
    assert.ok(en && pl && en!==pl,item)
    assert.doesNotMatch(en+pl,/undefined|NaN|null/,item)
  }
})

test('all 44 new foods deliver the advertised energy, healing and hydration in one serving',()=>{
  const meals=products.filter(k=>gear[k].energy)
  assert.equal(meals.length,44)
  for(const item of meals){
    const {energy,health,wet}=gear[item]
    const {w,a}=craft(item)
    Object.assign(a,{health:20,energy:10})
    assert.equal(FOOD[item],energy,item)
    assert.ok(decide(w,0,{action:'eat',item}),item)
    assert.equal(a.energy,10+energy,item)
    assert.equal(a.health,20+health,item)
    assert.equal(a.hydratedUntil,wet?w.time+wet:0,item)
    assert.deepEqual(a.inventory,{},item)
    assert.equal(packSize(a),0)
    const text=extraEffect(item)
    assert.ok(text.includes('+'+energy+'.'),item)
    if(health)assert.ok(text.includes(health+' health'),item)
    if(wet)assert.ok(text.includes(wet+' seconds'),item)
  }
})

test('healing and energy stop at 100 and drinking again never shortens longer hydration',()=>{
  const {w,a}=craft('elixir')
  Object.assign(a,{health:90,energy:90,hydratedUntil:w.time+95})
  const end=a.hydratedUntil
  assert.ok(decide(w,0,{action:'eat',item:'elixir'}))
  assert.deepEqual([a.health,a.energy,a.hydratedUntil],[100,100,end])
  step(w,3)
  a.inventory.water=1
  assert.ok(decide(w,0,{action:'eat',item:'water'}))
  assert.equal(a.hydratedUntil,end)
})

test('eleven specialist tools work only at their own natural sources and conserve stock',()=>{
  const specialists={picker:'apple',comb:'berries',net:'fish',thresher:'wheat',satchel:'mushroom',
    bucket:'water',lens:'crystal',sieve:'pearl',loupe:'amber',loom:'fiber',magnet:'ore'}
  assert.deepEqual(new Set(products.filter(k=>gear[k].harvest)),new Set(Object.keys(specialists)))
  for(const [item,type] of Object.entries(specialists)){
    const {w,a}=craft(item),n=w.nodes[0]
    assert.equal(gear[item].harvest,type)
    Object.assign(n,{...plot,type,amount:6,max:6})
    for(const resource of gatherResources){
      assert.equal(gatherUnits(a,{type:resource,amount:6}),type===resource?3:1,item+' at '+resource)
    }
    assert.equal(gatherUnits(a,{...n,amount:2}),2)
    assert.equal(gatherUnits(a,{...n,dropped:true}),1)
    const edible=['apple','berries','fish','wheat','mushroom'].includes(type)
    assert.equal(gatherUnits(a,{...n,zone:'0,-1'}),edible?4:3)
    assert.equal(gatherUnits({inventory:{[item]:1,basket:1,drill:1}},n),3)
    assert.ok(decide(w,0,{action:'gather',target:n.id}))
    assert.equal(n.amount,3)
    assert.deepEqual(a.inventory,{[item]:1,[type]:3})
    step(w,2)
    assert.equal(a.learning.recent[0].units,3)
    assert.ok(decide(w,0,{action:'gather',target:n.id}))
    assert.equal(n.amount,1)
    assert.equal(a.inventory[type],5)
    assert.equal(packSize(a),6)
  }
})

test('night lights and resting gear respect their conditions and use the strongest protection of each kind',()=>{
  for(const [item,extra,night,rest,multiplier] of [
    ['lantern',{},true,false,.7],['lantern',{},false,true,1],
    ['prism',{},true,false,.5],['prism',{lantern:1,cloak:1},true,false,.5],
    ['warmer',{},false,true,.55],['warmer',{},true,false,1],
    ['hammock',{},false,true,.3],['hammock',{prism:1,warmer:1,tent:1},true,true,.5*.3]
  ]){
    const {w,a}=craft(item)
    Object.assign(a.inventory,extra)
    if(night)w.time=230
    if(rest)assert.ok(decide(w,0,{action:'rest'}))
    const energy=a.energy,expected=project(w,a,4)
    step(w,4)
    near(energy-a.energy,4*.32*(night?1.6:1)*(rest?.3:1)*multiplier)
    near(+a.energy.toFixed(2),expected.energy)
  }
})

test('walking aids isolate sled wear, load and partial hydration on a measured route',()=>{
  for(const [item,extra,sled,wet,factor] of [
    ['staff',{},0,0,.8],['staff',{},46,0,.75],['staff',{},23,0,(.75+.8)/2],
    ['staff',{},23,.5,(.75*.5+.8)/2],['pendant',{},46,0,.7],
    ['pendant',{staff:1},23,1,.7*.5],['pendant',{wagon:1},46,0,.4]
  ]){
    const {w,a}=craft(item),n=w.nodes[0]
    Object.assign(a.inventory,{...extra,stone:2})
    Object.assign(a,{sledRemaining:sled,hydratedUntil:w.time+wet})
    Object.assign(n,{x:a.x+46,y:a.y})
    const energy=a.energy,estimate=tripCost(w,a,[n],false,api)
    assert.ok(decide(w,0,{action:'gather',target:n.id}))
    step(w,2.8)
    near(a.stats.distance,46)
    near(a.sledRemaining,extra.wagon?sled:0)
    near(energy-a.energy,46*.032*factor+2.8*.32)
    near(energy-a.energy,estimate.cost)
  }
})

test('a toolbox delivers 18 units of construction in two six-second shifts and costs twelve units of labor',()=>{
  const {w,a}=craft('toolbox')
  Object.assign(a.inventory,{wood:2,stone:1})
  const energy=a.energy,start=w.time
  assert.ok(decide(w,0,{action:'build',...plot}))
  const h=w.houses[0]
  step(w,6)
  assert.equal(h.progress,9)
  assert.ok(decide(w,0,{action:'work',target:h.id}))
  const estimate=project(w,a,6)
  step(w,6)
  assert.equal(h.completed,start+12)
  assert.equal(h.progress,18)
  assert.equal(h.contributors[0],12)
  assert.deepEqual(a.inventory,{toolbox:1})
  near(energy-a.energy,12*(1+.32))
  near(+a.energy.toFixed(2),estimate.energy)
})
