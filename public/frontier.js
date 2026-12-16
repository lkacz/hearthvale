import {avatarStyle} from './appearance.js'
import {createLandscape} from './illustrated-frontier.js'
import {kinds} from './wildlife.js'

// All geometry is derived from world seed and integer chunk address. The
// simulation copies resource stocks out of this read-only terrain description.
// Scrolling the camera cannot advance a world or discover resources for an agent.
const SIZE=512, HALF=SIZE/2
const inTown=(x,y)=>x>=0 && x<3 && y>=0 && y<2
const sq=n=>n*n
const dist2=(x,y,p)=>sq(x-p.x)+sq(y-p.y)
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
const mix=(a,b,t)=>a+(b-a)*t
const smooth=t=>t*t*(3-2*t)
const colors=s=>s.split(' ').map(c=>'#'+c)
const biomes=[
  {name:'Bloomfields',specialties:['fiber','wheat'],ground:'71ae42 a9cc45 caea59',leaves:'0f4339 11664b 298345 4aa43c 8ac93d c1e847 e8ff75',
    path:'b67b45 f5c365 ffe99f',goods:'fiber fiber wheat wheat berries apple water wood',tree:'oak'},
  {name:'Amberwood',specialties:['amber','fiber'],ground:'9b903c d3b646 e9d969',leaves:'642738 873129 b94d21 e87022 fc9b2b ffd247 fff388',
    path:'a56238 e7a25b ffdb8d',goods:'fiber wood wood mushroom mushroom apple berries wheat',tree:'oak'},
  {name:'Frostpine',specialties:['crystal','ore'],ground:'759cb6 a9ced9 e8f8ef',leaves:'213652 2a536d 338091 5299a5 8ac8d0 cef3f5 f6fff9',
    path:'7791aa cabdb8 ffeccf',goods:'crystal crystal stone wood wood water fish mushroom',tree:'pine'},
  {name:'Sunstone Hills',specialties:['ore','crystal'],ground:'ba7c45 e0ac55 f6d976',leaves:'394a37 5b7834 7d9d3e b4b93b dcd042 ffe87a fff3ac',
    path:'a25934 d78844 fec577',goods:'crystal crystal crystal stone stone apple wheat water',tree:'palm'},
  {name:'Willowfen',specialties:['pearl','fiber'],ground:'409678 69bd75 a6d954',leaves:'0b3b40 0a574d 17795a 339a52 6bc041 aada4f e3fc93',
    path:'967849 e1b567 fce296',goods:'fiber fiber fiber fish fish water water mushroom',tree:'oak'},
  {name:'Mosswood',specialties:['amber','fiber'],ground:'41815c 74b550 a4d55b',leaves:'0c313e 134b46 106951 21814c 51aa48 86cd45 cfef64',
    path:'967347 dcad60 fce18c',goods:'wood wood wood berries mushroom fiber apple crystal',tree:'pine'}
]
for(const biome of biomes) {
  biome.path=colors(biome.path)
  biome.leaves=colors(biome.leaves)
  biome.ground=colors(biome.ground).map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)))
  biome.goods=biome.goods.split(' ')
}

function hash(seed,x,y) {
  let n=(seed^Math.imul(x,0x77ed7aab))+Math.imul(y,0x1b873593)
  n=Math.imul(n^(n>>>16),0x7feb352d)
  n=Math.imul(n^(n>>>15),0x846ca68b)
  return (n^(n>>>16))>>>0
}
function randomStream(seed) {
  let n=seed
  return (bound=1)=>{ n=(Math.imul(n,1664525)+1013904223)>>>0;return n*bound/4294967296 }
}
const pick=(rnd,list)=>list[Math.floor(rnd(list.length))]

// Jittered Voronoi regions extend across several terrain chunks. Four
// different climes immediately surround Hearthvale, shuffled for each seed.
function terrainIndex(seed,x,y) {
  if(inTown(x,y))return 0
  const first=(x<0 && x>=-2 && y>=0 && y<=1)?0:
    (y<0 && y>=-2 && x>=0 && x<=2)?1:
    (x>=3 && x<=4 && y>=0 && y<=1)?2:
    (y>=2 && y<=3 && x>=0 && x<=2)?3:-1
  if(first>=0)return 1+((first+hash(seed,811,31))%4)
  const u=Math.floor(x/3),v=Math.floor(y/3)
  let best=Infinity,index=0
  for(let i=u-1;i<=u+1;i++)for(let j=v-1;j<=v+1;j++){
    const h=hash(seed+409,i,j)
    const d=sq(x-i*3-(h&255)/128)+sq(y-j*3-((h>>>8)&255)/128)
    if(d<best){best=d;index=(h>>>16)%biomes.length}
  }
  return index
}
export function regionAt(seed,x,y) {
  const i=Math.floor(x/SIZE),j=Math.floor(y/SIZE)
  return inTown(i,j)?'Hearthvale':biomes[terrainIndex(seed,i,j)].name
}

