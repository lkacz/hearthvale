import {Batch,random,palette,pick,tau,clamp} from './brush-terrain3d.js'
import {solids} from './map.js'

const {sin,cos}=Math
const bark=palette('423631 5a4336 75543b 302e2a a68461')
const stone=palette('65615d 736e63 757a79 585659 525052')
const grit=palette('856d52 887767 b19f87 9a8066 736450 816f5d')
const canvas=palette('743b2d 925637 a37849 b49b7b 3f2a24')
const birch=palette('d7cfb9 8f8a78 bab6a4 494b46')
const leaves=[
  '476043 5f8343 a7b65a c8bf70','833e2b b9652a da9538 f4c463',
  '274b4f 487477 73979b d8e7ed','5c6e45 808447 a99b46 c1b05a',
  '285f4c 498257 7eaa5e b9c17b','173e38 2d5349 466b4d 698449',
  '593429 90482b b1613b c99250','193a35 285841 446b46 718648',
  '344d44 426349 567945 809648','956132 b58440 d29e4a ecc762'
].map(palette)
const flowers=[
  'd8b15d d9d0b9 a7693f b7869f 8d88ab','b47849 c8a662 d3b872',
  '8ca9c1 bfc9e1 adc3db','a0482d d98339 d6ba76',
  '78b3a5 c18a9a 8f769b','c19b9c 997f9e d8bb8d'
].map(palette)
const grass=[
  '33482f 667e40 a5b664','5f502b 8b6837 c4a558',
  '526d78 6d9398 d3d9d3','805935 a38452 cfaf6b',
  '264934 43814d 81a159','2a412e 55653a 789953'
].map(palette)
const [white,straw,rushes,heather,peat]=palette('ddd9ca c0aa70 91a859 c2b7ad 929048')

