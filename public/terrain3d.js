import * as T from './three.js'
import {chunk} from './frontier.js'
import {solids,riverEdge,walkable} from './map.js'
import {Batch,soil,foliage,clamp,smooth,random,palette} from './brush-terrain3d.js'
import {plantFeature,dressMeadow} from './flora-terrain3d.js'
export {animateTerrain,disposeTerrain} from './brush-terrain3d.js'

const size=512
const cell=x=>Math.floor(x/size)
const town=(i,j)=>i>=0 && j>=0 && i<3 && j<2
const terrain=(w,i,j)=>chunk(w.seed,i,j,!w.legacyRegions?.[i+','+j])
// The terrain rolls down towards the ponds. Their banks may influence the
// neighbouring tile, so both sides of a seam need the same height function.
const hydrology=new WeakMap()
function water(tile){
  if(hydrology.has(tile))return hydrology.get(tile)
  const {seed,cx,cy}=tile,ponds=[]
  const x=cx*size+256,z=cy*size+256
  for(let i=cx-1;i<=cx+1;i++)for(let j=cy-1;j<=cy+1;j++){
    const pond=chunk(seed,i,j).features.find(f=>f.kind==='pool')
    if(pond && Math.abs(pond.x-x)<466 && Math.abs(pond.y-z)<466)ponds.push(pond)
  }
  hydrology.set(tile,ponds)
  return ponds
}

// Distance from the edge of a swimming hole or the western stream. Stay
// inside the blocked shore so a footstep on a walkable bank is always dry.
function shore(ponds,x,z){
  let d=400
  if(x>-140 && x<528 && z>=-15 && z<=1039){
    const narrowing=smooth(Math.max(110-z,z-914)/122)
    const right=riverEdge(Math.max(0,z))-7
    const left=65+Math.sin(z*.023)*17+Math.sin(z*.009)*16
    d=Math.max(left-x,x-right)+narrowing*((right-left)*.59+17)+Math.sin(z*.113+x*.061)*2.5
  }
  for(const p of ponds){
    const dx=x-p.x,dz=z-p.y,r2=dx*dx+dz*dz
    if(r2<205*205)d=Math.min(d,Math.sqrt(r2)-p.r+10+Math.sin(dx*.063+dz*.05)*3)
  }
  return d
}
function elevation(x,z,d){
  if(d<0)return -14*smooth(-d/24)
  const out=Math.max(0,-x,x-1536,-z,z-1024)
  if(out<=62)return 0
  const waves=23+Math.sin(x*.0035+z*.0033)*9+Math.cos(z*.0042)*7+
    Math.sin(z*.008-x*.006)*4+Math.sin(x*.018+z*.011)*1.5
  const rise=40+Math.sin(x*.0014+z*.00182)*26+Math.cos(x*.0018-z*.00141)*14
  return smooth((out-62)/520)*(waves+rise*smooth((out-380)/900))*smooth(d/136)
}
export function groundY(w,x,z){
  if(x>=0 && x<=230 && (Math.abs(z-230)<=20 || Math.abs(z-716)<=20))return 0
  const i=cell(x),j=cell(z)
  if(town(i,j) && x>=390)return 0
  const pool=water(chunk(w.seed,i,j))
  return elevation(x,z,shore(pool,x,z))
}

// Keep alleys narrow beside the gardens and widen the path into a little
// market square around the well. The last points meet the wilderness gates.
const roads=[
  [37,[617,0],[612,147],[608,201],[632,258],[703,297],[763,316],[781,246]],
  [40,[0,230],[281,230],[404,267],[460,321],[590,353],[700,320],[790,323],[855,353],[882,427],[935,502],[987,518]],
  [39,[0,716],[263,716],[353,670],[454,643],[538,565],[568,486],[501,390],[460,321]],
  [34,[250,232],[287,329],[292,401],[319,482],[423,501],[568,486],[650,481]],
  [53,[700,320],[659,385],[646,469],[664,523],[727,555],[829,552],[917,518],[1038,526],[1136,512],[1262,496],[1397,534],[1536,535]],
  [33,[794,316],[863,279],[919,226],[1023,220],[1147,304],[1183,422],[1220,504]],
  [35,[535,567],[664,523]],
  [43,[750,557],[767,629],[831,710],[847,787],[964,867],[1005,941],[993,1024]],
  [36,[355,675],[444,762],[529,801],[658,773],[762,706],[834,709],[971,739],[1097,704],[1137,605],[1136,512]],
  [29,[954,859],[1050,837],[1192,784],[1245,700],[1210,602],[1236,507]]
]
const villageRoads=[]
for(const [r,...line] of roads){
  let [x,z]=line[0]
  for(let i=1;i<line.length;i++){
    const [u,v]=line[i]
    const [nextX,nextZ]=line[i+1]||line[i]
    const a=(u+nextX)*.5,b=(v+nextZ)*.5
    const n=Math.ceil((Math.hypot(u-x,v-z)+Math.hypot(a-u,b-v))/9)
    for(let k=0;k<=n;k++){
      const t=k/n,q=1-t
      villageRoads.push([q*q*x+2*q*t*u+t*t*a,q*q*z+2*q*t*v+t*t*b,r])
    }
    x=a
    z=b
  }
}
villageRoads.push([758,462,125],[860,500,91],[781,251,68])

