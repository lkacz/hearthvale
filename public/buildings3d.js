// Hand-built scenery. Models face south (+Z) with local Y up. Source meshes
// share primitives and colours; the renderer bakes static parts in one pass.
import * as T from './three.js'
import {shapes} from './materials.js'

const pi=Math.PI, turn=2*pi
const ink=0x1d1720, iron=0x38404a, copper=0x9c5030, gold=0xc79844, brass=0x8c562b
const wood=0x6a4836, timber=0x302223, chestnut=0x805038, honey=0xb88552, flax=0xdeb777
const plaster=0xb69773, blanc=0xe7dcb9, moss=0x344c39, leaf=0x688034, lime=0x839342
const verdigris=0x36726a, blood=0x801c20, bone=0xd6c6a9
const slate=[0x3e4148,0x53545a,0x67696b,0x7d7a72,0x989287]
const tiles=[0x26353c,0x3f5154,0x354447,0x485453,0x3a4244,0x293d44,0x404a4e,0x524e46]
const beams=[0x4c372e,0x654231,0x78523b,0x6f4a38,0x543a31,0x755241]
const brick=[0x6a3e34,0x805040,0x644237,0x93553b,0x774f40]
const hash=(n)=>Math.abs(Math.sin(n*387.738)*7723)%1
const vary=(colors,n)=>colors[Math.floor(hash(n)*colors.length)]
const square=new T.BoxGeometry(), bud=new T.IcosahedronGeometry(), sphere=new T.SphereGeometry(1,9,6)
const cylinders=new Map(),paint=new Map()
const mat=(c,lit=false)=>{
  const key=lit?'lit'+c:c
  if(!paint.has(key))paint.set(key,new T.MeshStandardMaterial({color:c,emissive:lit?c:0,roughness:.8}))
  return paint.get(key)
}
function group(g,x,y,z,yaw=0){
  const q=new T.Group()
  q.position.set(x,y,z)
  q.rotation.y=yaw
  g.add(q)
  return q
}
function mesh(g,shape,c,x,y,z,w=1,h=1,d=1,lit=false){
  const o=new T.Mesh(shape,mat(c,lit))
  o.position.set(x,y,z)
  o.scale.set(w,h,d)
  g.add(o)
  return o
}
const box=(g,c,x,y,z,w,h,d,lit=false)=>mesh(g,square,c,x,y,z,w,h,d,lit)
const oval=(g,c,x,y,z,w,h,d,lit=false)=>mesh(g,sphere,c,x,y,z,w,h,d,lit)
const gem=(g,c,x,y,z,w,h,d,lit=false)=>mesh(g,bud,c,x,y,z,w,h,d,lit)
function pole(g,c,x,y,z,rt,rb,h,n=8,lit=false){
  const ratio=rt/rb,key=ratio+'-'+n
  if(!cylinders.has(key))cylinders.set(key,new T.CylinderGeometry(ratio,1,1,n))
  return mesh(g,cylinders.get(key),c,x,y,z,rb,h,rb,lit)
}
function ring(g,c,x,y,z,r,thick,n=16){
  return mesh(g,new T.TorusGeometry(r,thick,5,n),c,x,y,z)
}
function beam(g,c,[x,y,z],[u,v,w],size,round=false){
  const axis=new T.Vector3(u-x,v-y,w-z)
  const len=axis.length(),p=(x+u)/2,q=(y+v)/2,r=(z+w)/2
  const o=round?pole(g,c,p,q,r,size/2,size/2,len,7):box(g,c,p,q,r,size,len,size)
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize())
  return o
}
function section(points){
  const profile=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
  const shape=new T.ExtrudeGeometry(profile,{depth:1,bevelEnabled:false})
  return shape.translate(0,0,-.5)
}
const gable=section([[-1,0],[1,0],[0,1]])
// Split-shake courses. A stock of irregular profiles avoids identical chips,
// and each board darkens toward its covered edge where the units overlap.
const shakes=Array.from({length:7},(_,i)=>{
  const nick=hash(i)*.56-.28
  const shape=section([[-.5,-.5],[.47,-.5],[.51,-.39],[.49,nick-.03],
    [.48-hash(i+.3)*.25,nick],[.48,nick+.05],[.44+.05*hash(i+.8),.5],[-.5,.5]]).rotateX(-pi/2)
  const stain=[]
  for(let j=0;j<shape.attributes.position.count;j++){
    const u=shape.attributes.position.getX(j)+.5
    const f=shape.attributes.normal.getY(j)>.1 ? .43+.85*u : .5
    stain.push(f,f,f)
  }
  shape.setAttribute('color',new T.Float32BufferAttribute(stain,3))
  return shape
})
const arch=section([[-1,0],[1,0],[1,.81],[0,1],[-1,.81]])
function lantern(g,x,y,z,size=1){
  const q=group(g,x,y,z)
  q.scale.setScalar(size)
  pole(q,iron,0,-8,0,6,5,3,6)
  pole(q,0xffac38,0,0,0,5.7,4.7,14,6,true)
  for(const s of [-1,1])for(const d of [-1,1])beam(q,iron,[s*3,-7,d*3.4],[s*3.4,7,d*4.4],1)
  pole(q,iron,0,9,0,1.8,7.8,5,6)
  ring(q,brass,0,13,0,2.4,.75,9)
}
function standard(g,x,y,z,w){
  const poleX=x-w*.47
  beam(g,timber,[poleX,0,z-2],[poleX,y+10,z-2],w*.17,true)
  beam(g,brass,[x-w*.65,y,z],[x+w*.65,y,z],w*.12,true)
  beam(g,iron,[poleX,y-16,z-5],[x+w*.3,y,z-5],2.7)
  for(const j of [y-10,y-7,y+6])pole(g,brass,poleX,j,z-2,w*.11,w*.11,1.7)
  pole(g,gold,poleX,y+12,z-2,0,w*.13,12,5)
}
function taper(g,c,x,y,z,u,v,w,r,tip=0){
  const dir=new T.Vector3(u-x,v-y,w-z)
  const o=pole(g,c,(x+u)/2,(y+v)/2,(z+w)/2,tip,r,dir.length(),5)
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
}
// The stag crest is carved into the portal and rises above the central gable.
function antlers(g,x,y,z,s){
  const q=group(g,x,y,z)
  q.scale.setScalar(s)
  for(const d of [-1,1]){
    taper(q,bone,3*d,0,0,17*d,10,1,2.7,2)
    taper(q,bone,d*16,9,1,24*d,20,0,2.1,1.4)
    taper(q,bone,d*23,19,0,26*d,34,-3,1.6)
    taper(q,bone,20*d,14,0,33*d,23,4,1.65)
    taper(q,bone,14*d,8,1,11*d,24,3,1.65)
    taper(q,bone,13*d,15,2,18*d,26,2,1.2)
    taper(q,bone,7*d,2,0,3*d,15,5,1.25)
    taper(q,slate[4],2*d,0,2,11*d,5,5,3,0)
  }
  gem(q,bone,0,-1,0,6,8,5)
  taper(q,bone,0,0,0,0,-15,6,5,2.4)
  for(const d of [-1,1])gem(q,ink,3.8*d,0,3.6,2,2,1.5)
}
function roof(g,x,y,z,rise,half,span,rows,cols,hue=tiles){
  const q=group(g,x,y,z)
  const pitch=Math.atan2(rise,half)
  const length=Math.hypot(rise,half),r=length/rows,d=span/cols,f=Math.min(1,d/10)
  for(const side of [0,pi]){
    const pitchGroup=group(q,0,rise,0,side)
    const plane=group(pitchGroup,0,0,0)
    plane.rotation.z=-pitch
    box(plane,ink,length*.5,-3*f,0,length+3*f,6*f,span)
    for(let i=0;i<rows;i++){
      const extra=i%2
      for(let j=0;j<cols+extra;j++){
        const start=Math.max(0,j-extra/2),end=Math.min(cols,j+1-extra/2)
        const seed=i*73+j+side
        const c=vary(hue,seed)
        const tile=mesh(plane,vary(shakes,seed+.8),c,(i+.49+hash(seed+.7)*.09)*r,1.58*f,(start+end-cols)*d/2,
          r*(1.12+hash(seed+.2)*.16),f*2.35,d*(end-start)*.965)
        tile.rotation.z=Math.atan2(f*(2.1+.8*hash(seed+.31)),r)
        if(hash(seed+.6)>.57){
          const size=(.07+.33*hash(seed+.77))*r
          const wear=box(plane,vary([0x68706a,0x263334,0x73674c,0x513f33],seed+.1),
            tile.position.x+r*.13,tile.position.y+f*1.6,tile.position.z+hash(seed+.5)*d*.23,
            size,.65*f,.46*f)
          wear.rotation.z=tile.rotation.z
        }
      }
    }
    for(const s of [-1,1]){
      const z=s*(span/2+1*f)
      box(plane,timber,length*.5,-.7*f,z,length+4*f,10*f,5*f)
      box(plane,brass,length*.5,4.2*f,z,length+6*f,1.9*f,5.2*f)
      box(plane,wood,length*.5,0,z+s*2.7*f,length+4*f,2.3*f,f)
      for(let i=0;i<rows;i+=2){
        const x=(i+.45)*r
        box(plane,i%4?verdigris:brass,x,1,z,3*f,12*f,7*f)
        gem(plane,honey,x,2,z+s*3.3*f,f,f,f)
      }
      beam(plane,timber,[-15*f,0,z],[4*f,0,z],6*f)
      taper(plane,brass,-15*f,0,z,-24*f,5*f,z,4.1*f)
    }
    box(plane,wood,length-2*f,-4*f,0,7.9*f,8.5*f,span+5*f)
    for(let j=0;j<cols;j+=2){
      const zz=(j+.65)*d-span/2
      box(plane,wood,length-3*f,-8*f,zz,10*f,7*f,5*f)
      box(plane,iron,length+1.5*f,-7*f,zz,3*f,8*f,6*f)
    }
  }
  box(q,timber,0,rise+4*f,0,10*f,10*f,span+10*f).rotation.z=pi/4
  for(let i=0;i<=cols;i+=2){
    const zz=(i-cols/2)*d
    box(q,i%4?verdigris:brass,0,rise+4*f,zz,11*f,11*f,3*f).rotation.z=pi/4
  }
}
function windowPane(g,x,y,z,s=1,detail=true){
  const q=group(g,x,y,z)
  q.scale.setScalar(s)
  box(q,ink,0,0,0,32,49,6)
  for(const d of [-1,1]){
    mesh(q,arch,0xffa43a,d*7,-20,3,5.9,41,2,true)
    for(let j=0;j<3;j++)for(const a of [-1,1])
      box(q,iron,d*7,-13+11*j,4.4,1,16,1).rotation.z=a*pi/4
    box(q,timber,d*16,0,3,3,50,5)
    box(q,brass,d*16,2,5,1.3,48,1.8)
    if(detail){
      const shutter=group(q,d*23,0,0,d*.28)
      box(shutter,verdigris,0,0,0,10,45,3)
      for(const j of [-15,15])box(shutter,iron,0,j,2,11,3,2)
      beam(shutter,0x213938,[-4,-13,1.6],[4,13,1.6],2)
    }
  }
  box(q,slate[2],0,-25,2,40,4,11)
  box(q,wood,0,25,2,38,5,10)
  for(const d of [-1,1])box(q,brass,d*14,-28,1,4,6,6)
}
function loft(g,x,y,z,s){
  const q=group(g,x,y,z)
  q.scale.setScalar(s)
  for(const i of [-1,0,1]){
    const h=i?21:34
    mesh(q,arch,ink,i*9,-11,0,5,h,6)
    mesh(q,arch,0xffa23a,i*9,-9,3,3,h-6,2,true)
    for(const k of [0,6])box(q,timber,i*9,k,4,7,1.6,1)
  }
  box(q,wood,0,-12,1,35,3,8)
}
function doorway(g,x,y,z,s=1,detail=true){
  const q=group(g,x,y,z)
  q.scale.setScalar(s)
  mesh(q,arch,ink,0,0,0,28,75,7)
  for(let i=-3;i<=3;i++){
    const h=64-3*Math.abs(i)
    box(q,vary(beams,i+4),6.4*i,h*.5,4,6,h,3)
  }
  for(const d of [-1,1]){
    beam(q,timber,[0,69,6],[24*d,56,6],6)
    box(q,wood,24*d,29,6,5,59,6)
    box(q,slate[2],24*d,8,5,9,17,9)
    for(const j of [18,25,43])box(q,iron,24*d,j,6,6,2,8)
  }
  for(const y of [10,43]){
    box(q,iron,-11,y,6,24,4,3)
    for(let j=-20;j<=0;j+=8)gem(q,brass,j,y,8,1.3,1.3,1)
  }
  ring(q,brass,13,29,7,4,.9,10)
  gem(q,gold,13,33,7,2,2,2)
  if(detail){
    antlers(q,0,51,10,.37)
    for(const j of [2,8,14])box(q,honey,0,j,5.8,2,2,1).rotation.z=pi/4
  }
}
function chimney(g,x,y,z,detail){
  const q=group(g,x,y,z)
  box(q,slate[1],0,-39,0,23,70,21)
  for(const j of [-13,-5])box(q,ink,0,j,0,28,4,27)
  box(q,slate[2],0,-2.5,0,30,4,29)
  box(q,ink,0,0,0,18,1,17)
  if(detail)for(let d=0;d<4;d++){
    const f=group(q,0,0,0,d*pi/2)
    for(let i=0;i<8;i++){
      const offset=hash(i+3*d)*4
      for(const s of [-1,1]){
        const w=12+s*offset
        box(f,vary(brick,i*41+d*7+s),s*(12-w*.5),-16-i*6,11.4,w-.6,5.5,2.6)
      }
    }
  }
}
function log(g,x,y,z,r,length,light=false){
  const c=light?chestnut:wood
  pole(g,c,x,y,z,r,r,length,7).rotation.x=pi/2
  for(const s of [-1,1])pole(g,light?flax:honey,x,y,z+s*length/2,r*.76,r*.76,1,7).rotation.x=pi/2
}
function barrel(g,x,z,s=1){
  const q=group(g,x,0,z)
  q.scale.setScalar(s)
  pole(q,chestnut,0,10,0,16,14,20,10)
  pole(q,wood,0,30,0,14,16,20,10)
  for(const j of [5,33])pole(q,iron,0,j,0,15.8,15.8,4,10)
  pole(q,honey,0,40,0,13,13,2,10)
}
function weeds(g,x,z,variant){
  for(let i=0;i<8;i++){
    const q=group(g,x,0,z,i*2.39+variant)
    const h=7+4*((i+variant)%3)
    taper(q,[moss,leaf,0x806732][i%3],0,0,0,6+hash(i+variant)*7,h,0,2.4)
  }
}
function cladding(g,w,base,top,planks,logs,detail){
  const step=w/planks,rise=(top-base)/logs
  for(let i=0;i<logs;i++){
    const u=(i+.5)*rise+base
    box(g,vary(beams,i+step),0,u,1,w+hash(i+6)*3,rise-.42,4.7)
    if(detail){
      for(let j=0;j<planks;j++){
        const key=planks*i+j
        const x=(j+.5-planks/2)*step
        box(g,key%3?timber:0x9b7354,x,u+(hash(key)-.5)*rise*.75,3.55,
          step*(.12+hash(key+.4)*.85),.48,.5).rotation.z=(hash(key+.6)-.5)*.084
      }
    }
  }
}
function crossedGable(g,y,half,h,rows,scale=1){
  const p=group(g,0,y,0)
  mesh(p,gable,timber,0,0,0,half,h,5)
  for(let i=0;i<rows;i++){
    const d=h/rows
    box(p,vary(beams,i+rows),0,(i+.5)*d,2.6,2*half*(1-(i+.55)/rows),d-.6,2.5)
  }
  for(const s of [-1,1]){
    beam(p,ink,[s*half,0,4],[-s*scale*6,h+9*scale,4],6*scale)
    beam(p,copper,[s*half,0,7],[-s*scale*6,h+9*scale,7],1.7*scale)
    beam(p,timber,[0,0,4],[s*half*.54,h*.42,4],4.6*scale)
  }
  box(p,timber,0,0,3,half*2.1,7*scale,8*scale)
  box(p,brass,0,0,7,half*2,1.6*scale,1.7*scale)
  box(p,ink,0,h*.5,4,4*scale,h,5*scale)
}
// The hall uses the same doorstep as the village simulation. Its offset
// porch and chimney break up the two long roof planes.
function manor(g){
  box(g,slate[0],0,12,-95,223,27,149)
  box(g,timber,0,57,-95,218,73,144)
  for(const z of [-167,-23]){
    const face=group(g,0,0,z,z===-23?0:pi)
    for(let i=0;i<2;i++)for(let j=0;j<12;j++){
      box(face,vary(slate,12*i+j),(j-5.5)*18,6+i*11,2,17.4,10.6,6+hash(j*7+i)*2)
    }
    cladding(face,221,24,94,10,9,true)
    for(const x of [-106,-64,28,101]){
      box(face,timber,x,57,3,8,72,9)
      box(face,chestnut,x+1,56,7.3,1.8,66,1.4)
      for(const y of [26,35,72]){
        box(face,iron,x,y,4,10,3.5,12)
        gem(face,brass,x,y,10,1.4,1.4,1.4)
      }
    }
    for(const y of [22,85])box(face,wood,0,y,2,222,7,9)
    for(const s of [-1,1])beam(face,timber,[s*103,60,3],[s*81,91,3],6)
    windowPane(face,62,54,5,1.1)
    if(z===-167)windowPane(face,-36,54,5,1.04)
    else windowPane(face,-85,54,5,.75,false)
  }
  for(const s of [-1,1]){
    const end=group(g,s*109,0,-95,s*pi/2)
    cladding(end,148,22,92,7,9,true)
    crossedGable(end,91,75,94,11)
    for(const x of [-71,0,71]){
      box(end,timber,x,59,3,7,73,9)
      for(const y of [26,72])box(end,iron,x,y,4,8,3,12)
    }
    for(const d of [-1,1])windowPane(end,d*36,55,5,.9)
    loft(end,0,126,9,1.2)
  }
  const main=group(g,0,0,-95,pi/2)
  roof(main,0,75,0,117,91,248,11,23)
  chimney(g,70,218,-111,true)
  standard(g,-121,117,-9,29)
  const porch=group(g,-19,0,-8)
  box(porch,timber,0,50,-38,80,95,76)
  mesh(porch,gable,timber,0,96,-38,43,86,76)
  cladding(porch,83,4,95,4,10,true)
  crossedGable(group(porch,0,0,3),91,43,88,10)
  for(const d of [-1,1]){
    box(porch,ink,d*38,50,4,7,101,8)
    box(porch,slate[2],d*38,9,5,10,19,10)
    for(const h of [25,32,63,70])box(porch,brass,d*38,h,4,8,2,9)
    beam(porch,timber,[d*37,54,4],[d*50,83,10],6)
  }
  loft(porch,0,122,12,1)
  doorway(porch,0,9,4,1)
  roof(porch,0,73,-36,112,54,102,9,11)
  antlers(porch,0,187,19,1.05)
  for(let i=0;i<3;i++)box(porch,slate[1+i],0,1.4+i*3,11-i*4,71-i*6,3,14)
  box(g,wood,28,72,-13,4,5,26)
  lantern(g,28,54,-3,1.2)
  barrel(g,-86,-3,.73)
  for(const [i,x] of [-113,-101,-71,-55,35,51,109,119].entries())weeds(g,x,-13+(i%3)*3,i)
  for(const d of [-1,1]){
    const end=group(g,d*128,0,-115,d*pi/2)
    for(let i=0;i<3;i++)for(let j=0;j<5-i;j++)log(end,(j-(4-i)/2)*12,6+i*10,0,6,28,i===2)
    for(const j of [-44,-25,19,53])weeds(end,j,15,Math.abs(j))
  }
}
function cottage(g){
  box(g,slate[1],0,6,-54,92,14,68)
  box(g,timber,0,31,-54,90,42,66)
  for(const z of [-87,-21]){
    const q=group(g,0,0,z,z===-21?0:pi)
    cladding(q,92,11,51,6,7,false)
    crossedGable(q,49,45,46,6,.6)
    for(const s of [-1,1])box(q,timber,s*43,31,3,4,42,6)
    loft(q,0,67,6,.6)
    if(z===-21){
      doorway(q,-9,4,4,.56,false)
      windowPane(q,28,28,4,.53,false)
      box(q,wood,14,44,5,3,3,13)
      lantern(q,14,35,11,.6)
    }else windowPane(q,0,30,4,.65,false)
  }
  for(const d of [-1,1]){
    const q=group(g,d*45,0,-54,d*pi/2)
    cladding(q,68,11,50,7,7,false)
    windowPane(q,0,31,4,.66,false)
    box(q,timber,0,12,0,68,4,5)
  }
  roof(g,0,42,-54,56,53,81,5,8,[0x443738,0x664635,0x584036,0x57312a,0x623b30])
  standard(g,-39,64,-9,16)
  box(g,slate[2],-9,1,-11,39,4,19)
  box(g,slate[3],-9,4,-16,34,3,12)
  const chimneyBase=group(g,27,110,-56)
  chimneyBase.scale.setScalar(.7)
  chimney(chimneyBase,0,0,0,false)
  weeds(g,-39,-18,1)
  weeds(g,36,-13,3)
}
function buildingSite(g,stage){
  for(const d of [-1,1]){
    for(let i=0;i<5;i++)box(g,slate[(i+2)%5],(i-2)*18,4,-54+d*31,17,9,7)
    for(let i=0;i<3;i++)box(g,slate[i],d*41,4,-54+(i-1)*18,7,9,17)
  }
  barrel(g,38,-24,.66)
  for(let i=0;i<5;i++)box(g,honey,-20,2+i*4,-38,31,4,29).rotation.y=i*.05
  if(stage<1)return
  for(const d of [-1,1]){
    for(const z of [-85,-23])box(g,wood,d*42,26,z,6,48,6)
    beam(g,chestnut,[d*42,8,-85],[d*42,47,-23],5)
    box(g,timber,d*42,50,-54,6,6,67)
    if(stage>=2)box(g,wood,d*41,27,-54,4,39,54)
  }
  if(stage<2)return
  for(const z of [-85,-23]){
    box(g,wood,0,50,z,90,5,6)
    box(g,timber,0,72,z,5,44,6)
    for(const d of [-1,1])beam(g,chestnut,[d*48,45,z],[0,95,z],5)
  }
  if(stage<3)return
  box(g,wood,0,29,-85,77,39,5)
  for(const z of [-71,-57,-43,-29])for(const d of [-1,1])beam(g,honey,[d*48,45,z],[0,95,z],5)
  for(let i=0;i<5;i++)box(g,wood,44-i*9,54+i*9,-53,12,4,78).rotation.z=-pi/4
}
function well(g){
  pole(g,slate[1],0,3,0,49,51,7,16)
  for(let j=0;j<4;j++)for(let i=0;i<14;i++){
    const a=turn*(i+j*.5)/14
    box(g,j===3?slate[4]:slate[(i*3+j)%4],Math.sin(a)*37,10+j*8,Math.cos(a)*37,
      16.8,7.8,j===3?16:12).rotation.y=a
  }
  pole(g,0x1f4754,0,19,0,34,34,5,20)
  for(const x of [-38,38]){
    box(g,wood,x,68,0,9,75,9)
    for(const d of [-1,1])beam(g,chestnut,[x,68,0],[x,93,d*30],5)
    for(const y of [44,84])box(g,iron,x,y,0,11,4,11)
  }
  beam(g,chestnut,[-46,67,0],[51,67,0],7,true)
  for(let i=0;i<6;i++)pole(g,i%2?honey:flax,-9+i*3,67,0,5.5,5.5,3,9).rotation.z=pi/2
  beam(g,gold,[8,66,4],[8,27,4],2,true)
  beam(g,iron,[51,67,0],[51,55,0],4)
  beam(g,wood,[50,55,0],[61,55,0],5,true)
  const q=group(g,0,0,0,pi/2)
  roof(q,0,80,0,39,41,108,5,10,[0x614032,0x653c2d,0x673122,0x764d32,0x523c2b])
  for(const d of [-1,1]){
    const end=group(q,0,0,d*42)
    mesh(end,gable,wood,0,87,0,33,26,4)
    box(end,wood,0,87,0,68,6,7)
    box(end,timber,0,100,0,4,25,7)
  }
  beam(g,iron,[-25,94,30],[-25,64,30],2,true)
  lantern(g,-25,54,30,.8)
  const b=group(g,30,38,24)
  pole(b,wood,0,6,0,9,7,12)
  pole(b,iron,0,11,0,9.5,9.5,3)
  pole(b,0x317781,0,13,0,8,8,1)
  ring(b,iron,0,12,0,8.5,.9,12)
  for(const x of [-37,39]){
    const p=group(g,x,0,5,x<0?-1.35:1.35)
    for(let i=0;i<11;i++){
      const u=Math.cos(i*1.6)*5
      gem(p,i%2?moss:leaf,u,43-i*3,6,4,6,3).rotation.z=i
      if(i%3===0)gem(p,0x596c35,u,44-i*3,9,3,2,2)
    }
    for(const i of [1,2,3])weeds(p,i*12-18,12,i)
  }
}
function flame(g,x,y,z,s=1){
  const q=group(g,x,y,z)
  q.scale.setScalar(s)
  for(let i=0;i<6;i++){
    const a=i*turn/6
    const t=group(q,0,0,0,a)
    pole(t,0xff6214,5,7+i%3,0,0,5.5,16+i%3*3,5,true).rotation.z=-.2
  }
  pole(q,0xffd64b,0,12,0,0,8,28,6,true)
}
// A broken stone circle, flanking iron braziers and a cracked basalt slab.
// The inscription is mirrored on the north side for a complete camera orbit.
const stele=section([[-19,0],[20,0],[18,33],[14,38],[17,46],[9,70],[2,62],[-2,72],[-14,58],[-18,39],[-16,22]])
const rift=section([[-3,1],[1,1],[0,16],[7,29],[2,35],[0,46],[5,58],[11,66],[6,64],[-2,48],[-4,34],[1,27],[-3,16]])
function altar(g){
  standard(g,-45,81,-18,17)
  for(let i=0;i<3;i++){
    const r=46-i*4
    pole(g,i===2?slate[0]:slate[1],0,3+i*6,0,r,r+1,6,12)
    pole(g,i===2?brass:slate[2],0,4.6+i*6,0,r+.5,r+1,1.7,12)
  }
  for(let i=0;i<16;i++){
    const q=group(g,0,18,0,turn*i/16)
    box(q,i%3?slate[2]:slate[3],0,0,30,10,2+hash(i),12)
    box(q,timber,0,1.8,30,1,1,8)
    box(q,ink,1,1.9,31,1,1,5).rotation.y=i%2?.8:-.8
  }
  mesh(g,stele,0x263039,0,18,0,1,1,18)
  for(const d of [-1,1]){
    const q=group(g,0,18,0,d<0?pi:0)
    // Tapered ridges catch light from the braziers along the fractured edges.
    for(let i=0;i<5;i++){
      const n=-14+i*6
      const shade=i%2?0x353c44:0x242c35
      taper(q,shade,n,1,7,n+hash(i)*4,60+hash(i)*5,6,3.8,.7)
    }
    mesh(q,rift,ink,0,0,9,.9,.93,2)
    mesh(q,rift,0x39c7bb,0,0,10.1,.42,.9,1,true)
    mesh(q,stele,0x121921,-4,19,10.4,.42,.4,2)
    for(const s of [-1,1]){
      const side=s*11
      beam(q,brass,[0,18,11],[side,36,11],2.2)
      beam(q,gold,[0,57,11],[side,36,11],2)
      beam(q,verdigris,[0,10,11],[side,28,11],1.3)
      beam(q,0x65ded4,[0,26,12],[s*6,36,12],1.3).material=mat(0x65ded4,true)
      beam(q,0x65ded4,[0,46,12],[s*6,36,12],1.3).material=mat(0x65ded4,true)
    }
    taper(q,0x435362,16,0,-1,25,54,-3,9,1)
    taper(q,slate[1],18,0,3,22,32,8,7)
    taper(q,0x191e25,20,0,2,29,25,7,5)
    gem(q,0x49ffff,0,36,13,3,8,3,true)
    for(let i=0;i<4;i++){
      const y=29+i*6
      box(q,brass,-13,y,10.4,.65,4.7,1.7)
      box(q,brass,-12.5,y,10.5,2.4,.7,1.9).rotation.z=i%2?.6:-.6
    }
    const p=group(g,d*31,0,0)
    pole(p,ink,0,24,0,3,5,14)
    for(const y of [19,28])pole(p,brass,0,y,0,6,6,2)
    pole(p,iron,0,31,0,9,4,7)
    pole(p,brass,0,34,0,9.5,9.5,2)
    for(let i=0;i<5;i++){
      const tooth=group(p,0,0,0,turn*i/5)
      taper(tooth,iron,8,32,0,11,45,0,1.9)
    }
    flame(g,d*31,34,0,.53)
  }
}
function chest(g){
  // A low coffer with a chamfered lid, quarter-sawn boards, corner straps
  // and a stamped metal hasp. Two ring handles hang at the narrow ends.
  box(g,ink,0,10,0,43,20,25)
  box(g,timber,0,22,0,42,6,25)
  for(const s of [-1,1]){
    const face=group(g,0,0,s*13,s<0?pi:0)
    for(let i=0;i<4;i++){
      const y=4+i*4.5
      box(face,vary(beams,i+s*27),0,y,0,43,4.2,2)
      for(let j=0;j<3;j++){
        const key=i*7+j
        box(face,j===1?timber:0x91613b,(j-1)*11,y+hash(key)*2-1,1,
          2+hash(key+12)*11,.35,.27).rotation.z=(hash(key+35)-.5)*.11
      }
    }
    for(const x of [-21,21])box(face,iron,x,11,.5,2.4,22,2.8)
    box(face,iron,0,2,.8,45,2,2.8)
    box(face,ink,0,20,.75,45,1.8,2.9)
    box(face,brass,0,21.5,1.3,44,1,1.9)
    box(face,wood,0,23,0,44,2.5,1.9)
    box(face,0x76513a,0,25,-.6,43,3.8,2.5).rotation.x=-.8
    for(const x of [-15,15]){
      box(face,iron,x,12,1,3.9,22.5,2.9)
      box(face,iron,x,24.8,0,3.9,5,3.3).rotation.x=-.79
      for(const y of [3,11,18,22])gem(face,brass,x,y,2.6,.9,.9,.9)
    }
    const end=group(g,s*21.6,0,0,s*pi/2)
    for(let i=0;i<4;i++)box(end,beams[1+i],0,4+i*4.5,0,24,4.1,1.2)
    for(let i=0;i<3;i++)box(end,iron,0,2+i*9,.4,27,1.25,2.1)
    ring(end,brass,0,12,1.7,4.6,.85,10)
    box(end,iron,0,16,2,7,3,2)
    box(end,timber,0,23,0,24,6,1.8)
  }
  for(let i=0;i<5;i++){
    box(g,beams[i+1],0,26.3,(i-2)*4.4,44,1.8,4.1)
    for(let j=-1;j<2;j++)box(g,timber,j*11,27.2,(i-2)*4.4+hash(i+j*8),
      3+8*hash(i*7+j),.27,.28)
  }
  for(const x of [-15,15]){
    box(g,iron,x,27,0,3.9,2,23)
    for(const z of [-8,0,8])gem(g,brass,x,28,z,1.15,.85,1.1)
  }
  box(g,iron,0,16,15,7,10,1.7)
  box(g,brass,0,21,15.8,2.75,8,2.2)
  pole(g,brass,0,17,17,2,2,3).rotation.x=pi/2
  ring(g,brass,0,14,18.3,2.8,.85,9)
}
function camp(g){
  for(let i=0;i<10;i++){
    const a=i*turn/10
    gem(g,slate[i%4],18*Math.sin(a),4,18*Math.cos(a),8,6,7)
  }
  for(let i=0;i<3;i++)log(group(g,0,4,0,i*pi/3),0,i*3,0,4,32)
  flame(g,0,11,0,1.2)
}
function bridge(g){
  for(let i=0;i<25;i++){
    const x=(i-12)*9.6
    box(g,vary(beams,i*47),x,-1.7,0,9.35,5,42+i%5).rotation.x=.01*Math.cos(i)
    for(const d of [-1,1])pole(g,iron,x,.9,15*d,1,1,1,5)
  }
  for(const d of [-1,1]){
    const z=d*20
    box(g,timber,0,-6,z,241,9,7)
    for(let i=-2;i<=2;i++){
      const x=i*58
      pole(g,wood,x,-3,z,3.8,4,48)
      pole(g,honey,x,21,z,3.4,4,1.5)
      for(let j=0;j<3;j++)pole(g,flax,x,9+j*2,z,4.4,4.5,1.8)
      if(i<2){
        beam(g,chestnut,[x,16,z],[x+58,16,z],4)
        beam(g,wood,[x,-20,z],[x+29,-6,z],5)
        beam(g,wood,[x+58,-20,z],[x+29,-6,z],5)
      }
    }
    lantern(g,116,32,z,.62)
  }
}