function link(b,a,c,n){
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    b.quad(a+i,c+i,c+j,a+j)
  }
}
function cap(b,start,n,center){
  for(let i=0;i<n;i++)b.tri(center,start+(i+1)%n,start+i)
}
// Taper a bough along an arbitrary segment with a subtly fluted grain.
function stem(b,x,y,z,u,v,w,r,s,c,n=7,bend=0){
  const dx=u-x,dy=v-y,dz=w-z
  const len=Math.hypot(dx,dy,dz)||1
  const horiz=Math.hypot(dx,dz)
  const i=horiz?dz/horiz:1,k=horiz?-dx/horiz:0
  const start=b.vertices
  for(let j=0;j<n;j++){
    const a=tau*j/n,p=cos(a),q=sin(a)
    const X=i*p-k*dy*q/len,Y=-horiz*q/len,Z=k*p+i*dy*q/len
    const l=1-.18*(j%2)
    b.point(x+r*X,y+r*Y,z+r*Z,c,.71*l,0,X,Y,Z)
    b.point(u+s*X,v+s*Y,w+s*Z,c,1.08*l,bend,X,Y,Z)
  }
  for(let j=0;j<n;j++){
    const a=start+2*j,d=start+2*((j+1)%n)
    b.quad(a,a+1,d+1,d)
  }
  for(let j=2;j<n;j++)b.tri(start+1,start+2*j+1,start+2*j-1)
}
// A scalloped mass with colour falling away towards the shaded underside.
function tuft(b,rnd,x,y,z,r,h,c,lod,light=1,wind=0){
  const n=[9,7,5][lod],m=[4,2,1][lod]
  const top=b.point(x,y+h,z,c,light*1.25,wind),start=top+1
  for(let row=0;row<m;row++){
    const t=(row+1)/(m+1),f=cos(t*Math.PI),a=sin(t*Math.PI)
    for(let i=0;i<n;i++){
      const phi=i*tau/n+row*.36
      const d=(.88+rnd(.22))*a,p=d*cos(phi),q=d*sin(phi)
      const value=light*(.28+(.91-.74*t)+rnd(.21))
      b.point(x+p*r,y+(f+rnd(.19)-.095)*h,z+q*r,c,value,wind,p*.68,f*.77+.5,q*.68)
    }
    if(row)link(b,start+row*n,start+(row-1)*n,n)
  }
  cap(b,start,n,top)
  cap(b,start+n*(m-1),n,b.point(x,y-h,z,c,light*.4,wind,0,-1,0))
}
function boulder(b,rnd,x,y,z,r,h,c,n=6,moss=false){
  const start=b.vertices
  const a=rnd(tau)
  for(let j=0;j<n;j++){
    const angle=a+j*tau/n
    const u=cos(angle),v=sin(angle),s=(.84+rnd(.24))*r
    b.point(x+u*s,y-h*.13,z+v*s,c,.57,0,u,.25,v)
    const t=s*(.55+rnd(.31))
    b.point(x+u*t,y+h*(.68+rnd(.3)),z+v*t,c,.91+rnd(.31),0,u*.68,.69,v*.68)
  }
  const center=b.point(x,y+h,z,c,1.27)
  for(let j=0;j<n;j++){
    const a=start+2*j,d=start+2*((j+1)%n)
    b.quad(a,a+1,d+1,d)
    b.tri(a+1,center,d+1)
  }
  if(moss)tuft(b,rnd,x-.2*r,y+h*.91,z+.11*r,r*.59,h*.19,leaves[0][1],1)
}
function blade(b,x,y,z,phi,length,reach,width,c,bend=1,light=1){
  const u=cos(phi),v=sin(phi),dx=u*reach,dz=v*reach
  const a=b.point(x,y,z,c,.52*light,0,u*.3,1,v*.3)
  const midX=x+dx*.42,midY=y+length*.64,midZ=z+dz*.42
  b.point(midX+v*width,midY,midZ-u*width,c,.82*light,bend*.54,v*.54,1,-u*.54)
  b.point(x+dx,y+length,z+dz,c,1.35*light,bend,u*.57,1,v*.57)
  b.point(midX-v*width,midY,midZ+u*width,c,light,bend*.54,-v*.54,1,u*.54)
  b.quad(a,a+1,a+2,a+3)
}
// A canopy spray has a joint down the spine, with smaller offshoots on
// either side. Mid-distance trees keep the silhouette but shed the fold.
function frond(b,slot,x,y,z,phi,w,reach,h,c,arch,lod,gain=1,bend=2){
  const u=cos(phi),v=sin(phi),rows=lod===2?1:2,cols=lod?1:2
  for(let i=0;i<=rows;i++){
    const t=i/rows,r=4*t*(1-t),mid=y+t*h+arch*r
    for(let j=0;j<=cols;j++){
      const side=j/cols*2-1
      const px=x+u*reach*t-v*w*side,pz=z+v*reach*t+u*w*side
      const py=mid-(Math.abs(side)-.35)*w*(cols===1?0:.45)
      const l=b.point(px,py,pz,c,gain*(.57+t*.78),t*bend,
        .49*u-.47*side*v,.83,.49*v+.47*side*u)
      b.card(slot,j/cols,t)
      if(i && j)b.quad(l-cols-2,l-1,l,l-cols-1)
    }
  }
}

