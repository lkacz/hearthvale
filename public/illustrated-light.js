import {artist} from './illustration.js'
import {riverEdge} from './map.js'

export function glint(ctx,x,y,r){
  const {p,g}=artist(ctx)
  g(x,y,0,()=>{
    ctx.scale(r,r)
    p('M0 -1Q.08 -.08 .8 0Q.08 .08 0 1Q-.08 .08 -.8 0Q-.08 -.08 0 -1Z','#ffffe9',null)
  })
}

function butterfly(brush,x,y,t,i){
  const {ctx,g,p,e,grad}=brush
  const spread=.24+.76*Math.abs(Math.sin(t*9+i))
  const shade=i%3===0?['#fafedc','#96feee','#2594ce']:i%3===1?['#fffbdd','#ffd464','#ff7633']:['#fff9f9','#ffadd8','#c2599d']
  e(x+4,y+12,spread*9,2.4,'#35253c28')
  g(x,y,.5*Math.sin(t*1.1+i),()=>{
    for(const d of [-1,1])g(0,0,0,()=>{
      ctx.scale(d*spread,1)
      p('M0 1C4 -11 16 -11 8 -1Q6 1 4 1C12 5 4 10 0 3Z',grad(1,-6,3,7,...shade),'#57364c',1)
      e(7,-4,1.3,1.1,'#fffada')
    })
    e(0,0,1.2,4.1,'#3f2a40')
  })
}

// Light follows simulated time. All motion is deterministic even when the
// viewer pans through an area that has never been visited by a resident.
export function lightWorld(ctx,t,night,sunset,bounds,houses,camps,home){
  ctx.save()
  const brush=artist(ctx)
  const {e,rad,grad}=brush
  const [left,top,w,h]=bounds
  const visible=(x,y)=>x>left-140 && y>top-140 && x<left+w+140 && y<top+h+140
  function halo(x,y,r,alpha,moon=false){
    ctx.globalAlpha=alpha
    e(x,y,r,r,moon?rad(x,y,r,'#cfffff','#91eeff45','#4eb3ff00'):
      rad(x,y,r,'#fff3a7','#ffa7345e','#ff922b00'))
    ctx.globalAlpha=1
  }
  function smoke(x,y){
    if(!visible(x,y))return
    for(let i=0;i<7;i++){
      const age=((t*.28+Math.abs(x)*.021+i/7)%1)
      const u=x+Math.sin(age*9+4*x)*6+age**2*42,v=y-age*94,r=5+age*18
      ctx.globalAlpha=.6*(1-age)
      e(u,v,r,r,rad(u-r*.18,v-r*.18,r,'#fffcef','#f6e8d687','#eddcdd00'))
    }
    ctx.globalAlpha=1
  }
  for(const house of houses)if(house.complete)smoke(house.x+26,house.y-94)
  if(home){
    smoke(856,18)
    if(left<380)for(let i=0;i<44;i++){
      const y=(i*67+t*19)%985
      if(y<18 || (y>168 && y<286) || (y>647 && y<775))continue
      const x=riverEdge(y)-42-(i*37)%40
      const f=.5+.5*Math.sin(i+t*2.7)
      ctx.globalAlpha=.75*f
      e(x,y,2+f*7,1.05,'#dcffff')
      if(f>.85)glint(ctx,x,y,40*(f-.85))
    }
    ctx.globalAlpha=1
    // Fleeting reflections inside the round well.
    for(let i=0;i<3;i++){
      const f=.5+.5*Math.sin(t*2+i*2.1)
      e(743+i*15+f*3,466+i%2*4,2+f*4,.7,'#c8ffffc4')
    }
  }
  if(sunset>0){
    ctx.globalAlpha=sunset
    ctx.fillStyle=grad(left,top,left+w*.55,top+h,'#ffb14855','#ff763437','#78224b42')
    ctx.fillRect(...bounds)
    ctx.globalAlpha=1
  }
  if(night>0){
    ctx.globalAlpha=night
    ctx.fillStyle=grad(left,top,left,top+h,'#1b2e68bb','#142358a6','#141b4fb8')
    ctx.fillRect(...bounds)
    ctx.globalAlpha=1
    ctx.globalCompositeOperation='screen'
    const fire=night*(.78+Math.sin(t*4)*.03+Math.cos(t*2.7)*.05)
    for(const camp of camps)if(visible(camp.x,camp.y))halo(camp.x,camp.y-25,109,fire)
    for(const h of houses)if(h.complete && visible(h.x,h.y))halo(h.x,h.y-29,66,night*.78)
    if(home){
      // These windows are part of the painted cottage. Leave the mullions dark.
      for(const [x,y] of [[789,113],[831,182]])for(const dx of [0,13])for(const dy of [0,12]){
        ctx.globalAlpha=fire
        ctx.fillStyle='#ffae35'
        ctx.beginPath()
        ctx.roundRect(x+dx,y+dy,10,10,1.5)
        ctx.fill()
      }
      for(const [x,y,r] of [[743,179,93],[796,123,54],[838,192,61],[780,228,70]])halo(x,y,r,fire)
      halo(758,452,75,fire*.82,true)
      for(const y of [236,718])halo(y===236?170:145,y,93,.27*night,true)
    }
    ctx.globalCompositeOperation='source-over'
  }
  // Wrap motes around fixed world-space cells. Moving the camera cannot
  // shift the lights relative to the river or houses.
  const columns=Math.ceil(w/174)+2,rows=Math.ceil(h/139)+2
  for(let i=0;i<columns;i++)for(let j=0;j<rows;j++){
    const u=Math.floor(left/174)+i-1,v=Math.floor(top/139)+j-1
    const a=13.7*u+19.2*v
    const b=Math.sin(a*1.31+t*1.6)
    if(b<=0)continue
    const x=(u+.5)*174+61*Math.cos(a+t*.38)
    const y=(v+.5)*139+50*Math.cos(a*4)+19*Math.sin(t*.8+a)
    if(night>.2)halo(x,y,13,b*night*.92)
    ctx.globalAlpha=b*.94
    e(x,y,1.25+night,1.25+night,'#fffcb0')
  }
  ctx.globalAlpha=1
  if(night<.5 && home){
    for(let i=0;i<8;i++){
      const x=246+(198*i)%1166+Math.sin(i+t*.42)*38
      const y=(175+359*i)%707+95+Math.sin(t*1.5+i)*13
      if(visible(x,y))butterfly(brush,x,y,t,i)
    }
  }
  ctx.restore()
}
