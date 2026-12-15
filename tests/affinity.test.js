import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor} from '../public/sim.js'
import {acceptance,opinion,noteAffinity,noteRefusal} from '../public/affinity.js'

function setup(count=3) {
  const w=createWorld({discovery:false,count,seed:71})
  for(const a of w.agents){
    Object.assign(a,{controlled:true,x:610+70*a.id,y:535,inventory:{},belongings:[],energy:95})
    for(const key of Object.keys(a.traits))a.traits[key]=50
  }
  step(w,0)
  w.beasts=[]
  return w
}
const snapshot=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])

test('gifts, theft and speech affect only the people involved and persist after rebirth',()=>{
  let w=setup()
  const [a,b,c]=w.agents
  assert.deepEqual(opinion(w,b,a),{score:0,reasons:[]})
  assert.equal(acceptance(w,b,a),1)
  a.inventory.apple=1
  assert.ok(decide(w,0,{action:'give',item:'apple',target:'1'}))
  assert.ok(acceptance(w,b,a)>1)
  assert.ok(opinion(w,b,a).score>opinion(w,a,b).score)
  assert.match(opinion(w,b,a).reasons[0],/gave me an apple/)
  assert.equal(opinion(w,c,a).score,0)
  assert.equal(snapshot(w,1).opinions[0].id,a.id)
  assert.deepEqual(snapshot(w,2).opinions,[])
  step(w,2)
  assert.ok(decide(w,0,{action:'say',text:'I stole your water.',target:'1'}))
  assert.ok(opinion(w,b,a).score>0)
  assert.doesNotMatch(opinion(w,b,a).reasons.join(' '),/stole/)
  step(w,3)
  assert.ok(decide(w,0,{action:'steal',item:'apple',target:'1'}))
  for(let i=0;i<100;i++)noteAffinity(w,a,'say',b)
  const hurt=opinion(w,b,a)
  assert.ok(hurt.score<0 && acceptance(w,b,a)<1)
  assert.match(hurt.reasons[0],/stole my apple/)
  assert.equal(opinion(w,c,a).score,0)
  b.energy=0
  b.health=.1
  step(w,.2)
  w=JSON.parse(JSON.stringify(w))
  step(w,9)
  assert.equal(w.agents[1].lives,2)
  assert.deepEqual(opinion(w,w.agents[1],w.agents[0]),hurt)
})

test('an unsuccessful offer has no social effect until it is actually refused',()=>{
  const w=setup(),[a,b,c]=w.agents
  a.inventory={wheat:1}
  b.inventory={water:1}
  assert.equal(decide(w,0,{action:'offer',item:'apple',want:'water',target:'1'}),false)
  assert.equal(opinion(w,b,a).score,0)
  step(w,1)
  assert.ok(decide(w,0,{action:'offer',item:'wheat',want:'water',target:'1'}))
  assert.equal(opinion(w,a,b).score,0)
  assert.ok(decide(w,1,{action:'decline',target:'0'}))
  assert.match(opinion(w,a,b).reasons[0],/declined my offer/)
  assert.ok(opinion(w,a,b).score<0)
  assert.equal(opinion(w,b,a).score,0)
  assert.equal(opinion(w,c,a).score,0)
})

test('completed transactions build bilateral goodwill and inspected opinions never alter saves',()=>{
  const w=setup(),[a,b]=w.agents
  a.inventory={wheat:1}
  b.inventory={water:1}
  assert.ok(decide(w,0,{action:'offer',item:'wheat',want:'water',target:'1'}))
  assert.ok(decide(w,1,{action:'accept',target:'0'}))
  const before=structuredClone(w)
  for(const [self,peer] of [[a,b],[b,a]]){
    assert.ok(opinion(w,self,peer).score>0)
    assert.match(opinion(w,self,peer).reasons[0],/completed a trade/)
    assert.equal(snapshot(w,self.id).opinions[0].score,opinion(w,self,peer).score)
  }
  assert.deepEqual(w,before)
  delete a.affinities
  delete b.affinities
  assert.ok(opinion(w,a,b).score>0)
  assert.ok(opinion(w,b,a).score>0)
})

test('library impressions require actual reading or a direct reply, and repeated reading gives no extra credit',()=>{
  const w=setup(),[author,reader,other]=w.agents
  assert.ok(decide(w,author.id,{action:'publish',item:'porridge',text:'My favorite recipe.'}))
  assert.equal(opinion(w,reader,author).score,0)
  assert.ok(decide(w,reader.id,{action:'read',target:'l1'}))
  const first=opinion(w,reader,author)
  assert.ok(first.score>0)
  assert.match(first.reasons[0],/recipe for porridge/)
  step(w,3)
  assert.ok(decide(w,reader.id,{action:'read',target:'l1'}))
  assert.deepEqual(opinion(w,reader,author),first)
  step(w,3)
  assert.ok(decide(w,reader.id,{action:'publish',target:'l1',text:'Thank you.'}))
  assert.match(opinion(w,author,reader).reasons[0],/replied/)
  assert.equal(opinion(w,other,author).score,0)
  assert.equal(opinion(w,other,reader).score,0)
})

test('only actual investors remember building a shared house together',()=>{
  const w=setup(),[builder,helper,observer]=w.agents
  w.houses.push({id:'h1',x:helper.x,y:helper.y,builder:builder.id,began:0,complete:false,
    progress:17.9,contributors:{0:17.9}})
  assert.ok(decide(w,observer.id,{action:'propose',target:'work',text:'I want to save energy.'}))
  assert.ok(snapshot(w,0).constitution.pending[0].myExperience.includes('Contributed to h1'))
  assert.ok(decide(w,helper.id,{action:'work',target:'h1'}))
  assert.equal(opinion(w,helper,builder).score,0)
  step(w,.2)
  assert.equal(w.houses[0].complete,true)
  assert.match(opinion(w,helper,builder).reasons[0],/house h1 together/)
  assert.ok(opinion(w,builder,helper).score>0)
  assert.equal(opinion(w,observer,helper).score,0)
})

test('liking a seller increases actual local acceptance with the same offer and random draws',()=>{
  const base=setup(2),[buyer,seller]=base.agents
  buyer.inventory={wood:1}
  seller.inventory={wheat:1}
  assert.ok(decide(base,1,{action:'offer',item:'wheat',want:'wood',target:'0'}))
  buyer.controlled=false
  base.nodes=[]
  const liked=structuredClone(base)
  const [a,b]=liked.agents
  noteAffinity(liked,b,'teach',a)
  noteAffinity(liked,b,'guard',a)
  noteAffinity(liked,a,'danger',b)
  const disliked=structuredClone(base)
  noteRefusal(disliked,disliked.agents[0],disliked.agents[1])
  noteAffinity(disliked,disliked.agents[1],'theft',disliked.agents[0])
  function accepted(world){
    let total=0
    for(let i=1;i<=200;i++){
      const w=structuredClone(world)
      w.rng=Math.imul(i,0x9e3779b9)>>>0
      step(w,.05)
      if(w.agents[0].stats.counts.trade)total++
    }
    return total
  }
  const ordinary=accepted(base)
  assert.ok(accepted(liked)>ordinary+3)
  assert.ok(accepted(disliked)<ordinary-3)
  assert.equal(buyer.inventory.wood,1)
  assert.equal(seller.inventory.wheat,1)
})