// Junction coordinates and inward trail directions shared by the painted
// village and the procedural trailheads.
const entrances=[
  {x:0,y:230,dx:1,dy:0,length:45,bend:0},
  {x:0,y:716,dx:1,dy:0,length:37,bend:0},
  {x:1536,y:535,dx:-1,dy:0,length:105,bend:14},
  {x:617,y:0,dx:0,dy:1,length:179,bend:-11},
  {x:993,y:1024,dx:0,dy:-1,length:86,bend:15}
]
// Share the actual painted centre lines with local perception. Sample in
// world pixels, accounting for the half-scale village illustration.
const bendAt=(i,dy,length,bend)=>bend*sq(Math.max(0,i)/length)+Math.sin(i*.11)+
  (dy===1?83*smooth(clamp((i-99)/80,0,1)):0)
export const villageTrails=entrances.flatMap(({x,y,dx,dy,length,bend})=>{
  const points=[]
  for(let i=0;i<length;i+=24){
    const s=bendAt(i,dy,length,bend)
    points.push({x:Math.round(x+2*(dx*i+dy*s)),y:Math.round(y+2*(dy*i+dx*s))})
  }
  return points
})

// Each side has a unique shared address. The two sides of a boundary agree
// on the presence and position of their trail without consulting each other.
function crossing(seed,i,j,vertical) {
  if(inTown(i,j) || inTown(i-(vertical?1:0),j-(vertical?0:1))){
    const gate=entrances.find(g=>!!g.dx===vertical && Math.floor(g.x/SIZE)===i && Math.floor(g.y/SIZE)===j)
    if(!gate)return null
    return vertical?gate.y:gate.x
  }
  const h=hash(seed+(vertical?743:71),i,j)
  return h%7<2?null:(vertical?j:i)*SIZE+86+((h>>>5)%341)
}
function trails(seed,i,j,center) {
  const x=i*SIZE,y=j*SIZE,points=[]
  const sides=[
    [x,crossing(seed,i,j,true),1,0],[x+SIZE,crossing(seed,i+1,j,true),-1,0],
    [crossing(seed,i,j,false),y,0,1],[crossing(seed,i,j+1,false),y+SIZE,0,-1]
  ]
  for(const [sx,sy,dx,dy] of sides){
    if(sx==null||sy==null) continue
    const steps=Math.ceil(Math.hypot(center.x-sx,center.y-sy)/6)
    for(let k=0;k<=steps;k++){
      const t=k/steps
      points.push({x:mix(sx,center.x,dx?t:smooth(t)),y:mix(sy,center.y,dy?t:smooth(t))})
    }
  }
  return points
}

// Each side of the village borders two or three tiles of a single biome.
// Alternate its specialties along that edge so both are available even on
// unlucky seeds. Farther away, tile hashes produce irregular deposits.
function regionalize({seed,cx,cy,key,index,resources}){
  const edge=(cx===-1 || cx===3) && cy>=0 && cy<2 ||
    (cy===-1 || cy===2) && cx>=0 && cx<3
  const choice=edge?(cx+cy+(hash(seed,811,31)>>>2))&1:key&1
  const type=biomes[index].specialties[choice]
  if(resources.some(p=>p.type===type))return
  // Keep the shoreline and guaranteed food patch intact. Reusing an
  // existing slot preserves coordinates and consumes no random draws.
  resources[2+(key>>>8)%(resources.length-2)].type=type
}

