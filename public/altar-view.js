import {avatarStyle} from './appearance.js'
import {paintShrine,shrineLights} from './illustrated-buildings.js'
import {bitmap} from './sprites.js'
import {ALTAR} from './map.js'

// Draw a carved sun disk, marble table, brocade and brazier stands once.
// The lights are composited after dusk so the flames stay legible at night.
const colors={
  X:'#35253a',D:'#494265',d:'#656385',g:'#9293a6',G:'#c5bcc0',C:'#eedccb',W:'#fffae2',
  b:'#7b4134',B:'#ac5832',t:'#d88a39',T:'#ffbc4c',Y:'#ffe77a',U:'#fff6bf',
  P:'#ca5687',p:'#84366e',V:'#4e2d5a',e:'#227899',E:'#60f8e0',L:'#294979',l:'#142c57'
}
let plate
function marble(){
  const {stamp,block,dot,flatten}=bitmap(43,39,colors)
  // A lapis disk with a stepped golden rim.
  for(let dy=-10;dy<=10;dy++)for(let dx=-10;dx<=10;dx++){
    const r=Math.hypot(dx,dy)
    if(r>9.7)continue
    const stone=r>5?'l':r>3?'L':'e'
    const gold=r>9?'b':r>8?'T':r>6.9?'Y':r>6?'B':stone
    dot(21+dx,11+dy,gold)
  }
  stamp(19,1,'..Y.. .YUY. YYWTT bTTtB bbbbB')
  for(const s of [-1,1]){
    const x=21+s*9
    stamp(x-1,9,'bTb TUT YWt TTB bBb')
    stamp(20+s*7,4,'.Y. YUT .T.')
    stamp(20+s*6,16,'CTG TUB TTb')
    for(const dy of [-1,1])dot(21+s*4,11+dy*3,'E')
  }
  // Three slightly staggered stair courses, with joints between blocks.
  for(let i=0;i<3;i++){
    const y=33-i*4,x=1+i*3,w=43-2*x
    block(x,y,w,5,'X')
    block(x+1,y,w-2,1,'G')
    block(x+1,y+1,w-2,1,'C')
    block(x+1,y+2,w-2,1,'g')
    block(x+1,y+3,w-2,1,'d')
    for(let k=x+5+i;k<x+w-2;k+=8)stamp(k,y+1,'G d D')
    dot(x+1,y+2,'G')
    dot(x+w-2,y+2,'D')
  }
  // Each lamp is supported by a slim fluted pillar.
  for(const x of [3,33]){
    stamp(x,18,`
      TYYYYTt
      bTTTTtB
      .bggDb.
      .TTTtB.
      ..Ggd..
      ..GdD..
      ..GdD..
      ..GdD..
      ..GdD..
      .TTTtB.
      .gGDgD.
      CGGGGgd
      gGggddd
      ddddDDD
    `)
  }
  block(11,21,21,8,'D')
  for(const x of [11,27])stamp(x,21,'CYTTt bgdDD GCggd GCggd GGGgd Cgggd GTTtB gdddD')
  stamp(9,17,`
    ..GGGGGGGGGGGGGGGGGGGGG..
    .GCCGCCggGGCCCCCGCCGCCCG.
    CCCCCGCCGgggggggGCCCCCCCG
    WWWCWCCCCCCCCCCCCCCGCCGCG
    GgggGgggGgggggggGgggGgggd
    gTTtTTtTTTTTtTTTtTTTtTTtd
    .XbBBBBbBBBBBBbBBBBBBBbX.
  `)
  // An inset bowl and a long violet cloth edged in gold.
  stamp(16,16,'..TTTTTTT.. .YggdddDdT. .TYUYYTTTt. ..btTTTtB..')
  stamp(16,20,`
    YTTTTTTTTTt
    tPPPPPPPPPp
    TpPppYppPpt
    TpppTYTpppt
    TppTVeVTppt
    TpYVeWEVYpt
    TppTVEVTppt
    TpppTYTpppt
    tppppTppppB
    BtpppVppptb
    .BTpppppTB.
    ..BTpppTB..
    ...BTTTB...
    .....T.....
    ....TYt....
  `)
  return flatten()
}

export function drawAltar(ctx){
  if(avatarStyle()==='detailed')return paintShrine(ctx,ALTAR.x,ALTAR.y)
  plate??=marble()
  ctx.save()
  ctx.imageSmoothingEnabled=false
  ctx.translate(ALTAR.x,ALTAR.y)
  ctx.beginPath()
  ctx.ellipse(3,-1,48,11,0,0,Math.PI*2)
  ctx.fillStyle='#21203666'
  ctx.fill()
  ctx.drawImage(plate,-43,-75,86,78)
  ctx.restore()
}

function light(ctx,x,y,r,rgb,opacity){
  const gradient=ctx.createRadialGradient(x,y,1,x,y,r)
  gradient.addColorStop(0,'rgba('+rgb+','+opacity+')')
  gradient.addColorStop(.4,'rgba('+rgb+','+opacity*.47+')')
  gradient.addColorStop(1,'rgba('+rgb+',0)')
  ctx.fillStyle=gradient
  ctx.fillRect(x-r,y-r,2*r,2*r)
}

export function altarLights(ctx,t,lastAt){
  if(avatarStyle()==='detailed')return shrineLights(ctx,ALTAR.x,ALTAR.y,t,lastAt)
  const tau=Math.PI*2
  ctx.save()
  ctx.translate(ALTAR.x,ALTAR.y)
  const spark=(x,y,n,color)=>{
    ctx.fillStyle=color
    ctx.fillRect(Math.round(x)-n,Math.round(y)-n,n*2,n*2)
  }
  for(const x of [-30,30]){
    const phase=t*7+x
    light(ctx,x,-44,26,'255,120,18',.6+.1*Math.sin(phase))
    for(let i=0;i<8;i++){
      const shift=Math.round(Math.sin(phase+i*.9)*i*.25)*2
      const y=-41-i*2
      const radius=[4,6,6,5,3,2,1,1][i]
      ctx.fillStyle=i<5?'#ff622a':'#ff9927'
      ctx.fillRect(x+shift-radius,y,2*radius,2)
      if(i<6){
        ctx.fillStyle=i<3?'#fffdbe':'#ffce42'
        const inner=[3,4,3,2,2,1][i]
        ctx.fillRect(x+shift-inner,y,2*inner,2)
      }
    }
    spark(x+3*Math.sin(phase*.4),-59-((t*14+x+30)%9),1,'#fffcad')
  }
  const y=-53+Math.round(2*Math.sin(t*2.7))
  light(ctx,0,y,25,'58,250,234',.56)
  for(let i=-4;i<=4;i++){
    const radius=[8,5,3,1,1][Math.abs(i)]
    ctx.fillStyle=i===0?'#ffffda':'#95fff4'
    ctx.fillRect(-radius,y+2*i-1,2*radius,2)
  }
  spark(0,y,3,'#ffffe8')
  const age=t-lastAt
  if(Number.isFinite(lastAt) && age>=0 && age<2.4){
    const p=age/2.4
    light(ctx,0,-37,102,'255,216,83',.92*(1-p))
    ctx.globalAlpha=1-p*p
    for(let i=0;i<20;i++){
      const angle=tau*i/20+p*.8
      const r=18+70*(1-(1-p)**3)
      const u=Math.cos(angle)*r,v=Math.sin(angle)*r*.35
      spark(u,v-3,2,i%2?'#ffe77a':'#fff9bd')
      spark(u*.73,v-42-(42+i%5*11)*p,1+i%3,i%2?'#99fff5':'#fff4bf')
    }
  }
  ctx.restore()
}
