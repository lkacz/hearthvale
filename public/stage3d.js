import * as T from './three.js'
import {bake,disposeGeometry} from './kit3d.js'
import {terrainTile} from './terrain3d.js'
import {model3D} from './buildings3d.js'

// Keep the immediate surroundings intact and stream in the horizon over
// subsequent frames. The camera can travel without creating simulation data.
export function landscape3D(scene,origin){
  const cells=new Map(),sphere=new T.Sphere(new T.Vector3(),410)
  let frame=0
  function evict(key){
    const tile=cells.get(key)
    tile.root.removeFromParent()
    disposeGeometry(tile.root)
    cells.delete(key)
  }
  function clear(){for(const key of cells.keys())evict(key)}
  function show(w,target,frustum,level){
    const x=target.x+origin.x,z=target.z+origin.z
    const radius=level.radius+410
    const pending=[]
    frame++
    for(const tile of cells.values())tile.root.visible=false
    for(let i=Math.floor((x-radius)/512);i<=Math.floor((x+radius)/512);i++)
      for(let j=Math.floor((z-radius)/512);j<=Math.floor((z+radius)/512);j++){
        const u=i*512+256,v=j*512+256
        const range=Math.hypot(u-x,v-z)
        if(range>radius)continue
        sphere.center.set(u-origin.x,69,v-origin.z)
        if(range>785 && !frustum.intersectsSphere(sphere))continue
        const key=i+','+j,cell=cells.get(key)
        const lod=range<level.near?0:range<level.mid?1:2
        if(cell){
          cell.frame=frame
          cell.root.visible=true
          if(lod===cell.lod || Math.min(Math.abs(range-level.near),Math.abs(range-level.mid))<80 && Math.abs(cell.lod-lod)===1)continue
        }
        pending.push({i,j,key,lod,priority:range+(cell?360:0)})
      }
    const start=performance.now()
    for(const tile of pending.sort((a,b)=>a.priority-b.priority)){
      if(tile.priority>750 && performance.now()-start>7)break
      if(cells.has(tile.key))evict(tile.key)
      const root=terrainTile(w,tile.i,tile.j,tile.lod,origin)
      cells.set(tile.key,{root,frame,lod:tile.lod})
      scene.add(root)
    }
    for(const [key,cell] of cells)if(frame-cell.frame>100 || (cells.size>120 && cell.frame!==frame))evict(key)
    return pending.length===0
  }
  return {show,clear}
}

// Instance the same sculpt for every model of a kind. Recycle small blocks
// as stock, construction and workshops change during the simulation.
export function scenery(scene,origin={x:0,z:0}){
  const cache=new Map(),pools=new Map(),transform=new T.Object3D()
  function model(kind,variant=''){
    const key=kind+':'+variant
    if(!cache.has(key))cache.set(key,bake(model3D(kind,variant)))
    return cache.get(key)
  }
  function place(kind,x,y,z,variant='',scale=1,yaw=0,spin=0){
    const key=kind+':'+variant
    let list=pools.get(key)
    if(!list){list={blocks:[],count:0};pools.set(key,list)}
    const count=list.count++
    const size=['item','chest','camp'].includes(kind)?64:8
    const id=Math.floor(count/size)
    if(!list.blocks[id]){
      list.blocks[id]=model(kind,variant).children.map(part=>{
        const mesh=new T.InstancedMesh(part.geometry,part.material,size)
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.frustumCulled=false
        mesh.castShadow=part.castShadow
        mesh.receiveShadow=part.receiveShadow
        scene.add(mesh)
        return mesh
      })
    }
    transform.position.set(x-origin.x,y,z-origin.z)
    transform.rotation.set(0,yaw,spin,'YXZ')
    transform.scale.setScalar(scale)
    transform.updateMatrix()
    for(const mesh of list.blocks[id]){
      mesh.setMatrixAt(count%size,transform.matrix)
      mesh.count=count%size+1
      mesh.visible=true
    }
  }
  function start(){
    for(const list of pools.values()){
      list.count=0
      for(const block of list.blocks)for(const mesh of block)mesh.visible=false
    }
  }
  function finish(){
    for(const list of pools.values())for(const block of list.blocks)
      for(const mesh of block)if(mesh.visible)mesh.instanceMatrix.needsUpdate=true
  }
  function dispose(){
    for(const list of pools.values())for(const block of list.blocks)for(const mesh of block)mesh.dispose()
    for(const root of cache.values())disposeGeometry(root)
  }
  return {start,finish,model,place,dispose}
}
