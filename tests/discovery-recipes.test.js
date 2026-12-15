import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,addAgent,decide,step,promptFor} from '../public/sim.js'
import {FORMULAS,knownFormulas,exchangePrompt,initKnowledge} from '../public/exchange.js'
import {librarySnapshot,attachment,archiveOptions} from '../public/archive.js'
import {possessions} from '../public/experience.js'

const trial=(item,want)=>({action:'discover',item,want})
const craft=item=>({action:'craft',item})
const snapshot=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
const noReward=value=>assert.doesNotMatch(JSON.stringify(value),/\+\d+ energy|\d+ (?:base )?energy|nutrition|shelter bonus|load cost/i)
function village(count=1) {
  const w=createWorld({count,seed:71,discovery:true})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:610+68*a.id,y:535,energy:100,inventory:{},belongings:[]})
  step(w,0)
  w.beasts=[]
  return w
}

test('discovery villagers and newcomers begin with no formulas, while legacy villagers keep specialties',()=>{
  const w=village(3)
  addAgent(w)
  for(const a of w.agents){
    assert.deepEqual(knownFormulas(a),[])
    assert.deepEqual(a.recipes,[])
    assert.deepEqual(a.recipeSources,{})
    assert.doesNotMatch(exchangePrompt(w,a),/Teachers|porridge|bread|sled|\d+ energy/)
  }
  const legacy=createWorld({count:2,seed:71,discovery:false})
  assert.ok(legacy.agents.every(a=>a.recipes.includes('porridge')))
  assert.notDeepEqual(legacy.agents[0].recipes,legacy.agents[1].recipes)
  assert.match(exchangePrompt(legacy,legacy.agents[0]),/wheat \+ water = porridge \(\+54 energy\)/)
})

test('each real recipe can be discovered in either order and remade only with enough physical goods',()=>{
  assert.equal(Object.keys(FORMULAS).length,92)
  for(const [item,parts] of Object.entries(FORMULAS))for(const [x,y] of [parts,[...parts].reverse()]){
    const w=village(),[a]=w.agents
    a.inventory={[x]:2,[y]:2}
    assert.equal(decide(w,0,craft(item)),false,item)
    step(w,1)
    assert.equal(decide(w,0,trial(item)),false,item)
    assert.deepEqual(a.inventory,{[x]:2,[y]:2})
    assert.deepEqual(a.recipes,[])
    step(w,1)
    const time=w.time
    assert.ok(decide(w,0,trial(x,y)),item)
    const learned={item,ingredients:parts,source:'discovered',time,life:1}
    assert.deepEqual(knownFormulas(a),[learned])
    assert.equal(a.inventory[x],1)
    assert.equal(a.inventory[y],1)
    if(item==='sled')assert.equal(a.sledRemaining,3000)
    else assert.deepEqual(possessions(a).find(unit=>unit.item===item),{item,source:'crafted',time})
    noReward([a.journal,a.memory,knownFormulas(a)])
    step(w,3)
    assert.equal(decide(w,0,trial(y,x)),false)
    step(w,1)
    assert.ok(decide(w,0,craft(item)))
    assert.deepEqual(a.inventory,item==='sled'?{}:{[item]:2})
    assert.deepEqual(knownFormulas(a),[learned])
    step(w,3)
    assert.equal(decide(w,0,craft(item)),false)
    assert.equal(w.events.filter(e=>e.type==='discover').length,1)
    assert.equal(w.events.filter(e=>e.type==='craft').length,1)
  }
})

test('missing ingredients reveal no result and only a physically attempted bad pair creates failure evidence',()=>{
  const w=village(),[a]=w.agents
  a.inventory={bread:1,water:1}
  const deny=command=>{
    assert.equal(decide(w,0,command),false)
    const message=a.memory[0].text
    step(w,1)
    return message
  }
  assert.equal(deny(craft('porridge')),deny(craft('made-up')))
  assert.equal(deny(trial('wheat','water')),deny(trial('stone','water')))
  deny(trial('water','water'))
  assert.ok(!a.psyche?.recent.some(e=>e.kind==='blocked'))
  const message=deny(trial('bread','water'))
  assert.match(message,/bread \+ water.*Nothing combined/)
  assert.match(a.psyche.recent.find(e=>e.kind==='blocked').text,/bread \+ water/)
  assert.deepEqual(a.inventory,{bread:1,water:1})
  assert.deepEqual(knownFormulas(a),[])
  assert.equal(w.events.filter(e=>e.type==='discover').length,0)
})

