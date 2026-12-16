// Miniatures in village pixels. Every joint is driven by simulation time.
// Only the view owns these rigs; they never advance an agent or sample its RNG.
import * as T from './three.js'
import {bake} from './kit3d.js'
import {bicycle,cycleFrame,cycleWheel,cycleCrank,sledFrame,wheelbase,wagonFrame,wagonAxle} from './buildings3d.js'

const {PI,sin,cos,abs,max,min}=Math
const sides=[-1,1]
const ink='#201921',oil='#342729',suede='#714331',russet='#915538',iron='#534f4b'
const rivet='#ac7547',bronze='#daaa66',bone='#efd9ad',ash='#a89f89',slate='#3c4855'
const materials=new Map(),balls=new Map()
const group=(parent,x=0,y=0,z=0)=>{
  const obj=new T.Group()
  obj.position.set(x,y,z)
  parent?.add(obj)
  return obj
}
function shape(parent,geometry,color,x=0,y=0,z=0){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color}))
  const obj=new T.Mesh(geometry,materials.get(color))
  obj.position.set(x,y,z)
  parent.add(obj)
  return obj
}
function ball(parent,color,x,y,z,w,h=w,d=w,n=8){
  if(!balls.has(n))balls.set(n,new T.SphereGeometry(1,n,Math.ceil(n*.6)))
  const obj=shape(parent,balls.get(n),color,x,y,z)
  obj.scale.set(w,h,d)
  return obj
}
function pin(parent,color,x,y,z,w,h=w,d=w){
  return ball(parent,color,x,y,z,w,h,d,6)
}
const gem=new T.OctahedronGeometry()
function stone(parent,color,x,y,z,w,h=w,d=w){
  const obj=shape(parent,gem,color,x,y,z)
  obj.scale.set(w,h,d)
  return obj
}

