import * as T from './three.js'
import {makeFoliageMap} from './needles-terrain3d.js'

// All variation here is visual. Never consume the simulation's random stream.
export const tau=Math.PI*2
export function random(seed){
  let x=seed
  return (range=1)=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296)*range
}
export const palette=hex=>hex.split(' ').map(c=>new T.Color('#'+c))
export const pick=(rnd,list)=>list[Math.floor(rnd(list.length))]
export const clamp=v=>Math.min(1,Math.max(0,v))
export function smooth(value){
  const n=clamp(value)
  return n*n*(3-2*n)
}

// Bake the mesh once per tile. The same template can be planted at different
// rotations, heights and colours, without a draw call for every flower.
export class Batch {
  constructor(){
    this.capacity=0
    this.pos=this.color=this.normal=this.flex=this.uv=null
    this.indices=null
    this.roots=[]
    this.reset()
  }
  reset(origin){
    this.ox=origin?.x||0
    this.oz=origin?.z||0
    this.vertices=this.cards=this.indexCount=0
    this.roots.length=0
    return this
  }
  reserve(count){
    if(count<=this.capacity)return
    this.capacity=Math.max(64,this.capacity*2,count)
    for(const [name,stride] of [['pos',3],['color',3],['normal',3],['flex',1],['uv',2]]){
      const v=new Float32Array(this.capacity*stride)
      if(this[name])v.set(this[name])
      this[name]=v
    }
  }
  extend(count){
    const data=new Uint32Array(Math.max(96,(this.indices?.length||0)*2,count))
    if(this.indices)data.set(this.indices)
    this.indices=data
  }
  point(x,y,z,c,light=1,flex=0,nx=0,ny=1,nz=0){
    this.reserve(this.vertices+1)
    const v=this.vertices++,i=v*3
    this.pos[i]=x-this.ox
    this.pos[i+1]=y
    this.pos[i+2]=z-this.oz
    this.normal[i]=nx
    this.normal[i+1]=ny
    this.normal[i+2]=nz
    this.color[i]=c.r*light
    this.color[i+1]=c.g*light
    this.color[i+2]=c.b*light
    this.flex[v]=flex
    return v
  }
  tri(a,b,c){
    if(!this.indices || this.indexCount+3>this.indices.length)this.extend(this.indexCount+3)
    const k=this.indexCount
    this.indices[k]=a
    this.indices[k+1]=b
    this.indices[k+2]=c
    this.indexCount+=3
  }
  quad(a,b,c,d){this.tri(a,b,c);this.tri(a,c,d)}
  card(slot,u,v){
    const k=this.cards++*2
    this.uv[k]=(slot%2+u)*.5
    this.uv[k+1]=(1-(slot>>1)+v)*.5
  }
  plant(shape,x,y,z,s,angle,gain=1,height=0){
    x-=this.ox
    z-=this.oz
    const c=Math.cos(angle),d=Math.sin(angle)
    const p=shape.pos,n=shape.normal,rgb=shape.color
    const base=this.vertices
    this.reserve(base+shape.vertices)
    if(height)this.roots.push({base,x,y,z,height:height*s,count:shape.vertices})
    for(let i=0;i<shape.vertices*3;i+=3){
      const k=base*3+i
      this.pos[k]=x+(c*p[i]-d*p[i+2])*s
      this.pos[k+1]=y+p[i+1]*s
      this.pos[k+2]=z+(d*p[i]+c*p[i+2])*s
      this.normal[k]=c*n[i]-d*n[i+2]
      this.normal[k+1]=n[i+1]
      this.normal[k+2]=d*n[i]+c*n[i+2]
      this.color[k]=rgb[i]*gain
      this.color[k+1]=rgb[i+1]*gain
      this.color[k+2]=rgb[i+2]*gain
      this.flex[base+i/3]=shape.flex[i/3]*s
    }
    const last=this.indexCount+shape.indexCount
    if(!this.indices || this.indices.length<last)this.extend(last)
    for(let i=0;i<shape.indexCount;i++)this.indices[this.indexCount+i]=base+shape.indices[i]
    if(shape.cards)this.uv.set(shape.uv.subarray(0,shape.cards*2),this.cards*2)
    this.vertices+=shape.vertices
    this.cards+=shape.cards
    this.indexCount=last
  }
  mesh(parent,mat,shadow=true){
    if(!this.indexCount)return
    const count=this.vertices
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(this.pos.slice(0,count*3),3))
    if(mat!==soil){
      const normals=new Int8Array(count*3)
      for(let i=0;i<normals.length;i++)normals[i]=Math.round(this.normal[i]*86)
      g.setAttribute('normal',new T.BufferAttribute(normals,3,true))
      g.setAttribute('flex',new T.BufferAttribute(this.flex.slice(0,count),1))
    }
    g.setAttribute('color',new T.BufferAttribute(this.color.slice(0,count*3),3))
    if(this.roots.length){
      const pivot=new Float32Array(count*4)
      for(const {base,count,x,y,z,height} of this.roots){
        for(let i=base*4;i<(base+count)*4;i+=4){
          pivot[i]=x
          pivot[i+1]=y
          pivot[i+2]=z
          pivot[i+3]=height
        }
      }
      g.setAttribute('pivot',new T.BufferAttribute(pivot,4))
      mat=grove
    }
    if(this.cards){
      const uv=new Uint16Array(count*2)
      for(let i=0;i<uv.length;i++)uv[i]=Math.round(this.uv[i]*65535)
      g.setAttribute('uv',new T.BufferAttribute(uv,2,true))
      mat=this.roots.length?canopy:grass
      if(!mat.map && typeof document!=='undefined'){
        canopy.map=grass.map=makeFoliageMap()
      }
    }
    const index=this.indices.subarray(0,this.indexCount)
    const data=count<65535?new Uint16Array(index):index.slice()
    g.setIndex(new T.BufferAttribute(data,1))
    g.computeBoundingSphere()
    const out=new T.Mesh(g,mat)
    out.castShadow=shadow
    out.receiveShadow=true
    parent.add(out)
    return g
  }
}

