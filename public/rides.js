import {bitmap,drawIcon,villagerColors} from './sprites.js'

// Wheel centres, axles and seat heights are in the same units as the 24 × 28
// character. A three-quarter view keeps both wheels legible on vertical paths.
const ink='#291f31',rubber='#394054',iron='#7386a0',silver='#c5e0e6',white='#fffae5'
const brass='#e08036',gold='#ffd46b',teal='#11afac',mint='#a3ffdb'
const leather='#70363b',wood='#c6703d',oak='#f8b966',red='#bc3445'
const tau=2*Math.PI
const cache=new Map()
let used=0
const width=36,height=24
const origin=width/2
export const seatHeight=kind=>kind==='bicycle'?10:kind==='sled'?6:kind?7:0

// A native one-pixel silhouette for pixel mode, antialiased metalwork for
// illustrated mode. Only the lower part of a vehicle needs animation.
function tile(key,res,paint){
  key=res+'/'+key
  if(cache.has(key)){
    const hit=cache.get(key)
    cache.delete(key)
    cache.set(key,hit)
    return hit
  }
  const palette={}
  const pixels=res===1?bitmap(width,height,palette):null
  let canvas,ctx
  if(!pixels){
    canvas=document.createElement('canvas')
    canvas.width=width*res
    canvas.height=height*res
    ctx=canvas.getContext('2d')
    ctx.scale(res,res)
    ctx.translate(origin,height)
    ctx.lineJoin=ctx.lineCap='round'
  }
  function line(color,size,points){
    if(pixels){
      palette[color]=color
      const weight=Math.max(1,Math.round(size))
      for(let i=2;i<points.length;i+=2){
        const x=points[i-2],y=points[i-1]
        const dx=points[i]-x,dy=points[i+1]-y
        const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))))
        for(let j=0;j<=n;j++){
          pixels.block(Math.round(origin+x+dx*j/n-weight/2),Math.round(height+y+dy*j/n-weight/2),weight,weight,color)
        }
      }
      return
    }
    ctx.strokeStyle=color
    ctx.lineWidth=size
    ctx.beginPath()
    ctx.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1])
    ctx.stroke()
  }
  function bar(color,size,points,light){
    if(!pixels)line(ink,size+.68,points)
    line(color,size,points)
    if(light && (size>=2 || !pixels)){
      line(light,size*.4,points.map((v,i)=>i%2?v-size*.26:v))
    }
  }
  function ring(color,size,x,y,rx,ry){
    if(pixels){
      const points=[]
      for(let i=0;i<=36;i++){
        points.push(x+rx*Math.cos(tau*i/36),y+ry*Math.sin(tau*i/36))
      }
      line(color,size,points)
      return
    }
    ctx.strokeStyle=color
    ctx.lineWidth=size
    ctx.beginPath()
    ctx.ellipse(x,y,rx,ry,0,0,tau)
    ctx.stroke()
  }
  paint({bar,line,ring,pixel:!!pixels})
  const image=pixels?pixels.flatten():canvas
  const size=image.width*image.height
  while(cache.size && used+size>3*1024*1024){
    const first=cache.keys().next().value
    const old=cache.get(first)
    used-=old.width*old.height
    cache.delete(first)
  }
  used+=size
  cache.set(key,image)
  return image
}

function wheel({line,ring,bar,pixel},x,y,rx,ry,angle,bike){
  const spoke=theta=>[x+rx*Math.cos(theta),y+ry*Math.sin(theta)]
  const rim=bike?rubber:leather
  const shine=bike?silver:oak
  if(!pixel)ring('#170f265e',ry*.96,x,y,rx*.5,ry*.5)
  for(let i=0;i<(pixel?2:4);i++){
    const t=angle+Math.PI*i/(pixel?2:4)
    line(bike?iron:wood,bike?.27:.65,[...spoke(t),...spoke(t+Math.PI)])
  }
  if(!pixel)ring(ink,2.1,x,y,rx,ry)
  ring(rim,1.35,x,y,rx,ry)
  ring(shine,.54,x,y,rx*.94,ry*.94)
  line(gold,.84,[...spoke(angle),...spoke(angle+.21)])
  bar(brass,1.65,[x,y,x+.2,y],white)
}

