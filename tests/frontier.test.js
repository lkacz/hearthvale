import test from 'node:test'
import assert from 'node:assert/strict'
import {chunk,regionAt,wildernessWalkable} from '../public/frontier.js'

test('frontier geometry survives eviction, negative coordinates and jumps across the world',()=>{
  const places=[[-1,-1],[-173,55],[4194308,-4194306],[5,30]]
  const snapshot=places.map(([x,y])=>structuredClone(chunk(456,x,y)))
  for(let i=0;i<350;i++)chunk(456,i,-48)
  for(const [i,[x,y]] of places.entries()){
    const tile=chunk(456,x,y)
    assert.deepEqual(tile,snapshot[i])
    assert.notDeepEqual(tile.resources,chunk(567,x,y).resources)
    assert.equal(regionAt(456,x*512,y*512),tile.region)
    for(const p of [...tile.resources,...tile.lairs,...tile.camps,...tile.features,tile.center]){
      assert.equal(Math.floor(p.x/512),x)
      assert.equal(Math.floor(p.y/512),y)
    }
  }
  assert.equal(regionAt(1,-.01,0),chunk(1,-1,0).region)
  assert.equal(regionAt(1,1535.99,1023.99),'Hearthvale')
  assert.equal(regionAt(1,1536,1024),chunk(1,3,2).region)
})

test('the starting village stays free of generated overlays and all five exits have open trails',()=>{
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){
    const tile=chunk(32,i,j)
    for(const key of ['resources','camps','lairs','features','roads'])assert.deepEqual(tile[key],[])
  }
  for(const [i,j,x,y] of [[-1,0,0,230],[-1,1,0,716],[1,-1,617,0],[1,2,993,1024],[3,1,1536,535]]){
    const tile=chunk(32,i,j)
    assert.ok(tile.roads.some(p=>p.x===x && p.y===y))
    for(const p of tile.roads)assert.ok(wildernessWalkable(32,p.x,p.y))
  }
})

test('adjacent tiles meet along the same trail, including in negative quadrants',()=>{
  const crossings=(tile,k,value)=>tile.roads.filter(p=>p[k]===value)
  for(let i=-6;i<6;i++)for(let j=-5;j<6;j++){
    const a=chunk(72,i,j)
    for(const [x,y,k,v] of [[i+1,j,'x',(i+1)*512],[i,j+1,'y',(j+1)*512]]){
      const b=chunk(72,x,y)
      if(a.region==='Hearthvale'||b.region==='Hearthvale')continue
      assert.deepEqual(crossings(a,k,v),crossings(b,k,v))
    }
  }
})

test('regions supply varied foods, materials, shelters and wildlife',()=>{
  const regions=new Set(),goods=new Set(),beasts=new Set()
  let camps=0,lairs=0,n=0
  for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){
    const tile=chunk(19,i,j)
    if(tile.region==='Hearthvale')continue
    regions.add(tile.region)
    assert.ok(tile.resources.length>=3 && tile.resources.length<=6)
    assert.ok(tile.resources.some(p=>['apple','wheat','berries','mushroom'].includes(p.type)))
    for(const p of tile.resources){
      goods.add(p.type)
      assert.ok(Number.isInteger(p.max)&&p.max>0)
    }
    for(const p of tile.lairs)beasts.add(p.type)
    camps+=tile.camps.length
    lairs+=tile.lairs.length
    n++
  }
  assert.ok(regions.size>=6)
  for(const type of ['crystal','fiber','stone','wood','wheat','water'])assert.ok(goods.has(type))
  assert.deepEqual(beasts,new Set(['wolf','spider']))
  assert.ok(camps/n>1/3 && camps/n<1/2)
  assert.ok(lairs/n>.85 && lairs/n<1.2)
})

test('open edges and connected 16-pixel navigation grid reach points of interest',()=>{
  const seed=917
  for(let i=-5;i<5;i++)for(let j=-4;j<4;j++){
    const tile=chunk(seed,i,j)
    if(tile.region==='Hearthvale')continue
    const X=i*512,Y=j*512
    for(const f of tile.features)assert.equal(wildernessWalkable(seed,f.x,f.y),false)
    const reached=new Set([0])
    for(const id of reached){
      const x=id%32,y=Math.floor(id/32)
      for(const [a,b] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){
        const next=a+32*b
        if(a<0||b<0||a>=32||b>=32||reached.has(next))continue
        if(wildernessWalkable(seed,X+a*16,Y+b*16))reached.add(next)
      }
    }
    for(let k=0;k<32;k++){
      for(const id of [k,992+k,k*32,k*32+31])assert.ok(reached.has(id))
    }
    for(const p of [tile.center,...tile.resources,...tile.lairs,...tile.camps]){
      assert.ok(wildernessWalkable(seed,p.x,p.y))
      const px=Math.floor((p.x-X)/16),py=Math.floor((p.y-Y)/16)
      assert.ok([0,1,32,33].some(offset=>reached.has(px+py*32+offset)))
    }
  }
})
