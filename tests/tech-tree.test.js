import test from 'node:test'
import assert from 'node:assert/strict'
import {discoveries,recipeTree} from '../public/tech-tree.js'
import {FORMULAS,recipeTier,learnFormula} from '../public/exchange.js'
import {createWorld,addAgent,removeAgent} from '../public/sim.js'

test('discovery history distinguishes former, current and unknown recipes without changing the world',()=>{
  const w=createWorld({count:4,seed:55,discovery:true})
  const [a,b,c,d]=w.agents
  learnFormula(a,'axe','discovered',42)
  learnFormula(b,'axe','discovered',7)
  learnFormula(c,'axe','shared',53,a.id)
  learnFormula(b,'sled','library',8,a.id)
  learnFormula(d,'wagon','discovered',9)
  a.inventory={granary:1}
  b.departed=true
  w.departedIds=[d.id]
  c.alive=false // a normal rebirth preserves membership and knowledge
  const before=JSON.stringify(w)
  const {rows,total,residents,past,missing}=discoveries(w)
  assert.equal(residents,2)
  assert.equal(total,3)
  assert.equal(past,2)
  assert.equal(missing,Object.keys(FORMULAS).length-3)
  assert.deepEqual(rows.get('axe').first,{time:7,name:b.name})
  assert.deepEqual(rows.get('axe').people,[a,c])
  assert.equal(rows.get('axe').state,'known')
  assert.equal(rows.get('sled').state,'past')
  assert.equal(rows.get('sled').first,undefined)
  assert.equal(rows.get('wagon').state,'past')
  assert.equal(rows.get('granary').state,'missing')
  assert.equal(JSON.stringify(w),before)
})

test('discovery records survive the departure of the last villager, reload and a new settlement',()=>{
  const w=createWorld({count:1,seed:85,discovery:true}),[first]=w.agents
  learnFormula(first,'tent','discovered',0)
  assert.equal(removeAgent(w,first.id),true)
  const empty=JSON.parse(JSON.stringify(w))
  const {rows,residents,past,total}=discoveries(empty)
  assert.equal(residents,0)
  assert.equal(total,1)
  assert.equal(past,1)
  assert.deepEqual(rows.get('tent').first,{time:0,name:first.name})
  const next=addAgent(empty)
  assert.notEqual(next.id,first.id)
  assert.deepEqual(next.recipes,[])
  assert.equal(discoveries(empty).rows.get('tent').state,'past')
  learnFormula(next,'tent','library',5,first.id)
  const renewed=discoveries(empty)
  assert.equal(renewed.residents,1)
  assert.equal(renewed.total,1)
  assert.equal(renewed.past,0)
  assert.equal(renewed.rows.get('tent').state,'known')
  assert.deepEqual(renewed.rows.get('tent').first,{time:0,name:first.name})
})

test('reference villagers remember the two traditional recipes even if their source is unrecorded',()=>{
  const w=createWorld({count:2,seed:8,discovery:false})
  const {rows}=discoveries(w)
  for(const item of ['bread','sled']){
    assert.equal(rows.get(item).people.length,2)
    assert.equal(rows.get(item).first,undefined)
  }
})

test('every edge in each branch matches a recipe and repeated inputs are counted separately',()=>{
  for(const item of Object.keys(FORMULAS)){
    const {nodes,edges,depth,leaves}=recipeTree(item)
    assert.equal(depth,recipeTier(item))
    assert.equal(nodes.at(-1).key,item)
    assert.equal(nodes.length-1,edges.length)
    assert.equal(nodes.filter(n=>!FORMULAS[n.key]).length,leaves)
    for(const n of nodes){
      assert.ok(n.center>0 && n.center<leaves)
      const inputs=edges.filter(edge=>edge.to===n).map(edge=>edge.from)
      assert.ok(inputs.every(k=>k.row===n.row-1))
      assert.deepEqual(inputs.map(i=>i.key),FORMULAS[n.key]||[])
    }
  }
  const caravan=recipeTree('caravan')
  assert.equal(caravan.nodes.filter(n=>n.key==='wood').length,3)
  assert.equal(caravan.leaves,8)
  assert.equal(caravan.edges.length,14)
})