function garden(g,variant){
  box(g,0x382628,0,.4,0,179,2,109)
  for(const [x,z,r,length] of [[0,54,0,180],[0,-54,0,180],[90,0,pi/2,108],[-90,0,pi/2,108]]){
    const q=group(g,x,0,z,r)
    for(const y of [7,15])box(q,y===15?honey:chestnut,0,y,0,length,5,4)
    for(let i=0;i<length/36;i++){
      const u=(i+.5)*36-length/2
      box(q,wood,u,10,0,6,24,7)
      for(const h of [6,14])box(q,iron,u,h,0,7,2,8)
      pole(q,chestnut,u,24,0,0,5,6,4).rotation.y=pi/4
    }
  }
  for(const x of [-90,90])for(const z of [-54,54]){
    box(g,wood,x,13,z,9,26,9)
    pole(g,timber,x,30,z,0,7,9,4).rotation.y=pi/4
    for(const dy of [22,24])box(g,blood,x,dy,z,10,1.5,10)
  }
  for(let i=0;i<6;i++){
    const x=(i-2.5)*29
    box(g,0x56352c,x,2,0,23,4,99)
    const field=(i+(variant?2:0))%6
    for(let j=0;j<5;j++){
      const z=20*(j-2)
      const q=group(g,x+Math.sin(j)*1.5,4,z+(i%2?1:-1),i+j*.8)
      if(field<2){
        for(let k=0;k<6;k++){
          const w=group(q,0,0,0,k*2.4)
          const h=21+(k*7+i+j)%10
          pole(w,0xb58137,6,h/2,0,1.3,1.8,h,4)
          gem(w,k%2?0xc48639:0xdfb970,6,h,0,3.8,9,3.5).rotation.z=-.2
        }
      }else if(field===2){
        for(let k=0;k<6;k++){
          const u=group(q,0,0,0,k*pi/3)
          gem(u,k%2?0xae4a1f:0xcd6625,4,8,0,8,9,7)
        }
        beam(q,moss,[0,14,0],[4,21,0],4)
      }else{
        gem(q,field===5?0x695a83:0x799638,0,7,0,9,11,9)
        for(let k=0;k<6;k++){
          const t=group(q,0,0,0,k*pi/3)
          gem(t,k%2?leaf:moss,7,6,0,4,10,6).rotation.z=-.55
        }
      }
    }
  }
}
function rotor(g){
  for(let i=0;i<4;i++){
    const sail=group(g,0,0,0)
    sail.rotation.z=i*pi/2
    box(sail,wood,0,13,0,2,29,2)
    box(sail,blanc,4,17,0,7,19,1)
    for(const y of [9,16,24])box(sail,honey,4,y,0,8,1,1.5)
  }
  pole(g,brass,0,0,1,5,5,4,10).rotation.x=pi/2
  gem(g,gold,0,0,4,4,4,4)
}
function workshop(g,kind){
  if(kind==='pump'){
    box(g,slate[1],0,3,1,33,6,31)
    box(g,0x327168,0,19,-4,12,31,11)
    box(g,brass,0,31,3,8,6,18)
    pole(g,brass,0,28,11,3,3,8)
    pole(g,0x457775,0,36,-4,3,9,9)
    beam(g,iron,[0,39,-4],[0,30,-21],4)
    beam(g,wood,[0,30,-21],[0,8,-14],3)
    box(g,chestnut,0,9,10,26,9,12)
    box(g,0x58c4d2,0,13.4,10,23,1,10)
    return
  }
  if(kind==='mill'||kind==='granary'){
    pole(g,slate[2],0,4,0,18,18,8)
    pole(g,wood,0,25,0,10,17,35)
    pole(g,timber,0,41,0,13,13,3)
    pole(g,verdigris,0,50,0,1,18,17)
    pole(g,gold,0,59,0,0,4,8)
    for(const h of [10,23,36])pole(g,iron,0,h,0,19.5-h*.2,19.5-h*.2,2)
    mesh(g,arch,timber,0,5,15,5,14,3)
    for(const x of [-10,10])box(g,iron,x,29,9,4,7,2)
    if(kind==='granary'){
      for(const d of [-1,1]){
        const q=group(g,d*17,0,3)
        pole(q,honey,0,11,0,8,8,21,9)
        pole(q,wood,0,25,0,0,10,10,9)
        for(const y of [6,17])pole(q,iron,0,y,0,8.5,8.5,2,9)
      }
    }
    return
  }
  if(kind==='bakery'){
    box(g,slate[2],0,10,0,36,19,30)
    oval(g,copper,0,20,0,22,20,17)
    mesh(g,arch,timber,0,10,16,12,19,3)
    mesh(g,arch,0xff8427,0,11,18,8,14,1,true)
    box(g,chestnut,0,9,20,35,3,13)
    for(const x of [-8,7])oval(g,honey,x,12,22,6,4,5)
    box(g,wood,7,37,-3,10,16,10)
    box(g,slate[2],7,45,-3,12,5,12)
    return
  }
  const clinic=kind==='clinic'
  box(g,wood,0,4,0,37,8,30)
  box(g,clinic?plaster:0x366257,0,17,0,32,19,26)
  mesh(g,gable,clinic?plaster:0x497360,0,26,0,16,13,26)
  for(const side of [-1,1]){
    const q=group(g,side*9,32,0)
    q.rotation.z=-side*.64
    box(q,clinic?blood:0x5e9487,0,0,0,24,2,32)
    for(const z of [-16,0,16])box(q,wood,0,1,z,24,2,2)
    for(const z of [-13,13])box(g,wood,side*16,17,z,3,19,3)
  }
  box(g,honey,0,39,0,3,2,35)
  if(clinic){
    box(g,blood,0,21,14,17,5,2)
    box(g,blood,0,21,14,5,17,2)
  }else{
    for(const x of [-6,6])box(g,wood,x,17,13,2,19,2)
    for(let i=-1;i<=1;i++)gem(g,lime,i*10,8,14,7,8,7)
  }
}