test('teaching and barter copy the first source, leave the original intact and never divulge nutritional values',()=>{
  const w=village(3),[a,b,c]=w.agents
  a.inventory={wheat:1,water:1}
  assert.ok(decide(w,0,trial('wheat','water')))
  step(w,3)
  const first=knownFormulas(a)
  assert.doesNotMatch(exchangePrompt(w,b),/porridge|wheat \+ water/)
  assert.ok(decide(w,0,{action:'share',item:'porridge',target:'1'}))
  assert.deepEqual(knownFormulas(b),[{item:'porridge',ingredients:['wheat','water'],source:'shared',by:0,time:w.time,life:1}])
  assert.deepEqual(knownFormulas(c),[])
  assert.equal(b.inventory.porridge,undefined)
  assert.match(a.speech,/wheat \+ water = porridge/)
  noReward([a.speech,b.memory,b.journal])
  c.inventory.wood=1
  assert.ok(decide(w,1,{action:'offer',item:'recipe:porridge',want:'wood',target:'2'}))
  assert.ok(decide(w,2,{action:'accept',target:'1'}))
  assert.deepEqual(knownFormulas(c),[{item:'porridge',ingredients:['wheat','water'],source:'trade',by:1,time:w.time,life:1}])
  assert.deepEqual(c.inventory,{})
  assert.deepEqual(b.inventory,{wood:1})
  assert.deepEqual(knownFormulas(a),first)
  noReward([w.events,c.journal,c.memory,knownFormulas(c)])
})

test('a guessed distant recipient cannot receive a private lesson and a false claim cannot teach an item',()=>{
  const w=village(2),[a,b]=w.agents
  assert.equal(decide(w,0,{action:'share',item:'bread',target:'1'}),false)
  step(w,1)
  a.inventory={wood:1,wheat:1}
  assert.ok(decide(w,0,trial('wood','wheat')))
  step(w,3)
  b.x=1050
  assert.equal(decide(w,0,{action:'share',item:'bread',target:'1'}),false)
  assert.deepEqual(knownFormulas(b),[])
  b.x=680
  step(w,1)
  assert.ok(decide(w,0,{action:'share',item:'bread',target:'1'}))
  assert.deepEqual(b.recipes,['bread'])
  assert.equal(b.recipeSources.bread.by,0)
  assert.equal(b.recipeSources.bread.source,'shared')
})

test('library ingredients require a read, claims alone teach nothing and learned formulas persist beyond death',()=>{
  for(const item of ['porridge','bread','sled','chariot','crane','pavilion']){
    const w=village(2),[a,b]=w.agents
    const parts=FORMULAS[item]
    a.inventory=Object.fromEntries(parts.map(k=>[k,1]))
    assert.equal(decide(w,1,{action:'publish',item,text:'I know this.'}),false)
    assert.ok(decide(w,0,trial(...parts)))
    step(w,3)
    assert.ok(decide(w,0,{action:'publish',item,text:'I tried something new.'}))
    const before=librarySnapshot(w,b)
    assert.equal(before.latest[0].recipe,item)
    assert.deepEqual(knownFormulas(b),[])
    assert.ok(decide(w,1,{action:'read',target:'l1'}))
    const learned=[{item,ingredients:parts,source:'library',by:0,post:'l1',time:w.time,life:1}]
    assert.deepEqual(knownFormulas(b),learned)
    assert.equal(librarySnapshot(w,b).reading.recipe,parts.join(' + ')+' = '+item)
    noReward([librarySnapshot(w,b),b.journal,b.memory,attachment(item,true)])
    assert.deepEqual(b.inventory,{})
    step(w,3)
    assert.ok(decide(w,1,{action:'read',target:'l1'}))
    assert.deepEqual(knownFormulas(b),learned)
    assert.ok(decide(w,0,{action:'publish',text:'My imaginary recipe is a + b = c.'}))
    step(w,2)
    assert.ok(decide(w,1,{action:'read',target:'l2'}))
    assert.deepEqual(knownFormulas(b),learned)
    Object.assign(b,{energy:0,health:.1})
    step(w,.2)
    const restored=JSON.parse(JSON.stringify(w))
    step(restored,11)
    const pupil=restored.agents[1]
    initKnowledge(restored,pupil)
    assert.equal(pupil.lives,2)
    assert.deepEqual(knownFormulas(pupil),learned)
  }
})

test('model observations contain only the villager’s formulas, with independent ingredient arrays',()=>{
  const w=village(2),[a]=w.agents
  a.inventory={wood:1,stone:1}
  assert.ok(decide(w,0,trial('wood','stone')))
  const list=knownFormulas(a)
  assert.deepEqual(snapshot(w,0).knownRecipes,list)
  assert.deepEqual(snapshot(w,1).knownRecipes,[])
  list[0].ingredients.pop()
  assert.deepEqual(knownFormulas(a)[0].ingredients,['wood','stone'])
})

test('a local library suggestion cannot reveal any preloaded recipes or meal rewards',()=>{
  const w=village(2),[a]=w.agents
  const choices=[]
  const option=(weight,c)=>choices.push(c)
  step(w,12)
  a.planning={...a.planning,outcomes:[{key:'meal:porridge',text:'My last porridge restored 54 energy.',life:1,time:w.time}]}
  archiveOptions(w,a,option)
  assert.deepEqual(choices,[])
  a.inventory={wheat:1,water:1}
  assert.ok(decide(w,0,trial('wheat','water')))
  archiveOptions(w,a,option)
  assert.equal(choices.length,1)
  assert.equal(choices[0].action,'publish')
  assert.equal(choices[0].item,'porridge')
  noReward(choices)
})
