// Individual eye colour, eyelid angle and proportions. Turned faces move the
// nose and compress the far eye. The hair and hat have their own silhouettes.
const irises=[
  ['#13434d','#269990','#9df6c7'],['#622530','#ab532a','#ffc268'],
  ['#183b31','#469047','#c8e36a'],['#442560','#9261bc','#edbef7'],
  ['#503022','#b36a26','#ffd479'],['#133e63','#1687a6','#a2ecf6'],
  ['#402439','#82432f','#e29457'],['#23425c','#4289a3','#96e3e3'],
  ['#4c1c2a','#bc502f','#ffd072'],['#283554','#298795','#83efda']
]
const ink='#342030'
const shapes=[1,.98,1.04,.95,.98,1.04,1.045,.98,.95,.96]
const gaze=[.95,1.04,.94,1.04,1.02,1,.92,.89,1.04,1.01]
const brows=[.13,-.04,.19,-.07,0,.03,.11,-.08,.14,-.07]
const freckles=new Set([0,2,5,6])
const lashes=new Set([1,3,4,7,9])
function eye(art,pose,sign){
  const {ctx,g,p,e,line,grad}=art
  const {style,index,colors:c,expression,side,blink,rest}=pose
  const start=(style+Math.floor(index/10)*3)%10
  const [shadow,mid,light]=irises[start]
  const sad=expression==='sad',hurt=expression==='dying',shock=expression==='shocked'
  const smile=expression==='happy',shut=hurt||rest||blink
  const far=side && sign===1
  const X=side?(far?166:116):(120+sign*(style===7?26:27))
  const Y=(style===7?116:115)+(far?-2:0)
  g(X,Y,0,()=>{
    ctx.scale(-sign*(far?.74:1)*gaze[style],gaze[style])
    const r=shock?-8:sad?-3:smile?-2:0
    const a=shock?-.08:(sad?-.36:hurt?.36:brows[style])
    // Brow bone and short tapered brows.
    g(1,-18+r,a,()=>{
      p('M-16 3Q-7 -7 8 -4Q14 -4 13 -1Q13 1 7 0Q-5 -2 -16 3Z',c.h,null)
      line('M-9 -1Q-3 -4 5 -3',c.i,1.25)
    })
    if(shut){
      if(hurt)line('M-11 -5L8 2L-10 6',ink,3.8)
      else{
        line('M-13 1Q-4 9 10 2',ink,3.7)
        line('M-8 7Q-2 10 4 7','#87383b66',1.8)
      }
      return
    }
    const tall=shock?1.21:smile?.89:(style===2||style===7) ? .91 : 1
    ctx.scale(1,tall)
    // Tinted whites, inked lid, an iris with a lower ring of reflected light.
    p('M-13 -2C-12 -17 10 -16 12 -2C14 9 8 13 0 13C-10 13 -15 7 -13 -2Z',
      grad(0,-12,0,13,'#c7a6a8','#fff5dc','#ffecd4'),'#803c443d',1.2)
    const dx=side?-sign*2:1.45
    g(dx,0,0,()=>{
      const k=shock?.70:1
      ctx.scale(k,k)
      e(0,0,9.3,11.8,grad(0,-8,0,11,ink,shadow,mid,light),ink,1.7)
      e(0,-.8,5.9,8.35,'#221928')
      line('M-5 7Q-1 11 5 7',light,1.65)
      e(-sign*3.4,-5.7,3.5,3.8,'#fffff8')
      e(sign*4,4,1.65,1.65,'#fff6df')
      e(-sign*3,8.1,1.1,1.1,'#fff5b7')
    })
    p('M-14 3Q-16 -2 -18 -7L-13 -6Q-9 -16 1 -15Q12 -14 13 -2Q9 -12 0 -11Q-10 -11 -14 3Z',ink,null)
    if(lashes.has(style)){
      p('M-10 -9Q-14 -10 -17 -14Q-16 -8 -12 -6M-13 -4L-20 -6Q-18 -1 -13 -1',ink,null)
      line('M-10 10Q-6 14 0 13','#78333f',1.55)
    }
    if(sad){
      e(-7,10,5.5,2.4,'#a5eaff','#478bb0',1)
      p('M-11 11Q-11 17 -14 21C-18 29 -6 30 -8 22Q-10 18 -9 12Z','#93deff','#4685a5',1)
      e(-12,22,1.5,2,'#ffffff')
    }
  })
}
function spectacles({ctx,g,e,line,grad},side){
  const gold=grad(78,92,155,134,'#9b4a2d','#ffe891','#bf6928','#ffeb8d')
  line(side?'M72 106L95 114M136 114Q144 109 150 113':'M58 107L72 115M113 114Q120 108 127 114M168 114L182 107','#5b3632',4.5)
  for(const s of [-1,1]){
    const x=side?(s>0?166:116):120+s*26
    g(x,118,0,()=>{
      if(side && s>0)ctx.scale(.77,.94)
      e(0,0,20,19,grad(-10,-13,7,17,'#ddfffc59','#d7feff0f','#c4f6fd4a'),'#633748',5.5)
      e(0,0,20,19,null,gold,3)
      line('M-15 -7Q-10 -16 -3 -15','#fffde8',2.45)
      e(10,12,2.5,1.6,'#ffffff96',null,0,-.55)
    })
  }
}
export function features(art,pose){
  const {p,e,g,ctx,line,grad,rad}=art
  const {side,style,colors:c,expression}=pose
  const sad=expression==='sad',hurt=expression==='dying'
  const cx=side?138:120
  // Ears and little gold studs appear between the hair and cheek.
  for(const s of [-1,1]){
    if(side && s>0)continue
    g(side?73:120+s*62,123,.32*-s,()=>{
      e(0,0,12,15,c.s,ink,3.4)
      e(1,1,7,9,c.r)
      line('M-3 -4Q3 -7 6 1',c.d,1.6)
      if([2,3,4,7,9].includes(style)){
        e(0,12,4,4,'#ffb733','#643137',1.6)
        e(-1,11,1.8,1.8,'#fff0bd')
      }
    })
  }
  g(cx,107,0,()=>{
    ctx.scale((side?.91:1)*shapes[style],1)
    const face='M-63 -16C-59 -56 -28 -65 0 -65C42 -65 65 -45 63 2L61 21C60 43 29 59 0 60C-27 60 -60 45 -62 20Z'
    p(face,rad(-12,7,78,c.l,[.62,c.s],[.85,c.d],'#7f3945'),ink,3.7)
    ctx.save()
    ctx.clip(new Path2D(face))
    p('M-66 -7Q-38 -6 -27 -16Q-15 -5 1 -8L-5 -18Q13 -6 35 -13L52 -3L70 -2V-75H-66Z','#78304326',null)
    for(const s of [-1,1]){
      g(41*s,27,0,()=>{
        ctx.scale(1.15,.63)
        e(0,0,19,19,rad(0,0,18,c.r,c.r+'00'))
        e(-2,1,4,1.7,'#fff7c87a')
        if(freckles.has(style)){
          e(-5,-1,1.55,2.2,'#92292897')
          e(5,-3,1.7,2.25,'#92292897')
          e(1,4,1.5,2.25,'#92292897')
          e(-11,-5,1.45,1.75,'#92292897')
        }
      })
    }
    // Individual cheek details sit beneath the eyes, tears and glasses.
    if(style===3){
      p('M-44 21Q-43 28 -38 28Q-43 29 -44 35Q-45 29 -50 28Q-45 27 -44 21Z','#fffce4','#bb6e65',.9)
      e(-35,32,1.5,1.5,'#fffada')
    }
    if(style===4)for(const s of [-1,1]){
      e(s*41,27,2,2,'#ffdea4')
      e(s*47,25,1.4,1.4,'#ffebc5')
    }
    if(style===8)for(const s of [-1,1])g(s*40,27,0,()=>{
      ctx.scale(s,1)
      p('M-2 0L13 -5L13 -1ZM-2 4L11 5L10 8Z','#fff3ce',null)
    })
    if(style===9)e(-38,30,1.6,1.6,c.h)
    line('M-39 44Q-25 55 3 55',c.l+'73',2.3)
    ctx.restore()
  })
  for(const s of [-1,1])eye(art,pose,s)
  if(style===7)spectacles(art,side)
  g(side?146:120,133,0,()=>{
    p('M-3 -2Q-2 -5 2 -3Q7 -1 3 1Q-2 4 -4 0',c.r,null)
    line('M-3 0Q0 3 4 0','#8c423e94',1.5)
    e(0,-2.5,2.5,1.4,'#fff7ceaf')
    if(hurt || sad)line('M-8 15Q-2 8 8 15','#6e2d38',3.3)
    else if(expression==='shocked')e(0,13,5.8,7.3,'#793042',ink,2.7)
    else if(expression==='happy'){
      p('M-13 8Q0 12 13 8C10 24 -9 25 -13 8Z','#793145','#612535',2)
      p('M-9 10Q0 12 10 10L8 13Q0 15 -7 13Z','#fff7db',null)
      p('M-5 18Q0 15 6 18Q0 22 -5 18Z','#ff8980',null)
    }else if(pose.rest)e(0,12,3,2,'#91454a')
    else{
      const smile=style===8?'M-10 10Q-6 17 0 11Q6 16 10 10':
        style===2||style===6?'M-9 12Q3 16 10 8':
        style===3||style===7?'M-6 11Q0 15 6 11':'M-8 11Q-2 17 9 10'
      line(smile,'#70303a',2.65)
      line('M-3 17Q0 18 2 17',c.l,1.9)
    }
  })
}