function birchStem(b,rnd,lean,h,lod,dead){
  const steps=lod===2?2:6
  let x=0,y=-5,z=0
  for(let i=1;i<=steps;i++){
    const t=i/steps,u=t*lean+sin(t*6)*4,v=h*t,w=sin(t*5)*4
    const base=7-5*t
    const wood=dead?bark[1]:birch[2]
    stem(b,x,y,z,u,v,w,base+2,base,wood,lod?5:7)
    if(!dead && !lod){
      for(let j=0;j<4;j++){
        const a=rnd(tau),f=rnd(),R=base+2-2*f
        const dx=x+(u-x)*f,dz=z+(w-z)*f,Y=y+(v-y)*f
        const L=b.point(dx+R*cos(a),Y,dz+R*sin(a),birch[3])
        b.point(dx+R*cos(a+.51),Y+2,dz+R*sin(a+.51),birch[3])
        b.point(dx+R*cos(a+1.23),Y+1,dz+R*sin(a+1.23),birch[3])
        b.tri(L,L+1,L+2)
      }
    }
    x=u
    y=v
    z=w
  }
  if(!lod)for(let k=0;k<6;k++){
    const a=k*tau/6
    stem(b,23*cos(a),-2,23*sin(a),0,11,0,2,6,bark[1],5)
  }
}
function silverBirch(b,rnd,c,lod,variant,willow,dead=false){
  const lean=(variant-1.6)*11,H=dead?127:148+variant*6
  const spread=willow?1.3:1
  birchStem(b,rnd,lean,H,lod,dead||willow)
  const count=lod===2?5:11
  for(let k=0;k<count;k++){
    const f=k/count,a=k*2.39+variant
    const rise=dead?14+rnd(29):24+rnd(19)
    const t=.26+.68*f,y=t*H,r=(51-40*f)*spread
    const x=t*lean+sin(t*6)*4,z=sin(t*5)*4
    const u=x+r*cos(a),v=z+r*sin(a)
    const bendY=y+rise*.25,midX=x+.65*(u-x),midZ=z+.65*(v-z)
    const wood=dead||willow?bark[1]:birch[1]
    if(lod!==2||dead){
      stem(b,x,y,z,midX,bendY,midZ,3.8-2.6*f,2.3-1.4*f,wood,lod?4:5)
      stem(b,midX,bendY,midZ,u,y+rise,v,2.3-1.4*f,.63,wood,4)
      if(!lod || dead){
        const tx=midX+r*.43*cos(a+1.12),tz=midZ+r*.43*sin(a+1.12)
        stem(b,midX,bendY,midZ,tx,bendY+9,tz,1.66,.35,wood,4)
        if(dead)stem(b,tx,bendY+9,tz,tx+5,bendY+20,tz+8,.81,.24,wood,4)
      }
    }
    if(dead)continue
    for(let j=0;j<(lod===2?4:lod?6:11);j++){
      const angle=a+j*2.4
      const height=willow && j%2?-44-rnd(36):42-rnd(48)
      const side=j%3===0?1:.73
      const hue=c[1+Math.floor(f*1.65+j%2*.82)]
      frond(b.fronds,1,u-9*cos(a),y+rise-8,v-9*sin(a),angle,
        (lod===2?47:35)*side,39*side,height,hue,12,lod,1.17,4)
    }
  }
}
function spruce(b,rnd,c,lod,snow,variant){
  const h=227+variant*15,lean=(variant-1.5)*7
  stem(b,0,-10,0,lean,h,0,9,.62,bark[0],lod?5:9)
  if(lod!==2)for(let k=0;k<(lod?6:14);k++){
    const a=k*2.37,t=.11+.28*k/14,dx=t*lean,dy=t*h
    const r=19+rnd(25)
    stem(b,dx,dy,0,dx+r*cos(a),dy-8,r*sin(a),2.6,.6,bark[1],4)
    if(!lod)stem(b,dx+r*.56*cos(a),dy-4,r*.56*sin(a),dx+r*.89*cos(a+.21),dy+5,r*.89*sin(a+.21),1,.23,bark[2],4)
  }
  const rings=lod===2?5:lod?8:11
  for(let i=0;i<rings;i++){
    const f=i/rings
    const count=lod===2?7:lod?10:12
    const span=(1-f)*63+7
    const base=h*(.26+.73*f)
    for(let k=0;k<count;k++){
      const a=i*.89+k*tau/count+rnd(.22)
      const length=span*(.71+rnd(.48))
      const x=base/h*lean,z=0,y=base+rnd(17)-9
      const size=length*(lod===2?.91:lod?.63:.51)
      const tint=c[Math.min(3,Math.floor(1.02+f*1.38+rnd(.8)))]
      const frosted=snow && rnd()>.37
      const dy=-.42*length+f*f*15-rnd(12)
      frond(b.fronds,0,x,y,z,a,size,length,dy,frosted?c[3]:tint,-7,lod,1.03+f*.42)
      if(lod<2 && i>0 && k%(lod?3:2)===0)
        frond(b.fronds,0,x+cos(a)*length*.41,y-.14*length,z+sin(a)*length*.41,a-.19,size*.83,
          length*.44,dy-24,tint,-3,1,.97)
    }
  }
  for(let j=0;j<6;j++)frond(b.fronds,0,lean,h-31,0,j*2.4,12,4,43-j*3,snow?c[3]:c[2],1,lod,1.3)
}
function palm(b,rnd,c,lod){
  const count=lod===2?2:8
  for(let j=0;j<count;j++){
    const a=j/count,d=(j+1)/count
    stem(b,21*sin(a*2.29),a*113-3,0,21*sin(d*2.29),d*113,0,12-5*a,10-5*d,bark[2],lod?5:8)
  }
  const parts=lod===2?3:lod?6:14
  for(let k=0;k<(lod===2?8:13);k++){
    const a=k*2.4,u=cos(a),v=sin(a),R=k<9?88:52,h=k<9?34:49
    const offset=rnd(23)
    for(let j=0;j<=parts;j++){
      const f=j/parts
      const x=16+u*R*f,y=112+h*4*f*(1-f)-offset*f,z=v*R*f
      const d=sin(f*Math.PI)*18*(j%2?.75:1)
      const c0=c[1+k%2]
      const i=b.point(x-v*d,y-d*.39,z+u*d,c0,.84,f*2.2,-v,.94,u)
      b.point(x,y+3,z,c[3],.97,f*2.2)
      b.point(x+v*d,y-d*.39,z-u*d,c0,1.1,f*2.2,v,.94,-u)
      if(j){b.quad(i-3,i-2,i+1,i);b.quad(i-2,i-1,i+2,i+1)}
    }
  }
  if(!lod)for(let i=0;i<3;i++)tuft(b,rnd,16+i*7,98,4-i*5,6,9,bark[2],1)
}
function rockGarden(b,rnd,index,lod,large){
  const count=large?6:3
  for(let i=0;i<count;i++){
    const x=(i/count-.47)*(large?71:30),z=sin(i*4.7)*(large?18:8)
    const r=(large?19:10)+rnd(large?12:9),h=i===1?r*1.6:r*.96
    const color=index===3?pick(rnd,grit):pick(rnd,stone)
    boulder(b,rnd,x,0,z,r,h,color,lod===2?4:7,!lod && i%3===0 && index!==2 && index!==3)
    if(index===2 && lod!==2)tuft(b,rnd,x,h*.93,z,r*.72,h*.24,leaves[2][3],1)
  }
}
// Seven irregular faces, a fractured cap and shallow incisions of an old
// solar wheel. Keep the carvings dark, separate from the active village altar.
function graveStone(b,rnd,x,z,h,r,lean,lod,snow,carved){
  const n=7,first=b.vertices
  const side=[.77,.91,1,.95,.79,1,1]
  function ring(t,scale,chip){
    for(let i=0;i<n;i++){
      const angle=Math.PI/2+(i+.5)*tau/n
      const u=cos(angle),v=sin(angle)
      const j=chip?sin(i*2.17)*.067+cos(i*.9)*.052:0
      const c=snow&&chip?leaves[2][3]:stone[i%2?3:4]
      b.point(x+lean*t+u*r*scale*side[i],t*h+j*h-3,z+v*r*.64*scale,
        c,.75+t*.82,0,u,.18+t*.39,v)
    }
  }
  ring(0,1.14,false)
  ring(.42,.93,false)
  ring(.89,.84,true)
  ring(1,.54,true)
  for(let i=0;i<3;i++)link(b,first+n*i,first+n*(i+1),n)
  cap(b,first+3*n,n,b.point(x+lean,h+4,z,snow?white:stone[2]))
  if(!carved || lod===2)return
  const cx=x+lean*.67,cy=h*.67-3
  const edge=stone[4],ink=birch[3]
  const surface=v=>z+.56+r*(.52-.0017*v)
  function etch(u,v,m,k,w=.81){
    const dx=u-m,dy=v-k,d=Math.hypot(dx,dy)
    const p=dy*w/d,q=-dx*w/d
    const a=b.point(cx+u-p,cy+v-q,surface(v),ink,.84,0,0,0,1)
    b.point(cx+u+p,cy+v+q,surface(v),ink,.84,0,0,0,1)
    b.point(cx+m+p,cy+k+q,surface(k),ink,.84,0,0,0,1)
    b.point(cx+m-p,cy+k-q,surface(k),ink,.84,0,0,0,1)
    b.quad(a,a+1,a+2,a+3)
  }
  for(let i=0;i<8;i++){
    const a=i*tau/8,d=(i+1)*tau/8
    etch(cos(a)*10,sin(a)*10,cos(d)*10,sin(d)*10)
    etch(cos(a)*2.5,sin(a)*2.5,cos(a)*10,sin(a)*10,.57)
  }
  etch(0,-10,0,-33)
  for(const s of [-1,1]){
    etch(0,-26,s*6,-20)
    etch(0,-33,s*5,-28)
  }
  if(!lod)for(let k=0;k<8;k++){
    const t=.1+k*.072
    const dx=x+lean*t+cos(k*3.4)*r*.65
    boulder(b,rnd,dx,h*t,z+sin(k*4.3)*r*.44,3+rnd(2),3,edge,4)
  }
}
function monument(b,rnd,index,lod){
  const snow=index===2
  graveStone(b,rnd,-7,-13,102,24,-3,lod,snow,true)
  graveStone(b,rnd,25,-2,49,16,10,lod,snow,false)
  graveStone(b,rnd,-28,6,36,13,-8,lod,snow,false)
  rockGarden(b,rnd,index,lod,false)
  if(lod===2)return
  for(let i=0;i<18;i++){
    const a=i*2.4,r=18+rnd(23)
    boulder(b,rnd,cos(a)*r,-2,sin(a)*r,6+rnd(6),6+rnd(9),pick(rnd,stone),5)
  }
  const cap= snow?leaves[2][3]:leaves[5][1]
  if(!lod)for(let k=0;k<9;k++){
    const x=-29+cos(k*2.4)*7,z=sin(k*.91)*14
    tuft(b,rnd,x,8+k*2,z,7,5,cap,1,.72)
  }
}
function tent(b,rnd,lod){
  const roof=canvas[rnd()>.5?0:1]
  for(const s of [-1,1]){
    const a=b.point(0,51,-34,roof,1.12,0,s,.72,0)
    b.point(37*s,-3,-34,roof,.6,0,s,.72,0)
    b.point(37*s,-3,34,roof,.6,0,s,.72,0)
    b.point(0,51,34,roof,1.14,0,s,.72,0)
    b.quad(a,a+1,a+2,a+3)
    b.tri(a,a+1,b.point(0,-2,-34,roof,.6,0,0,0,-1))
    const f=b.point(0,51,34,canvas[2],1.14,0,0,0,1)
    b.point(s*37,0,34,canvas[2],.54,0,0,0,1)
    b.point(s*19,3,36,canvas[3],.75,0,0,0,1)
    b.tri(f,f+1,f+2)
    b.tri(f,f+2,b.point(0,-3,34,canvas[4],.41,0,0,0,1))
    if(lod===2)continue
    for(const z of [-32,32]){
      stem(b,37*s,-3,z,0,53,z,2,2,canvas[3],5)
      stem(b,26*s,15,z,52*s,0,z,1,1,canvas[3],4)
      stem(b,52*s,-2,z,53*s,5,z,1.7,1.5,bark[1],5)
    }
  }
  stem(b,0,52,-40,0,52,40,2,2,bark[0],6)
}

