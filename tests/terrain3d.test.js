import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {chunk} from '../public/frontier.js'
import {resources,spawns,WELL,ALTAR} from '../public/map.js'
import {createWorld} from '../public/sim.js'
import {animateTerrain,groundY,terrainTile} from '../public/terrain3d.js'

function digest(tile){
  const hash=createHash('sha256')
  for(const {geometry:g} of tile.children){
    hash.update(g.index.array)
    for(const {array} of Object.values(g.attributes))hash.update(array)
  }
  return hash.digest('hex')
}

test('3D streaming, sunlight and wind cannot advance the village or overwrite an earlier tile',()=>{
  const w=createWorld({count:2,seed:77})
  const before=JSON.stringify(w)
  const first=terrainTile(w,1,0,0)
  const own=digest(first)
  animateTerrain(926,{x:123,y:24,z:-555})
  terrainTile(w,-3,7,0)
  terrainTile(w,0,0,1)
  assert.equal(own,digest(first))
  const again=terrainTile(w,1,0,0)
  assert.equal(own,digest(again))
  assert.notEqual(first.children[0].geometry,again.children[0].geometry)
  assert.equal(JSON.stringify(w),before)
})

test('both bridge crossings, approaches, spawns and collections have dry footing',()=>{
  const w={seed:94}
  for(const {x,y} of [...spawns,...resources,WELL,ALTAR])assert.equal(groundY(w,x,y),0)
  for(const z of [230,716]){
    for(let x=0;x<=298;x+=3)assert.equal(groundY(w,x,z),0)
  }
  assert.ok(groundY(w,145,440)<-3)
})

test('the atlas extremes preserve the 16-unit ground grid and sub-unit vegetation details',()=>{
  const origin={x:1e9,z:-1e9}
  const tile=terrainTile({seed:77},origin.x/512,origin.z/512,0,origin)
  const [floor,...plants]=tile.children
  const p=floor.geometry.attributes.position
  for(let i=0;i<33;i++){
    assert.equal(p.getX(i),16*i)
    assert.equal(p.getZ(33*i),16*i)
  }
  assert.ok(plants.some(mesh=>mesh.geometry.attributes.position.array.some((v,i)=>i%3===0 && v!==Math.floor(v))))
  for(const mesh of tile.children){
    for(const key of ['position','pivot']){
      const attribute=mesh.geometry.attributes[key]
      if(attribute)assert.ok(attribute.array.every(n=>Math.abs(n)<1024))
    }
  }
})

test('procedural ponds have submerged beds, traversable shores and continuous tile boundaries',()=>{
  const w={seed:77}
  let pondCount=0
  for(let i=-5;i<0;i++){
    for(let j=-5;j<0;j++){
      const {features,resources}=chunk(w.seed,i,j)
      for(const {x,y} of resources)assert.ok(groundY(w,x,y)>=0)
      for(const {x,y,kind} of features){
        if(kind!=='pool')continue
        assert.ok(groundY(w,x,y)<-3)
        pondCount++
      }
      for(let d=0;d<512;d+=16){
        const x=i*512,z=j*512
        assert.ok(Math.abs(groundY(w,x-.001,z+d)-groundY(w,x+.001,z+d))<.01)
        assert.ok(Math.abs(groundY(w,x+d,z-.001)-groundY(w,x+d,z+.001))<.01)
      }
    }
  }
  assert.ok(pondCount>0)
})

test('all terrain detail levels have bounded draws and complete, finite, indexed geometry',()=>{
  const w={seed:77},areas=new Set()
  for(let i=-7;i<8;i++)for(let j=-7;j<8;j++){
    const tile=chunk(w.seed,i,j)
    if(areas.has(tile.region))continue
    areas.add(tile.region)
    const triangles=[]
    for(const lod of [0,1,2]){
      const {children}=terrainTile(w,i,j,lod)
      assert.ok(children.length>0 && children.length<=5)
      let total=0
      for(const {geometry,material} of children){
        const {attributes,index}=geometry
        const count=attributes.position.count
        assert.equal(index.count%3,0)
        assert.ok(index.array.every(k=>k<count))
        total+=index.count/3
        for(const a of Object.values(attributes)){
          assert.equal(count,a.count)
          assert.ok(a.array.every(Number.isFinite))
        }
        if(material.alphaTest)assert.ok(attributes.uv)
        if(material.defines?.GROVE)assert.ok(attributes.pivot)
      }
      triangles.push(total)
    }
    assert.ok(triangles[0]>triangles[1] && triangles[1]>triangles[2])
  }
  assert.equal(areas.size,7)
})
