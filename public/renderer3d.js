import * as T from './three.js'
import {groundY,animateTerrain,disposeTerrain} from './terrain3d.js'
import {villager3D,beast3D,clearPeople3D} from './people3d.js'
import {atmosphere3D} from './sky3d.js'
import {compositor} from './river3d.js'
import {effects3D} from './effects3d.js'
import {weather3D} from './weather3d.js'
import {landscape3D,scenery} from './stage3d.js'
import {preview} from './land.js'
import {populate} from './hamlet3d.js'
import {disposeKit} from './kit3d.js'
import {frameIsometric,mapOffset} from './isometric3d.js'
import {expressionFor,recentTheft} from './experience.js'
import {mountedVehicle} from './transport.js'
import {bicycle,wheelbase} from './buildings3d.js'

const {sin,cos,hypot,PI}=Math
const facing={down:0,up:PI,left:-PI/2,right:PI/2}
const clamp=T.MathUtils.clamp
const qualityNames=['eco','high','ultra']
const levels=[
  {radius:1530,near:600,mid:1030,scale:.88,pixels:1600000},
  {radius:2040,near:925,mid:1470,scale:1.25,pixels:3700000},
  {radius:2720,near:1170,mid:1800,scale:2,pixels:8800000}
]
function autoTier(renderer){
  const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
  const gpu=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):''
  if(/swiftshader|llvmpipe|adreno|mali|intel.*uhd/i.test(gpu)||matchMedia('(pointer:coarse)').matches)return 0
  return /RTX\s*(?:30[89]|40[789]|50[6789])|Radeon.*(?:79|90)\d\d/i.test(gpu)?2:1
}