const cache=new Map()
let recent,recentModern
export function chunk(seed,cx,cy,modern=true) {
  if(recent && recent.cx===cx && recent.cy===cy && recent.seed===seed && recentModern===modern)return recent
  recentModern=modern
  const key=hash(seed,cx,cy)
  // Original hashes are unsigned. Keep legacy tiles in a separate range.
  const slot=modern?key:-1-key
  const old=cache.get(slot)
  if(old && old.cx===cx && old.cy===cy && old.seed===seed)return recent=old
  if(cache.size>=256)cache.delete(cache.keys().next().value)
  const terrain=buildChunk(seed,cx,cy,key)
  if(modern && terrain.resources.length)regionalize(terrain)
  cache.set(slot,terrain)
  return recent=terrain
}
function buildChunk(seed,cx,cy,key) {
  const x=cx*SIZE,y=cy*SIZE,rnd=randomStream(key)
  const center={x:x+173+Math.floor(rnd(166)),y:y+173+Math.floor(rnd(166))}
  const features=[],resources=[],camps=[],lairs=[]
  const index=terrainIndex(seed,cx,cy),biome=biomes[index]
  const result={cx,cy,seed,key,index,center,resources,camps,lairs,features,roads:[],
    region:inTown(cx,cy)?'Hearthvale':biome.name}
  if(inTown(cx,cy))return result
  const roads=result.roads=trails(seed,cx,cy,center)
  const nearTown=p=>p.x>=-84 && p.x<1620 && p.y>=-96 && p.y<1120
  const clear=(p,r)=>dist2(p.x,p.y,center)>sq(r+18) &&
    features.every(f=>dist2(p.x,p.y,f)>sq(r+f.r+38)) &&
    roads.every(q=>dist2(p.x,p.y,q)>sq(r+23))
  const point=margin=>({x:x+margin+Math.floor(rnd(SIZE-margin*2)),y:y+margin+Math.floor(rnd(SIZE-margin*2))})
  const scatter=(kind,r,tries)=>{
    for(let n=0;n<tries;n++){
      const p=point(r+27)
      if(nearTown(p)||!clear(p,r))continue
      if(kind==='tent' && nearTown({x:p.x,y:p.y+45}))continue
      const f={...p,kind,r,variant:Math.floor(rnd(5))}
      features.push(f)
      return f
    }
  }
  if(rnd()<.42){
    const f=scatter('tent',37,24)
    if(f)camps.push({x:f.x,y:f.y+45})
  }
  const water=rnd()<(index===4?.85:index===3?.15:.47)
  const pool=water && scatter('pool',68,16)
  if(rnd()<.63)scatter(rnd()<.28?'ruin':'ridge',46,16)
  const forest=index===5 || index===1 || index===2
  const density=forest?12:index===3?5:8
  for(let n=0;n<density;n++)scatter(rnd()<.82?'tree':'rock',21,10)
  const count=3+Math.floor(rnd(4))
  const occupied=camps.slice()
  function freeSpot() {
    for(let i=0;i<100;i++){
      const p=point(34)
      if(nearTown(p))continue
      if(features.some(f=>dist2(p.x,p.y,f)<sq(f.r+25)))continue
      if(occupied.some(o=>dist2(p.x,p.y,o)<sq(i<60?88:51)))continue
      occupied.push(p)
      return p
    }
    return center
  }
  for(let i=0;i<count;i++){
    let type=pick(rnd,biome.goods)
    if(i===0 && pool)type=rnd()<.5?'water':'fish'
    if(i===1)type=pick(rnd,['apple','berries','mushroom','wheat'])
    if(!pool && type==='fish')type='water'
    const shore=pool && {x:pool.x,y:pool.y+pool.r+7}
    let position
    if(i===0 && pool && !features.some(f=>dist2(shore.x,shore.y,f)<sq(f.r+14))) {
      position=shore
      occupied.push(shore)
    }else position=freeSpot()
    resources.push({...position,type,max:2+Math.floor(rnd(4))})
  }
  const threats=(rnd()<.82?1:0)+(rnd()<.21?1:0)
  for(let i=0;i<threats;i++)lairs.push({...freeSpot(),type:rnd()<(index===2?.8:index===4?.25:.5)?'wolf':'spider'})
  return result
}
export function wildernessWalkable(seed,x,y) {
  if(!Number.isFinite(x)||!Number.isFinite(y))return false
  const features=chunk(seed,Math.floor(x/SIZE),Math.floor(y/SIZE)).features
  for(let i=0;i<features.length;i++){
    const f=features[i]
    if(dist2(x,y,f)<f.r*f.r)return false
  }
  return true
}

// Starting locations have their own stream. Switching the layout must keep
// the same villagers, their belongings and the simulation's next random draw.
export function scatteredStarts(seed,count){
  const rnd=randomStream(hash(seed,37,913))
  const draw=list=>list.splice(Math.floor(rnd(list.length)),1)[0]
  const starts=[]
  // Use one point per surrounding tile before placing neighbours together.
  // Each 64 px grid has a 128 px inset. Even the closest possible lair on
  // the other side (34 px past the edge) is outside the initial notice range.
  for(let ring=1;starts.length<count;ring++){
    const tiles=[]
    for(let i=-ring;i<=2+ring;i++)for(let j=-ring;j<=1+ring;j++){
      if(i>-ring && i<2+ring && j>-ring && j<1+ring)continue
      const {features,lairs,resources,camps}=chunk(seed,i,j)
      const sites=[]
      for(let x=i*SIZE+128;x<=(i+1)*SIZE-128;x+=64){
        for(let y=j*SIZE+128;y<=(j+1)*SIZE-128;y+=64){
          if(features.some(f=>dist2(x,y,f)<sq(f.r+24)) ||
             lairs.some(b=>dist2(x,y,b)<=sq(kinds[b.type].notice)) ||
             resources.some(r=>dist2(x,y,r)<sq(32)) ||
             camps.some(c=>dist2(x,y,c)<sq(48)))continue
          sites.push({x,y})
        }
      }
      if(sites.length)tiles.push(sites)
    }
    while(tiles.length && starts.length<count){
      const round=tiles.slice()
      while(round.length && starts.length<count){
        const sites=draw(round)
        starts.push(draw(sites))
        if(!sites.length)tiles.splice(tiles.indexOf(sites),1)
      }
    }
  }
  return starts
}

// Cached pixel tiles use one texel per two world pixels. Every mark is drawn
// in this small pixel grid. Only visible tiles are painted.
const tiles=new Map(), stamps=new Map()
function canvas(width,height=width) {
  const c=document.createElement('canvas')
  c.width=width;c.height=height
  c.getContext('2d').imageSmoothingEnabled=false
  return c
}
function box(ctx,x,y,w,h,color) {
  ctx.fillStyle=color
  ctx.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h))
}
function oval(ctx,x,y,rx,ry,c) {
  const y0=Math.floor(y-ry),y1=Math.ceil(y+ry)
  ctx.fillStyle=c
  for(let n=y0;n<y1;n++){
    const r=rx*Math.sqrt(Math.max(0,1-sq((n+.5-y)/ry)))
    if(r>.1)ctx.fillRect(Math.round(x-r),n,Math.round(r*2),1)
  }
}
function line(ctx,x1,y1,x2,y2,c,w=1) {
  const count=Math.ceil(Math.max(Math.abs(x2-x1),Math.abs(y2-y1)))||1
  for(let i=0;i<=count;i++)box(ctx,mix(x1,x2,i/count),mix(y1,y2,i/count),w,w,c)
}
const gradients=biomes.map(b=>Array.from({length:64},(_,i)=>
  b.ground[0].map((_,k)=>Math.round(i<32?mix(b.ground[0][k],b.ground[1][k],i/32):
    mix(b.ground[1][k],b.ground[2][k],(i-32)/31)))))