function bicycle(art,depth,angle){
  const {bar,line}=art
  const side=depth===0
  const x=side?9.5:6.5
  const rear=-7.3+Math.min(0,depth*5)
  const front=-7.3-Math.max(0,depth*5)
  const seat=side?-2.5:0
  for(const [sign,y] of [[-1,rear],[1,front]]){
    wheel(art,sign*x,y,side?5.7:3.6,5.7,angle,true)
  }
  const crankY=side?-6:-7.5
  const fork=side?6:3.8
  const rise=side?-13.2:front-5
  bar(teal,1.15,[-x,rear,seat,-13.1,0,crankY,-x,rear],mint)
  bar(teal,1.25,[seat,-13.1,fork,rise+1,0,crankY],mint)
  bar(iron,.82,[x,front,fork,rise+1,fork-.6,rise-2.8],silver)
  bar(gold,1,[fork,rise+1,x,front],white)
  bar(leather,1.4,[seat-2,-13.5,seat+1,-13.5],oak)
  bar(brass,2.2,[0,crankY,.1,crankY],gold)
  line(silver,.5,[-x,rear+.85,0,crankY+1])
  if(depth>0)bar(iron,.95,[-6.6,-16.8,6.6,-16.8],silver)
  // Small red tail reflector and a brass headlamp.
  bar(red,1.1,[-x-1,rear-5.7,-x,rear-5.7])
  bar(gold,1.85,[fork+1,rise-1.6,fork+1.6,rise-1.6],white)
}

function rider({bar,line},c,depth,phase){
  const side=depth===0
  for(const sign of [-1,1]){
    const x=(side?.1:3.2*sign)+Math.cos(phase)*sign*(side?2:.8)
    const y=(side?-6:-7.5)+Math.sin(phase)*sign*2
    const hip=side?-2.5:sign*2.5
    const knee=side?2.3+x*.55:sign*3.6
    bar(sign<0?ink:c.a,2.35,[hip,-14,knee,y-4.1,x,y-1],sign<0?rubber:c.b)
    bar(iron,.6,[0,side?-6:-7.5,x,y])
    line(wood,1.3,[x-.4,y-2.8,x+.6,y-2.8])
    bar(leather,1.85,[x-.6,y-1,x+1.1,y-1],oak)
    line(ink,.52,[x-1.3,y,x+1.9,y])
  }
  const handleY=-15.3+Math.min(0,-depth*1.5)
  if(side){
    bar(iron,1,[5.5,-13.1,6.6,handleY,8.5,handleY],silver)
    bar(c.b,2.5,[-3.1,-18.3,.7,-15.1,5,handleY],c.c)
    bar(c.t,.85,[4,handleY-1,4,handleY+.8])
    bar(c.s,1.9,[5.6,handleY,6.6,handleY],c.l)
  }else{
    if(depth<0)bar(iron,1,[-6.3,handleY,5.8,handleY],silver)
    for(const sign of [-1,1]){
      bar(c.b,2.5,[sign*3,-18.6,sign*5.3,-17,sign*5,handleY],c.c)
      bar(c.s,1.8,[sign*5,handleY,sign*5.8,handleY],c.l)
    }
    if(depth<0)bar(gold,1.5,[.3,handleY,1,handleY],white)
  }
}

function sled({bar,line},depth,front){
  if(!front)bar(ink,3.8,[-1.45,-11,1.45,-11])
  if(!depth){
    const y=front?-1.5:-4.3
    for(const x of [-8,5])bar(wood,1.4,[x,y,x,y-4.5],oak)
    if(!front){
      bar(leather,3.8,[-11,-8.5,8,-8.5],oak)
      bar(red,2,[-10,-10.1,7,-10.1],'#ff8b67')
      bar(wood,1.7,[-11,-7.8,-11,-15,-12.5,-16.5],oak)
      bar(teal,1.3,[-11,-13,-11,-11],mint)
    }else{
      bar(wood,1.7,[-12,-5.5,8,-5.5],oak)
      for(const x of [-8,5])line(gold,.9,[x,-6,x,-5])
    }
    const nose=front?14:13
    bar(iron,1.4,[-13,y,nose-4,y,nose-2,y-.5,nose,y-3,nose,y-5.3,nose-1,y-6.2],white)
    line(gold,1.2,[nose,y-5.3,nose-1,y-6.2])
    return
  }
  // Looking along the sled, separate the parallel runners from the seat.
  if(!front){
    for(const s of [-1,1])bar(iron,1.9,[s*7,-1.7,s*5.7,-9],white)
    bar(leather,4.2,[-6,-8,6,-8],red)
    return
  }
  for(const sign of [-1,1]){
    const x=sign*7
    bar(wood,1.6,[x,-2.8,x,-7],oak)
    if(depth<0)bar(iron,1.7,[x,-1.7,x+sign,-2.4,x+sign,-5.2,x,-6.5],white)
  }
  bar(wood,1.9,[-7,-5,7,-5],oak)
  if(depth>0){
    for(const x of [-7,7])bar(wood,1.6,[x,-6,x,-13],oak)
    bar(leather,3.7,[-6.5,-10.5,6.5,-10.5],red)
    bar(teal,1,[-7,-12.5,7,-12.5],mint)
    bar(gold,1.8,[0,-11,0,-10],white)
  }else{
    bar(teal,1.2,[-6,-5,6,-5],mint)
    bar(brass,1.8,[0,-5,0,-4],gold)
  }
}

