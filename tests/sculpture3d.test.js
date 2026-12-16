import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Scene,Vector3} from '../public/three.js'
import {names} from '../public/map.js'
import {gatherResources} from '../public/gather-rule.js'
import {FOOD,FORMULAS} from '../public/exchange.js'
import {fittings} from '../public/industry.js'
import {transport} from '../public/transport.js'
import {bicycle,model3D} from '../public/buildings3d.js'
import {bake,disposeGeometry} from '../public/kit3d.js'
import {scenery} from '../public/stage3d.js'
import {villager3D,beast3D,clearPeople3D} from '../public/people3d.js'

function inspect(root,label){
  let triangles=0
  root.traverse(o=>{
    if(!o.isMesh)return
    const {index,attributes}=o.geometry
    const vertices=attributes.position.count
    assert.ok(index.count>0 && index.count%3===0,label)
    assert.ok(index.array.every(i=>i<vertices),label)
    for(const key of ['position','normal','color']){
      const a=attributes[key]
      assert.equal(a.count,vertices,label)
      assert.equal(a.itemSize,3,label)
      assert.ok(a.array.every(Number.isFinite),label+' '+key)
    }
    triangles+=index.count/3
  })
  assert.ok(triangles>0,label)
  return triangles
}

function sculpt(kind,variant=''){
  const root=bake(model3D(kind,variant))
  const label=kind+' '+variant
  assert.ok(root.children.length<=2,label)
  const triangles=inspect(root,label)
  const bounds=new Box3().setFromObject(root,true)
  assert.ok(bounds.getSize(new Vector3()).toArray().every(n=>n>0),label)
  return {bounds,triangles}
}

test('village landmarks, crops, construction stages and all workshop fittings bake into solid and lit surfaces',()=>{
  for(const kind of ['starter','well','altar','chest','camp','bridge','rotor'])sculpt(kind)
  for(const plot of [0,1])sculpt('garden',plot)
  for(const item of fittings)sculpt('workshop',item)
  const stages=[0,1,2,3].map(step=>sculpt('site',step).triangles)
  stages.push(sculpt('cottage').triangles)
  assert.ok(stages.every((n,i)=>i===0 || n>stages[i-1]))
})

test('harvests, foods and crafted goods are grounded, centered and scaled for pickup and carrying',()=>{
  const goods=new Set([...gatherResources,...Object.keys(FOOD),...Object.keys(FORMULAS),...Object.values(FORMULAS).flat()])
  for(const item of goods)for(const kind of ['item','hand']){
    const {bounds}=sculpt(kind,item)
    const center=bounds.getCenter(new Vector3())
    const size=bounds.getSize(new Vector3())
    assert.ok(Math.hypot(center.x,center.z,bounds.min.y)<.001,kind+' '+item)
    assert.ok(Math.abs(Math.max(size.x,size.y,size.z)-30)<.001,kind+' '+item)
  }
})

test('villagers can carry an object, rest, collapse and stand back up without losing their rig',t=>{
  t.after(clearPeople3D)
  const water=bake(model3D('hand','water'))
  water.scale.setScalar(.28)
  for(const id of [...names.keys(),names.length+3]){
    const {root,hand,pose}=villager3D(id)
    const label=names[id]||'extra villager'
    inspect(root,label)
    const height=()=>new Box3().setFromObject(root,true).max.y
    const standing=height()
    assert.ok(standing>60 && standing<85,label)
    const vessel=water.clone()
    hand.add(vessel)
    pose({walking:true,carrying:'water',time:4})
    assert.ok(root.getObjectById(vessel.id)===vessel,label)
    assert.ok(hand.visible && new Box3().setFromObject(vessel,true).min.y>0,label)
    hand.clear()
    pose({resting:true})
    assert.ok(height()<standing,label)
    pose({collapsed:true})
    assert.ok(!hand.visible && height()<standing*.8,label)
    pose()
    assert.ok(hand.visible,label)
    assert.equal(height(),standing,label)
  }
})

