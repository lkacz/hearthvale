import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,step,decide,promptFor} from '../public/sim.js'
import {startModel} from '../public/control.js'
import {setParameters} from '../public/parameters.js'
import {FOOD,foodTable,foodEnergy,formula} from '../public/exchange.js'
import {archiveOptions,librarySnapshot} from '../public/archive.js'
import {outlook} from '../public/plans.js'
import {selectLanguage} from '../public/language.js'
import {t} from '../public/i18n.js'

function village(inventory={},discovery=false){
  const w=createWorld({count:2,seed:71,discovery})
  startModel(w,[0,1])
  for(const a of w.agents)Object.assign(a,{x:444+a.id*40,y:386,energy:15,
    inventory:a.id?{}:{...inventory},belongings:[]})
  step(w,0)
  w.beasts=[]
  return w
}

test('nutrition changes one village immediately, including the forecast for an existing meal plan',()=>{
  const w=village({porridge:1}),[a]=w.agents,other=village()
  a.planning={history:[],outcomes:[],goal:{item:'porridge',index:0,tasks:[{action:'eat'}],steps:['Eat porridge']}}
  assert.deepEqual(foodTable(w),FOOD)
  assert.match(outlook(w,a).prediction,/gain 54 energy/)
  setParameters(w,{nutrition:35})
  assert.match(outlook(w,a).prediction,/gain 18.9 energy/)
  assert.equal(foodEnergy(other,'porridge'),54)
  assert.equal(foodEnergy(w,'stone'),0)
  for(const [item,base] of Object.entries(FOOD))assert.equal(foodEnergy(w,item),base*35/100)
  assert.ok(decide(w,0,{action:'eat',item:'porridge'}))
  assert.equal(a.energy,33.9)
  setParameters(w,{nutrition:100})
  assert.deepEqual(foodTable(w),FOOD)
  assert.equal(a.energy,33.9)
})

test('nutrition scales milled grain, cooking and water without changing hydration or the energy cap',()=>{
  const w=village({wheat:1,stone:1,wood:1},true),[a]=w.agents
  setParameters(w,{nutrition:35})
  assert.ok(decide(w,0,{action:'eat',item:'wheat',want:'wood'}))
  assert.equal(a.energy,15+(15*2+10)*.35)
  assert.deepEqual(a.inventory,{stone:1})
  const drink=village({water:1}),[b]=drink.agents
  setParameters(drink,{nutrition:35})
  assert.ok(decide(drink,0,{action:'eat',item:'water'}))
  assert.equal(b.energy,17.8)
  assert.equal(b.hydratedUntil,drink.time+35)
  const high=village({bread:1})
  setParameters(high,{nutrition:300})
  assert.ok(decide(high,0,{action:'eat',item:'bread'}))
  assert.equal(high.agents[0].energy,100)
})

test('feast guests get scaled servings, but restorative food still heals normally',()=>{
  const w=village({feast:1}),[host,guest]=w.agents
  setParameters(w,{nutrition:35})
  assert.ok(decide(w,0,{action:'eat',item:'feast'}))
  assert.equal(host.energy,50)
  assert.equal(guest.energy,23.75)
  const medicine=village({balsam:1}),[a]=medicine.agents
  a.health=30
  setParameters(medicine,{nutrition:10})
  assert.ok(decide(medicine,0,{action:'eat',item:'balsam'}))
  assert.equal(a.energy,16.5)
  assert.equal(a.health,65)
})

test('reference prompts, library advice and Polish labels use live yields without teaching discovery agents',()=>{
  for(const discovery of [true,false]){
    const w=village({},discovery),[a]=w.agents
    a.recipes=['porridge']
    w.time=11
    const original=promptFor(w,0)
    setParameters(w,{nutrition:35})
    const prompt=promptFor(w,0)
    const advice=[]
    archiveOptions(w,a,(_,choice)=>advice.push(choice))
    const post=advice.find(o=>o.action==='publish')
    w.library.posts=[{...post,id:'l1',time:w.time,author:0,readers:[]}]
    const recipe=librarySnapshot(w,a).latest[0].recipe
    if(discovery){
      assert.equal(prompt,original)
      assert.doesNotMatch(post.text,/energy|18\.9/)
      assert.equal(recipe,'porridge')
      assert.equal(formula('porridge',true,w),'wheat + water = porridge')
    }else{
      assert.ok(prompt.includes('Food energy '+JSON.stringify(foodTable(w))))
      assert.ok(prompt.includes('spends one wood for +3.5 on food'))
      assert.match(post.text,/18\.9 energy.*8\.05 in total/)
      assert.equal(recipe,'wheat + water = porridge (+18.9 energy)')
      selectLanguage('pl',false)
      try{
        assert.match(t(recipe),/18,9 energii/)
        assert.match(t(post.text),/18,9 energii.*8,05/)
      }finally{selectLanguage('en',false)}
    }
  }
})
