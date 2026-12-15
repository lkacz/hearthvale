import * as T from './three.js'
import {noise3D} from './sky-noise3d.js'

// One indexed surface per moving part. Keep linear colours and hard edges,
// including the original sculpted normals under non-uniform transforms.
const glaze=new T.MeshStandardMaterial({vertexColors:true,roughness:.81,metalness:.015,side:T.DoubleSide})
export const lamps=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
// Local-space patina follows individual animated limbs and instanced timbers.
// The marks recede before they would break into speckles at a distance.
glaze.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 carved;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\ncarved=position;')
  shader.fragmentShader='varying vec3 carved;\n'+noise3D+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
      vec2 cut=carved.xy+carved.z*vec2(.51,-.71);
      float reach=1.-smoothstep(.85,3.,length(fwidth(carved)));
      float grain=noise(cut*vec2(.36,1.52)+noise(cut*.16)*.45);
      float fleck=noise(cut*3.1);
      float stain=folds(cut*.085);
      float brushed=mix(.78,1.18,stain)+reach*(.32*(grain-.5)+.19*(fleck-.5));
      diffuseColor.rgb*=brushed;
    `)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=clamp(.65+.25*stain+reach*.12*(grain-.5),.44,1.);
    `)
}
export function bake(root){
  const out=new T.Group()
  const buckets=[[],[]]
  root.updateWorldMatrix(true,true)
  const inverse=root.matrixWorld.clone().invert()
  root.traverseVisible(mesh=>{
    if(!mesh.isMesh)return
    const geo=mesh.geometry
    if(!geo.attributes.normal)geo.computeVertexNormals()
    const transform=new T.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld)
    const m=mesh.material
    const lit=m.userData.lit || (m.emissive && m.emissive.getHex()!==0)
    buckets[lit?1:0].push({geo,transform,color:m.color})
  })
  const v=new T.Vector3(),n=new T.Matrix3()
  buckets.forEach((batch,lit)=>{
    if(!batch.length)return
    const size=batch.reduce((sum,b)=>sum+b.geo.attributes.position.count,0)
    const pos=new Float32Array(size*3),normal=new Float32Array(size*3),rgb=new Float32Array(size*3)
    const order=[]
    let cursor=0
    for(const {geo,transform,color} of batch){
      n.getNormalMatrix(transform)
      const {attributes:a,index}=geo
      const {count}=a.position
      for(let j=0;j<count;j++){
        const at=(cursor+j)*3
        v.fromBufferAttribute(a.position,j).applyMatrix4(transform).toArray(pos,at)
        v.fromBufferAttribute(a.normal,j).applyNormalMatrix(n).toArray(normal,at)
        if(a.color)v.fromBufferAttribute(a.color,j)
        else v.setScalar(1)
        rgb[at]=v.x*color.r
        rgb[at+1]=v.y*color.g
        rgb[at+2]=v.z*color.b
      }
      const reversed=transform.determinant()<0
      for(let j=0;j<(index?.count??count);j+=3){
        const i=index?.array
        order.push(cursor+(i?i[j]:j),cursor+(i?i[j+1]:j+1),cursor+(i?i[j+2]:j+2))
        if(reversed){
          const k=order.length-1
          ;[order[k],order[k-1]]=[order[k-1],order[k]]
        }
      }
      cursor+=count
    }
    const geo=new T.BufferGeometry()
    geo.setIndex(order)
    for(const [attr,data] of Object.entries({position:pos,normal,color:rgb}))
      geo.setAttribute(attr,new T.BufferAttribute(data,3))
    const part=new T.Mesh(geo,lit?lamps:glaze)
    part.castShadow=part.receiveShadow=!lit
    out.add(part)
  })
  return out
}
export function disposeGeometry(root){
  root.traverse(o=>{
    if(o.isInstancedMesh)o.dispose()
    if(o.geometry && !o.geometry.userData.shared)o.geometry.dispose()
  })
}

// Release the world's renderer listeners from these module-level materials.
// Three can upload the same material objects again when 3D is reopened.
export function disposeKit(){
  glaze.dispose()
  lamps.dispose()
}