function cart({bar,line},kind,depth){
  const color=kind==='chariot'?red:kind==='cart'?wood:teal
  const x=depth?8:11
  if(kind==='caravan'||kind==='pavilion'){
    bar(wood,1.5,[-x,-8,-x,-16,-x+3,-18],oak)
    bar(oak,4,[-x,-16,-x+2,-19,-x+5,-20],white)
  }
  if(kind==='hoist'||kind==='crane'){
    bar(wood,1.6,[-x,-8,-x,-19.7,-x-3,-19.7],oak)
    line(ink,.7,[-x-3,-19.5,-x-3,-13.6])
    bar(iron,1,[-x-3,-13.6,-x-4,-12.8,-x-5,-13.6],silver)
  }
  bar(ink,3.8,[-1.5,-11.2,1.5,-11.2])
  bar(leather,5,[-x,-7,x,-7],color)
  bar(color,1.5,[-x-1,-9.2,x+1,-9.2],gold)
  for(const f of [-1,1]){
    line(brass,1.4,[f*x,-9,f*x,-5])
    if(kind==='chariot' && f===1)bar(red,1.4,[x,-9,x+2,-11,x+3,-15],gold)
  }
}

// A pair of short scuff marks trails the runners. Phase comes from distance
// so the marks never skate forward by themselves while the clock is paused.
function tracks(ctx,depth,travel,pixels){
  ctx.save()
  ctx.fillStyle='#ffe2a1'
  for(const s of [-1,1]){
    const age=(travel/24+.25*s+1)%1
    const x=depth?s*7:-13-age*7
    const y=depth?depth*(1+age*7)-2:s*1.35-2.7
    const len=2.7*(1-age)+.5
    ctx.globalAlpha=.5*(1-age)
    if(pixels)ctx.fillRect(Math.round(x),Math.round(y),depth?1:Math.round(len),depth?Math.round(len):1)
    else ctx.fillRect(x,y,depth?.55:len,depth?len:.55)
  }
  ctx.restore()
}

export function drawRide(ctx,id,x,y,unit,state,style,paint){
  const {vehicle:kind,direction='down',time=0,walking=false,carrying}=state
  const depth=direction==='down'?-1:direction==='up'?1:0
  const left=direction==='left'
  const bike=kind==='bicycle',runners=kind==='sled'
  const pixels=style==='pixel'
  const res=pixels?1:state.visible>24?3:unit*Math.abs(ctx.getTransform().a)>5?9:5
  const travel=state.distance??(walking?time*50:0)
  // World distance drives the rotation, including during acceleration,
  // pauses and slowdowns. Use nominal sprite scale to decouple camera zoom.
  const frames=24
  const frame=Math.floor(travel*frames/(tau*2.68*(bike?5.7:3.25)))%frames
  const phase=frame*tau/frames
  const elevation=seatHeight(kind)
  const sway=walking?Math.sin(travel*.21)*(runners?.3:.18):0
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(left?-unit:unit,unit)
  ctx.imageSmoothingEnabled=!pixels
  const draw=(name,builder)=>{
    const image=tile(name+'/'+depth,res,builder)
    ctx.drawImage(image,-origin,-height,width,height)
  }
  if(runners && walking)tracks(ctx,depth,travel,pixels)
  if(bike)draw('bike/'+frame,art=>bicycle(art,depth,phase))
  else if(runners)draw('sled',art=>sled(art,depth,false))
  else draw(kind,art=>cart(art,kind,depth))
  const sx=bike && !depth?-2:0
  paint(ctx,id,sx,-elevation+(pixels?Math.round(sway):sway),1,{
    ...state,direction:left?'right':direction,seated:kind,carrying:null,walking:false
  })
  if(bike)draw('pedal/'+id+'/'+frame,art=>rider(art,villagerColors(id),depth,phase))
  else{
    draw('boots',({bar})=>{
      for(const sign of [-1,1]){
        const bx=depth?sign*3.7:4+sign*1.8
        const by=depth?-7.5:-8.5+sign*1.1
        bar(ink,2.4,[sign*1.7,-10,bx,by])
        bar(leather,2.6,[bx,by,bx+(depth?.5:1.5),by],oak)
      }
    })
    if(runners)draw('rails',art=>sled(art,depth,true))
    else draw('wheels/'+frame,art=>{
      for(const sign of [-1,1])wheel(art,sign*(depth?6:8),-4.6,3.25,3.25,phase,false)
    })
  }
  if(carrying && carrying!==kind){
    const bx=depth?-9:bike?-11:-10
    draw('cargo/'+bx,({bar})=>{
      bar(leather,3,[bx-2.7,-12.1,bx+2.7,-12.1],oak)
      bar(brass,1,[bx-3,-10.7,bx+3,-10.7],gold)
    })
    ctx.translate(bx,-14.5)
    if(left)ctx.scale(-1,1)
    drawIcon(ctx,carrying,-4,-4,8,style)
  }
  ctx.restore()
}