const red=0xba2831,ice=0x459baa,steel=0x8399ad,emerald=0x286852
const blade=section([[-4,0],[4,0],[4,22],[0,30],[-4,22]])
const flared=section([[-9,-9],[-6,0],[-9,9],[7,4],[12,0],[7,-4]])
const shield=section([[-11,13],[0,16],[11,13],[10,-5],[6,-10],[0,-14],[-6,-10],[-10,-5]])
function foliage(g,x,y,z){
  beam(g,timber,[x,y,z],[x+1.6,y+6,z],1.2,true)
  gem(g,leaf,x+4,y+4,z+1,5,1,2.7).rotation.z=.34
}
function apple(g,x,y,z,variant,close=false){
  const q=group(g,x,y,z,variant*76.5)
  const c=[0x98211e,0x982815,0x95222d,0xc34c24,0x9d1c17,0x86272d,0xb64920][variant%7]
  if(close){
    for(let i=0;i<5;i++){
      const p=group(q,0,0,0,i*turn/5)
      oval(p,c,3,0,0,7.5,9,7)
    }
    foliage(q,0,7,0)
  }else{
    oval(q,c,0,0,0,5.6,5.3,5.8)
    beam(q,timber,[0,4,0],[.8,7,0],.78)
    if(variant%2===0)gem(q,leaf,2,5.4,0,2.7,.85,1.4).rotation.z=.38
  }
}
// The same sizes are used for hand-held goods and supplies on the ground.
// Carry one serving instead of the storage tray or drying frame.
function crate(g){
  box(g,timber,0,5,0,36,9,21)
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      box(g,beams[1+i],0,2+i*4,11*s,39,3.6,1)
      box(g,beams[4-i],19*s,2+i*4,0,1.4,3.65,22)
    }
    for(const d of [-1,1]){
      box(g,wood,s*16,6,d*11.5,2.8,13,2)
      for(const y of [2,10])gem(g,iron,s*16,y,d*12.7,.79,.79,.5)
    }
  }
}
function basket(g,carried){
  pole(g,timber,0,6,0,13,10,12,12)
  for(let i=0;i<5;i++){
    const r=11+i*.84
    pole(g,i%2?0xa47644:0x8c5a35,0,1+i*2.4,0,r+.55,r,2.2,12)
  }
  for(let i=0;i<12;i++){
    const q=group(g,0,0,0,i*pi/6)
    box(q,i%2?wood:0x80552d,0,6,12.85,1.2,12,1.4).rotation.x=.29
  }
  pole(g,honey,0,12,0,15,15,1.5,12)
  pole(g,0x47172a,0,13,0,13,13,.75,12)
  const size=carried?8:13
  for(let i=0;i<8;i++){
    const a=pi*i/8,b=a+pi/8
    beam(g,wood,[14*Math.cos(a),12+size*Math.sin(a),0],[14*Math.cos(b),12+size*Math.sin(b),0],1.5)
  }
}
function fruit(g,kind,carried){
  if(kind==='apple'){
    if(carried)return apple(g,0,10,0,1,true)
    crate(g)
    for(let i=0;i<6;i++)apple(g,(i%3-1)*11,12+hash(i),i<3?-5:5,i)
    apple(g,5,19,0,6)
    apple(g,-6,18,0,5)
  }else if(kind==='berries'){
    basket(g,carried)
    const fruit=[0x73152a,0x8e2036,0xb23031,0x561530,0x802734]
    for(let i=0;i<29;i++){
      const r=11*Math.sqrt(i/29)
      gem(g,vary(fruit,i),Math.cos(i*2.4)*r,17-r*.28+hash(i)*1.5,Math.sin(i*2.4)*r,2.7,2.6,2.65)
    }
    for(let i=0;i<5;i++){
      const q=group(g,0,13,0,i*2.47)
      gem(q,i%2?leaf:moss,11,3,1,6,1.6,2.6).rotation.z=.57
    }
  }else if(kind==='mushroom'){
    for(let i=0;i<2;i++){
      const q=group(g,i?9:-3,0,i?7:0)
      q.rotation.z=i?-.2:.18
      q.scale.setScalar(i ? .56 : 1)
      pole(q,bone,0,10,0,4,8,17)
      oval(q,0x915234,0,20,0,14,7,14)
      oval(q,0xcbac78,0,15,0,12,3,12)
      pole(q,0x57321e,0,17,0,14,13,2,8)
    }
  }else{
    for(let i=0;i<11;i++){
      const q=group(g,0,9,0,i*2.47)
      q.rotation.z=(hash(i)-.6)*.52
      const color=kind==='wheat'?gold:emerald
      const h=12+hash(i+8)*9
      const x=hash(i+19)*5
      pole(q,color,x,h*.5-6,0,.49,.8,h+12,4)
      gem(q,kind==='wheat'?flax:leaf,x,h,0,1.6,7,1.8).rotation.z=.1
      taper(q,kind==='wheat'?honey:lime,x,h+3,0,x+1,h+11,0,.65)
    }
    for(let i=0;i<3;i++)pole(g,i%2?timber:wood,0,9+i*1.35,0,5.5,5.5,1.15,10)
  }
}
function trout(g,kind){
  const c=({fish:0x43718a,sashimi:0xb6504c,fillet:0xaa7161,kipper:0x74452e,glaze:0xad6c2f})[kind]
  oval(g,c,1,0,0,16,5.5,4.7)
  oval(g,bone,1,-1.7,0,14.4,4,4.3)
  for(const d of [-1,1]){
    taper(g,c,-12,0,0,-22,d*7,0,2.8)
    gem(g,ink,11,1,3.4*d,1.35,1.35,1.2)
    gem(g,c,-2,-1,d*4.4,5,2.4,1.3).rotation.z=.4
  }
  gem(g,c,-3,6,0,7,4,1)
}
function fish(g,kind,carried){
  if(carried||kind!=='fish'){
    const q=group(g,0,15,0)
    q.rotation.z=-.42
    trout(q,kind)
    return
  }
  for(const x of [-16,16])for(const d of [-1,1]){
    beam(g,wood,[x,0,d*8],[x,33,-d],2.7,true)
  }
  beam(g,chestnut,[-20,29,0],[20,29,0],3,true)
  for(let i=-1;i<=1;i++){
    const p=group(g,i*10,19,0,.4*i)
    beam(p,flax,[0,11,0],[0,6,0],1)
    const q=group(p,0,0,0)
    q.rotation.z=pi/2+.11*i
    q.scale.setScalar(.52+i*.04)
    trout(q,'fish')
  }
}
function water(g,carried){
  if(carried){
    oval(g,0x613a25,0,11,0,10,12,6)
    pole(g,brass,0,23,0,3,4,6)
    pole(g,wood,0,27,0,2.5,2.5,4)
    for(const d of [-1,1])box(g,verdigris,0,12,d*5.7,5,5,1).rotation.z=pi/4
    return
  }
  pole(g,timber,0,9,0,11.3,10,18,12)
  for(let i=0;i<12;i++){
    const q=group(g,0,0,0,i*pi/6)
    box(q,vary(beams,i+3),0,10,11.28,5.7,20,1.45).rotation.x=.076
  }
  for(const h of [3,16])pole(g,iron,0,h,0,11.9+h*.09,11.9+h*.09,1.75,12)
  pole(g,0x357580,0,17.4,0,10.8,10.8,2.1,16)
  for(let i=0;i<3;i++)box(g,0x88b4ab,i*3-4,18.51,i*3-3,5,.25,.6)
  for(const x of [-13,13]){
    beam(g,iron,[x,15,0],[x,22,-4],1.4)
    beam(g,iron,[x,22,-4],[x*.5,27,-6],1.4)
  }
  beam(g,honey,[-7,27,-6],[7,27,-6],3,true)
}
function loaf(g){
  oval(g,0xb4692e,0,5,0,5.4,5.1,10.5)
  for(const z of [-4,0,4])oval(g,flax,0,9.3-Math.abs(z)*.12,z,3.8,.81,.61).rotation.y=-.44
}
function minerals(g,kind){
  if(kind==='pearl'){
    gem(g,0x544860,0,3,0,16,5,14)
    for(let i=-2;i<=2;i++)gem(g,i%2?0x806171:0x866779,i*5,10,-7,4,12,4).rotation.z=-i*.22
    oval(g,0xffefdb,0,12,3,9,9,9)
    gem(g,0xffffff,3,17,10,2,2,2,true)
  }else if(kind==='wood'){
    for(const [x,y] of [[-5,6],[5,6],[0,15]])log(g,x,y,0,6,28,y>6)
    for(const z of [-8,8])box(g,flax,0,10,z,20,11,2)
  }else if(kind==='stone'||kind==='ore'){
    gem(g,slate[1],-5,9,-2,11,11,13)
    gem(g,slate[3],7,7,-4,8,8,9)
    gem(g,slate[2],4,6,8,10,6,7)
    if(kind==='ore')for(let i=-1;i<=1;i++)gem(g,i?0xcd813a:0xdfb865,i*7,15,4,6,7,5)
  }else{
    const amber=kind==='amber'
    for(let i=-1;i<=1;i++){
      const q=group(g,4*i,0,i?4:-3)
      q.rotation.z=-i*.46
      if(i)q.scale.setScalar(.68)
      pole(q,amber?0x9a4a1c:0x157e7e,0,12,0,8,7,19,5)
      pole(q,amber?gold:0x42c7c9,0,26,0,0,8,9,5,true)
      gem(q,amber?0xe3ac45:0x69c8d3,3,18,5,1.5,9,1.3,true)
    }
  }
}
// Material colours follow the silhouettes in the observer's illustrated inventory.
const contents={
  porridge:gold,chowder:blanc,salad:lime,ceviche:0xc07471,stuffing:chestnut,puree:honey,sorbet:0x9dae78,
  broth:copper,bisque:0xc6826a,dumplings:bone,pudding:flax,soup:plaster,stew:0x775236,feast:0x7a2718,
  cordial:blood,compote:0xb7505e,cider:gold,nectar:lime,syrup:0x711331,flask:wood,extract:0x784275,
  remedy:emerald,spring:0x1d7080,frost:0xa7c7c9,thermos:steel,infusion:brass,elixir:ice,tonic:0x984278,
  balsam:verdigris,preserves:red,marinade:honey,relish:leaf,jam:0x761b41,jelly:0x774376,
  pate:0xa26543,paste:0x5d352b,salve:0xb64c43,caramel:copper,muffin:0x6a2840,candy:0xb64556,
  fishcake:0xc08c4e,wafer:0xd9aa59,biscuit:0xae783f,skewer:0x8c3328,tart:0x9d2628,
  ration:red,flour:blanc,waterskin:verdigris,satchel:wood,hammock:leaf,staff:bone
}
const mealsByShape={porridge:'bowl',chowder:'bowl',cordial:'drink',tart:'cake',balsam:'jar',
  ration:'sack',feast:'bowl',tonic:'drink',basket:'basket'}