// Sample deterministic noise across tile boundaries. Blending the neighboring
// palettes along this noisy contour keeps transitions from revealing the grid.
function noiseField(t,F,seed,width=HALF) {
  const cells=width/F
  const grid=new Float32Array((cells+1)*(cells+1))
  for(let y=0;y<=cells;y++)for(let x=0;x<=cells;x++){
    grid[y*(cells+1)+x]=(hash(t.seed+seed,t.cx*cells+x,t.cy*cells+y)>>>8)/16777216
  }
  const field=new Float32Array(width*width)
  for(let y=0;y<width;y++){
    const gy=Math.floor(y/F)
    const v=smooth((y%F)/F)
    for(let gx=0;gx<cells;gx++){
      const i=gy*(cells+1)+gx
      const a=mix(grid[i],grid[i+cells+1],v)
      const b=mix(grid[i+1],grid[i+cells+2],v)
      for(let x=0;x<F;x++)field[y*width+gx*F+x]=mix(a,b,x/F)
    }
  }
  return field
}

function roadMask(t) {
  const mask=new Uint8Array(HALF*HALF)
  for(const p of t.roads){
    const x=Math.floor(p.x/2)-t.cx*HALF,y=Math.floor(p.y/2)-t.cy*HALF
    for(let j=Math.max(0,y-11);j<=Math.min(HALF-1,y+11);j++){
      for(let i=Math.max(0,x-11);i<=Math.min(HALF-1,x+11);i++){
        const k=j*HALF+i
        mask[k]=Math.max(mask[k],121-sq(x-i)-sq(y-j))
      }
    }
  }
  return mask
}

function paintGround(ctx,t,rnd) {
  const {seed,cx,cy,index}=t
  const path=roadMask(t)
  const light=noiseField(t,32,458)
  const detail=noiseField(t,8,701)
  const neighbors=[]
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)neighbors.push(gradients[terrainIndex(seed,cx+i,cy+j)])
  const image=ctx.createImageData(HALF,HALF),pixels=image.data
  const palette=gradients[index]
  for(let y=0,n=0;y<HALF;y++){
    const v=y<128?y:255-y
    const ny=y<128?-3:3
    for(let x=0;x<HALF;x++,n++) {
      const a=light[n]-.5,d=detail[n]-.5,g=rnd()-.5
      const tone=clamp(35+33*a+19*d+13*g|0,0,63)
      const u=x<128?x:255-x,nx=x<128?-1:1
      const h=palette[tone]
      const q=4*n
      const edge=44+35*a+30*d+11*g
      if(u<edge || v<edge){
        const fx=.5*smooth(Math.max(0,1-u/edge))
        const fy=.5*smooth(Math.max(0,1-v/edge))
        const hx=neighbors[4+nx][tone],hy=neighbors[4+ny][tone],hxy=neighbors[4+nx+ny][tone]
        for(let i=0;i<3;i++)pixels[q+i]=mix(mix(h[i],hx[i],fx),mix(hy[i],hxy[i],fx),fy)
      }else{
        pixels[q]=h[0];pixels[q+1]=h[1];pixels[q+2]=h[2]
      }
      if(path[n]){
        const road=path[n]+d*40+g*60
        if(road>48){
          const shade=(road<66?-19:0)+d*20+g*19
          pixels[q]=(index===2?223:250)+shade
          pixels[q+1]=(index===2?210:199)+shade
          pixels[q+2]=(index===2?192:111)+shade
        }
      }
      pixels[q+3]=255
    }
  }
  ctx.putImageData(image,0,0)
  const b=biomes[index]
  for(let k=0;k<790;k++){
    const x=Math.floor(rnd(HALF)),y=Math.floor(rnd(HALF))
    if(path[y*HALF+x]>50){
      box(ctx,x,y,rnd(2)+1,1,pick(rnd,b.path))
    }else{
      box(ctx,x,y,1+rnd(2),1,rnd()<.55?'#345e422b':'#ffffa13b')
    }
  }
  for(let k=0;k<220;k++){
    const x=Math.floor(rnd(HALF)),y=Math.floor(rnd(HALF))
    if(path[y*HALF+x]>45)continue
    const c=index===2?'#608cae77':index===3?'#ac623878':'#286e4066'
    for(let m=0;m<3;m++){
      const px=x+m*1.6,py=y-rnd(2)
      box(ctx,px,py,1,1+rnd(2),c)
      box(ctx,px,py-1,1,1,'#fffa8a99')
    }
  }
  for(let k=0;k<(index===2||index===3?8:27);k++){
    const x=6+Math.floor(rnd(244)),y=5+Math.floor(rnd(246))
    if(path[y*HALF+x])continue
    const blossom=pick(rnd,['#fffef1','#ff7b99','#ffc43d','#ead2ff','#ffffff'])
    for(let n=0;n<5;n++){
      const px=x+rnd(11)-5,py=y+rnd(5)-2
      box(ctx,px,py,1,3,'#388342')
      box(ctx,px-1,py,3,1,blossom)
      box(ctx,px,py-1,1,3,blossom)
      box(ctx,px,py,1,1,'#f28c20')
    }
  }
}

