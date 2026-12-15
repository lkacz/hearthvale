import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor} from '../public/sim.js'
import {HOUSING,freePlot} from '../public/housing.js'
import {visible} from '../public/perception.js'
import {CAPACITY,packSize} from '../public/experience.js'
import {shelters} from '../public/map.js'
import {learnChoice} from '../public/learner.js'

const view=(w,id=0)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
function village(count=1){
  const w=createWorld({count,seed:71})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:444,y:386,energy:95,inventory:{},belongings:[]})
  w.beasts=[]
  return w
}
function act(w,command){
  assert.ok(decide(w,0,command))
  for(let i=0;i<30 && !w.agents[0].ready;i++)step(w,1)
  assert.ok(w.agents[0].alive && w.agents[0].ready)
}

test('all villagers start with the cottage plan without discovering a plot, a remote house or any food recipes',()=>{
  const w=village(10)
  assert.equal(shelters.length,1)
  assert.deepEqual(w.houses,[])
  for(const a of w.agents){
    const state=view(w,a.id)
    assert.deepEqual(state.cottagePlan.needs,{wood:2,stone:1})
    assert.equal(state.cottagePlan.workerSeconds,18)
    assert.equal(state.cottagePlan.shiftSeconds,6)
    assert.deepEqual(state.knownRecipes,[])
    assert.deepEqual(state.cottages,[])
    assert.deepEqual(state.observations,[])
    assert.doesNotMatch(JSON.stringify(state),/"plots"|"starter"/)
  }
})

test('an explicit survey locates visible spare ground away from a cottage and leaves the work to the builder',()=>{
  const w=village(),[a]=w.agents
  a.inventory={wood:2,stone:1,apple:1}
  assert.match(promptFor(w,0),/plot \(survey/)
  act(w,{action:'observe',target:'plot'})
  const survey=view(w).observations[0]
  assert.equal(survey.kind,'survey')
  assert.ok(survey.plots.length>0)
  for(const [x,y] of survey.plots){
    assert.ok(visible(w,a,{x,y}))
    assert.ok(freePlot(w,a,x,y))
  }
  assert.equal(w.houses.length,0)
  const [x,y]=survey.plots[0]
  act(w,{action:'build',x,y})
  const [site]=w.houses
  assert.deepEqual(a.inventory,{apple:1})
  assert.equal(view(w).pack.free,CAPACITY-1)
  assert.equal(site.progress,HOUSING.shift)
  act(w,{action:'work',target:site.id})
  assert.equal(site.complete,false)
  act(w,{action:'work',target:site.id})
  assert.equal(site.complete,true)
  assert.equal(site.progress,HOUSING.seconds)
  assert.equal(freePlot(w,a,x,y),false)
})

test('six individual units can occupy one pack, and a full pack rejects further gathering without consuming stock',()=>{
  const w=village(),[a]=w.agents
  const source=w.nodes.find(n=>n.type==='water')
  Object.assign(a,{x:source.x,y:source.y,inventory:{wood:2,stone:1}})
  assert.deepEqual(view(w).pack,{slots:6,free:3})
  const gather={action:'gather',target:source.id}
  for(let n=0;n<3;n++)act(w,gather)
  assert.equal(packSize(a),CAPACITY)
  assert.deepEqual(view(w).inventory,{wood:2,stone:1,water:3})
  assert.deepEqual(view(w).pack,{slots:6,free:0})
  const before=source.amount
  assert.equal(decide(w,0,gather),false)
  assert.equal(source.amount,before)
  step(w,3)
  act(w,{action:'drop',item:'wood'})
  assert.deepEqual(view(w).pack,{slots:6,free:1})
  act(w,gather)
  assert.equal(view(w).inventory.water,4)
  assert.equal(view(w).pack.free,0)
})

test('an offline villager can choose to survey independently, drawing on the given plan and their own pack',()=>{
  const v={id:1,energy:85,health:100,xy:[4,1],pack:{slots:2,free:0},inventory:{slate:2},
    cottagePlan:{needs:{slate:2}},resources:[{id:'p',type:'berry',x:1,y:0}],
    storage:[{id:'chest'}],observations:[{kind:'storage',id:'chest',public:{berry:2}}]}
  const options=Array.from({length:100},(_,seconds)=>learnChoice({...v,seconds}))
  assert.ok(options.some(c=>c.action==='observe' && c.target==='plot'))
  assert.ok(options.some(c=>c.action!=='observe'))
  assert.ok(!options.some(c=>['build','withdraw','gather'].includes(c.action)))
  v.observations.push({kind:'survey',materials:{slate:2},x:4,y:1,plots:[[17,13]]})
  const build=Array.from({length:100},(_,seconds)=>learnChoice({...v,seconds})).find(c=>c.action==='build')
  assert.deepEqual([build.x,build.y],[17,13])
})