// Join oriented elliptical cross sections. Keep the vertex at the back seam
// shared for continuous highlights. Head, hem, boot, tufts and ears use these.
function surface(parent,color,vertices,n,cap=true){
  const count=vertices.length/3,indices=[]
  for(let k=0;k<count-n;k++){
    const b=k%n===n-1?k+1-n:k+1
    indices.push(k,b,k+n,b,b+n,k+n)
  }
  if(cap)for(let i=1;i<n-1;i++){
    const k=count-n
    indices.push(0,i+1,i,k,k+i,k+i+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return shape(parent,g,color)
}
function loft(parent,color,rows,n=12,wave){
  const vertices=[]
  for(const [y,w,d=w,x=0,z=0] of rows){
    for(let i=0;i<n;i++){
      const a=i*2*PI/n
      vertices.push(x+w*sin(a),y+(wave?wave(a,y):0),z+d*cos(a))
    }
  }
  return surface(parent,color,vertices,n)
}
function strand(parent,color,path,n=6){
  const vertices=[]
  const dir=new T.Vector3(),v=new T.Vector3()
  let u=new T.Vector3(1,0,0)
  for(let j=0;j<path.length;j++){
    const [x,y,z,w,d=w]=path[j]
    const p0=path[max(0,j-1)],p1=path[min(path.length-1,j+1)]
    dir.set(p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2]).normalize()
    if(abs(dir.dot(u))>.97)u.set(0,abs(dir.y)<.9?1:0,abs(dir.y)<.9?0:1)
    v.crossVectors(dir,u).normalize()
    u.crossVectors(v,dir)
    for(let i=0;i<n;i++){
      const a=i*2*PI/n,b=w*cos(a),c=d*sin(a)
      vertices.push(x+u.x*b+v.x*c,y+u.y*b+v.y*c,z+u.z*b+v.z*c)
    }
  }
  return surface(parent,color,vertices,n)
}
function hoop(parent,color,x,y,z,r,thickness=.4){
  return shape(parent,new T.TorusGeometry(r,thickness,5,16),color,x,y,z)
}
// Each independently rotating part is one draw call. A clone shares immutable
// geometry but has its own pose and carries its own inventory attachment.
const shapes=new Map()
function part(parent,key,draw,x=0,y=0,z=0){
  if(!shapes.has(key)){
    const model=group()
    draw(model)
    const surface=bake(model)
    surface.traverse(o=>{if(o.geometry)o.geometry.userData.shared=true})
    shapes.set(key,surface)
  }
  const mesh=shapes.get(key).clone()
  mesh.position.set(x,y,z)
  parent.add(mesh)
  return mesh
}
export function clearPeople3D(){
  for(const model of shapes.values())model.traverse(o=>o.geometry?.dispose())
  shapes.clear()
}



// Hearthvale's ten silhouettes. Pigments run from the overdye on the outer
// coat to the worn nap, lining, head covering, complexion and contrasting sash.
const weave=[
  ['#1e2d3e','#375e78','#6d94a2','#894122','#d39266','#c4a477'],
  ['#411c28','#90292f','#b84e3a','#402422','#d5a07c','#c89f65'],
  ['#203633','#42624a','#8e9867','#292024','#945337','#a98143'],
  ['#251e39','#544271','#857693','#d3cabc','#dfb496','#635771'],
  ['#5b3324','#b77024','#d49940','#231a21','#86472f','#237063'],
  ['#1b3337','#276268','#548486','#ae7c3e','#c08456','#ae9a77'],
  ['#412925','#7a4930','#a56334','#594035','#ac6742','#983c32'],
  ['#302133','#553144','#8c5665','#bcb7aa','#be875f','#754c62'],
  ['#4f2c24','#b04b21','#da7a34','#2e2226','#d19a6c','#865032'],
  ['#401d31','#793249','#ae5264','#603342','#cf9779','#2b7774']
]
function dye(id){
  const k=id%10,v=Math.floor(id/10)
  const [base,coat,edge]=weave[(k+v*7)%10]
  const hair=weave[(k+v*3)%10][3],skin=weave[(k+v*7)%10][4]
  return {k,base,coat,edge,hair,skin,band:weave[k][5],hood:k===1||k===8,
    whiskers:[0,5,6].includes(k),slender:[1,3,4,7,9].includes(k),
    aged:k===6||k===7,dark:tone(hair,.58),shine:tone(hair,1.48),
    shadow:tone(skin,.61),light:tone(skin,1.19)}
}
const tone=(color,value)=>'#'+new T.Color(color).multiplyScalar(value).getHexString()
const slot=new T.BoxGeometry()
function box(g,color,x,y,z,w,h,d){
  const m=shape(g,slot,color,x,y,z)
  m.scale.set(w,h,d)
  return m
}
function line(g,color,r,points,n=4){
  strand(g,color,points.map(p=>[...p,r]),n)
}
function braid(g,c,x,y,z,length,w,dx=0,dz=0){
  const plait=group(g,x,y,z)
  plait.rotation.z=Math.atan2(dx,length)
  plait.rotation.x=-Math.atan2(dz,length)
  const h=Math.hypot(length,dx,dz),steps=Math.ceil(h/(1.36*w))
  for(let i=0;i<steps;i++){
    const t=i/steps,s=i%2?1:-1,r=w*(1-.41*t)
    ball(plait,i%3===0?c.dark:c.hair,r*.22*s,-h*t,0,r,r*1.41,r*.95,6).rotation.z=s*.48
    if(i===2||i===steps-2)
      loft(plait,bronze,[[-h*t-.55,r*1.32],[-h*t+.4,r*1.31]],8)
  }
  strand(plait,c.hair,[[0,-h+.26*w,0,w*.51],[w*.32,-h-1,0,w*.59],[w*.79,-h-2.27,0,.03]])
}
function eyes(g,c){
  const iris=['#44564e','#794529','#525530','#59475d','#602f1c','#537480','#544237','#607170','#76441b','#305658'][c.k]
  for(const s of sides){
    const spread=[1.87,1.77,1.82,1.73,1.97,1.71,1.79,1.74,1.81,1.87][c.k]
    const o=group(g,spread*s,0,4.18-.38*(spread-1.78))
    o.scale.set(c.slender?1.06:.98,c.aged?.84:c.slender?1.03:.88,1)
    o.rotation.z=s*(c.k===4||c.k===9?.13:c.aged?-.09:.02)
    o.rotation.y=.31*s
    pin(o,'#352423',0,0,0,1.08,.42,.26)
    pin(o,'#c7b394',0,-.055,.084,.93,.302,.23)
    pin(o,iris,-.06*s,-.033,.219,.458,.36,.15)
    pin(o,ink,-.06*s,0,.32,.249,.305,.078)
    pin(o,bone,-.156*s,.152,.404,.082)
    strand(o,ink,[[-.97*s,-.036,.045,.025],[-.19*s,.269,.318,.09],[.43*s,.27,.25,.114],[1.24*s,.05,.052,.025]],4)
  }
}
function expression(g,c,mood){
  const gasp=mood==='shocked',sad=mood==='sad',joy=mood==='happy'
  for(const s of sides){
    const y=(gasp?.54:joy?.15:0)+(c.aged?-.16:0)+s*(c.k%2?.052:-.06)
    strand(g,c.dark,[[.54*s,(sad?1.06:.58)+y,4.33,.16],[1.48*s,.88+y,4.25,.25],
      [2.41*s,.99+y,3.83,.21],[3.26*s,(sad?.47:.74)+y,3.23,.04]],5)
  }
  if(c.k===8)return
  const side=sad?-3.59:joy?-3.03:-3.34
  if(gasp)pin(g,'#51282d',0,-3.38,4.29,.87,.49,.21)
  else{
    strand(g,'#6b3832',[[-1.42,side,3.98,.036],[-.34,-3.25,4.38,.13],[0,-3.3,4.38,.082],
      [.33,-3.25,4.38,.12],[1.42,side,3.98,.032]])
    pin(g,c.aged?'#90534a':'#ae5f51',0,-3.46,4.26,.77,.128,.169)
  }
}
function face(g,c){
  const jaw=[3.49,2.77,3.21,2.9,3.08,3.58,3.31,2.94,3.02,2.71][c.k]
  loft(g,c.skin,[[-5.66,1.24,1.57,0,2.1],[-5.09,2.06,2.49,0,1.52],
    [-4.02,jaw,3.19,0,1.07],[-2.03,4.04,4.04,0,.36],[-.84,4.43,4.44,0,.08],
    [.15,4.28,4.32],[.96,4.41,4.56],[2.43,4.39,4.54],[3.64,4.05,4.23],[4.83,3.28,3.57],[5.87,1.45]],16)
  const bridge=group(g)
  bridge.scale.set(c.slender?.82:c.k===5?1.14:1,c.k===1||c.k===4?.86:1,1)
  loft(bridge,c.light,[[-2.49,.33,.41,0,4.44],[-2.19,.67,.71,0,4.81],[-1.73,.54,.73,0,4.81],
    [.06,.43,.42,0,4.32],[1.15,.82,.42,0,4.1]],8)
  for(const s of sides){
    const o=group(g,s*4.38,-1.03,-.33)
    o.rotation.z=-s*.18
    ball(o,c.skin,0,0,0,.76,1.53,.81)
    pin(o,c.shadow,s*.39,.3,.43,.35,.75,.41)
    pin(bridge,c.shadow,s*.53,-2.14,4.61,.39,.2,.39)
    const cheek=group(g,s*2.39,-1.17,3.78)
    cheek.rotation.y=.64*s
    if([0,1,6].includes(c.k))for(const [x,y] of [[-.51,-.24],[.14,-.27],[.51,-.43]])
      pin(cheek,c.shadow,x*s,y,.058,.066)
    if(c.aged||c.k===0)
      line(cheek,c.shadow,.074,[[-.85*s,.53,.27],[.03,.31,.23],[1.67*s,.6,-.13]])
    if(c.k===4||c.k===3||c.k===9||c.k===2){
      hoop(o,bronze,.09,-1.95,.19,.72,.126).rotation.y=s*.8
      stone(o,c.k===4?bronze:ash,.09,-3.09,.18,.47,.97,.51)
    }
  }
  if(c.k===0||c.k===2||c.k===9){
    const s=c.k===2?-1:1
    const paint=c.k===2?'#354035':c.shadow
    line(g,paint,.105,[[s*3.23,1.92,3.12],[s*2.68,.37,3.65],[s*2.53,-.71,3.79],[s*2.03,-2.17,3.92]])
    if(c.k===2)line(g,paint,.16,[[-3.61,-.3,2.76],[-3.09,-1.41,3.37],[-2.42,-2.63,3.68]])
  }
  if(c.k===3||c.k===4){
    stone(g,c.k===3?ink:bronze,0,2.29,4.57,.51,1.22,.22)
    if(c.k===3)line(g,ink,.12,[[0,-3.74,4.26],[0,-4.88,4.19],[0,-5.51,3.94]])
  }
  if(c.k===7){
    for(const s of sides){
      const o=group(g,s*1.98,-.33,5.13)
      o.rotation.y=.24*s
      hoop(o,rivet,0,0,0,1.52,.144)
      line(o,rivet,.099,[[s*1.47,0,0],[s*2.32,-.09,-3.86]])
    }
    line(g,rivet,.115,[[-.44,-.16,5.48],[0,.05,5.63],[.44,-.16,5.48]])
  }
  if(c.whiskers){
    const length=[2.6,0,0,0,0,5.3,3.93][c.k]
    const stubble=c.k===6?'#847463':c.dark
    strand(g,stubble,[[0,-4.83,2,2.22,2.3],[0,-6,2.41,2.34,2.04],[0,-5.22-length,3.62,.76,.84]],8)
    for(const s of sides){
      strand(g,stubble,[[s*4.23,.14,.95,.56],[s*4.12,-2.32,1.34,.83],
        [s*2.66,-4.51,1.76,1.87],[s*1.76,-5.33,2.66,1.74],[s*.38,-5.5-length,3,.07]],8)
      for(let j=0;j<3;j++)
        strand(g,j===1?stubble:c.hair,[[s*(.47+j*1.36),-3.98+j*.56,3.79-.38*j,.65],
          [s*(.77+j*.91),-5.3,3.79-.28*j,.87],[s*(.4+j*.79),-5.9-length+j*.68,4.29-j*.22,.05]],5)
      strand(g,stubble,[[.06*s,-2.73,4.33,.18],[s*.83,-2.8,4.36,.41],
        [s*1.68,-3.29,3.92,.49],[s*2.24,-4.5,3.66,.08]])
    }
    if(c.k===5)loft(g,rivet,[[-9.33,1.39,1.5,0,3.29],[-8.54,1.72,1.7,0,3.18]],10)
  }
}


function cowl(g,c){
  // The fabric circles the neck, folds forward over the brow, then turns
  // inward at its bound opening. The hood is a hollow continuous surface.
  const burnt=c.k===8
  const rows=[[-10.39,.14,.12,-4],[-8.37,3.8,5.25,-2.16],[-6.2,5.16,7.99,-1.45],
    [-2,6.11,9.23,-1.35],[1.56,6.04,9.77,-1.62],[3.75,5.83,9.11,-1.33],
    [4.52,5.45,8.52,-1.26],[4.62,5.11,8.32,-1.32],[2.98,4.83,8.34,-1.4],[.59,4.9,8.58,-1.49]]
  const n=20,positions=[]
  for(const [z,x,y,h] of rows){
    for(let i=0;i<n;i++){
      const a=i*PI*2/n
      const u=sin(a),v=cos(a),front=max(0,z)/4.62
      positions.push(x*u*(1-.18*v)+front*.17*sin(a*7),h+y*v+front*.37*cos(a*6),
        z+front*(1.73*v+.86*cos(a*3)))
    }
  }
  surface(g,c.coat,positions,n,false)
  const rim=[]
  for(let i=0;i<n;i++){
    const p=(7*n+i)*3
    rim.push([positions[p],positions[p+1],positions[p+2]+.086])
  }
  line(g,c.base,.23,[...rim,rim[0]])
  for(let i=0;i<n;i+=2){
    const j=(i+1)%n
    const a=rim[i],b=rim[j]
    line(g,c.edge,.076,[[a[0],a[1],a[2]+.31],[b[0],b[1],b[2]+.29]])
  }
  for(const s of sides){
    strand(g,c.base,[[s*5.45,-1,-5.43,.17],[s*6.31,-5.22,.84,.64],[s*4.33,-9.6,3.86,1.31]])
    strand(g,c.edge,[[s*3.13,5.46,4.05,.05],[s*4.37,4.58,2.2,.18],[s*5.61,.12,-3.93,.11]])
  }
  if(burnt){
    loft(g,oil,[[-7.06,4.6,5],[-5.58,4.24,5.55],[-3.97,4.52,5.47],[-1.79,4.41,5.71]],14,a=>.59*cos(2*a))
    for(let i=0;i<3;i++){
      const y=-3-i
      line(g,tone(suede,.7),.12,[[-4,y+.28,2.49],[-2.08,y+.12,5],[0,y-.13,5.56],[2.71,y+.58,4.35],[4.03,y+.93,2.42]])
    }
  }
}
function hair(g,c){
  const {k}=c
  const long=k===3||k===9||k===7
  if(c.hood){
    cowl(g,c)
    loft(g,c.dark,[[2.91,3.54,3.86,0,.74],[4.71,3.41,3.96,0,1.05],[6.62,1.42,3.28,0,1.78]],14)
    strand(g,c.dark,[[-3.4,1.44,2.84,.12],[-2.45,3.2,3.63,.88],[.3,4.28,4.05,1.4],[2.32,3.21,3.7,1.16],[3.45,1.64,3,.14]])
    for(const s of sides){
      strand(g,c.hair,[[s*2.7,3.56,3,1.28],[s*3.94,1.66,2.95,1.03],[s*4.54,-1.76,2.76,.41],[s*4.38,-4.5,2.58,.08]])
      strand(g,c.dark,[[s*2.61,4.26,3,1.46],[s*1.6,3.51,4.6,1.13],[s*.21,s>0?2.36:2.13,4.69,.13]])
    }
    return
  }
  const cap=k===5||k===6
  const buzz=k===2||k===4
  loft(g,buzz?c.dark:c.hair,[[-3.79,2.21,1.93,0,-1.89],[-2,3.89,3.34,0,-1.92],
    [1.73,4.64,4.17,0,-1.43],[3.72,4.42,4.44,0,-.72],[5.41,3.64,3.68,0,-.38],[6.62,1.69,1.92]],14)
  if(long){
    for(let i=-2;i<=2;i++){
      const length=(k===9?13:k===7?8:10)+cos(i*3)
      strand(g,i%2?c.dark:c.hair,[[i*1.49,4.4,-2.03,1.52],[i*1.77,.5,-3.19,1.91],
        [i*1.88,-4,-3.13,1.93],[i*2.06,1-length,-3.71,1.61],[i*2.36,-length,-4.9,.05]],7)
    }
  }
  if(cap){
    if(k===5){
      loft(g,c.base,[[1.31,5.23,5.69],[5.01,5.41,5.74],[7.38,4.5,4.88],[8.46,3.18,3.1],[8.56,.86]],14)
      loft(g,oil,[[1.4,5.35,5.63],[2.31,5.83,5.92],[4.85,5.62,5.89],[5.26,5.35,5.72]],16)
      for(let i=0;i<22;i++){
        const a=i*PI/11
        strand(g,i%3?iron:suede,[[5.32*sin(a),4.97,5.3*cos(a),.68],[5.64*sin(a),3.49,5.76*cos(a),.97],
          [6.22*sin(a+.05),1.04+sin(i*3),6.32*cos(a+.05),.06]],5)
      }
      stone(g,bronze,.09,3.17,6.55,.91,1.87,.35)
    }else{
      const hat=group(g,0,2.43)
      hat.rotation.set(-.074,.12,-.079)
      loft(hat,c.base,[[-.6,4.83,5.58],[-.21,8.59,8.88],[.19,8.61,8.92],[.61,5.01,5.76]],24,a=>.68*sin(a*2)+.32*sin(a*3))
      loft(hat,tone(c.coat,.58),[[0,5.36,5.68],[4.41,4.78,5.07],[5.69,3.87,4.49],[5.03,2,2.81]],16)
      loft(hat,oil,[[.19,5.61,5.96],[1.76,5.32,5.73]],16)
      strand(hat,c.band,[[-4.3,.62,3.89,.12],[-4.93,3.21,4.13,.91,.26],[-6.25,7.49,2.92,.17]])
      pin(hat,rivet,-4,1.12,3.82,.57)
    }
    return
  }
  if(!buzz)for(const s of sides){
    strand(g,c.hair,[[s*2.07,5.46,2.31,1.73],[s*3.32,4.26,1.38,1.56],
      [s*4.29,1.48,-1.23,.86],[s*3.57,-1.55,-4.38,.075]])
  }
  // Directions of the strands follow the parting, crown and hairline.
  for(let i=-3;i<=3;i++){
    const x=i*1.19
    const skew=c.k===9?-2.41:c.k===0?1.39:c.k===7?-1.27:.11
    const rise=abs(i)*.56,depth=4.36-x*x*.122
    const length=k===0?1.89:k===2?1.21:.81
    const boundary=(k===4||k===2?3.29:2.63)+.59*cos(i*2+k)+.41*sin(k-i*1.36)
    strand(g,i%3?c.hair:c.dark,[[x+skew,boundary,depth+.19,.05],[x+skew*.67,4.03,depth,.89],
      [x+skew*.3,5.84+length-rise,depth*.53,1.24],[x*.86,6.34+length-rise,-.51,1.28],
      [x*.72,5.32+length-rise,-3.31,1.08],[x*.62,3,-5.4,.15]],7)
    strand(g,c.shine,[[x+skew*.67-.2,4.29,depth+.82,.02],[x+skew*.41,6.28+length-rise,depth*.64,.112],
      [x*.86,7.48+length-rise,-.48,.117],[x*.72,5.96+length-rise,-4.11,.031]],5)
  }
  for(const s of sides){
    if(!buzz)strand(g,c.hair,[[s*3.4,4.55,1.9,1.15],[s*4.23,2.39,1.69,1.11],
      [s*4.21,-.57,1.87,.55],[s*(long?4.7:4.15),long?-5.66:-2.56,1.84,.041]])
    if(k===3){
      braid(g,c,s*4.14,1.6,1.64,11.3,.9,s*1.27,3.42)
      strand(g,iron,[[s*3,2.41,4.1,.37],[s*4.84,4.15,2.2,.57],[s*5.34,7.63,1.43,.18],
        [s*4.46,9.21,1.04,.04]])
    }
  }
  if(k===4||k===7||k===2){
    const bun=k===4?8.21:k===7?7.46:5.86
    ball(g,c.dark,0,bun,-3.46,3.81,3.13,3.89,12)
    for(let i=-2;i<=2;i++){
      const x=i*1.35
      strand(g,c.hair,[[x,5.64,-1.38,.71],[x,bun+1,-1.45,.91],[x,bun+2.46-abs(i)*.34,-3.71,1.13],
        [x,bun+.61,-6.11,.96],[x*.55,bun-1.6,-5.88,.18]])
    }
    loft(g,k===4?bronze:suede,[[bun-1.65,3.58,3.76,0,-3.49],[bun-.87,3.88,4,0,-3.49]],14)
    if(k===7)for(let i=0;i<2;i++){
      const x=4.61-i*1.65
      line(g,rivet,.13,[[-4,3.43,-3],[x,10.26+i*.86,-4]])
      stone(g,c.band,x,10.26+i*.86,-4,.59,1.08,.56)
    }
    if(k===4)for(const s of sides)for(let i=0;i<3;i++){
      line(g,i===1?rivet:c.hair,.25,[[s*(4.44-i*.4),.82+i*.83,1.9],[s*4.44,1.61+i,-1.25],
        [s*3.42,3.41+i*.92,-4.75],[s*2.86,6.52,-5.37]])
    }
  }
  if(k===9){
    braid(g,c,-4.04,1.43,2.41,13.86,1.1,-.28,3.28)
    strand(g,c.hair,[[3.47,5.09,2.91,1.27],[1.18,4,4.12,1.53],[-1.75,2.94,4.24,.91],[-4.22,.54,3.43,.08]])
    stone(g,bronze,3.62,3.13,3.23,.56,1.69,.34).rotation.z=-.42
  }
}


// Panels wrap around the shoulders or hips. The angular opening, asymmetric
// drape and gathered pleats share one profile with their woven binding.
function cut(g,color,rows,open,fall,n=24){
  const vertices=[],indices=[],tones=[]
  let count=0
  for(const [y,x,z,gap=0] of rows){
    for(let i=0;i<=n;i++){
      const a=open+gap+(PI*2-gap*2)*i/n
      const w=1+.047*cos(10*a)+.02*sin(17*a)
      vertices.push(x*w*sin(a),y+fall(a,y),z*w*cos(a))
      const value=.93+.21*cos(10*a)+.046*sin(i*7.31+y)+.085*sin(a*3.1)
      tones.push(value,value,value)
      if(i<n&&count>0){
        const k=count+i-n-1
        indices.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)
      }
    }
    count+=n+1
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return shape(g,geo,color)
}
function coattails(g,c){
  const long=[1,3,7,9].includes(c.k)
  const low=long?-17.34:c.k===6?-12.7:-8.51
  const drape=(a,y)=>(y<0?1:0)*((long?3.5:2.45)*cos(a)+1.62*sin(a)+.38*sin(a*7))
  const start=long?.14:-.29
  const edge=[low,long?10.94:10.34,long?9.27:7.61,.39]
  cut(g,c.coat,[edge,[-4,9.43,6.69,.2],[2,7.08,4.93,.02],[4.3,6.6,4.51,.01]],start,drape)
  const [y,x,z,h]=edge
  cut(g,c.base,[[y-.48,x+.21,z+.21,h],[y+1.23,x+.04,z+.1,h-.04]],start,drape)
  cut(g,c.band,[[y+.57,x+.19,z+.27,h],[y+.93,x+.13,z+.22,h-.02]],start,drape)
  if(long){
    for(const s of sides)for(let i=0;i<5;i++){
      const a=start+s*(.55+i*.26)
      const crest=group(g,10.82*sin(a),low+2.01+drape(a,-1),9.32*cos(a))
      crest.rotation.y=a
      stone(crest,i%2?rivet:c.edge,0,0,0,.61,1.07,.38)
    }
  }
}
function bag(g,c,x,y,z,s=1){
  const satchel=group(g,x,y,z)
  satchel.scale.setScalar(s)
  satchel.rotation.y=x<0?-1.03:1.04
  box(satchel,oil,0,0,0,5.04,5.44,3.35)
  box(satchel,suede,0,.79,1.31,5.35,3.96,1.29)
  box(satchel,oil,0,0,2.1,1.18,5.55,.37)
  stone(satchel,rivet,0,-.44,2.36,.74,.98,.32)
  pin(satchel,bronze,0,.86,2.46,.19)
}
function mantle(g,c){
  const k=c.k,fur=k===5||k===0||k===2
  const side=k===0||k===6||k===8
  const gap=c.slender?.61:.9
  const opening=side?-.74:k===2?.32:k===9?-.19:.04
  const fold=(a,y)=>sin(a)*1.57+cos(a)*(y<1?5.5:1.22)+.38*cos(5*a)
  const edge=k===1||k===3?-19.42:k===5?-14.41:-8.08
  if(k!==6){
    cut(g,c.base,[[edge,12.41,10.03,1.9],[5,10.64,8.02,1.55],[12.31,10.62,7.27,gap+.33],
      [18.64,10.32,6.09,gap*.87],[20.16,6.18,5.02,.21]],opening,fold)
    cut(g,c.band,[[edge+.66,12.6,10.27,1.9],[edge+1.24,12.57,10.26,1.88]],opening,fold)
  }
  // An overlapping triangular shoulder fold and narrow contrast binding.
  const bias=(a,y)=>y>20?.45*cos(a):2.75*sin(a-.74)-abs(cos(a))*.75
  cut(g,fur?c.base:c.coat,[[14.87,13.63,8.28,.48],[18,13.47,8.14,.36],[20.26,11.37,7.56,.28],
    [21.64,8.42,6.34,.18],[22.38,4.97,4.58,.05]],opening,bias)
  cut(g,k===3?ash:c.edge,[[14.84,13.82,8.51,.48],[15.54,13.77,8.48,.45]],opening,bias)
  if(fur){
    const pelt=k===5?['#514439','#685647','#948473']:k===2?['#384333','#526044','#637451']:['#7c674d','#8a7358','#b49d7a']
    for(let i=0;i<29;i++){
      const a=opening+.31+i*(2*PI-.62)/28
      if(k===0&&sin(a)<-.14)continue
      const drop=13.95+2.18*cos(i*3.67)+bias(a,14)
      strand(g,pelt[i%3],[[5.98*sin(a),22.38,5.81*cos(a),1.58],
        [10.64*sin(a),20.31+bias(a,14)*.27,7.29*cos(a),2.36],
        [13.12*sin(a),16.76+bias(a,14),8.09*cos(a),1.91],
        [14.42*sin(a+.05),drop-.19,8.85*cos(a+.05),.09]],5)
    }
  }
}
function torso(g,c){
  const wide=c.slender?7.46:8.37
  loft(g,c.base,[[-1.81,8.09,4.51],[3,7.18,4.95],[7.12,6.62,4.37],[13.31,wide,5.18],[18.26,wide+.68,4.75],[21,4.01,3.34]],14)
  loft(g,c.shadow,[[18.13,3.49,3.06],[23.47,2.58,2.72],[27.87,2.83,2.55]],10)
  loft(g,c.coat,[[4.41,7.05,4.84],[9.18,7.05,4.87],[14.93,wide+.2,5.66],[18.7,wide+.88,5.09],[21.52,4.21,3.82]],16)
  loft(g,c.band,[[1.88,7.68,5.16],[3.62,7.73,5.25],[6.26,7.27,5.06]],16,a=>-.68*sin(a))
  loft(g,oil,[[1.87,8.32,5.88],[4.69,7.93,5.66]],16)
  for(const s of sides){
    box(g,bronze,1.05,3.42+s*.97,5.75,3.04,.26,.29)
    box(g,rivet,1.05+s*1.36,3.42,5.75,.32,2.17,.29)
    for(let i=0;i<3;i++)pin(g,rivet,s*(3.25+i),3.49,5.27-i*.47,.22)
  }
  const cross=c.k===2||c.k===4||c.k===6?-1:1
  const band=c.k===9||c.k===4?c.band:suede
  for(const [w,color,offset] of [[1.63,oil,0],[1.29,band,.31]]){
    strand(g,color,[[-cross*7,5.11,2.21+offset,w,.61],[-cross*4.68,7.04,4.02+offset,w,.64],
      [-cross*1.25,10,5.19+offset,w,.63],[cross*3,13.43,5.67+offset,w,.71],
      [cross*7.42,17.41,3.76+offset,w,.62]])
  }
  for(let i=-1;i<2;i++)stone(g,bronze,cross*(i*1.03-1.08),10.02+i*.88,6.14,.29,.41,.29)
  bag(g,c,-cross*6.92,.17,3.12)
  if(c.k===6||c.k===7){
    const folio=group(g,cross*6.56,-.39,4.71)
    folio.rotation.z=-cross*.4
    folio.rotation.y=cross*.68
    box(folio,oil,0,0,0,5.52,7.68,1.64)
    box(folio,ash,0,0,.56,5.42,7.29,1.8)
    box(folio,suede,0,0,1.48,5.61,7.63,.32)
    for(const s of sides)box(folio,rivet,0,s*2.9,1.7,5.73,.46,.39)
    stone(folio,bronze,0,0,1.74,1.27,2.08,.38)
  }else if(c.k===0||c.k===2||c.k===5){
    const pack=group(g,0,10.46,-7.42)
    box(pack,oil,0,0,0,11.66,11.43,4.01)
    box(pack,suede,0,2.71,-1.36,11.97,6.69,3.43)
    strand(pack,c.band,[[-8.37,5.68,-2.61,2.18],[-7.85,5.68,-2.61,2.49],[7.85,5.68,-2.61,2.49],[8.37,5.68,-2.61,2.18]],10)
    for(const s of sides){
      box(pack,oil,s*3.9,.68,-3.04,1.32,10.06,1.23)
      strand(pack,suede,[[s*3.11,5.68,-2.61,2.65],[s*4.63,5.68,-2.61,2.65]],10)
      pin(pack,rivet,s*3.9,.55,-3.76,.49)
    }
  }
  mantle(g,c)
  // High folded cowl. The layers turn independently around the throat.
  const wool=c.hood?c.coat:c.band
  loft(g,c.base,[[17,7.61,5.21],[19,8.13,6.72],[22.63,6.24,5.58]],16,a=>-.91*cos(a))
  for(let i=0;i<3;i++){
    const y=18.41+i*1.54
    const width=9.64-i
    loft(g,i===1?tone(wool,.61):wool,[[y-.91,width-1.15,6.76],[y,width,7.63],[y+1.67,width-.72,5.82]],16,
      a=>sin(a)*((i%2?1:-1)*1.56)-cos(a)*1.68)
  }
  const clasp=group(g,cross*5.93,16.35,7.35)
  clasp.rotation.y=.41*cross
  ball(clasp,oil,0,0,0,1.87,1.87,.76)
  hoop(clasp,rivet,0,0,.61,1.49,.31)
  stone(clasp,bronze,0,0,.89,1.09,2.04,.44)
  stone(clasp,c.base,0,0,1.22,.53,1.17,.24)
  if(c.slender){
    for(let j=0;j<2;j++)line(g,rivet,.138,[[-5.7,16.24,7.55],[-2,13-j,7.06],[.7,12-j,6.84],[3.27,13.65-j,7.23],[5.66,16.33,7.59]])
    stone(g,bronze,.7,10.83,6.88,.69,1.19,.47)
  }
}


function sleeve(g,c,s){
  loft(g,c.base,[[-11.46,2.38],[-10,2.96],[-8.37,2.68],[-6.94,3.04],[-3.4,3.35],[.4,3.7],[2.91,2.41]],10)
  loft(g,c.coat,[[-6.3,3.21],[-5.66,3.48],[-4.71,3.35],[-2.23,3.53],[.53,3.41],[1.76,2.77]],10,a=>-.54*cos(a))
  loft(g,c.band,[[-6.65,3.38],[-6.11,3.51]],10,a=>-.53*cos(a))
  if((c.k+s)%3){
    for(let i=0;i<2;i++){
      const y=-4.68+i*2.35
      const plate=[0,2,8].includes(c.k)
      loft(g,plate?iron:suede,[[y,4.03],[y+1.55,3.89],[y+2.55,3.33]],10,a=>-.91*sin(a)*s)
      loft(g,plate?ash:russet,[[y-.27,4.16],[y+.21,4.19]],10,a=>-.91*sin(a)*s)
      for(let j=0;j<3;j++)pin(g,rivet,s*(3.92-.43*abs(j-1)),y+.26,(j-1)*1.69,.29)
    }
  }
}
function forearm(g,c,s){
  loft(g,c.coat,[[-10.46,1.67],[-4.45,2.53],[-1.95,2.98],[0,2.47],[1.83,1.36]],10)
  loft(g,oil,[[-10.31,1.98],[-8.68,1.91],[-3.42,2.79],[-2.54,2.83]],10)
  for(let i=0;i<3;i++){
    const y=-9.92+i*2.68,r=2.06+i*.38
    loft(g,i===1?suede:russet,[[y,r],[y+1.43,r+.22]],10,a=>sin(a)*.41)
    pin(g,rivet,s*r,y+.42,.36,.33)
  }
  if([0,5,8].includes(c.k)){
    const plate=group(g,0,-6.76,2.35)
    plate.rotation.x=.12
    box(plate,iron,0,0,0,2.62,6.51,.49)
    stone(plate,ash,0,0,.24,.68,3.88,.41)
  }
  ball(g,oil,0,-11.63,.43,1.76,2.26,1.81)
  for(let i=0;i<4;i++){
    const z=1.97-i*.92
    strand(g,i%2?oil:tone(oil,1.27),[[.37*s,-11.64,z,.69],[.36*s,-13.99+abs(i-1)*.22,z,.58],[-.65*s,-14.12+abs(i-1)*.22,z,.41]],5)
  }
  strand(g,suede,[[0,-10.65,1.29,.89],[-s*.81,-11.59,2.31,.86],[-s*1.14,-12.52,2.19,.67]])
}
function thigh(g,c){
  loft(g,tone(c.base,1.46),[[-15.72,2.46],[-13.73,2.96],[-12.51,2.82],
    [-9.46,3.4],[-5.46,3.79],[-1.8,4.07],[1.68,3.52]],10)
  loft(g,c.base,[[-12.11,3.14],[-11.26,3.31]],10,a=>.41*sin(a))
}
function shin(g,c){
  loft(g,c.base,[[-14.91,2],[-7.87,2.68],[-3.2,2.89],[-2,2.59],[.5,2.72],[1.51,2.19]],10)
  loft(g,suede,[[-14.91,2.48],[-12.04,2.13],[-7.37,2.79],[-3.09,3.07]],10)
  for(let i=0;i<4;i++){
    const y=-13.63+i*3.1,r=2.47+i*.22
    loft(g,i===3?russet:oil,[[y,r],[y+1.24,r+.17]],10,a=>.52*cos(a)*sin(i*2))
  }
  stone(g,iron,0,-.52,2.37,2.42,2.85,.99)
  pin(g,rivet,0,-.62,3.14,.36)
}
function shoe(g){
  loft(g,ink,[[-3.42,2.66,4.19,0,1.62],[-3.13,2.9,4.52,0,1.67],[-2.42,2.87,4.81,0,1.87]])
  loft(g,oil,[[-2.48,2.86,4.93,0,1.88],[-1.12,2.87,4.79,0,1.94],[.03,2.56,3.52,0,.88],[1.84,2.45,2.57]])
  loft(g,suede,[[.17,2.71,3.56,0,.79],[1.18,2.67,3,0,.31]],10)
  box(g,rivet,.05,.79,3.96,1.68,.64,.51)
}

// Inverse kinematics keeps the heel on the terrain across the supporting
// half of the stride. The ankle lifts over the toes in the swing phase.
function stepLeg(leg,phase,height,walk,sitting,down,i){
  const lift=walk?max(0,sin(phase)):0
  const forward=sitting?20.5+i*4:down?-6+i*9:walk?-6.71*cos(phase):i*2.95-1.6
  const drop=height-(sitting?4.27:3.42)-4*lift
  bendLeg(leg,forward,drop,sitting?.57:lift*.24)
}
function bendLeg(leg,forward,drop,tilt){
  const bend=Math.acos(max(-1,min(1,(forward*forward+drop*drop)/(2*15.32**2)-1)))
  const angle=Math.atan2(-forward,drop)-bend*.5
  leg.hip.rotation.x=angle
  leg.knee.rotation.x=bend
  leg.boot.rotation.x=-angle-bend-tilt
}

// Each mounted actor shares the baked frame, wheels and crank with the other
// riders. The relative movement of the wheel and crank follows the gear ratio.
function rollingMount(root,kind){
  const bike=kind==='bicycle'
  const frame=part(root,'ride-'+kind,bike?cycleFrame:g=>wagonFrame(g,kind))
  const {radius,span}=bike?bicycle:wheelbase
  const draw=bike?cycleWheel:wagonAxle,key=bike?'wheel':'axle'
  const front=part(frame,key,draw,0,radius,span)
  const rear=part(frame,key,draw,0,radius,-span)
  const crank=bike&&part(frame,'crank',cycleCrank,0,bicycle.axleY,bicycle.axleZ)
  frame.name=kind
  front.name='front-wheel'
  rear.name='rear-wheel'
  if(crank)crank.name='crank'
  return {frame,front,rear,crank}
}

function gatherMantle(g,coat,mounted){
  const mesh=coat.children[0].clone()
  const geo=mesh.geometry=mesh.geometry.clone(),p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)
    if(y>=-4)continue
    // Let the fabric spread on the ground at rest, or tuck its hem over
    // the saddle so that the rear rack and wheel remain clear.
    p.setY(i,-4+(y+4)*(mounted?.21:.11)+.19*sin(y*2))
    const z=p.getZ(i)
    p.setZ(i,mounted?z*max(.48,1+(y+4)*.024):z+(y+4)*.53)
  }
  geo.computeVertexNormals()
  g.add(mesh)
}