// A seamlessly repeating paint brush. The colour patches and the strokes of
// the brush are sampled in world space so they continue across terrain seams.
function paintTexture(){
  const side=256,rnd=random(304932)
  const data=new Uint8Array(side*side*4)
  const values=Float32Array.from({length:side*side},()=>rnd())
  function grain(x,y,n){
    const a=x*n/side,b=y*n/side,i=a|0,j=b|0
    const u=smooth(a-i),v=smooth(b-j)
    const j0=j*n,j1=((j+1)%n)*n,r=(i+1)%n
    return (values[j0+i]*(1-u)+values[j0+r]*u)*(1-v)+
           (values[j1+i]*(1-u)+values[j1+r]*u)*v
  }
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const i=4*(y*side+x)
    data[i]=(grain(x,y,4)*.43+grain(x,y,8)*.32+grain(x,y,16)*.16+grain(x,y,32)*.09)*255
    data[i+1]=(grain(x,y,16)*.43+grain(x,y,32)*.33+grain(x,y,64)*.16+rnd(.08))*255
    data[i+2]=rnd(74)+90
    data[i+3]=255
  }
  for(let k=0;k<2300;k++){
    const x=rnd(side),y=rnd(side),c=60+rnd(180)
    for(let i=0;i<5;i++){
      const u=Math.floor(x+i)%side,v=Math.floor(y+i*.41)%side
      data[4*(u+v*side)+2]=c
    }
  }
  const map=new T.DataTexture(data,side,side,T.RGBAFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}
const paint={value:null}
export const soil=new T.MeshStandardMaterial({roughness:1,vertexColors:true})
soil.onBeforeCompile=shader=>{
  paint.value??=paintTexture()
  shader.uniforms.uBrush=paint
  const vary='varying vec2 landUV; varying vec3 earth; varying vec3 track;\n'
  shader.vertexShader=vary+'attribute vec3 groundMix; attribute vec3 trailColor;\n'+shader.vertexShader
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      landUV=position.xz/465.;
      earth=groundMix;
      track=trailColor;
    `)
  shader.fragmentShader=vary+'uniform sampler2D uBrush;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
      vec3 patchA=texture2D(uBrush,landUV).rgb-.5;
      vec3 patchB=texture2D(uBrush,vec2(landUV.y,-landUV.x)*2.65).rgb-.5;
      vec3 patchC=texture2D(uBrush,landUV*6.6).rgb-.5;
      float wear=earth.r+patchA.g*.65+patchB.g*.32+patchC.g*.2;
      float road=smoothstep(.2,.79,wear);
      float bank=smoothstep(.1,.76,earth.g+patchB.g*.18);
      vec3 base=diffuseColor.rgb;
      base*=1.+patchA.r*.87+patchB.r*.55+patchA.g*.43+patchB.g*.48+patchA.b*.55+patchC.b*.4;
      base=mix(base,base*vec3(1.47,1.08,.61),smoothstep(.0,.17,patchA.r+patchB.g*.4));
      vec3 trail=track*(1.+patchB.r*.47+patchA.g*.62+patchB.g*.36+patchC.g*.46+patchC.b*.47);
      trail*=.74+.26*smoothstep(.32,.68,wear);
      base=mix(base,trail,road);
      base=mix(base,trail*vec3(.75,.82,.86),bank*.92);
      diffuseColor.rgb=max(vec3(.002),base*earth.b);
    `)
}

