import test from 'node:test'
import assert from 'node:assert/strict'
import {worldReference} from '../public/world-reference.js'
import {createWorld,decide,step,promptFor} from '../public/sim.js'
import {setParameters} from '../public/parameters.js'
import {FORMULAS} from '../public/exchange.js'
import {goods} from '../public/pl-economy.js'
import {shelters} from '../public/map.js'
import {put} from '../public/experience.js'
import {grow} from '../public/land.js'
import {spawnBeast,wildlifeTick} from '../public/wildlife.js'

const village=parameters=>createWorld({seed:71,count:1,parameters})
const rows=(w,lang)=>worldReference(w,lang).flatMap(g=>g.rows)

test('the observer catalogue covers every recipe in both languages and stays out of discovery turns',()=>{
  const w=village()
  const prompt=promptFor(w,0)
  const before=structuredClone(w)
  for(const lang of ['en','pl']){
    const table=rows(w,lang)
    for(const pair of table){
      assert.equal(pair.length,2)
      for(const field of pair){
        assert.ok(typeof field==='string' && field.trim())
        assert.doesNotMatch(field,/NaN|undefined|Infinity|<\w+/)
      }
    }
    const name=key=>lang==='pl'?goods[key]:key
    for(const [product,parts] of Object.entries(FORMULAS)){
      const ingredients=parts.map(name).join(' + ')+'.'
      assert.ok(table.some(([label,text])=>label.toLowerCase()===name(product) && text.includes(ingredients)),product)
    }
  }
  assert.deepEqual(w,before)
  setParameters(w,{rebirthHealth:45,strain:0,shelterMeal:73,looseLifetime:7,webSeconds:18,retreatCount:1})
  assert.equal(promptFor(w,0),prompt)
})

test('the reference updates live quantities, fractional rates, zero overrides and local decimal separators',()=>{
  const w=village({speed:50,growth:200,nightGrowth:0,nutrition:125,wildlife:75,strain:50,rebirthHealth:24})
  const en=Object.fromEntries(rows(w,'en'))
  assert.match(en['At zero health'],/24 health/)
  assert.match(en['Village strain'],/4\.5%/)
  assert.match(en['Food'],/day 17 s · night paused/)
  assert.match(en['Wolf'],/−9 health/)
  assert.match(en['Contact and web'],/37\.5 px/)
  assert.match(en['Apple'],/32\.5 energy/)
  const pl=Object.fromEntries(rows(w,'pl'))
  assert.match(pl['Jabłko'],/32,5 pkt energii/)
  w.nodes.find(r=>r.type==='apple' && !r.zone).amount--
  assert.match(worldReference(w,'en').find(g=>g.title==='Village stocks').rows.find(([k])=>k==='Apple')[1],/9 \/ 10/)
  setParameters(w,{growth:0})
  assert.match(Object.fromEntries(rows(w,'en')).Food,/day paused/)
})

test('village strain scales new regrowth only, retains its cap, and exempts wild sources and water',()=>{
  const w=village({strain:50})
  const field={type:'wheat',amount:0,max:10,growth:0}
  grow(field,34,[],w)
  assert.equal(field.strain,.045)
  setParameters(w,{strain:0})
  grow(field,36,[],w)
  assert.equal(field.strain,.045)
  setParameters(w,{strain:500})
  grow(field,36,[],w)
  assert.equal(field.strain,.45)
  for(const source of [{type:'water'},{type:'wood',zone:'0,-1'}]){
    Object.assign(source,{amount:0,max:2,growth:0})
    grow(source,53,[],w)
    assert.equal(source.strain,undefined)
  }
})

test('shelter, loose goods and respawn use the current value at the time of each event',()=>{
  const w=village({drain:0,shelterMeal:50,looseLifetime:12,respawn:1})
  w.decisionMode='codex'
  const a=w.agents[0]
  Object.assign(a,shelters[0],{controlled:true,ready:true,energy:10})
  put(a,'apple','found',0)
  put(a,'wood','found',0)
  assert.ok(decide(w,a.id,{action:'eat',item:'apple'}))
  assert.equal(a.energy,49)
  Object.assign(a,{health:.1,energy:0})
  step(w,.1)
  const drop=w.nodes.find(r=>r.dropped && r.type==='wood')
  assert.equal(drop.until,12.1)
  setParameters(w,{drain:0,rebirthHealth:46,healing:0,looseLifetime:2})
  step(w,1.1)
  assert.equal(a.health,46)
  assert.equal(drop.until,12.1)
})

test('web energy and duration are independent, and the retreat threshold can be changed mid-pursuit',()=>{
  const spider=spawnBeast('b1','spider',0,0)
  const a={id:0,name:'Pip',x:10,y:0,alive:true,health:100,energy:50,inventory:{}}
  const w={agents:[a],beasts:[spider],time:0}
  const tick=time=>{
    w.time=time
    wildlifeTick(w,.1,{sheltered:()=>false,walkable:()=>true,event(){},observation(){}})
  }
  setParameters(w,{webSeconds:0})
  tick(0)
  tick(3)
  assert.equal(a.energy,47)
  assert.equal(a.webbedUntil,undefined)
  setParameters(w,{web:0,webSeconds:11})
  tick(7)
  assert.equal(a.energy,47)
  assert.equal(a.webbedUntil,18)
  setParameters(w,{retreatCount:1})
  tick(8)
  assert.ok(spider.retreat)
  assert.equal(spider.targetId,null)
})