export function villager3D(id){
  const c=dye(id)
  const key='v'+id%100+'-'
  const root=group(),pelvis=group(root)
  const body=group(pelvis)
  const coat=part(body,key+'coat',g=>torso(g,c))
  let folded,tucked,wheels,sled
  const tails=part(pelvis,key+'tails',g=>coattails(g,c))
  const head=part(body,key+'head',g=>{face(g,c);hair(g,c)},0,29.52,.47)
  const eyeset=part(head,'eyes'+c.k,g=>eyes(g,c),0,0)
  const looks=['','happy','sad','shocked'].map(mood=>part(head,key+'look'+mood,g=>expression(g,c,mood)))
  const legs=[],arms=[]
  const hand=group(body)
  for(const s of sides){
    const hip=part(pelvis,'thigh'+c.base,g=>thigh(g,c),s*3.92)
    const knee=part(hip,'shin'+c.base,g=>shin(g,c),0,-15.32)
    const boot=part(knee,'boot',shoe,0,-15.32)
    boot.name=s<0?'left-boot':'right-boot'
    legs.push({hip,knee,boot})
    const arm=part(body,key+'sleeve'+s,g=>sleeve(g,c,s),s*(c.slender?7.81:8.51),16.82)
    const elbow=part(arm,key+'hand'+s,g=>forearm(g,c,s),0,-11.21)
    arms.push({arm,elbow})
  }
  root.scale.x=c.slender?.94:1.04
  root.scale.y=c.k===5?1.034:c.k===1?.96:1
  root.rotation.order='YXZ'
  function pose({time=0,walking=false,resting=false,collapsed=false,carrying,expression,action='',guard=false,
    ride,distance=0}={}){
    const t=time+id*.317,phase=t*PI*1.81
    const shock=expression==='shocked',sad=expression==='sad',happy=expression==='happy'
    const down=collapsed||expression==='dying'
    const sit=resting&&!down
    const mounted=!!ride&&!down&&!sit
    const bike=mounted&&ride==='bicycle',skid=mounted&&ride==='sled'
    const lift=mounted&&!bike&&!skid?wheelbase.lift:0
    const walk=walking&&!down&&!resting&&!mounted
    const work=!down&&!sit&&!walk&&!mounted&&/^(Gather|Build|Work|Craft|Mak|Bak|Invent)/.test(action)
    const social=!down&&!sit&&!walk&&/^(Talk|Speak|Giv|Teach|Negotiat|Trad)/.test(action)
    const meal=!down&&!sit&&!walk&&/^(Eating|Drinking)/.test(action)
    const breath=sin(t*(sit?1.72:2.55)),swing=walk?cos(phase):0
    const beat=work?.5+.5*sin(t*5.26):0
    const height=bike?39.5:mounted?16.5+lift:down?17.37:sit?5.82:walk?33.59-.71*swing*swing:33.69+.043*breath
    const offset=bike?-5.25:mounted?-4.9:0
    const rotation=distance/(bike?bicycle.radius:wheelbase.radius),pedal=rotation/bicycle.ratio
    if(mounted&&!skid){
      if(wheels?.frame.name!==ride){
        wheels?.frame.removeFromParent()
        wheels=rollingMount(root,ride)
      }
      wheels.front.rotation.x=wheels.rear.rotation.x=rotation
      if(bike)wheels.crank.rotation.x=pedal
    }
    if(skid&&!sled){
      sled=part(root,'sled',sledFrame)
      sled.name='sled'
    }
    if(wheels)wheels.frame.visible=mounted&&!skid
    if(sled)sled.visible=skid
    pelvis.position.set(0,height,offset)
    if(mounted)body.rotation.set((bike?.43:-.08)+breath*.009,0,bike?.017*sin(pedal):0)
    else body.rotation.set(down?.83:sit?.19:walk?.1:work?.12+.35*beat:(c.aged?.084:.031)+.014*breath,swing*.12,down?.097+.024*sin(t*7):swing*.047)
    body.scale.y=1+.008*breath
    if(sit&&!folded)folded=part(body,key+'seated',g=>gatherMantle(g,coat,false))
    if(mounted&&!tucked)tucked=part(body,key+'riding',g=>gatherMantle(g,coat,true))
    coat.visible=!sit&&!mounted
    if(folded)folded.visible=sit
    if(tucked)tucked.visible=mounted
    head.rotation.set(mounted?-body.rotation.x+(sad?.12:-.07):down?.51:sit?.19:work?.04:shock?-.31:sad?.12:walk?-.18:-.155+.023*breath,
      walk?-.087*swing:.156*sin(t*.71),sad?-.107:walk?.028*swing:.018*cos(t*1.44))
    tails.scale.y=sit||mounted?.26:down?.68:1
    tails.rotation.set(walk?.112+.043*swing:0,-swing*.066,.017*breath)
    const close=sit||down||(!shock&&t%4.83>4.67)
    eyeset.scale.y=close?.078:shock?1.19:happy?.87:1
    const face=down||sad?2:shock?3:happy?1:0
    for(let i=0;i<looks.length;i++)looks[i].visible=i===face
    for(let i=0;i<2;i++){
      const s=sides[i]
      const leg=legs[i]
      const {arm,elbow}=arms[i]
      leg.hip.position.x=s*(bike?5.86:3.92)
      if(mounted){
        if(bike){
          // Aim each ankle a boot sole above and just behind its own pedal.
          const reach=bicycle.axleZ+s*bicycle.lever*sin(pedal)-offset-2.27
          const drop=height-bicycle.axleY-s*bicycle.lever*cos(pedal)-4.08
          bendLeg(leg,reach,drop,0)
        }else bendLeg(leg,22.64,height-lift-11.78,0)
        arm.rotation.set(bike?-.826:-.64,0,bike?0:s*.095)
        elbow.rotation.x=bike?-.82:-.45
        continue
      }
      stepLeg(leg,phase+i*PI,height,walk,sit,down,i)
      const hold=carrying&&s>0&&!down,wave=social&&s<0
      arm.rotation.z=s*(down?.28:wave?.38:hold?.16:guard?.41:.145+.02*breath)
      arm.rotation.x=down?-.84:hold?-.42:sit?-.62:work?-.72+.44*beat:wave?-.58:shock?-.55:guard?-.47:walk?-.31*s*swing:.03+.025*breath
      elbow.rotation.x=down?-.19:hold?-1.33:work?-.68:wave?-.99+.27*sin(t*4.8):meal?-2:guard||shock?-1.27:sit?-.76:-.26
    }
    hand.visible=!down
    const holder=mounted?root:body
    if(hand.parent!==holder)holder.add(hand)
    if(mounted)hand.position.set(0,bike?30.34:8.36+lift,bike?-21:-18.75)
    else hand.position.set(c.slender?9.28:10.12,10.96+breath*.076,17.42)
    hand.rotation.x=mounted?0:-body.rotation.x
  }
  pose()
  return {root,hand,pose}
}