// Carefully framed groups leave the middle open for new buildings.
// Coordinates in the starter village occupy existing tree and rock obstacles.
const landmarks=[
  [492,159,1.14,0],[536,187,.79,3],[468,199,.58,2],
  [977,322,.73,2],[951,375,.59,3],[935,354,.85,1,'ridge'],
  [1060,116,1.15,3],[1114,136,.91,0],[1168,103,1.04,1],[1245,122,1.1,2],
  [1338,179,1.15,0],[1418,208,1.03,1],[306,96,1.22,0],[382,111,.91,3],
  [336,897,.84,3],[422,890,.64,2],[484,922,.74,1],[560,873,.54,0],
  [393,862,1.24,0,'ridge'],[513,865,1.4,0,'rock'],
  [548,146,.92,3,'snag'],[475,190,1.1,1,'rock'],[323,129,.92,2,'ridge'],
  [899,32,1.21,0],[965,49,1.07,2,'ridge'],[1087,119,1.35,0,'ridge'],
  [1375,151,1.15,0,'rock'],[290,878,.87,1,'snag'],[1197,918,.85,1,'snag'],
  [1154,918,.85,0],[1222,901,.74,2],[1248,929,.72,3],[1345,915,.91,1],
  [1402,842,.81,3],[1369,804,.74,0,'rock'],[1444,891,1,1]
]
for(let k=0;k<2;k++)for(let x=282+k*43;x<1536;x+=68){
  if(Math.abs(x-617)<71 || x>649 && x<932)continue
  landmarks.push([x,9+k*54+7*Math.sin(x),.93+.26*Math.cos(x),Math.floor(x/67)%4])
}
for(let z=50;z<995;z+=78){
  if(Math.abs(z-535)>74)landmarks.push([1493+22*Math.sin(z),z,.82+.16*Math.sin(z/3),Math.floor(z/78)%4])
  if(Math.min(Math.abs(z-230),Math.abs(z-716))>75)landmarks.push([18,z,.86+.13*Math.cos(z),Math.floor(z/78)%4])
}
for(let x=383;x<1520;x+=87)if(Math.abs(x-993)>75)
  landmarks.push([x,985+Math.sin(x)*17,.72+.16*Math.sin(x),Math.floor(x/87)%4])