const library=new Map()
function specimen(kind,index,variant,lod){
  const key=kind+'-'+index+'-'+variant+'-'+lod
  let shape=library.get(key)
  if(shape)return shape
  shape=new Batch()
  shape.fronds=new Batch()
  const rnd=random(10202+variant*1319+index*605)
  switch(kind){
    case 'rock':case 'ridge':rockGarden(shape,rnd,index,lod,kind==='ridge');break
    case 'ruin':monument(shape,rnd,index,lod);break
    case 'tent':tent(shape,rnd,lod);break
    case 'snag':silverBirch(shape,rnd,leaves[5],lod,variant,false,true);break
    case 'tree':{
      const c=leaves[index]
      if(index===2 || index===5 || index===7 || index===8 || index===0 && variant===1)
        spruce(shape,rnd,c,lod,index===2,variant)
      else if(index===3)palm(shape,rnd,c,lod)
      else silverBirch(shape,rnd,c,lod,variant,index===4)
      break
    }
  }
  library.set(key,shape)
  return shape
}

export function plantFeature(s,f){
  if(f.kind==='pool')return
  const {lod,tile,tall,inVillage}=s
  const {x,y:z,variant:v,kind}=f
  const rnd=random((x*1061+z*131+tile.seed)>>>0)
  const scale=f.scale??(kind==='tree'?.75+rnd(.44):1)
  const hue=inVillage && kind==='tree'?[7,5,0,8][v]:tile.index
  const yaw=kind==='tent'?0:kind==='ruin'?rnd(1.48)-.74:rnd(tau)
  const shape=specimen(kind,hue,v,lod)
  const top=kind==='tree'?([2,5,7,8].includes(hue)?247+v*15:201):0
  const gain=.99+rnd(.2),y=s.height(x,z)
  tall.plant(shape,x,y,z,scale,yaw,gain,top)
  if(shape.fronds.vertices)s.crown.plant(shape.fronds,x,y,z,scale,yaw,gain,top)
}
// Blend small colonies into the painted colour variation of the ground.
function vigour(x,z){
  return .49+.22*sin(.021*x-.016*z)+.21*cos(z*.056+x*.009)+.14*sin(z*.012-x*.071)
}
function bloom(batch,x,y,z,height,r,color,greens,light,full){
  const u=x+r*.53
  // A folded blade for the stem and the bloom's golden centre.
  const a=batch.point(x-.49,y-.6,z,greens[0],.72)
  batch.point(x+.49,y-.6,z,greens[0],.72)
  batch.point(u+.28,y+height,z,greens[1],1,1.3)
  batch.point(u-.28,y+height,z,greens[2],1,1.3)
  batch.quad(a,a+1,a+2,a+3)
  const center=batch.point(u,y+height+r*.25,z,canvas[2],1.3,1.3)
  const n=full?10:6
  for(let i=0;i<n;i++){
    const angle=i*tau/n,t=i%2?r*.49:r
    const px=cos(angle),pz=sin(angle)
    const py=y+height+(i%2?.11:.32)*r-pz*.28*r
    batch.point(u+t*px,py,z+t*pz,color,light*(i%2?1.12:1.55),1.4,px*.4,1,pz*.4+.34)
  }
  cap(batch,center+1,n,center)
  if(full)blade(batch,x,y,z,1.84,height*.57,r*1.72,r*.51,greens[1],1)
}
function clump(batch,rnd,x,y,z,r,greens,count=8){
  for(let j=0;j<count;j++){
    const angle=j*2.39
    blade(batch,x,y,z,angle,r*(.38+rnd(.82)),(.21+rnd(.86))*r,r*.14,
      greens[1+j%2],1.2,.82+rnd(.29))
  }
}
function shrubs(state){
  const {features,tile,tall,rnd,height,lod}=state
  for(const f of features){
    if(f.kind==='pool'||f.kind==='tent')continue
    for(let i=0;i<(lod?2:5);i++){
      const phi=rnd(tau),dist=14+rnd(26)
      const x=f.x+cos(phi)*dist,z=f.y+sin(phi)*dist
      const d=state.shore(x,z)
      if(d<5)continue
      const r=9+rnd(14)
      const c=tile.index===2?leaves[2]:tile.index===1?leaves[1]:leaves[7]
      const y=height(x,z)
      if(!i)boulder(tall,rnd,x,y-1,z,r*.95,r*.79,pick(rnd,stone),6,!lod)
      for(let j=0;j<4;j++)frond(state.grass,1,x,y-2,z,phi+j*2.39,r*1.14,r*.94,r*1.33,c[1+j%2],9,1,1.42)
      if(!lod)clump(tall,rnd,x+r*.7,y,z+r*.61,r*.71,grass[tile.index],6)
    }
  }
}