// Warm directional lighting on layered, jagged leaf clusters.
function crown(ctx,rnd,x,y,r,p,level) {
  const tone=n=>p[clamp(n+level,0,6)]
  oval(ctx,x,y,r,r*.79,tone(0))
  oval(ctx,x-1,y-1,r-1,r*.69,tone(1))
  for(let n=0;n<13;n++){
    const a=n*Math.PI/6.5
    const px=x+Math.sin(a)*(.79+rnd(.22))*r,py=y+Math.cos(a)*r*.69
    const size=r*(.22+rnd(.18))
    oval(ctx,px,py,size,size*.8,tone(0))
    oval(ctx,px-.5,py-.8,size*.85,size*.7,tone(py>y?1:2))
  }
  oval(ctx,x-1,y-2,r*.76,r*.56,tone(2))
  for(let n=0;n<r*3;n++){
    const a=rnd(6.283),d=Math.sqrt(rnd())*r
    const xx=Math.sin(a)*d,yy=Math.cos(a)*d*.72
    const light=Math.floor(2.4-(xx*.5+yy*1.6)/r+rnd(1.6)-.6)
    const px=x+xx,py=y+yy
    box(ctx,px,py,2,2,tone(light))
    box(ctx,px-1,py+1,1,2,tone(light))
    box(ctx,px+1,py-1,2,1,tone(light+1))
    if(light>2)box(ctx,px,py-1,1,1,tone(light+2))
  }
}
const bark=colors('452c29 784026 ab612c e09942 f1c56d')
function tree(ctx,rnd,b,variant) {
  const p=b.leaves
  oval(ctx,8,-2,25,8,'#152c4155')
  oval(ctx,1,-1,12,4,'#16283266')
  for(const dir of [-1,1]){
    line(ctx,-3,-28,dir*11,-3,bark[0],4)
    line(ctx,0,-13,dir*12,-1,bark[0],2)
    line(ctx,-2,-18,dir*8,-2,bark[2],2)
  }
  box(ctx,-5,-31,10,29,bark[0])
  box(ctx,-4,-27,8,25,bark[1])
  for(let i=0;i<5;i++){
    line(ctx,-4+rnd(2),-25+rnd(17),-4+rnd(5),-5+rnd(3),pick(rnd,bark.slice(1,4)),1)
  }
  box(ctx,-4,-13,1,10,bark[3])
  if(b.tree==='pine') {
    for(let n=0;n<5;n++){
      const y=-12-n*9
      const span=24-3.8*n
      for(let j=0;j<span*2;j++){
        const dx=j-span
        const end=y-Math.abs(dx)*.22+Math.cos(j*2.7)*1.4+rnd(3)
        const len=(span-Math.abs(dx))*.9+4
        const level=dx<0?2:1
        box(ctx,dx,end-len,1,len,p[0])
        box(ctx,dx,end-len,1,len-2,p[level])
        box(ctx,dx,end-len,1,len*.65,p[level+1])
        const lit=dx<0||b.name==='Frostpine'
        box(ctx,dx,end-len-1,1,len*.34+rnd(4),p[lit?5:3])
        box(ctx,dx,end-len-1,1,1+rnd(3),p[lit?6:4])
      }
    }
  }else if(b.tree==='palm'){
    for(let j=0;j<12;j++){
      const a=j*6.283/12
      for(let k=0;k<29;k++){
        const x=Math.sin(a)*k,y=-29+Math.cos(a)*k*.63-Math.sin(k/9)*12
        const depth=1+Math.sin(k/9)*5
        box(ctx,x-2,y,4,depth+1,p[0])
        box(ctx,x-2,y,4,depth-1,p[2+j%3])
        box(ctx,x-1,y,2,1,p[5])
      }
    }
    for(let i=0;i<4;i++)oval(ctx,rnd(6)-3,-28+rnd(5),2,2,bark[1])
  }else{
    const scale=.9+rnd(.17)
    for(const [x,y,size,level] of [[5,-19,14,0],[-13,-23,10,0],[16,-26,11,0],[-21,-32,8,1],
      [5,-33,15,0],[-9,-34,12,1],[19,-37,8,1],[10,-43,10,1],[-12,-46,10,2],[0,-51,9,2]]){
      crown(ctx,rnd,x*scale+rnd(4)-2,y*scale,size*scale,p,level+(variant===2?1:0))
    }
  }
}

const slate=colors('263049 47526b 657692 8b9cb1 c0cccd f6f2d6')
const sandstone=colors('632e33 834033 ad5535 d08049 f6a753 ffd779')
const water=colors('5d5839 99804a e0c56f fffeaf 97f8dd 49d5cb 25adc1 1788b0 156da1')