const villageFeatures=landmarks.filter(([x,z])=>!walkable(x,z)).map(([x,y,scale,variant,kind='tree'])=>({x,y,kind,variant,scale}))
const shades=[
  '70844b 977d61','87703f 91603b','b3c2c7 778382','a07b4f 906139',
  '4f6954 82644a','4d5e44 8c7055','606f45 9f8363'
].map(palette)
function climate(w,i,j){
  const grid=[]
  for(let v=j-1;v<=j+1;v++)for(let u=i-1;u<=i+1;u++)
    grid.push(shades[town(u,v)?6:terrain(w,u,v).index])
  const color=new T.Color(),other=new T.Color()
  return (x,z,track)=>{
    const tx=x+Math.sin(z*.02+x*.011)*18,tz=z+Math.sin(x*.024-z*.01)*18
    const ix=tx<256?0:1,iz=tz<256?0:1,p=ix+iz*3
    const u=smooth((tx-ix*512+85)/170),v=smooth((tz-iz*512+85)/170)
    color.lerpColors(grid[p][track],grid[p+1][track],u)
    other.lerpColors(grid[p+3][track],grid[p+4][track],u)
    return color.lerp(other,v)
  }
}
function stamp(values,n,x,z,r,opacity=1){
  const scale=n/size
  const cx=x*scale,cz=z*scale,R=r*scale
  const bottom=Math.min(n,Math.floor(cz+R)),right=Math.min(n,Math.floor(cx+R))
  for(let j=Math.max(0,Math.ceil(cz-R));j<=bottom;j++){
    for(let i=Math.max(0,Math.ceil(cx-R));i<=right;i++){
      const d=(i-cx)**2+(j-cz)**2
      if(d<R*R){
        const index=i+j*(n+1)
        values[index]=Math.max(values[index],opacity*(1-Math.sqrt(d)/R))
      }
    }
  }
}
// Scratch arrays are reused during streaming. mesh() hands each tile its own
// compact buffers, so eviction and later terrain builds cannot affect it.
const earth=new Batch(),rocks=new Batch(),trees=new Batch(),canopy=new Batch(),herbs=new Batch()
function floorMesh(group,w,tile,features,lod,origin){
  const {cx:i,cy:j}=tile
  const ox=i*size,oz=j*size,n=lod===2?16:32,step=size/n,stride=n+1
  const roads=new Float32Array(stride*stride)
  const shadows=new Float32Array(stride*stride)
  if(i>=-1 && i<=3 && j>=-1 && j<=2){
    for(const [x,z,r] of villageRoads)stamp(roads,n,x-ox,z-oz,r)
    for(const f of villageFeatures)stamp(shadows,n,f.x-ox,f.y-oz,75*f.scale,.52)
    for(const [left,top,right,bottom] of solids.slice(0,4))
      for(let x=left;x<right;x+=28)for(let z=top;z<bottom;z+=28)stamp(shadows,n,x-ox,z-oz,61,.64)
  }
  for(const p of tile.roads)stamp(roads,n,p.x-ox,p.y-oz,32)
  if(!town(i,j))for(const f of features)if(f.kind!=='pool')stamp(shadows,n,f.x-ox,f.y-oz,f.r+45,.51)
  for(const {x,y} of tile.camps)stamp(roads,n,x-ox,y-oz,76)
  const hole=water(tile),mix=climate(w,i,j)
  const b=earth.reset(origin),layers=[],dirt=[]
  for(let v=0;v<=n;v++)for(let u=0;u<=n;u++){
    const dx=u*step,dz=v*step,x=ox+dx,z=oz+dz
    const d=shore(hole,x,z),height=elevation(x,z,d)
    const patch=Math.sin(.024*x+.014*z)*.12+Math.sin(.031*z-.015*x)*.11+Math.cos(x*.008+z*.011)*.14
    const k=b.point(x,height,z,mix(dx,dz,0),1+patch)
    const c=mix(dx,dz,1)
    dirt.push(c.r,c.g,c.b)
    layers.push(roads[k],clamp(1-d/22),1-shadows[k]-clamp(-height/15)*.64)
    if(u && v)b.quad(k-stride-1,k-1,k,k-stride)
  }
  // Slim skirts cover the half-step discrepancies at a distant LOD seam.
  if(lod===2)for(let i=0;i<n;i++)for(const [a,d] of [[i,1],[n*stride+i,1],[i*stride,stride],[i*stride+n,stride]]){
    const lower=k=>{
      const i=k*3
      layers.push(layers[i],layers[i+1],layers[i+2])
      dirt.push(dirt[i],dirt[i+1],dirt[i+2])
      const x=b.pos[i]+b.ox,z=b.pos[i+2]+b.oz
      return b.point(x,b.pos[i+1]-12,z,mix(x-ox,z-oz,0))
    }
    b.quad(a,a+d,lower(a+d),lower(a))
  }
  const geo=b.mesh(group,soil,false)
  geo.setAttribute('groundMix',new T.Float32BufferAttribute(layers,3))
  geo.setAttribute('trailColor',new T.Float32BufferAttribute(dirt,3))
  geo.computeVertexNormals()
  return (x,z)=>{
    const u=(x-ox)/step,v=(z-oz)/step,i=Math.floor(u),j=Math.floor(v)
    const a=u-i,h=v-j,k=i+j*stride
    return ((1-a)*roads[k]+a*roads[k+1])*(1-h)+((1-a)*roads[k+stride]+a*roads[k+stride+1])*h
  }
}

export function terrainTile(w,i,j,lod=0,origin){
  const tile=terrain(w,i,j),group=new T.Group()
  const originX=i*size,originZ=j*size
  const inVillage=town(i,j)
  const features=inVillage?villageFeatures.filter(f=>cell(f.x)===i && cell(f.y)===j):tile.features
  const road=floorMesh(group,w,tile,features,lod,origin)
  const pool=water(tile)
  const state={
    lod,tile,originX,originZ,inVillage,road,features,
    tall:trees.reset(origin),small:rocks.reset(origin),crown:canopy.reset(origin),grass:herbs.reset(origin),rnd:random(tile.key^1582),
    shore:(x,z)=>shore(pool,x,z),
    height:(x,z)=>elevation(x,z,shore(pool,x,z))
  }
  for(const f of features)plantFeature(state,f)
  if(lod<2)dressMeadow(state)
  state.tall.mesh(group,foliage,lod<2)
  state.small.mesh(group,foliage,false)
  state.crown.mesh(group,foliage,lod<2)
  state.grass.mesh(group,foliage,false)
  return group
}