function shallows(s,x,z,d){
  const {height,rnd,tall,lod,small}=s
  if(d<0){
    // Occasional banks of pads inside the waterline, out of the way of the bridges.
    if(!lod && s.tile.index!==2 && d<-9 && d>-37 && rnd()<.09 && vigour(x,z)>.43){
      for(let j=0;j<4;j++){
        const a=x+rnd(21)-10,b=z+rnd(21)-10
        if(s.shore(a,b)>-14)continue
        const base=small.point(a,-1.7,b,grass[4][0])
        const r=3+rnd(5)
        for(let k=0;k<=8;k++){
          small.point(a+cos(k*.71)*r,-1.55,b+sin(k*.71)*r,grass[4][1],1.1)
          if(k)small.tri(base,base+k,base+k+1)
        }
        if(!j)bloom(small,a,-3,b,3,4,white,grass[4],1,true)
      }
    }
    return
  }
  const y=height(x,z)
  if(rnd()<.42){
    const r=2+rnd(10)
    boulder(tall,rnd,x,y-1,z,r,r*.54,pick(rnd,stone),5)
  }else if(s.tile.index!==2 && vigour(x,z)>.32){
    const h=16+rnd(15)
    for(let i=0;i<2;i++)frond(s.grass,3,x,y-1,z,i*2.16,11,5,h,rushes,0,2,1.5)
    if(!lod && rnd()<.27){
      stem(small,x,y-3,z,x+2,y+h,z,.8,.7,grass[4][1],4)
      stem(small,x+2,y+h,z,x+3,y+h+9,z,1.7,1.7,bark[1],4,1)
    }
  }
}