test('riders keep both feet on opposite pedals, stow cargo and dismount without a second vehicle',t=>{
  t.after(clearPeople3D)
  const {root,hand,pose}=villager3D(1)
  const body=hand.parent
  const at=name=>root.getObjectByName(name)
  pose({ride:'bicycle'})
  inspect(root,'mounted bicycle')
  const wheel=at('front-wheel'),crank=at('crank')
  assert.equal(wheel.children[0].geometry,at('rear-wheel').children[0].geometry)
  const dimensions=new Box3().setFromObject(at('bicycle'),true)
  assert.ok(Math.abs(dimensions.min.y)<.01)
  assert.equal(hand.parent,root)
  assert.ok(hand.position.z<0)
  for(let i=0;i<24;i++){
    const phase=i*Math.PI/12
    const distance=phase*bicycle.radius*bicycle.ratio
    pose({ride:'bicycle',walking:true,time:i,distance})
    assert.ok(Math.abs(wheel.rotation.x-distance/bicycle.radius)<1e-8)
    assert.equal(wheel.rotation.x,at('rear-wheel').rotation.x)
    assert.ok(Math.abs(crank.rotation.x-phase)<1e-8)
    for(const s of [-1,1]){
      const boot=at(s<0?'left-boot':'right-boot')
      const sole=boot.localToWorld(new Vector3(0,-3.42,2.27))
      const pedal=crank.localToWorld(new Vector3(s*5.86,s*bicycle.lever,0))
      assert.ok(Math.hypot(sole.x-pedal.x,sole.z-pedal.z)<.001)
      assert.ok(Math.abs(sole.y-pedal.y-.66*root.scale.y)<.001)
    }
  }
  pose({ride:'sled'})
  inspect(root,'mounted sled')
  assert.ok(at('sled').visible&&!at('bicycle').visible)
  assert.ok(hand.position.z<0&&hand.position.y<10)
  for(const dismount of [{resting:true},{collapsed:true},{}]){
    pose(dismount)
    assert.ok(!at('sled').visible&&!at('bicycle').visible)
    assert.equal(hand.parent,body)
  }
  pose({ride:'bicycle',distance:30})
  assert.equal(at('front-wheel'),wheel)
  assert.ok(at('bicycle').visible&&!at('sled').visible)
  pose({ride:'bicycle',collapsed:true})
  assert.ok(!at('bicycle').visible&&!hand.visible)
  let previous='bicycle'
  for(const ride of Object.keys(transport)){
    if(ride==='bicycle')continue
    pose({ride,walking:true,distance:74})
    inspect(at(ride),ride)
    assert.ok(at(ride).visible&&!at('sled').visible)
    assert.equal(at(previous),undefined)
    assert.ok(Math.abs(new Box3().setFromObject(at(ride),true).min.y)<.2)
    previous=ride
  }
})

test('wildlife can move independently while sharing geometry until renderer teardown',t=>{
  t.after(clearPeople3D)
  for(const type of ['wolf','spider']){
    const a=beast3D(type),b=beast3D(type)
    inspect(a.root,type)
    const geometry=a.root.getObjectByProperty('isMesh',true).geometry
    assert.ok(b.root.getObjectByProperty('isMesh',true).geometry===geometry)
    let disposed=0
    geometry.addEventListener('dispose',()=>disposed++)
    const idle=new Box3().setFromObject(b.root,true)
    for(const state of [{alert:true},{retreat:true}]){
      a.pose({walking:true,time:1,...state})
      const size=new Box3().setFromObject(a.root,true).getSize(new Vector3())
      assert.ok(size.toArray().every(n=>n>0 && Number.isFinite(n)))
      assert.ok(!size.equals(idle.getSize(new Vector3())))
      assert.ok(idle.equals(new Box3().setFromObject(b.root,true)))
    }
    disposeGeometry(a.root)
    assert.equal(disposed,0)
    clearPeople3D()
    assert.equal(disposed,1)
  }
})

test('resource batches hide depleted stock, reuse buffers and release shared geometry only once',()=>{
  const scene=new Scene(),props=scenery(scene)
  const model=props.model('item','wood')
  const geometry=model.children[0].geometry
  let disposed=0
  geometry.addEventListener('dispose',()=>disposed++)
  function draw(count){
    props.start()
    for(let i=0;i<count;i++)props.place('item',i,0,0,'wood')
    props.finish()
    const visible=scene.children.filter(m=>m.visible && m.geometry===geometry)
    assert.equal(visible.reduce((sum,m)=>sum+m.count,0),count)
  }
  draw(130)
  const allocated=scene.children.length
  draw(1)
  draw(0)
  draw(130)
  assert.equal(scene.children.length,allocated)
  props.dispose()
  assert.equal(disposed,1)
})