export function world3D(canvas,view){
  const context=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'})
  if(!context)throw Error('WebGL 2 unavailable')
  const renderer=new T.WebGLRenderer({canvas,context,alpha:false})
  let shaderError
  renderer.debug.onShaderError=(gl,program,vertex,fragment)=>{
    shaderError=new Error([gl.getProgramInfoLog(program),gl.getShaderInfoLog(vertex),gl.getShaderInfoLog(fragment)].join('\n'))
  }
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  if(view.quality==='auto')view.quality=qualityNames[autoTier(renderer)]
  const scene=new T.Scene(),perspective=new T.PerspectiveCamera(43,1,1,5000)
  const parallel=new T.OrthographicCamera()
  let camera=perspective
  const target=new T.Vector3(),vp=new T.Matrix4(),frustum=new T.Frustum()
  const sky=atmosphere3D(scene),post=compositor(renderer,scene,camera,sky)
  const origin=new T.Vector3(),cast=new T.Group(),residents=new T.Scene()
  scene.add(cast)
  cast.add(residents)
  const land=landscape3D(scene,origin),props=scenery(scene,origin),effects=effects3D(scene,origin)
  const actors=new Map(),p=new T.Vector3(),ray=new T.Vector3(),weather=weather3D(scene)
  for(const lens of [perspective,parallel])lens.layers.enable(1)
  let width=0,height=0,dist=1000,previous=-1,previousWorld,still
  const sight=new T.Ray(),obstacle=new T.Box3()
  function offset(x,y){
    if(!width || !height)return
    if(camera.isOrthographicCamera)return mapOffset(camera,x*2/width-1,1-y*2/height)
    ray.set(x*2/width-1,1-y*2/height,.5).unproject(camera).sub(camera.position).normalize()
    const length=Math.min(dist*2.8,(camera.position.y-target.y)/Math.max(.006,-ray.y))
    return {x:camera.position.x+ray.x*length-target.x,y:camera.position.z+ray.z*length-target.z}
  }
  function render(frame,dt){
    const {world:w,playing,zoom,focus,hover,options,tracking}=frame
    let {cx,cy}=frame
    width=frame.width;height=frame.height
    // Pausing freezes all animation. Reuse the last composited canvas and
    // projected positions until the observer, simulation or camera changes.
    const key=playing || view.capture?null:[frame.t,frame.revision,width,height,devicePixelRatio,
      cx,cy,zoom,tracking,focus?.id,hover?.a?.id,options.resources,options.labels,view.iso,view.layout,view.yaw,view.pitch,view.cinema,
      view.quality,view.weather,view.blur,w.agents.length].join('/')
    if(key && still?.key===key && previousWorld===w)return still
    still=null
    const t=frame.t+(playing?frame.subframe||0:0)
    // Smooth only the rendered transforms between 50 ms simulation ticks.
    const blend=1-Math.exp(-dt*30)
    function position(a,rig){
      const {x,y:z}=a
      if(!playing || !rig?.drawn || previousWorld!==w)return {x,z}
      const old=rig.root.position
      if(hypot(old.x-x,old.z-z)>65)return {x,z}
      return {x:old.x+blend*(x-old.x),z:old.z+blend*(z-old.z)}
    }
    if(tracking && focus){
      const center=position(focus,actors.get('v'+focus.id))
      cx=center.x;cy=center.z
    }
    // Both projections use one WebGL context, scene and stream of terrain.
    // Keep the resident models and buffers alive when changing lenses.
    const lens=view.iso?parallel:perspective
    if(camera!==lens){
      camera=lens
      post.setCamera(camera)
    }
    const projection=view.iso?'orthographic':'perspective'
    if(canvas.dataset.projection!==projection)canvas.dataset.projection=projection
    const tier=qualityNames.indexOf(view.quality),profile=levels[tier]
    const pitch=view.pitch*PI/180,aspect=width/height
    const iso=view.iso && frameIsometric(camera,width,height,frame.mapScale,pitch,view.layout)
    const length=iso?height/frame.mapScale:790*clamp(1.34/aspect,1,1.58)/zoom
    const level=iso && iso.reach>profile.radius?{...profile,radius:iso.reach}:profile
    dist=iso?iso.distance:length/(2*Math.tan(camera.fov*PI/360))
    // At the atlas limit a Float32 step is 64 units. Subtract a nearby
    // origin in double precision before baking any vertex or instance.
    if(Math.max(Math.abs(cx-origin.x),Math.abs(cy-origin.z))>16384 ||
      (origin.x || origin.z) && Math.max(Math.abs(cx),Math.abs(cy))<4096){
      origin.set(Math.round(cx/16384)*16384,0,Math.round(cy/16384)*16384)
      cast.position.copy(origin).negate()
      land.clear()
    }
    const lift=iso?(tracking?34:0):(zoom>2?34:26)
    target.set(cx-origin.x,Math.max(0,groundY(w,cx,cy))+lift,cy-origin.z)
    camera.position.set(sin(view.yaw)*cos(pitch),sin(pitch),cos(view.yaw)*cos(pitch)).multiplyScalar(dist).add(target)
    camera.position.y=Math.max(target.y+3,camera.position.y,groundY(w,camera.position.x+origin.x,camera.position.z+origin.z)+17)
    camera.lookAt(target)
    if(!iso)camera.aspect=aspect
    camera.near=clamp(dist*.009,1.1,10)
    camera.far=dist+level.radius+860
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(vp)
    if(previousWorld!==w){
      previousWorld=w
      land.clear()
      for(const rig of actors.values())rig.root.removeFromParent()
      actors.clear()
    }
    const complete=land.show(w,target,frustum,level)
    if(canvas.dataset.ready!==String(complete))canvas.dataset.ready=String(complete)
    animateTerrain(t,target)
    sky.update(target,dist,t,tier,level.radius,view.weather)
    weather.update(view.weather,t,sky.uniforms.sunUp.value,target,height)
    const radius=iso?iso.reach:Math.min(level.mid+120,Math.max(819,length*1.52))
    const {nodes,camps,beasts}=preview(w,cx-radius,cy-radius,cx+radius,cy+radius)
    const targets=[],labels=[],unit=clamp(height/length*2.4,.85,5.5)
    const tmp=new T.Sphere(p,100)
    const visible=(x,z,r=90)=>{
      if(Math.abs(x-cx)>level.radius+r || Math.abs(z-cy)>level.radius+r)return false
      tmp.radius=r
      p.set(x-origin.x,r*.38,z-origin.z)
      return frustum.intersectsSphere(tmp)
    }
    function box(x,y,z,r,h,depth=0){
      x-=origin.x
      z-=origin.z
      p.set(x,y,z).applyMatrix4(camera.matrixWorldInverse)
      if(p.z>=-camera.near)return {x:-Infinity,y:0,w:0,h:0}
      const vertical=height*.5*camera.projectionMatrix.elements[5]/(iso?1:Math.max(1,-p.z))
      const scale=iso?frame.mapScale:vertical
      p.applyMatrix4(camera.projectionMatrix)
      const sx=(1+p.x)*width/2,feet=(1-p.y)*height/2
      p.set(x,y+h,z).applyMatrix4(vp)
      const top=Math.min(feet,(1-p.y)*height/2)-depth*vertical*sin(pitch)
      const high=clamp(Math.max(r*.76*scale,feet-top),18,height*1.5)
      return {x:sx,y:feet,w:clamp(r*scale,20,width*1.3),h:high}
    }
    // Project the whole footprint. After a half turn the back of a building
    // is below its door on screen, especially in the overhead view.
    function bounds(x,y,z,half,h,back){
      x-=origin.x
      z-=origin.z
      let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
      for(const i of [-half,half])for(const j of [0,h])for(const k of [0,-back]){
        p.set(x+i,y+j,z+k).applyMatrix4(camera.matrixWorldInverse)
        if(p.z>=-camera.near)continue
        p.applyMatrix4(camera.projectionMatrix)
        const px=(1+p.x)*width/2,py=(1-p.y)*height/2
        left=Math.min(left,px);right=Math.max(right,px)
        top=Math.min(top,py);bottom=Math.max(bottom,py)
      }
      if(left>right || right<0 || bottom<0 || top>height || left>width)return
      return {x:(left+right)/2,y:bottom,w:right-left,h:bottom-top}
    }
    // Cut away architecture only along the sight line of a followed actor.
    // Bounds are temporary graphics data and do not alter collision or shelter.
    sight.origin.copy(target)
    sight.origin.y+=12
    sight.direction.subVectors(camera.position,sight.origin).normalize()
    function blocks(x,y,z,half,h,depth){
      if(!tracking || !focus)return false
      x-=origin.x
      z-=origin.z
      obstacle.min.set(x-half,y,z-depth)
      obstacle.max.set(x+half,y+h,z)
      return obstacle.containsPoint(camera.position) || obstacle.containsPoint(sight.origin) ||
        !!sight.intersectBox(obstacle,p) && p.distanceToSquared(sight.origin)<camera.position.distanceToSquared(sight.origin)
    }
    const at=(x,z)=>Math.max(0,groundY(w,x,z))
    effects.begin(w,t,sky.uniforms.sunUp.value,target,view.cinema || view.capture)
    populate(w,t,nodes,camps,radius,cx,cy,targets,at,box,visible,props,effects,options.resources,bounds,blocks)
    for(const actor of actors.values())actor.seen=false
    function actor(a,beast){
      if(!visible(a.x,a.y,89) || (beast&&hypot(a.x-cx,a.y-cy)>radius))return
      const key=beast?'b'+a.id:'v'+a.id
      let rig=actors.get(key)
      const {x,z}=position(a,rig)
      if(!rig){
        rig=beast?beast3D(a.type):villager3D(a.id)
        const group=beast?cast:residents
        group.add(rig.root)
        actors.set(key,rig)
      }
      const root=rig.root
      let y=at(x,z)
      const dx=x-root.position.x,dz=z-root.position.z
      let angle=beast?(a.left?-1.31:1.31):facing[a.facing]??0
      if(rig.drawn && a.moving && hypot(dx,dz)>.001 && hypot(dx,dz)<80)angle=Math.atan2(dx,dz)
      else if(a.moving && rig.drawn)angle=rig.angle
      rig.angle=angle
      const turn=angle-root.rotation.y
      root.rotation.y+=Math.atan2(sin(turn),cos(turn))*(rig.drawn&&playing?1-Math.exp(-dt*17):1)
      const ride=beast?null:mountedVehicle(a)
      const bike=ride==='bicycle'
      if(ride){
        // Fit both axles (or both ends of a runner) to the hillside using
        // the rendered heading, including the turn between two waypoints.
        const reach=bike||ride==='sled'?bicycle.span:wheelbase.span
        const vx=sin(root.rotation.y)*reach,vz=cos(root.rotation.y)*reach
        const front=at(x+vx,z+vz),rear=at(x-vx,z-vz)
        root.rotation.x=Math.atan2(rear-front,2*reach)
        y=(front+rear)*.5
        const distance=a.stats?.distance||0
        rig.travel=playing && a.moving && rig.travel!=null && Math.abs(distance-rig.travel)<65?
          rig.travel+blend*(distance-rig.travel):distance
        effects.shade(x+vx,front+.45,z+vz,bike?8:17,9)
        effects.shade(x-vx,rear+.45,z-vz,bike?8:17,9)
      }else if(!beast){
        root.rotation.x=0
        rig.travel=null
      }
      root.position.set(x,y,z)
      rig.seen=rig.drawn=true
      effects.shade(x,y+.58,z,beast?32:21,beast?24:16)
      if(beast){
        rig.pose({time:t+a.phase,walking:a.moving,alert:a.alert,retreat:a.retreat})
        targets.push({...box(x,y,z,64,a.type==='wolf'?49:32,12),beast:a})
        return
      }
      let carrying
      for(const k in a.inventory)if(k!==ride && a.inventory[k]>0){carrying=k;break}
      if(carrying!==rig.item){
        rig.hand.clear()
        if(carrying){
          const item=props.model('hand',carrying).clone()
          item.scale.setScalar(['apple','water','berries'].includes(carrying)?.28:.41)
          rig.hand.add(item)
        }
        rig.item=carrying
      }
      const chosen=a===focus,hot=hover?.a===a,dying=a.energy<=0,shocked=a.shockUntil>t
      const robbed=!dying && !shocked && recentTheft(w,a)?.item,resting=a.action.startsWith('Rest')
      rig.pose({time:t,walking:a.moving,resting,expression:expressionFor(w,a),action:a.action,
        carrying,collapsed:dying,guard:a.guardUntil>t,ride,distance:rig.travel??0})
      const b=box(x,y,z,ride?55:42,dying?38:resting?53:bike?80:ride?62:73,ride?14:8)
      if(b.x<-b.w||b.x>width+b.w||b.y<-10||b.y>height+b.h)return
      targets.push({...b,a})
      labels.push({a,x:b.x,y:b.y-b.h-3,feet:b.y,chosen,hot,dying,shocked,robbed})
      effects.mark(a,y,chosen,hot,dying,shocked,x,z)
    }
    for(const beast of beasts)if(beast.health>0)actor(beast,true)
    for(const a of w.agents)if(a.alive)actor(a,false)
    for(const [key,rig] of actors)if(!rig.seen){rig.root.removeFromParent();actors.delete(key)}
    effects.finish(focus,at)
    const scale=Math.min(Math.max(1,devicePixelRatio)*level.scale,2,Math.sqrt(level.pixels/(width*height)),
      renderer.capabilities.maxTextureSize/Math.max(width,height))
    const water=visible(182,500,630)||nodes.some(n=>n.type==='fish' && visible(n.x,n.y,200))
    renderer.shadowMap.needsUpdate=true
    const showHidden=iso && !view.cinema && !view.capture && labels.length && (options.labels || focus || hover?.a)
    post.draw(Math.round(width*scale),Math.round(height*scale),tier,dist,water,view.blur,showHidden?residents:null)
    if(shaderError)throw shaderError
    if(previous!==tier){
      canvas.dataset.quality=qualityNames[tier]
      previous=tier
    }
    if(view.capture && complete){
      view.capture=false
      canvas.toBlob(blob=>{
        if(!blob)return
        const link=document.createElement('a')
        link.href=URL.createObjectURL(blob)
        link.download='Mindsettlers-'+w.seed+'-'+Math.round(t)+'.png'
        link.click()
        setTimeout(()=>URL.revokeObjectURL(link.href),4000)
      })
    }
    const result={targets,labels,unit,key}
    if(key && complete)still=result
    return result
  }
  function dispose(){
    land.clear()
    effects.dispose()
    weather.dispose()
    clearPeople3D()
    props.dispose()
    sky.dispose()
    post.dispose()
    disposeTerrain()
    disposeKit()
    renderer.dispose()
    renderer.forceContextLoss()
  }
  return {render,dispose,offset}
}
