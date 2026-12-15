import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MEALS, RECIPES, initKnowledge, exchangeAction, exchangeOptions,
  exchangePrompt, canOffer, canReceive, transfer
} from '../public/exchange.js'

const api={
  distance:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),
  random:()=>.5,
  pick:(w,items)=>items[0],
  other:(w,a,id)=>w.agents.find(b=>b!==a && b.alive && String(b.id)===id),
  tie:(a,b)=>a.ties[b.id] ??= {talks:0},
  record:(w,a,text)=>a.memory.unshift(text),
  event:(w,a,type,text,b)=>{
    w.events.push({type,text})
    a.memory.unshift(text)
    if (b) b.memory.unshift(text)
  },
  speak:(w,a,text)=>{a.speech=text},
  observation:(w,a,text)=>a.journal.unshift(text),
  activity:()=>true,
  reject:()=>false
}
function village() {
  const w={seed:0,time:42,agents:[],nodes:[],beasts:[],offers:[],events:[]}
  for (let id=0;id<3;id++) {
    const a={id,name:'A'+id,alive:true,x:id*40,y:0,ties:{},inventory:{},memory:[],journal:[],
      traits:{openness:50,conscientiousness:50,agreeableness:50,extraversion:50}}
    initKnowledge(w,a)
    w.agents.push(a)
  }
  return w
}
function options(w,a) {
  const choices=[]
  exchangeOptions(w,a,(weight,c)=>{
    assert.ok(weight>0 && Number.isFinite(weight))
    choices.push(c)
  },api)
  return choices
}

test('recipes exchange two distinct inputs for one product, with basic meals worth more than their parts',()=>{
  const w=village(), [a]=w.agents
  const base={wheat:15,water:8,mushroom:18,fish:32,apple:26,berries:22}
  for (const [item,[x,y]] of Object.entries(RECIPES)) {
    assert.notEqual(x,y)
    a.inventory={[x]:2,[y]:1}
    const action=a.recipes.includes(item)?'craft':'discover'
    assert.equal(exchangeAction(w,a,{action,item},api),true)
    assert.deepEqual(a.inventory,{[x]:1,[item]:1})
    if (MEALS[item] && base[x] && base[y]) assert.ok(MEALS[item]>base[x]+base[y])
    assert.equal(exchangeAction(w,a,{action:'craft',item},api),false)
    assert.deepEqual(a.inventory,{[x]:1,[item]:1})
  }
  for (const item of ['sled','bread']) assert.equal(exchangeAction(w,a,{action:'craft',item},api),null)
})

test('a new combination can be discovered in either order and survives a save and reload',()=>{
  const w=village(), [a,b]=w.agents
  a.inventory={berries:2,water:2}
  assert.doesNotMatch(exchangePrompt(w,a),/berries \+ water/)
  assert.equal(exchangeAction(w,a,{action:'craft',item:'cordial'},api),false)
  assert.equal(exchangeAction(w,a,{action:'discover',item:'water',want:'water'},api),false)
  assert.deepEqual(a.inventory,{berries:2,water:2})
  assert.equal(exchangeAction(w,a,{action:'discover',item:'water',want:'berries'},api),true)
  assert.equal(w.events.at(-1).type,'discover')
  assert.match(a.journal[0],/cordial/)
  assert.ok(!b.memory.length)
  const copy=JSON.parse(JSON.stringify(a))
  initKnowledge(w,copy)
  assert.match(exchangePrompt(w,copy),/berries \+ water/)
  assert.equal(exchangeAction(w,copy,{action:'craft',item:'cordial'},api),true)
  assert.deepEqual(copy.inventory,{cordial:2})
})

test('new learners can trade goods for a lesson without removing it from the teacher',()=>{
  const w=village(), [a,b]=w.agents
  const item='recipe:chowder'
  b.inventory={wheat:1}
  assert.equal(canOffer(a,item),true)
  assert.equal(canReceive(b,item),true)
  assert.ok(transfer(a,b,item))
  assert.ok(transfer(b,a,'wheat'))
  assert.deepEqual(a.inventory,{wheat:1})
  assert.deepEqual(b.inventory,{})
  assert.ok(canOffer(a,item) && canOffer(b,item))
  assert.equal(canReceive(b,item),false)
  for (const bad of [item,'recipe:bogus','recipe:__proto__','recipe:tart','__proto__','fish'])
    assert.equal(transfer(a,b,bad),false)
  assert.equal(b.recipes.filter(k=>k==='chowder').length,1)
})

test('targeted lessons remain private and public reports reach only living agents in range',()=>{
  const w=village(), [a,b,c]=w.agents
  assert.equal(exchangeAction(w,a,{action:'share',item:'chowder',target:'1'},api),true)
  assert.ok(b.recipes.includes('chowder'))
  assert.ok(!c.recipes.includes('chowder') && !c.memory.length)
  assert.equal(a.ties[b.id].talks,1)
  assert.equal(b.ties[a.id].talks,1)
  assert.equal(exchangeAction(w,a,{action:'share',item:'chowder',target:'1'},api),false)
  assert.equal(exchangeAction(w,a,{action:'share',item:'tart'},api),false)
  assert.equal(exchangeAction(w,a,{action:'share',item:'chowder'},api),true)
  assert.ok(c.recipes.includes('chowder'))
  w.nodes.push({id:'n1',type:'wheat',amount:2,x:132,y:40})
  w.beasts.push({id:'b1',type:'wolf',health:10,x:111,y:12})
  c.x=245
  assert.ok(exchangeAction(w,a,{action:'share',item:'n1'},api))
  assert.ok(options(w,b).some(c=>c.action==='gather' && c.target==='n1'))
  assert.equal(c.tips.length,0)
  c.x=12
  c.alive=false
  assert.ok(exchangeAction(w,a,{action:'share',item:'b1'},api))
  assert.equal(c.tips.length,0)
  w.beasts[0].x=500
  assert.equal(exchangeAction(w,a,{action:'share',item:'b1'},api),false)
  assert.equal(b.tips[0].x,111)
  assert.match(exchangePrompt(w,b),/threat.*wolf/)
  w.nodes[0].amount=0
  assert.equal(exchangeAction(w,a,{action:'share',item:'n1'},api),false)
  w.beasts[0].x=85
  w.beasts[0].health=0
  assert.equal(exchangeAction(w,a,{action:'share',item:'tip'},api),false)
})

test('local options include complementary barter, nearby gathering, learning and making',()=>{
  const w=village(), [a,b,c]=w.agents
  c.x=5000
  a.inventory={wheat:1,berries:1}
  b.inventory={water:1}
  w.nodes.push({id:'far',type:'water',amount:1,x:3000,y:0},
    {id:'near',type:'water',amount:1,x:50,y:0})
  const choices=options(w,a)
  assert.ok(choices.some(c=>c.action==='offer' && c.item==='berries' && c.want==='water'))
  assert.ok(choices.some(c=>c.action==='gather' && c.target==='near'))
  assert.ok(!choices.some(c=>c.target==='far' || c.target==='2'))
  a.inventory={wheat:1}
  assert.ok(options(w,a).some(c=>c.action==='offer' && c.item==='recipe:chowder' && c.want==='water'))
  a.inventory.water=1
  a.inventory.berries=1
  assert.ok(options(w,a).some(c=>c.action==='craft' && c.item==='porridge'))
  assert.ok(options(w,a).some(c=>c.action==='discover'))
  assert.ok(options(w,a).some(c=>c.action==='share'))
})