const wind={value:0},focus={value:new T.Vector3(0,2000,0)}
export function animateTerrain(t,target){
  wind.value=t
  if(target)focus.value.copy(target)
}
function leafShader(shader){
  paint.value??=paintTexture()
  shader.uniforms.uBrush=paint
  shader.uniforms.focusPoint=focus
  shader.uniforms.windSeconds=wind
  shader.vertexShader=`
    attribute float flex;
    uniform float windSeconds;
    uniform vec3 focusPoint;
    #ifdef GROVE
      attribute vec4 pivot;
      varying vec2 brushUV;
    #endif
  `+shader.vertexShader
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      float gust=sin(position.x*.009+position.z*.012+windSeconds*1.35);
      float wave=sin(position.z*.052+windSeconds*2.7+gust);
      transformed.xz+=flex*vec2(.65*gust+.31*wave,.25*wave-.15*gust);
      #ifdef GROVE
        brushUV=(position.xy+position.z*vec2(.47,.37))*.015;
        // If a tall plant obscures the point being followed, temporarily
        // lower its crown under the sight line. The sun still casts its
        // full silhouette and no change is made to terrain or navigation.
        if(pivot.w>0. && cameraPosition.y>0.){
          vec3 ray=cameraPosition-focusPoint;
          float lengthXZ=max(length(ray.xz),.01);
          vec2 dir=ray.xz/lengthXZ;
          vec2 delta=pivot.xz-focusPoint.xz;
          float along=dot(delta,dir);
          float side=length(delta-dir*along);
          float rayY=focusPoint.y+ray.y*along/lengthXZ-pivot.y;
          float radius=pivot.w*.38;
          float amount=smoothstep(-6.,35.,along)*
            (1.-smoothstep(lengthXZ,lengthXZ+radius,along))*
            (1.-smoothstep(radius+15.,radius+82.,side));
          float low=clamp((rayY-44.)/pivot.w,.09,1.);
          transformed.y=mix(transformed.y,pivot.y+(transformed.y-pivot.y)*low,amount);
          transformed.xz=mix(transformed.xz,pivot.xz,amount*(1.-low)*.66);
        }
      #endif
    `)
  // Winding follows individual petals. Their soft normals always face the
  // canopy, including when a shallow view shows the reverse of a blade.
  shader.fragmentShader=`
    #ifdef GROVE
      uniform sampler2D uBrush;
      varying vec2 brushUV;
    #endif
  `+shader.fragmentShader.replace('#include <normal_fragment_begin>',
    '#include <normal_fragment_begin>\nnormal*=faceDirection;')
    .replace('#include <color_fragment>',`#include <color_fragment>
      #ifdef GROVE
        vec3 brush=texture2D(uBrush,brushUV).rgb-.5;
        float glints=smoothstep(.15,.24,brush.g+brush.r*.68);
        diffuseColor.rgb*=.91+brush.r*.52+brush.g*.41+brush.b*.22+
          glints*vec3(.44,.32,.11);
      #endif
    `)
}
export const foliage=new T.MeshStandardMaterial({roughness:1,vertexColors:true,side:T.DoubleSide})
foliage.onBeforeCompile=leafShader
foliage.shadowSide=T.FrontSide
const grove=foliage.clone()
grove.defines={...foliage.defines,GROVE:1}
grove.onBeforeCompile=leafShader
const grass=foliage.clone(),canopy=grove.clone()
canopy.defines={...grove.defines}
for(const mat of [grass,canopy]){
  mat.alphaTest=.34
  mat.onBeforeCompile=leafShader
  mat.shadowSide=T.DoubleSide
}
for(const mat of [soil,foliage,grove,grass,canopy])mat.userData.shared=true
export function disposeTerrain(){
  paint.value?.dispose()
  paint.value=null
  foliage.dispose()
  grove.dispose()
  grass.map?.dispose()
  grass.map=canopy.map=null
  grass.dispose()
  canopy.dispose()
  soil.dispose()
}