// A rangy northern grey wolf. The forelegs flex behind the elbow and the
// rear pair at the stifle, with a second low bend to define the hock.
const frost='#b8b2a1',blue='#464750',ice='#757577',ivory='#dfd5ba',charcoal='#222129'
function wolfBody(g){
  const body=group(g)
  body.rotation.x=PI/2
  loft(body,blue,[[-17,2.1,3],[-15,5,6.6],[-11,6.92,8.04],[-7,6.23,7.23,0,-.55],
    [-1,6.16,7.4],[6,7.3,9.3,0,.8],[10,7.74,9.77,0,.33],[14,6.77,8.82],[17,3.8,5.21]],14)
  strand(g,frost,[[0,-2.61,-12,4.36],[0,-4.18,-4,4.21],[0,-5,4,5.24],
    [0,-5.11,9.4,5.48],[0,-3.44,14.71,4.87],[0,2.11,16.56,4.34]],10)
  // Layer pale guard hairs along the spine and a shaggy angular neck ruff.
  for(let i=0;i<5;i++){
    const z=4+i*2.9
    strand(g,[blue,slate,ice][i%3],[[0,5.22,z,5.01],[0,8.17,z-.51,3.29],
      [0,10.36,z-2.27,1.66],[0,11.02,z-5,.08]],7)
  }
  for(const s of sides){
    for(let i=0;i<9;i++){
      const z=7.21+i%3*3.93,y=6.7-4.1*Math.floor(i/3)
      strand(g,[slate,blue,ice,ice,slate,ice,blue,ice,frost][i],[[s*3.17,y,z,3.81],
        [s*6.19,y-.99,z-1.42,2.43],[s*7.75,y-3.77,z-5.67,.11]],6)
    }
    for(let i=0;i<4;i++){
      const z=-11.11+i*3.63
      strand(g,ice,[[s*2,7,z,1.91],[s*4.62,5.83,z-1.94,1.51],[s*6.91,2.23,z-4.67,.05]])
    }
  }
  for(let i=-1;i<2;i++)strand(g,frost,[[i*3,2,16,2.79],[i*3,-4.04,16,2.49],
    [i*3.16,-12+abs(i)*2,14.29,.1]])
}
function wolfHead(g){
  loft(g,ice,[[-5.46,3.45,4.38],[-3.61,6.46,6.09],[-1.31,7.42,7.72],[1.63,7.08,7.41],
    [4.53,5.54,5.81],[6.26,3.47,3.72],[6.87,1.93,2.41]],12)
  for(const s of sides){
    const ear=group(g,s*4.52,2.97,-1.84)
    ear.rotation.z=-s*.36
    loft(ear,blue,[[-.56,3.86,2.35],[3.29,3.04,2.07],[7.56,1.28,1.01],[10.61,.07,.07]],8)
    loft(ear,ink,[[1.54,2.74,1.06,0,1.46],[4.32,1.76,.91,0,1.28],[9.11,.1,.11,0,.53]],8)
    loft(ear,'#8e6255',[[1.84,1.97,.78,0,1.89],[4.49,1.49,.62,0,1.64],[7.91,.08,.14,0,.71]],8)
    for(let i=0;i<3;i++)
      stone(ear,frost,(i-1)*1.12,2.63,2.35,.93,2.27-i%2,.89).rotation.z=(1-i)*.37
    for(let i=0;i<4;i++){
      const y=2.7-i*1.97
      strand(g,[blue,slate,ice,frost][i],[[s*4.76,y,1.49,2.74],[s*6.41,y-.88,.37,2.02],
        [s*(9.75-.28*i),y-3.53,-3.47,.05]])
    }
    strand(g,frost,[[s*1.62,-2.83,6.87,2.12],[s*4.63,-3.09,4.82,2.39],
      [s*6.72,-3.45,2.47,1.72],[s*8.46,-5.54,-1.6,.19]])
    strand(g,blue,[[s*.34,.06,7.61,.31],[s*2.67,1.41,6.54,1.04],[s*5.21,2.24,4.44,.68],[s*6.5,2.97,1.31,.1]])
    strand(g,frost,[[s*2.5,2.48,6.67,.22],[s*3.79,2.83,5.77,.57],[s*5.16,3.08,4.34,.12]])
    for(let i=0;i<3;i++){
      const z=9.11+i*1.67
      loft(g,ivory,[[-6.74+(i?1.17:0),.04,.04,s*2.58,z],[-4.37,.54,.52,s*2.79,z]],6)
    }
  }
  strand(g,blue,[[0,.54,6.83,.24],[0,4.18,4.51,1.89],[0,6.83,1.74,1.96],[0,8.22,-2.96,.14]])
  const snout=group(g,0,-2.35,4.47)
  snout.rotation.x=PI/2
  loft(snout,frost,[[0,4.36,3.84],[3.44,4.27,3.16,0,.15],[6.52,3.51,2.31,0,.78],[9.17,2.86,2.19,0,1.04]],12)
  loft(snout,blue,[[0,2.72,2.1,0,-2.32],[3.45,2.51,1.57,0,-1.78],[6.51,2.13,1.2,0,-.94],[8.46,1.87,.91,0,-.76]],10)
  loft(snout,charcoal,[[7.67,2.41,1.61],[9.04,2.89,1.64],[10.29,2.17,1.42]],9)
  for(const s of sides){
    pin(g,'#0d0e13',s*1.18,-2.33,14.73,.64,.41,.27)
    for(const [x,y,z] of [[3.5,-4.24,10.22],[3.37,-3.89,11.49],[3.07,-4.49,12.25]])
      pin(g,suede,x*s,y,z,.135)
  }
}
function wolfEyes(g,alert){
  for(const s of sides){
    const eye=group(g,s*3.57,.14,6.47)
    eye.rotation.set(-.04,s*.47,s*.32,'YXZ')
    ball(eye,charcoal,0,0,0,1.97,1.06,.54)
    ball(eye,alert?'#df511b':'#d69539',0,-.03,.31,1.18,.71,.36)
    pin(eye,ink,-s*.16,.02,.65,.27,.68,.13)
    pin(eye,ivory,-s*.41,.21,.76,.14)
  }
}
function wolfJaw(g){
  strand(g,ink,[[0,-.91,0,3.37,2.36],[0,-.51,4.68,2.72,1.41],[0,-.33,7.77,2.36,.98]])
  strand(g,frost,[[0,-1.19,0,3.49,2.36],[0,-1.69,4.84,2.68,1.46],[0,-1.49,7.81,2.47,1.06],[0,-1.19,8.87,1.61,.67]])
  for(const s of sides)stone(g,ivory,s*2.01,-.11,7.86,.42,1.59,.48)
}
function wolfTail(g){
  strand(g,blue,[[0,0,0,2.64],[0,-1.86,-5,3.42],[0,-5.76,-9.6,4.07],[0,-8.6,-14,4.38],
    [0,-10.98,-18.68,3.04],[0,-12.1,-21,1.32]],10)
  strand(g,charcoal,[[0,-9.7,-16.71,3.74],[0,-11.6,-19.94,3.27],[0,-12.12,-22.67,2.24],[0,-10.93,-26,.08]],9)
  for(const s of sides)for(let i=0;i<3;i++)
    strand(g,[ice,slate,blue][i],[[s*2.34,-2-i*2.87,-7-i*3.9,1.73],
      [s*3.14,-4.21-i*2.7,-10-i*3.52,1.27],[s*4.1,-7.42-i*2.21,-14-i*3.72,.1]])
}
function wolfRig(){
  const root=group(),spine=part(root,'wolf',wolfBody)
  const head=part(spine,'wolf-skull',wolfHead,0,5.19,17.21)
  const jaw=part(head,'wolf-jaw',wolfJaw,0,-5.09,4.21)
  const calm=part(head,'wolf-amber',g=>wolfEyes(g,false))
  const glare=part(head,'wolf-alert',g=>wolfEyes(g,true))
  const plume=part(spine,'wolf-tail',wolfTail,0,3,-13.8)
  const legs=[]
  for(const front of sides)for(const s of sides){
    const hip=part(spine,'wolf-leg'+front,g=>{
      strand(g,blue,[[0,2.73,0,3.19],[0,-1.61,0,3.9],[0,-6.41,-front*1.36,3.18],[0,-10.76,-front*2.14,1.67]],9)
      ball(g,ice,0,-2.36,0,3.68,5.69,3.86)
    },s*5.12,-.16,front*9.52)
    const knee=part(hip,'wolf-paw'+front,g=>{
      strand(g,ice,[[0,1,0,1.76],[0,-4.32,front*1.41,1.54],[0,-7.84,front*2.39,1.32],[0,-11.24,front*2.14,1.34]],8)
      ball(g,frost,0,-11.16,front*2.14+1.02,2.36,1.88,3.12)
      for(let j=-1;j<2;j++)pin(g,ivory,j*1.29,-11.72,front*2.05+3.09,.98,1.26,1.62)
    },0,-10.28,-front*2.14)
    legs.push({hip,knee,front,s})
  }
  function pose({time=0,walking=false,alert=false,retreat=false}={}){
    const t=time,phase=t*(alert||retreat?12:8.6)
    const sway=walking?cos(phase):0
    spine.position.y=23.55+(walking?.19-.61*sway*sway:.18*sin(t*3))
    head.rotation.set(alert?.29:.164+.047*sin(t*3.77),walking?-.06*sway:.21*sin(t*1.37),.057*cos(t*2.1))
    jaw.rotation.x=alert?.28+.056*sin(t*6):.085+.034*sin(t*3)
    plume.rotation.set(retreat?-.22:alert?.44:.054*sin(t*2.14),.17*sin(t*2.48),.08*sway)
    glare.visible=alert
    calm.visible=!alert
    calm.scale.y=t%5.77>5.61?.07:1
    for(const {hip,knee,front,s} of legs){
      const lift=walking?max(0,sin(phase)*front*s):0
      hip.rotation.x=.24*front*s*sway+front*lift*.31
      knee.rotation.x=-front*lift*.72
      knee.position.y=-10.28+1.04*lift
    }
  }
  pose()
  return {root,pose}
}