function meal(g,kind,shape,color){
  switch(shape){
    case 'drink':
    case 'jar':{
      const jar=shape==='jar'
      pole(g,color,0,9,0,11,10,18,9)
      pole(g,jar?flax:color,0,20,0,jar?11:4,11,5)
      pole(g,jar?chestnut:honey,0,24,0,jar?10:4,jar?10:4,4)
      pole(g,jar?gold:wood,0,27,0,jar?10.4:5,jar?10.4:5,2)
      if(jar)pole(g,bone,0,9,0,11.4,11.4,8,9)
      else if(['cider','syrup','thermos'].includes(kind))g.scale.x=g.scale.z=.75
      if(['salve','balsam','remedy'].includes(kind)){
        box(g,red,0,9,11,7,2,3)
        box(g,red,0,9,11,2,7,3)
      }else{
        gem(g,jar?color:bone,0,9,11,3,5,1.3)
      }
      break
    }
    case 'bowl':
    case 'basket':{
      pole(g,shape==='basket'?honey:verdigris,0,7,0,15,9,12,12)
      pole(g,flax,0,13,0,15,15,3,12)
      pole(g,color,0,15,0,13,13,1.5)
      for(let i=0;i<8;i++){
        const a=i*2.4
        gem(g,[color,leaf,flax,color][i%4],Math.sin(a)*9,16,Math.cos(a)*9,4,3.5,4)
      }
      if(['sorbet','pudding','puree'].includes(kind)){
        oval(g,color,0,17,0,11,7,11)
        gem(g,red,0,24,0,3,3,3)
      }else if(kind==='feast')oval(g,honey,0,18,0,10,5,5)
      if(shape==='basket')ring(g,wood,0,14,0,14,1.6)
      break
    }
    case 'sack':
      oval(g,flax,0,11,0,13,13,12)
      pole(g,wood,0,22,0,5,6,4)
      pole(g,plaster,0,26,0,8,4,5)
      box(g,color,0,11,12,7,7,2).rotation.z=pi/4
      break
    case 'cake':
      if(kind==='skewer'){
        beam(g,wood,[-13,0,0],[12,24,0],2)
        for(let i=0;i<3;i++)gem(g,[color,leaf,chestnut][i],7*i-7,i*7+6,0,5,6,6)
        break
      }
      if(kind==='wafer'||kind==='biscuit'){
        pole(g,color,0,3,0,12,12,5,10)
        for(let i=-1;i<=1;i++){
          box(g,wood,i*5,5,0,1.1,2,18)
          box(g,wood,0,5.25,i*5,18,2,1.1)
        }
        break
      }
      pole(g,chestnut,0,6,0,12,11,9,10)
      pole(g,color,0,12,0,11,13,7,10)
      oval(g,color,0,15,0,13,4,13)
      for(let j=-1;j<2;j++)box(g,flax,6*j,19,0,2,1.8,20)
      break
  }
}
// Dimensions shared by the miniature in the world and the articulated ride.
// Both face +Z. The axle and crank centres are measured from the road.
export const bicycle={radius:14,span:21,axleY:12.5,axleZ:1.5,lever:5.8,ratio:1.5}
const enamel=0x21837e,tyre=0x211d22
export function cycleWheel(g){
  ring(g,tyre,0,0,0,bicycle.radius-1.6,1.6,32).rotation.y=pi/2
  ring(g,steel,0,0,0,11.06,.56,28).rotation.y=pi/2
  for(const s of [-1,1]){
    ring(g,flax,s*1.17,0,0,11.77,.33,28).rotation.y=pi/2
    pole(g,gold,s*1.55,0,0,1.62,1.62,1.33).rotation.z=pi/2
  }
  pole(g,iron,0,0,0,1,1,6).rotation.z=pi/2
  for(let i=0;i<14;i++){
    const a=turn*i/14,s=i%2?1:-1
    beam(g,steel,[s*1.45,0,0],[0,11*Math.cos(a),11*Math.sin(a)],.36)
  }
  // One brass spoke reflector makes rotation legible even when zoomed out.
  box(g,gold,0,8,0,.92,3.8,1.19)
}
export function cycleCrank(g){
  ring(g,brass,3.23,0,0,4,.65,20).rotation.y=pi/2
  for(let i=0;i<5;i++){
    const a=turn*i/5
    beam(g,gold,[3.23,0,0],[3.23,4*Math.cos(a),4*Math.sin(a)],.83)
  }
  pole(g,steel,0,0,0,1.33,1.33,9).rotation.z=pi/2
  for(const s of [-1,1]){
    beam(g,iron,[s*4.12,0,0],[s*4.12,s*bicycle.lever,0],1.26)
    pole(g,honey,s*5.96,s*bicycle.lever,0,.66,.66,4.35).rotation.z=pi/2
  }
}
export function cycleFrame(g){
  const {span,radius,axleY:y,axleZ:z}=bicycle
  const joint=[0,31,-4],base=[0,y,z]
  const head=[0,33,15.2],fork=[0,26,17.4]
  beam(g,enamel,base,[0,35,-5.22],2.42,true)
  beam(g,enamel,base,fork,2.52,true)
  beam(g,enamel,joint,head,2.08,true)
  beam(g,gold,[0,31.9,5],[0,32.4,9.7],2.26,true)
  beam(g,enamel,fork,head,3.21,true)
  beam(g,steel,head,[0,39.8,13.3],1.74,true)
  beam(g,gold,[0,39.8,13.3],[0,40.8,18.3],1.64,true)
  beam(g,steel,[-6.3,40.8,18.3],[6.3,40.8,18.3],1.39,true)
  for(const p of [joint,base,head,fork])oval(g,gold,...p,1.7,1.69,1.7)
  // Chain stays, fork, rear rack and swept leather grips.
  for(const s of [-1,1]){
    const hub=[s*2.48,radius,-span]
    beam(g,enamel,hub,joint,1.22,true)
    beam(g,enamel,hub,[s*2,y,z],1.39,true)
    beam(g,enamel,[s*2.48,radius,span],[s*1.48,26,17.4],1.85,true)
    beam(g,iron,[s*1.48,26,17.4],[0,29,16.47],1.57,true)
    for(const k of [-1,1])beam(g,iron,hub,[s*4,29,-span+5.4*k],.82,true)
    beam(g,brass,[s*4,29,-27],[s*4,29,-14],1.03)
    beam(g,chestnut,[s*5.38,40.8,18.3],[s*11.88,40.8,16.67],2.18,true)
    oval(g,gold,s*12,40.8,16.67,1.02,1.22,1.16)
    oval(g,gold,s*3.23,36,-7.24,.46,.54,.56)
  }
  for(let i=-2;i<=2;i++)box(g,honey,0,29.8,-span+2.7*i,10,1.05,2.18)
  box(g,blood,0,28.77,-28.03,4.7,2.4,.93)
  oval(g,timber,0,35.9,-5.49,4.07,1.43,5.47)
  oval(g,chestnut,0,36.64,-5.95,4.16,1.01,4.67)
  pole(g,iron,3.21,radius,-span,2.65,2.65,.83,14).rotation.z=pi/2
  for(const s of [-1,1])beam(g,iron,[3.28,radius+s*2.68,-span],[3.28,y+s*4,z],.58)
  beam(g,iron,head,[0,35,19],1.02)
  pole(g,brass,0,35,19,2.52,1.51,3.4,12).rotation.x=pi/2
  oval(g,blanc,0,35,20.78,2.02,2.02,.92)
}
function parkedCycle(g){
  const bike=group(g,0,0,0,pi*.42)
  cycleFrame(bike)
  for(const s of [-1,1])cycleWheel(group(bike,0,bicycle.radius,s*bicycle.span))
  cycleCrank(group(bike,0,bicycle.axleY,bicycle.axleZ))
  beam(bike,iron,[0,13,-4],[8,0,-8],1.3,true)
}
export function sledFrame(g){
  // Iron shoes under two laminated, upward-curving ash runners.
  const profile=[[-29,2.22],[-24,1.44],[21,1.44],[27,2.5],[31,5.5],[33.5,10],[33.3,14.4],[31.3,17.5],[28.1,18.8]]
  for(const s of [-1,1]){
    const x=10*s
    for(let i=1;i<profile.length;i++){
      const [u,h]=profile[i-1],[v,k]=profile[i]
      beam(g,steel,[x,h-.56,u],[x,k-.56,v],1.77)
      beam(g,i>6?gold:honey,[x,h+.14,u],[x,k+.14,v],2.57)
    }
    for(const z of [-19,0,19]){
      beam(g,timber,[x,2,z-3],[x,7,z+1],2.39)
      beam(g,timber,[x,2,z+5],[x,7,z+1],2.39)
      box(g,brass,x,6.12,z+1,3.33,2.16,3.9)
      gem(g,gold,s*11.72,6.15,z+1,.49,.79,.78)
    }
    beam(g,brass,[x,20,17],[x,18.5,28],1.72,true)
    oval(g,gold,x,18.5,28,1.63,1.63,1.63)
  }
  beam(g,brass,[-10,18.5,28],[10,18.5,28],1.96,true)
  rideDeck(g,enamel)
}
function rideDeck(g,color){
  for(const x of [-10,10]){
    box(g,timber,x,7.36,0,2.22,2.24,49)
    beam(g,color,[x,8,-14],[x,20,-7],2.1)
    beam(g,color,[x,8,21],[x,20,16],2.1)
    beam(g,color,[x,20,-7],[x,20,16],2.3)
    beam(g,timber,[x,20,8],[x,20,16],3.02,true)
    for(const z of [-7,6,16])oval(g,gold,x,20,z,1.63,1.63,1.63)
  }
  for(let i=-2;i<=2;i++)box(g,i%2?chestnut:wood,i*3.49,7.42,0,3.23,1.83,48)
  for(const z of [-18,0,20])box(g,iron,0,5.7,z,21,1.85,2.64)
  box(g,timber,0,10.36,-5,18,4,14)
  oval(g,blood,0,12.79,-5,10.01,2.28,7.72)
  box(g,chestnut,0,17,-11,18,10,2).rotation.x=-.19
}
export const wheelbase={radius:8.25,span:16,lift:4}
export function wagonAxle(g){
  pole(g,iron,0,0,0,1.11,1.11,31).rotation.z=pi/2
  for(const x of [-13.28,13.28]){
    ring(g,iron,x,0,0,wheelbase.radius-.87,.87,20).rotation.y=pi/2
    ring(g,chestnut,x,0,0,6.42,1.37,20).rotation.y=pi/2
    for(let i=0;i<5;i++){
      const y=6.9*Math.cos(i*pi/5),z=6.9*Math.sin(i*pi/5)
      beam(g,honey,[x,-y,-z],[x,y,z],.93)
    }
    pole(g,brass,x,0,0,2.4,2.4,3.98).rotation.z=pi/2
    pole(g,gold,x,0,0,1.39,1.39,5.1).rotation.z=pi/2
  }
}
export function wagonFrame(g,kind){
  const color=kind==='chariot'?blood:kind==='cart'?honey:verdigris
  rideDeck(group(g,0,wheelbase.lift,0),color)
  for(const x of [-10,10]){
    box(g,color,x,15,-3,1.85,5,39)
    for(const z of [-22,0,16])box(g,brass,x,15,z,2.36,7.1,1.78)
  }
  if(kind==='chariot'){
    box(g,blood,0,20,24,22,17,1.96)
    box(g,brass,0,29,24,23,2,2.55)
    gem(g,gold,0,21,25,5.23,7,1.32)
  }else if(kind==='caravan'||kind==='pavilion'){
    for(const x of [-10,10])for(const z of [-12,-25])box(g,honey,x,22,z,1.7,22,1.7)
    if(kind==='caravan')oval(g,flax,0,34,-18.7,12.92,5.42,10.36)
    else mesh(g,gable,blood,0,30,-18.7,13,12,17)
    for(const x of [-10,10])box(g,kind==='caravan'?bone:blood,x,27,-18,1.55,11.36,16)
  }else if(kind==='hoist'||kind==='crane'){
    const height=kind==='crane'?45:34
    box(g,timber,-9,10+height/2,-20,3.4,height,3.4)
    beam(g,honey,[-9,height,-12],[-9,height+10,-34],3)
    beam(g,iron,[-9,height-12,-20],[-9,height+7,-31],1.93)
    box(g,brass,-9,height-1,-33,.93,21,.93)
    gem(g,steel,-9,height-13,-33,3.33,5.38,3)
    if(kind==='crane')box(g,slate[2],-9,height,-12,6,8,7)
  }else if(kind==='wagon'){
    for(const x of [-10,10])for(let i=0;i<2;i++)box(g,chestnut,x,19+i*3,-12,2,2.56,24)
    box(g,honey,0,17,-24,22,11,2)
  }
}
function wagon(g,kind){
  const cart=['wagon','chariot','caravan','cart'].includes(kind)
  if(kind==='tent'||kind==='pavilion'){
    mesh(g,gable,kind==='tent'?0x89604c:blood,0,0,0,14,20,26)
    mesh(g,gable,wood,0,0,13,8,14,2)
    box(g,honey,0,20,0,2,2,31)
    return
  }
  for(const x of [-10,10]){
    if(cart){
      pole(g,wood,x,8,0,9,9,3).rotation.z=pi/2
      pole(g,gold,x*1.25,8,0,4,4,4).rotation.z=pi/2
    }else{
      box(g,brass,x,1,0,3,3,26)
      box(g,brass,x,4,14,3,8,3).rotation.x=.45
    }
  }
  box(g,honey,0,cart?10:5,0,18,5,24)
  if(cart){
    for(const x of [-8,8])box(g,wood,x,15,0,3,7,24)
    if(kind==='caravan')oval(g,bone,0,19,0,10,9,13)
    if(kind==='wagon')for(const z of [-7,7])pole(g,plaster,0,17,z,5,6,10)
    if(kind==='chariot')box(g,blood,0,18,10,20,12,3)
  }
  if(kind==='hoist'||kind==='crane'){
    box(g,iron,0,15,-5,4,24,4)
    beam(g,brass,[0,20,-8],[0,30,13],4)
    box(g,timber,0,23,11,1,12,1)
    gem(g,steel,0,16,11,4,5,4)
    if(kind==='crane')box(g,wood,0,14,-10,11,13,8)
  }
}
function equipment(g,kind,shape,color){
  switch(shape){
    case 'light':
      if(kind==='prism'){
        gem(g,0x57b8c5,0,13,0,8,15,8,true)
        ring(g,brass,0,13,0,11,1.1)
      }else if(kind==='warmer'){
        pole(g,iron,0,7,0,9,13,13)
        pole(g,0xd66a20,0,14,0,7,7,2,6,true)
      }else lantern(g,0,11,0,1.25)
      return
    case 'magnet':
      for(const d of [-1,1]){
        box(g,red,d*9,13,0,7,19,7)
        box(g,steel,d*9,24,0,7,4,7)
      }
      box(g,red,0,5,0,24,7,7)
      return
    case 'case':
      box(g,red,0,8,0,28,15,16)
      box(g,honey,0,16,0,29,5,17)
      ring(g,iron,0,18,0,7,2)
      return
    case 'shield':
      mesh(g,shield,iron,0,14,0,1,1,5)
      mesh(g,shield,0x3f679b,0,14,3,.8,.8,2)
      gem(g,gold,0,14,4,5,7,3)
      return
    case 'cloak':
      pole(g,copper,0,12,0,6,16,20,9)
      oval(g,red,0,24,0,8,9,7)
      gem(g,gold,0,20,7,4,4,4)
      return
  }
  const p=group(g,0,0,0)
  p.rotation.z=-.42
  pole(p,wood,0,12,0,2,2,25,7)
  pole(p,brass,0,2,0,3,3,3,7)
  switch(shape){
    case 'sword':
      box(p,gold,0,10,0,17,3,4)
      mesh(p,blade,ice,0,11,0,1,1,3)
      box(p,blanc,0,22,1.5,1,19,1)
      break
    case 'axe':
      mesh(p,flared,ice,0,24,0,1,1,4)
      box(p,brass,0,24,0,5,10,6)
      break
    case 'rake':
      box(p,kind==='loom'?blood:kind==='comb'?brass:wood,0,21,0,19,4,3)
      for(let i=-2;i<3;i++)box(p,steel,i*4,26,0,2,8,2)
      break
    case 'drill':
      pole(p,steel,0,25,0,0,6,16,6)
      box(p,gold,0,11,0,12,4,5)
      break
    case 'net':
    case 'lens':
      ring(p,({picker:leaf,sieve:iron,net:timber,loupe:gold,pendant:brass})[kind]||verdigris,0,27,0,10,2)
      if(shape==='lens')oval(p,0xa6f6ff,0,27,0,9,9,3)
      else for(let j=-1;j<2;j++){
        box(p,flax,j*5,27,0,1,18,1)
        box(p,blanc,0,27+j*5,0,18,1,1)
      }
      break
    default:
      oval(p,color,0,25,0,6,6,6)
      ring(p,gold,0,25,0,7,1.5)
  }
}
function item(g,kind,carried=false){
  const p=group(g,0,0,0)
  const shape=shapes[kind]||mealsByShape[kind]||kind
  const color=contents[kind]||bone
  if(['apple','berries','mushroom','wheat','fiber'].includes(kind))fruit(p,kind,carried)
  else if(kind==='water')water(p,carried)
  else if(['wood','ore','stone','crystal','amber','pearl'].includes(kind))minerals(p,kind)
  else if(shape==='fish')fish(p,kind,carried)
  else if(kind==='bucket'){
    pole(p,wood,0,10,0,11,8,18)
    pole(p,iron,0,18,0,12,12,3)
    pole(p,ice,0,20,0,10,10,1)
    ring(p,iron,0,20,0,11,1.5)
  }
  else if(['jar','drink','bowl','cake','sack','basket'].includes(shape))meal(p,kind,shape,color)
  else if(kind==='bread'){
    if(carried)loaf(p)
    else{
      crate(p)
      for(let j=-1;j<2;j++)loaf(group(p,j*11,9,0,j*.06))
    }
  }
  else if(['mill','pump','clinic','bakery','granary','greenhouse'].includes(kind)){
    workshop(p,kind)
    if(kind==='mill'||kind==='granary')rotor(group(p,0,39,19))
  }
  else if(kind==='bicycle')parkedCycle(p)
  else if(kind==='sled')sledFrame(p)
  else if(['cart','wagon','chariot','caravan','tent','pavilion','hoist','crane'].includes(kind))wagon(p,kind)
  else equipment(p,kind,shape,color)
  const bounds=new T.Box3().setFromObject(p,true)
  const size=bounds.getSize(new T.Vector3())
  const scale=30/Math.max(size.x,size.y,size.z)
  p.scale.multiplyScalar(scale)
  p.position.set(-(bounds.min.x+bounds.max.x)*.5,-bounds.min.y,-(bounds.min.z+bounds.max.z)*.5).multiplyScalar(scale)
}

const models={
  starter:manor,cottage,site:buildingSite,well,altar,chest,camp,bridge,garden,workshop,rotor,item,
  hand:(g,kind)=>item(g,kind,true)
}
export function model3D(kind,variant=''){
  const g=new T.Group()
  if(!Object.hasOwn(models,kind))throw new Error('Unknown village model '+kind)
  models[kind](g,variant)
  return g
}
