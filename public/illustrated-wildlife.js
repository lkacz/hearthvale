import {artist} from './illustration.js'

// Both animals share the original 36 × 26 footprint. The feet follow a
// separate arc on each side so the stance and passing frames read at map scale.
const ink='#262039',bone='#fff6dd'
const stride=Math.PI*2/12
const frames=new Map()

function eye(a,x,y,r,blink,alert,spider=false){
  const {p,e,g,grad,line}=a
  g(x,y,0,()=>{
    if(blink){
      line('M-11 0Q0 9 10 0',ink,4)
      return
    }
    const colors=alert?['#b11636','#ff553a','#fff590']:spider?['#7f235f','#fe5caf','#ffe8d9']:['#a44116','#ff9c26','#fff68e']
    e(0,0,r,r*1.18,grad(0,-r,0,r,...colors),ink,4.4)
    e(1,-2,r*.57,r*.84,'#261930')
    e(-r*.36,-r*.54,r*.34,r*.34,'#fffff6')
    e(r*.4,r*.48,r*.17,r*.17,'#ffffd3')
    if(alert)p('M-15 -15L13 -10L13 -16L-15 -21Z',ink,null)
  })
}

function wolf(a,walk,phase,blink,alert){
  const {ctx,p,e,g,grad,line}=a
  const frost=grad(150,90,182,193,'#fffada','#faf8e9','#b3c5db')
  const blue=grad(100,91,128,172,'#c7e4f0','#7e9bc3','#485786')
  const jump=walk?-Math.abs(Math.sin(phase))*6:Math.cos(phase)*2
  function foot(x,far,hind){
    const t=phase+(far===hind?0:Math.PI)
    const offset=walk?Math.cos(t)*18:0
    const lift=walk?Math.max(0,Math.sin(t))*14:0
    const y=far?190:206
    const m=hind?-7:4
    g(x,y-lift,0,()=>{
      const u=offset-m,v=-28
      const top=-62+lift+jump
      p('M-13 '+top+' Q-23 '+(v-12)+' '+(u-12)+' '+v+' L'+(offset-13)+' -3Q'+offset+' 7 '+(offset+22)+' -1Q'+(offset+25)+' -14 '+(offset+11)+' -16L'+(u+14)+' '+v+'L15 '+top,far?'#48517b':grad(-12,-38,11,-24,'#8eabd1','#d1e5ed'),ink,4.8)
      g(offset,0,0,()=>{
        p('M-12 -17Q-5 -14 0 -19L4 -15L11 -17Q25 -15 22 -1Q-1 5 -13 -3Z',far?'#829ab9':bone,ink,3.8)
        line('M7 -1Q6 -8 10 -9M15 0Q15 -6 17 -6','#544466',2)
      })
    })
  }
  g(100,120+jump,.14*Math.cos(phase),()=>{
    p('M8 -9C-29 -12 -36 -70 -94 -62Q-79 -50 -83 -33L-90 -37C-89 -2 -67 24 -37 28L-51 34Q-28 44 -1 32L20 10Z',grad(-53,-52,-31,38,'#afc9df','#6f87b0','#404a75'),ink,5)
    p('M-90 -59Q-78 -50 -81 -26L-87 -31Q-80 -3 -59 7L-64 -10L-45 -4L-53 -23L-41 -27Q-61 -59 -90 -59Z',bone,null)
    line('M-71 -52Q-58 -50 -48 -37M-34 -11Q-27 4 -14 6','#fffde3aa',3)
  })
  foot(117,true,true)
  foot(191,true,false)
  g(0,jump,0,()=>{
    p('M80 149Q66 122 90 106Q105 94 131 100Q147 102 166 94L157 87Q193 73 221 95Q252 118 226 153Q182 184 141 167Q124 178 98 164Z',blue,ink,5)
    p('M121 142Q162 160 193 130L207 147Q179 185 129 162Z',frost,null)
    p('M87 116Q120 97 143 122L132 112Q155 118 164 112L142 102Q99 95 87 116Z','#dcf2f1',null)
    p('M85 155C70 130 102 110 124 132Q140 147 115 167',blue,ink,3.6)
  })
  foot(101,false,true)
  foot(163,false,false)
  g(0,jump,0,()=>{
    p('M86 147Q81 128 109 129Q132 132 112 157L108 145L101 156L97 145L90 152Z',grad(98,130,94,152,'#809cc2','#9cb9de'),null)
    p('M149 147Q151 131 169 135L174 151L165 146L159 154L156 146Z','#bccde1',null)
  })
  g(0,jump,0,()=>{
    p('M178 72L154 106L170 101L152 130L173 124L161 154L181 144L186 175L201 164L209 179Q249 155 245 115L234 84Z',frost,ink,4.5)
    p('M184 92L171 121L194 109L177 133L198 126L192 149Q232 144 242 123Z','#879bc088',null)
    g(228,105,alert?.06:-.04,()=>{
      p('M-3 -53Q15 -74 40 -96Q46 -69 35 -37Z',grad(16,-93,22,-36,'#9bb2d5','#4a5780'),ink,5)
      p('M7 -51L33 -80L26 -47Z','#e48e94',null)
      p('M-62 -18Q-58 -63 -24 -60C18 -74 47 -57 59 -25L85 -13Q93 -2 79 9L55 18Q44 43 -2 40L-27 54L-26 39Q-56 43 -81 14L-64 12L-84 0Z',grad(-26,-62,-8,39,'#c6e7ef','#829bc3','#485484'),ink,5.4)
      p('M-71 2L-46 -1L-56 -12Q-28 -18 -3 3L6 -6L21 5Q25 -17 49 -20L80 -11L77 6L53 15Q37 42 -5 36L-22 46L-20 33Q-52 35 -69 18L-51 13Z',grad(0,-22,-9,41,'#fffdf4','#fff4d8','#c0d0e0'),null)
      p('M-56 -25Q-76 -57 -67 -96Q-36 -85 -8 -47L-16 -23Z',grad(-58,-92,-27,-25,'#d7f0ff','#7a92bd','#6278a4'),ink,5)
      p('M-52 -31Q-62 -53 -60 -81Q-43 -72 -23 -46L-32 -39Z',grad(-40,-80,-45,-30,'#71445f','#f4ac9f'),'#543955',3)
      p('M-58 -32L-55 -53L-48 -45L-43 -57L-32 -36L-24 -42L-27 -25Z','#fff0d6',null)
      p('M-22 -46Q-4 -64 25 -55L15 -49L32 -48L16 -38L11 -43L-1 -33L-2 -42Z','#e0f6f7',null)
      p('M-49 -14L-11 -29L6 -13L-16 -18L-35 -7Z','#455786',null)
      line('M-23 -22L-16 -25M31 -35L42 -38','#f5fbeb',4)
      eye(a,1,-9,12,blink,alert)
      g(46,-17,0,()=>{ctx.scale(.7,.82);eye(a,0,0,10,blink,alert)})
      if(alert)line('M-16 -29L13 -14M36 -23L50 -38',ink,5)
      p('M29 9Q41 -16 74 -14L84 -4Q77 12 49 15Z',bone,null)
      p('M67 -13Q75 -20 88 -15Q96 -8 80 1Q67 1 67 -13Z',ink,ink,2)
      e(77,-12,5,2.4,'#a8b7d4')
      if(alert){
        p('M27 16Q44 23 72 8Q62 33 33 27Z','#682549',ink,3)
        p('M39 19L43 27L48 18Z',bone,null)
      }else line('M33 16Q53 24 74 7',ink,3.6)
      line('M-28 8L-11 5M-23 13L-12 11','#8a6173',2)
      e(52,5,1.6,1.6,'#93727c')
      e(60,4,1.5,1.5,'#93727c')
      e(56,10,1.2,1.2,'#93727c')
    })
  })
}
function spider(a,walk,phase,blink,alert){
  const {ctx,g,p,e,grad,rad,line}=a
  const bounce=walk?Math.cos(phase*2)*4:Math.cos(phase)*2
  // The distal segment stays planted while the opposite legs lift.
  for(const d of [1,-1])g(150,0,0,()=>{
    ctx.scale(d,1)
    for(const [i,[knee,h,tip,floor]] of [[78,52,115,131],[114,80,139,154],[108,125,133,187],[83,152,92,205]].entries()){
      const beat=phase+d*Math.PI/2+i*Math.PI
      const lift=walk?Math.max(0,Math.sin(beat)):0
      const reach=walk?Math.cos(beat):0
      const x=knee+reach*6,y=h-lift*8+bounce
      const u=tip+reach*7,v=floor-lift*17
      const sx=31,sy=115+i*10+bounce
      p('M'+sx+' '+sy+'L'+(x-10)+' '+(y-5)+'Q'+x+' '+(y-13)+' '+(x+10)+' '+(y-4)+'Q'+(u+14)+' '+(y+22)+' '+u+' '+v+'Q'+(u-9)+' '+(v-36)+' '+x+' '+(y+14)+'L'+sx+' '+(sy+22)+'Z',grad(x,y,x,v,'#a671ee','#633497','#33184d'),ink,5.5)
      e(x,y+3,11,11,rad(x-5,y-5,16,'#ffe9fa','#d670e3','#4d2d90'),ink,3.8)
      line('M'+(x+12)+' '+(y+7)+'Q'+(u-4)+' '+(y+24)+' '+(u-3)+' '+(v-37),'#fbb3ed',2.4)
    }
  })
  g(150,0,0,()=>{
    e(0,76+bounce,68,64,rad(-20,25,103,'#b67eff','#6843b1','#35194f'),ink,5.5)
    g(0,60+bounce,0,()=>{
      p('M-54 -3Q-26 5 -19 -14L-12 8L0 -16L12 8L19 -14Q26 5 54 -3L30 15L10 22L0 34L-10 22L-30 15Z','#ec587e','#57215a',3)
      p('M0 -43L21 -13L0 16L-21 -13Z',grad(0,-38,0,9,'#fff789','#ff9039','#e12c5b'),'#81325a',3.2)
      p('M0 -38L-15 -13H-7Z','#fffecc',null)
      line('M-50 -19Q-43 -31 -30 -33M30 -33Q44 -29 48 -20','#e3b2fb',3.5)
    })
    g(0,143+bounce*.6,0,()=>{
      for(const d of [-1,1])g(0,0,0,()=>{
        ctx.scale(d,1)
        p('M19 39L24 63Q40 56 41 35Z',bone,ink,4)
        e(46,27,17,20,grad(34,8,56,41,'#9952bf','#3e1b5b'),ink,5)
      })
      p('M-71 12Q-77 -10 -60 -27L-65 -43L-46 -37L-45 -53L-28 -49L-12 -58L0 -52L16 -60L28 -49L45 -53L48 -38L63 -44L60 -27C96 29 44 47 0 46Q-65 45 -71 12Z',grad(0,-57,0,42,'#ba74ee','#673998','#351e60'),ink,5)
      for(const d of [-1,1]){
        eye(a,d*27,1,18,blink,alert,true)
        e(d*14,-30,6.3,7,alert?'#ff8148':'#f69de3',ink,3)
        e(d*31,-32,4,4.7,alert?'#ff8148':'#f69de3',ink,2.4)
        e(d*43,22,9,3.4,'#ffb4db96')
      }
      line('M-7 26Q0 33 7 26',ink,3)
    })
  })
}