const obsidian='#18171e',carapace='#352834',ember='#963824'
function spiderBody(g){
  loft(g,obsidian,[[-6.72,4.23,9.82,0,-6],[-4.6,9.34,13.71,0,-6],
    [.24,11.38,15.46,0,-6.8],[5.49,11.62,14.18,0,-7.72],[9.81,10.06,12.41,0,-8.04],
    [13.24,6.12,8.29,0,-8.67],[14.67,1.63,3.54,0,-9.41]],14)
  for(const s of sides){
    for(let i=0;i<5;i++){
      const z=1.36-i*4.68,w=1-.12*abs(i-2)
      strand(g,i%2?carapace:'#452e35',[[0,14.31*w,z,.74],[s*6.79*w,12.63*w,z-1.6,2.93],
        [s*10.67*w,7.37*w,z-2.37,2.69],[s*12.23*w,4.43*w,z-3.39,.14]],7)
      strand(g,ember,[[s*1.41,14.34*w,z+1,.13],[s*5.49*w,14.73*w,z-.64,.85],
        [s*8.15*w,12.26*w,z-1.77,.16]])
      stone(g,obsidian,s*10.12*w,9.72*w,z-1.69,1.13,3.52,1.31).rotation.z=-s*.94
    }
    strand(g,carapace,[[s*3,-1.7,-16,2.51],[s*4.42,-.33,-21,1.92],[s*5.1,2.13,-26,.07]])
  }
  ball(g,obsidian,0,-.8,3.32,9.53,7.22,8.33,12)
}
function spiderHead(g){
  loft(g,carapace,[[-7.63,3.36,3.73],[-5.84,7.46,6.38],[-1.42,9.74,7.52],
    [2.85,9.02,6.73],[5.25,7.33,5.47],[6.79,4.72,4.11],[7.12,1.58,2.16]],12)
  for(const s of sides){
    for(let i=0;i<3;i++){
      const x=3.12+i*2.35
      strand(g,obsidian,[[s*x,1.36,3.91,2.36],[s*x,5-i,1.91,2.05],
        [s*(x+3.46),8.43-i*1.78,-.31,.04]])
    }
    strand(g,obsidian,[[s*3.48,-3.61,4.72,3.11],[s*4.63,-5.22,7.83,2.72],
      [s*5.64,-7.86,8.12,1.72],[s*3,-11.27,8.94,.04]],9)
    strand(g,ash,[[s*5.14,-7.56,8,1.69],[s*5.14,-9.4,8.86,1.21],[s*2.17,-12.1,10.24,.07]])
    strand(g,obsidian,[[s*5.94,-4.06,2.09,2.36],[s*9.36,-5.64,5.91,1.47],
      [s*8.57,-7.34,11.47,.66],[s*6.01,-9.07,13.44,.05]])
  }
}
function spiderEyes(g,alert){
  for(const s of sides)for(const [x,y,z,r] of [[2.24,-1.36,7.31,1.37],[5.28,-.38,6.22,.91],[1.55,1.48,6.88,.8],[4.09,2.44,6.13,.61]]){
    ball(g,obsidian,s*x,y,z,r*1.35,r*1.27,r)
    ball(g,alert?'#f04c1f':'#9e3024',s*x,y,z+.48*r,r,r*.93,r*.9)
    pin(g,'#ffa974',s*x-.21*r,y+.36*r,z+1.29*r,.23*r)
  }
}
function spiderRig(){
  const root=group(),body=part(root,'spider',spiderBody)
  const head=part(body,'spider-head',spiderHead,0,-.67,10.27)
  const calm=part(head,'spider-jewels',g=>spiderEyes(g,false))
  const glare=part(head,'spider-alert',g=>spiderEyes(g,true))
  const legs=[]
  for(const s of sides)for(let i=0;i<4;i++){
    const rise=8.61+abs(i-1.5)*3.81
    const hip=part(body,'spider-limb'+i,g=>{
      strand(g,obsidian,[[0,0,0,2.19],[5,rise*.55,0,1.42],[11,rise,0,1.97],
        [14,rise-.68,0,1.63],[16.27,rise-3,0,1.45],[19,4,0,1.58],[21,-8,0,.98],[22,-14.14,0,.08]],8)
      strand(g,carapace,[[1,1,0,1.81],[6,rise*.61,.2,1.73],[10,rise,.18,1.82],[14,rise-1,0,1.34]])
      stone(g,obsidian,12.42,rise+.82,0,1.82,4.66,1.96).rotation.z=-.66
      strand(g,iron,[[15.63,rise-1.21,.2,.17],[18.54,rise-3.98,0,.41],[20.65,3,.18,.11]])
      strand(g,ember,[[14.8,rise-1.26,0,1.97],[15.81,rise-2.72,0,1.84]],8)
      for(let j=0;j<4;j++)stone(g,obsidian,19.5+j*.69,3.8-j*2.85,0,.56,2.11,.63).rotation.z=-.68
    },s*7.03,0,(i-1.45)*4.69)
    hip.rotation.order='YXZ'
    legs.push({hip,s,i})
  }
  function pose({time=0,walking=false,alert=false,retreat=false}={}){
    const phase=time*(retreat||alert?14:10)
    body.position.y=14.21+(walking?.53*cos(phase*2):.28*sin(time*2.08))
    head.rotation.set(alert?-.26:-.07+.03*sin(time*3.86),.13*sin(time*2.22),walking?.045*cos(phase):.028*sin(time*.78))
    glare.visible=alert
    calm.visible=!alert
    for(const {hip,s,i} of legs){
      const beat=phase+s*PI/2+i*PI
      const lift=walking?max(0,sin(beat)):0
      hip.rotation.y=(s<0?PI:0)-s*((i-1.5)*.49+(walking?.15*cos(beat):0))
      hip.rotation.z=lift*.18
    }
  }
  pose()
  return {root,pose}
}
export const beast3D=type=>type==='spider'?spiderRig():wolfRig()
