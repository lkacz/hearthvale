import test from 'node:test'
import assert from 'node:assert/strict'
import {OrthographicCamera,Vector3} from '../public/three.js'
import {frameIsometric,isoViews,mapOffset} from '../public/isometric3d.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} differs from ${b}`)
const sizes=[[390,720],[1186,868],[2400,810]]
function project(width,height,zoom,preset,turns=0){
  const pitch=preset.pitch*Math.PI/180
  const yaw=preset.yaw+turns*Math.PI/2
  const scale=zoom*Math.max(width/1536,height/1024)
  const camera=new OrthographicCamera()
  const {distance,reach}=frameIsometric(camera,width,height,scale,pitch,preset.layout)
  camera.far=distance+reach+860
  camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(distance)
  camera.lookAt(0,0,0)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  return {camera,scale,reach,point:(x,z,y=0)=>new Vector3(x,y,z).project(camera)}
}

test('map projection matches 2D ground coordinates at all zoom levels and has no perspective shrinkage',()=>{
  for(const [w,h] of sizes)for(const zoom of [.34,.88,1.55,3.8,10]){
    const {point,scale}=project(w,h,zoom,isoViews.map)
    for(const [x,z] of [[0,0],[384,-127],[-487,270]]){
      const feet=point(x,z)
      near(feet.x*w/2,x*scale)
      near(-feet.y*h/2,z*scale)
      near(point(x,z,70).y-feet.y,point(0,0,70).y)
    }
  }
})

test('classic isometric view gives all three axes equal length at every quarter turn',()=>{
  for(const [w,h] of sizes)for(let turn=0;turn<4;turn++){
    const {point}=project(w,h,.88,isoViews.classic,turn)
    const length=p=>Math.hypot(p.x*w,p.y*h)
    const x=point(100,0),z=point(0,100),vertical=point(0,0,100)
    near(length(x),length(z))
    near(length(z),length(vertical))
    near(Math.abs(z.y*h/(z.x*w)),Math.tan(Math.PI/6))
  }
})

test('pan and cursor zoom reverse the parallel projection and keep the corners inside the terrain stream',()=>{
  for(const [w,h] of sizes)for(const preset of Object.values(isoViews))for(let turn=0;turn<4;turn++){
    const {camera,reach,point}=project(w,h,.34,preset,turn)
    for(const [u,v] of [[-1,-1],[1,-1],[-1,1],[1,1],[.71,-.325],[0,0]]){
      const {x,y}=mapOffset(camera,u,v)
      const p=point(x,y)
      near(p.x,u)
      near(p.y,v)
      assert.ok(Math.hypot(x,y)<reach)
      assert.ok(p.z<1 && p.z>-1)
      assert.ok(point(x,y,300).z>-1)
    }
  }
})