function boulder(ctx,rnd,x,y,r,p) {
  oval(ctx,x+r*.23,y,r*1.1,r*.48,'#182f434c')
  const a=rnd(.3)
  for(let i=-r;i<r;i++){
    const h=Math.min(r,(r-Math.abs(i))*(i<0?2.1:1.55))+r*.2
    const peak=y-Math.floor(h-i*a*.6)+Math.floor(rnd(2))
    const base=y+Math.floor(h*.12)
    const tone=i<0?(i<-r*.6?4:3):(i>r*.6?1:2)
    box(ctx,x+i,peak,1,base-peak+2,p[0])
    if(i===-r||i===r-1)continue
    box(ctx,x+i,peak+1,1,base-peak-1,p[tone])
    box(ctx,x+i,peak+1,1,h*.28,p[i<0?5:4])
    if(rnd()<.42)box(ctx,x+i,peak+h*.5,1,rnd(3),p[tone-1])
  }
}
function pool(ctx,rnd,b) {
  // Nested flood lines give the bank a scalloped edge and a shallow shelf.
  const lobes=[[0,0,37,29]]
  for(let i=0;i<8;i++){
    const a=6.28*i/8
    lobes.push([Math.cos(a)*25,Math.sin(a)*19,10+rnd(9),10+rnd(5)])
  }
  for(let n=0;n<9;n++){
    const s=[1,.98,.94,.87,.84,.77,.68,.58,.47][n]
    for(const [x,y,w,h] of lobes)oval(ctx,x*s,y*s,w*s,h*s,water[n])
  }
  for(let i=0;i<115;i++){
    const a=rnd(6.283),r=Math.sqrt(rnd())
    const x=Math.cos(a)*r*26,y=Math.sin(a)*r*21
    box(ctx,x,y,rnd(4)+1,1,pick(rnd,['#98ffe181','#2182a87a','#edfff6b8']))
  }
  for(let i=0;i<17;i++){
    const a=rnd(6.283)
    const x=Math.cos(a)*34,y=Math.sin(a)*28
    if(i<5)boulder(ctx,rnd,x,y,2+Math.floor(rnd(5)),slate)
    else if(i<12){
      for(let j=0;j<5;j++){
        const h=4+rnd(6)
        line(ctx,x+j,y,x+j*1.4-1,y-h,b.leaves[1])
        box(ctx,x+j*1.4-1,y-h,1,3,j%2?'#8f4e2f':b.leaves[5])
      }
    }else{
      oval(ctx,x*.74,y*.68+1,4,2,b.leaves[0])
      oval(ctx,x*.74,y*.68,4,2,b.leaves[4])
      if(i%2)oval(ctx,x*.74,y*.68-2,2,2,'#ffd7ed')
    }
  }
}

function tent(ctx,rnd,variant) {
  const cloth=variant%2?colors('462d38 913630 ca4527 e46930 ffaf43 ffde85'):
    colors('3d2932 895237 b78048 e3a65b f5cb73 fff5c4')
  oval(ctx,4,0,32,14,'#48312855')
  for(let i=0;i<18;i++){
    const h=32-i*2
    line(ctx,11+i,-34+i*2,-10+i,-29+i*2,cloth[i===0||i>15?1:2],2)
    if(i<16)line(ctx,11+i,-33+i*2,-10+i,-28+i*2,cloth[i%5===0?2:3],2)
    box(ctx,-10-i,-29+i*2,1,h+3,cloth[0])
    box(ctx,-10+i,-29+i*2,1,h+3,cloth[0])
    if(i>0)for(const d of [-1,1]){
      box(ctx,-10+i*d,-29+i*2,1,h+1,cloth[d<0?5:4])
      if(i<10)box(ctx,-10+i*d,-20+2*i,1,23-2*i,cloth[i===9?1:0])
    }
  }
  line(ctx,-11,-30,11,-35,cloth[5],2)
  for(const d of [-1,1]){
    line(ctx,-10-3*d,-34,-10+18*d,5,bark[0],2)
    line(ctx,-10-3*d,-34,-10+18*d,5,bark[3])
  }
  line(ctx,29,-1,36,6,bark[0])
  box(ctx,35,3,2,6,bark[1])
  for(let n=0;n<4;n++){
    const x=17+rnd(7),y=8+rnd(4)
    box(ctx,x,y,10,3,bark[0])
    box(ctx,x,y,9,1,bark[2])
    box(ctx,x,y,2,2,bark[4])
  }
  box(ctx,11,-46,2,13,bark[0])
  for(let j=0;j<11;j++)box(ctx,13+j,-45,1,8-j*.7,j%4?'#de442d':'#ffaf3d')
}

