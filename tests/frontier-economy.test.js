import test from 'node:test'
import assert from 'node:assert/strict'
import {chunk,wildernessWalkable} from '../public/frontier.js'

const rim=[[-1,0],[-1,1],[0,-1],[1,-1],[2,-1],[3,0],[3,1],[0,2],[1,2],[2,2]]
const newGoods={amber:['Amberwood','Mosswood'],ore:['Frostpine','Sunstone Hills'],pearl:['Willowfen']}

test('all five wilderness materials can be found on the first ring while each tile still has food',()=>{
  for(const seed of [...Array(96).keys(),123456789,0x80000000,0xffffffff]){
    const goods=new Set()
    for(const [x,y] of rim){
      const {resources}=chunk(seed,x,y)
      assert.ok(resources.some(p=>['apple','berries','mushroom','wheat'].includes(p.type)))
      for(const p of resources){
        assert.ok(wildernessWalkable(seed,p.x,p.y))
        goods.add(p.type)
      }
    }
    for(const type of [...Object.keys(newGoods),'crystal','fiber'])
      assert.ok(goods.has(type),type+' missing around Hearthvale, seed '+seed)
  }
})

test('new deposits are regional and preserve tile geometry, stock limits and the original food patch',()=>{
  const found=new Set()
  for(let x=-8;x<=8;x++)for(let y=-8;y<=8;y++){
    const current=chunk(19,x,y),original=chunk(19,x,y,false)
    const layout=tile=>({...tile,resources:tile.resources.map(({x,y,max})=>({x,y,max}))})
    assert.deepEqual(layout(current),layout(original))
    assert.deepEqual(current.resources.slice(0,2),original.resources.slice(0,2))
    assert.ok(original.resources.every(p=>!Object.hasOwn(newGoods,p.type)))
    for(const {type} of current.resources){
      if(!Object.hasOwn(newGoods,type))continue
      assert.ok(newGoods[type].includes(current.region))
      found.add(type+' in '+current.region)
    }
  }
  for(const [type,biomes] of Object.entries(newGoods))for(const biome of biomes)
    assert.ok(found.has(type+' in '+biome))
})

test('legacy chunks survive modern preview, cache switching and eviction',()=>{
  const old=chunk(0,9,9,false)
  assert.deepEqual(old.resources.map(p=>p.type),['water','berries','fish'])
  const modern=chunk(0,9,9)
  assert.deepEqual(modern.resources.map(p=>p.type),['water','berries','pearl'])
  assert.equal(chunk(0,9,9,false),old)
  assert.equal(chunk(0,9,9,true),modern)
  const legacy=structuredClone(old),fresh=structuredClone(modern)
  for(let x=0;x<300;x++)chunk(33,x,-5,x%2===0)
  assert.deepEqual(chunk(0,9,9,true),fresh)
  assert.deepEqual(chunk(0,9,9,false),legacy)
})