export function paintWildlife(ctx,b,x,y,unit,time,blink){
  const phase=time+b.phase
  const walk=b.moving
  const frame=Math.floor(phase*(walk?22:4))%12
  const key=[b.type,walk,frame,blink,b.alert].join('/')
  let c=frames.get(key)
  if(!c){
    c=document.createElement('canvas')
    c.width=324
    c.height=234
    const stage=c.getContext('2d')
    if(b.type==='wolf'){
      stage.scale(.98,1.05)
      stage.translate(5,9)
    }else{
      stage.scale(1.05,1.05)
      stage.translate(4,6)
    }
    const draw=b.type==='wolf'?wolf:spider
    draw(artist(stage),walk,frame*stride,blink,b.alert)
    if(frames.size>=48)frames.delete(frames.keys().next().value)
    frames.set(key,c)
  }
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(b.left?-unit:unit,unit)
  ctx.imageSmoothingEnabled=true
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(c,-18,-26,36,26)
  ctx.restore()
}

export function alertMark(ctx,x,y){
  const {p,g,e}=artist(ctx)
  g(x,y-10,0,()=>{
    p('M-3 -7Q0 -9 3 -7L2 1H-2Z','#ffe178',ink,1.8)
    e(0,4.8,2.4,2.4,'#ffbf57',ink,1.7)
  })
}