function ruin(ctx,rnd,b,p) {
  oval(ctx,5,0,29,14,'#182f434c')
  function block(x,y,w) {
    box(ctx,x,y,w,8,p[0])
    box(ctx,x+1,y+1,w-2,6,p[2])
    box(ctx,x+1,y+1,w-3,5,p[3])
    box(ctx,x+1,y+1,w-2,2,p[4])
    box(ctx,x+2,y,3,1,p[5])
    if(rnd()<.52)box(ctx,x+2+rnd(w-6),y+3,2,2,p[2])
  }
  for(const d of [-1,1]){
    const x=d*15
    block(x-9,-6,18)
    for(let i=0;i<4;i++)block(x-6,-13-i*7,12)
    block(x-9,-40,18)
  }
  for(let i=0;i<3;i++)block(-24+16*i,-47,16)
  for(let i=0;i<5;i++){
    const x=-19+rnd(38)
    line(ctx,x,-44,x+1,-31+rnd(8),b.leaves[0])
    crown(ctx,rnd,x,-47,4+rnd(3),b.leaves,1)
  }
  block(-3,4,16)
  block(9,10,16)
  crown(ctx,rnd,-18,0,10,b.leaves,0)
}

const shadeOak={tree:'oak',leaves:biomes[5].leaves}
function stamp(kind,index,variant) {
  const key=kind+'-'+index+'-'+variant
  if(stamps.has(key))return stamps.get(key)
  const c=canvas(100,112),ctx=c.getContext('2d')
  const rnd=randomStream(hash(index,variant,kind.charCodeAt(1)))
  const b=biomes[index]||shadeOak
  const p=index===3?sandstone:slate
  ctx.translate(50,72)
  switch(kind) {
    case 'pool':pool(ctx,rnd,b);break
    case 'tent':tent(ctx,rnd,variant);break
    case 'ruin':ruin(ctx,rnd,b,p);break
    case 'ridge':
      for(let i=0;i<10;i++){
        const x=-23+rnd(44),y=-10+i*2
        boulder(ctx,rnd,x,y,Math.floor(6+rnd(9)+(i<4?8:0)),p)
      }
      crown(ctx,rnd,-13,7,9,b.leaves,1)
      break
    case 'rock':
      boulder(ctx,rnd,0,0,11+variant,p)
      boulder(ctx,rnd,11,3,6,p)
      boulder(ctx,rnd,-9,4,5,p)
      break
    case 'tree':
      if(variant>2 && index!==3){
        const side=variant===3?-1:1
        const sapling=stamp('tree',index,1)
        ctx.drawImage(sapling,side*24-34,-59,68,76)
        if(index===1||index===2||index===5)ctx.drawImage(sapling,-side*20-30,-61,60,67)
      }
      tree(ctx,rnd,b,variant)
      if(variant%2===0)crown(ctx,rnd,-10,-3,8,b.leaves,0)
      break
    case 'bush':
      oval(ctx,4,0,14,4,'#102a4155')
      for(let i=0;i<3;i++)crown(ctx,rnd,i*8-8,rnd(5)-7,5+rnd(4),b.leaves,1)
      break
  }
  stamps.set(key,c)
  return c
}

function tile(seed,cx,cy) {
  const t=chunk(seed,cx,cy),old=tiles.get(t.key)
  if(old && old.cx===cx && old.cy===cy && old.seed===seed)return old.image
  const image=canvas(HALF),ctx=image.getContext('2d')
  const rnd=randomStream(t.key^2185)
  paintGround(ctx,t,rnd)
  const layer=[]
  // Neighboring canopies may project over the tile boundaries. Paint their
  // exact same pixels in the adjoining tile, with consistent depth ordering.
  for(let j=cy-1;j<=cy+1;j++)for(let i=cx-1;i<=cx+1;i++){
    const other=chunk(seed,i,j)
    for(const f of other.features){
      const x=Math.floor(f.x/2)-cx*HALF
      const y=Math.floor(f.y/2)-cy*HALF+(f.kind==='tree'?10:0)
      if(x<-50||x>=HALF+50||y<-40||y>=HALF+72)continue
      layer.push({x,y,image:stamp(f.kind,other.index,f.variant)})
    }
  }
  for(let i=0;i<(t.index===3?4:13);i++){
    const x=20+Math.floor(rnd(216)),y=18+Math.floor(rnd(228))
    const wx=cx*SIZE+2*x,wy=cy*SIZE+2*y
    if(t.roads.some(p=>dist2(wx,wy,p)<sq(48)))continue
    if(t.features.some(f=>dist2(wx,wy,f)<sq(f.r+21)))continue
    if(t.resources.some(p=>dist2(wx,wy,p)<sq(40)))continue
    layer.push({x,y,image:stamp('bush',t.index,i%5)})
  }
  for(const p of layer.sort((a,b)=>a.y-b.y))ctx.drawImage(p.image,p.x-50,p.y-72)
  if(tiles.size>=160)tiles.delete(tiles.keys().next().value)
  tiles.set(t.key,{cx,cy,seed,image})
  return image
}
let landscape
function illustrated(){
  return landscape??=createLandscape({SIZE,biomes,gradients,randomStream,noiseField,chunk,terrainIndex,entrances,bendAt,inTown})
}
export function drawFrontier(ctx,seed,left,top,right,bottom) {
  const x0=Math.floor(left/SIZE),x1=Math.ceil(right/SIZE)
  const y0=Math.floor(top/SIZE),y1=Math.ceil(bottom/SIZE)
  if(x0>=0 && y0>=0 && x1<=3 && y1<=2)return
  if(avatarStyle()==='detailed')return illustrated().draw(ctx,seed,x0,y0,x1,y1)
  ctx.save()
  ctx.imageSmoothingEnabled=false
  for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++) {
    if(inTown(i,j))continue
    ctx.drawImage(tile(seed,i,j),i*SIZE,j*SIZE,SIZE,SIZE)
  }
  ctx.restore()
}

