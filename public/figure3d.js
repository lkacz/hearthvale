import * as T from './three.js'
import {villager3D} from './people3d.js'

// The gallery borrows the same articulated model as the village, lit on a
// separate stage. No camera movement, model call or tick touches the world.
export function portraitStage(){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'})
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,500)
  const key=new T.DirectionalLight(0xffdfae,3.54)
  key.position.set(-5,7,5)
  const rim=new T.DirectionalLight(0x9fe5ff,3.2)
  rim.position.set(1,1,-1)
  const fill=new T.HemisphereLight(0xc8ddff,0xd1936c,1.35)
  scene.add(key,rim,fill)
  let current,rig
  // A second WebGL renderer registers its own disposal listeners. Keep
  // those off the world's cached meshes, including lazily added clothing.
  const ready=new WeakSet(),geometries=new Map(),materials=new Map()
  function prepare(mesh){
    if(!mesh.isMesh || ready.has(mesh))return
    const {geometry,material}=mesh
    if(!geometries.has(geometry))geometries.set(geometry,geometry.clone())
    if(!materials.has(material)){
      const local=material.clone()
      local.onBeforeCompile=material.onBeforeCompile
      materials.set(material,local)
    }
    mesh.geometry=geometries.get(geometry)
    mesh.material=materials.get(material)
    ready.add(mesh)
  }
  function releaseFigure(){
    rig?.root.removeFromParent()
    for(const geometry of geometries.values())geometry.dispose()
    geometries.clear()
  }
  function render(ctx,id,turn,pose,framing='full'){
    const {width:w,height:h}=ctx.canvas
    if(current!==id){
      releaseFigure()
      rig=villager3D(id)
      current=id
      scene.add(rig.root)
    }
    const mug=framing==='face',close=framing==='bust'
    const size=mug?14.1:close?20:43
    const y=mug?61.5:close?54:35.8
    if(renderer.domElement.width!==w || renderer.domElement.height!==h)renderer.setSize(w,h,false)
    Object.assign(camera,{left:-size*w/h,right:size*w/h,top:size,bottom:-size})
    camera.position.set(0,y+(mug?14:22),185)
    camera.lookAt(0,y,0)
    camera.updateProjectionMatrix()
    rig.root.rotation.y=turn*Math.PI/2-.23
    rig.pose(pose)
    rig.root.traverseVisible(prepare)
    renderer.render(scene,camera)
    ctx.clearRect(0,0,w,h)
    ctx.drawImage(renderer.domElement,0,0,w,h)
  }
  return {render,dispose(){
    releaseFigure()
    for(const material of materials.values())material.dispose()
    materials.clear()
    renderer.dispose()
    renderer.forceContextLoss()
  }}
}