function gravel(s,x,y,z,amount){
  const {rnd,small}=s
  const spread=6+rnd(9),r=rnd(5)+2
  for(let j=0;j<amount;j++){
    const u=j?x+rnd(spread)-spread*.5:x,v=j?z+rnd(spread)-spread*.5:z
    const radius=j?r*.36:r
    boulder(small,rnd,u,y-.22,v,radius,radius*.32,pick(rnd,grit),j?4:6)
  }
}

function square({small,rnd}){
  // Rounded stepping stones in two interrupted rings around the well.
  for(let i=0;i<38;i++){
    const a=1.38+i*.168
    const r=(i%2?78:64)+rnd(4)
    if(i>22 && i<31 || i%6===0)continue
    const x=757+cos(a)*r,z=453+sin(a)*r
    boulder(small,rnd,x,-.5,z,8+rnd(3),2.6,grit[i%4],7)
  }
  // Old cobbles mark the walk up to the cottage.
  for(let i=0;i<7;i++)for(let j=0;j<5;j++){
    if(i>3 && rnd()>.54)continue
    boulder(small,rnd,753+j*13-i*1.66,0,254+i*12,6+rnd(3),1.9,grit[(i+j)%5],6)
  }
}

export function dressMeadow(s){
  const {tile,lod,originX:x0,originZ:z0,rnd,height,road,small}=s
  const index=tile.index,greens=grass[index]
  shrubs(s)
  if(s.inVillage && x0===512 && z0===0)square(s)
  const snowy=index===2,arid=index===3
  const steps=lod?680:2230
  for(let k=0;k<steps;k++){
    const x=x0+rnd(512),z=z0+rnd(512)
    const d=s.shore(x,z)
    if(d<17){
      if(x>=0 && x<235 && Math.min(Math.abs(z-230),Math.abs(z-716))<24)continue
      if(k%2===1)shallows(s,x,z,d)
      continue
    }
    if(s.inVillage && solids.slice(0,4).some(([x1,z1,x2,z2])=>x1<x && x<x2 && z1<z && z<z2))continue
    const y=height(x,z),track=road(x,z)
    if(track>.42){
      if(rnd()<(lod?.09:.11))gravel(s,x,y,z,lod?1:2)
      continue
    }
    const edge=track>.17
    const vigor=vigour(x,z)+(edge?.14:0)
    if(rnd()>(arid?.24:snowy?.12:.38)+vigor*.57)continue
    const fort=clamp(vigor)*.74+.49
    const h=(snowy?5:3+rnd(7))*fort
    const sun=.73+rnd(.39)
    const n=lod?1:3
    if(!snowy && vigor>.18 && rnd()<.93){
      const heath=!arid && vigor>.72 && sin(x*.039-z*.053)+sin(.057*z)>.74
      const light=heath?heather:arid?straw:vigour(x+52,z)>.44?rushes:peat
      const length=(heath?31:14+rnd(12))*fort
      const angle=rnd(tau)
      for(let j=0;j<2;j++)
        frond(s.grass,heath?2:3,x,y-2,z,angle+j*1.45,
          (lod?24:21)*(heath?.78:1),length*(.27+rnd(.34)),length,light,2,2,sun*1.31,2.4)
    }
    for(let j=0;j<n;j++){
      const a=rnd(tau),dx=cos(a),dz=sin(a)
      const rad=3+rnd(5),u=x+dx*rad,v=z+dz*rad
      const size=h*(.52+rnd(.72)),w=1.2+rnd(.9)
      const base=small.point(u+dz*w,y-.9,v-dx*w,greens[0],sun*.81)
      small.point(u-dz*w,y-.9,v+dx*w,greens[1],sun*.84)
      small.point(u+dx*size*.53,y+size,v+dz*size*.53,greens[1+j%2],sun*1.22,size*.21,dx*.5,1,dz*.5)
      small.tri(base,base+1,base+2)
    }
    if(vigor<.54)continue
    if(!lod && !snowy && rnd()<.13)clump(small,rnd,x,y-.92,z,h*1.47,greens,6)
    if(rnd()<(snowy?.027:.041) && !arid){
      const c=pick(rnd,flowers[index])
      const count=lod?2:3+rnd(5)
      for(let k=0;k<count;k++){
        const a=k*2.4,r=k*2.75
        const u=x+cos(a)*r,v=z+sin(a)*r
        bloom(small,u,y,v,12+rnd(9),1.2+rnd(1.7),c,greens,1,!lod)
      }
    }
  }
}