let gateways
export function drawGateways(ctx) {
  if(avatarStyle()==='detailed')return illustrated().gates(ctx)
  if(!gateways)gateways=paintGateways()
  ctx.save()
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(gateways,-128,-128,1792,1280)
  ctx.restore()
}

// The creek and the five existing trails in the village illustration meet
// the wilderness in fixed places, independently of the world's seed.
function paintGateways() {
  const c=canvas(896,640),ctx=c.getContext('2d')
  const rnd=randomStream(9043)
  ctx.translate(64,64)
  const grove=[]
  const oak=(x,y)=>grove.push({x:Math.floor(x),y:Math.floor(y),
    image:stamp('tree',pick(rnd,[0,4,6,6,6]),Math.floor(rnd(5)))})
  for(let n=0;n<2;n++){
    for(let i=0;i<790;i+=16+rnd(16)){
      const roof=i>346 && i<465
      if(Math.abs(i-309)>40 && Math.abs(i-95)>32)oak(i,5+15*n+rnd(12)-(roof?23:0))
      if(Math.abs(i-497)>42 && Math.abs(i-126)>35)oak(i,519+16*n+rnd(10))
    }
    for(let j=25;j<546;j+=16+rnd(12)){
      if(Math.abs(j-145)>46 && Math.abs(j-388)>46)oak(-16+n*25+rnd(7),j)
      if(Math.abs(j-298)>46)oak(749+n*22+rnd(7),j)
    }
  }
  for(const [x,y,dir,r] of [[95,0,-1,17],[128,512,1,25]]) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(x-48,y,96,dir*60)
    ctx.clip()
    ctx.drawImage(stamp('pool',4,dir+1),x-50,y+dir*11-72)
    ctx.restore()
    for(let j=-4;j<19;j++){
      const span=r+rnd(4)-2
      box(ctx,x-span,y+dir*j,span*2,1,pick(rnd,['#0ba3b4','#0eaeba','#0eafbd']))
      for(let k=0;k<4;k++)box(ctx,x-span+2+rnd(span*2-5),y+dir*j,1+rnd(2),1,
        pick(rnd,['#e2ffff','#69fff4','#0b89aa']))
    }
    for(const d of [-1,1]){
      for(let j=0;j<5;j++)boulder(ctx,rnd,x+(r+4)*d,y+j*dir*4,4+Math.floor(rnd(5)),slate)
      oak(x+d*(r+27),y+39)
    }
  }
  for(const p of grove.sort((a,b)=>a.y-b.y))ctx.drawImage(p.image,p.x-50,p.y-72)
  for(const {x:worldX,y:worldY,dx,dy,length,bend} of entrances) {
    const x=Math.floor(worldX/2),y=Math.floor(worldY/2)
    const horizontal=dx!==0
    const offset=i=>bendAt(i,dy,length,bend)
    const xAt=(i,s=0)=>x+dx*i+dy*(s+offset(i)),yAt=(i,s=0)=>y+dy*i+dx*(s+offset(i))
    for(let i=-6;i<length;i++){
      const slope=(offset(i+2)-offset(i-2))/4
      const half=(7+Math.sin(i*.22)+rnd(1.7))*Math.min(1,(length-i+1)/14)*Math.hypot(1,slope)
      const bank=half+3+rnd(5)
      for(let j=-18;j<18;j++){
        const distance=Math.abs(j)+rnd(2)
        const px=xAt(i,j),py=yAt(i,j)
        if(distance<half)box(ctx,px,py,1,1,pick(rnd,['#fac86f','#fed57f','#ffd47d','#fac36b','#f2b567']))
        else if(distance<half+1.5)box(ctx,px,py,1,1,'#df9f4d')
        else if(distance<bank && i<Math.min(47,length-8))
          box(ctx,px,py,1,1,pick(rnd,['#8abb38','#97bf38','#a9c941']))
      }
      if(rnd()<.64){
        const s=rnd(1.6*half)-half*.8
        box(ctx,xAt(i,s),yAt(i,s),1+rnd(1),1,pick(rnd,['#ebad55','#fff098','#ffdf8a']))
      }
    }
    for(const d of [-1,1]){
      for(let j=0;j<6;j++){
        const s=d*(j<3?22+rnd(4):37+rnd(7)),i=-16+(j%3)*16
        if(!horizontal && j>=3)continue
        ctx.drawImage(stamp('bush',j%2?6:0,j%5),Math.floor(xAt(i,s))-50,Math.floor(yAt(i,s))-67)
      }
    }
    const px=Math.floor(xAt(2,18)),py=Math.floor(yAt(2,18))
    oval(ctx,px+2,py,6,2,'#16353466')
    box(ctx,px-2,py-16,4,16,bark[0])
    box(ctx,px-1,py-16,2,15,bark[3])
    box(ctx,px-5,py-19,10,9,bark[0])
    box(ctx,px-4,py-18,8,7,bark[2])
    box(ctx,px-4,py-18,8,1,bark[4])
    box(ctx,px-2,py-16,4,3,'#ffe2a3')
  }
  return c
}
