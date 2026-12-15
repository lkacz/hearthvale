// Hand-drawn wilderness. All brushes consume local artistic seeds. The
// underlying terrain, road samples and collision radii belong to frontier.js.
import {artist} from './illustration.js'

const tau=2*Math.PI
const choose=(rnd,list)=>list[Math.floor(rnd(list.length))]
function sheet(w,h=w){
  const c=document.createElement('canvas')
  c.width=w
  c.height=h
  return c
}

function shadow({ctx,e,rad},x,y,w,h){
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(1,h/w)
  e(0,0,w,w,rad(0,0,w,'#11233880','#152c455b','#153d3600'))
  ctx.restore()
}

// A clump of leaves has a single scalloped silhouette, a shaded body and
// sprays of individual sunlit leaves. The same brush grows moss and shrubs.
function tuft(a,rnd,c,x,y,r,tone=0){
  const {p,e,grad}=a
  const path=new Path2D()
  path.moveTo(x+r*.86,y)
  for(let i=0;i<11;i++){
    const angle=(i+.5)*tau/11,end=(i+1)*tau/11,d=r*(1.17+rnd(.22))
    path.quadraticCurveTo(x+d*Math.cos(angle),y+d*.78*Math.sin(angle),
      x+r*.86*Math.cos(end),y+r*.65*Math.sin(end))
  }
  p(path,grad(x-r*.2,y-r*.73,x+r*.22,y+r*.73,c[4+tone],c[2+tone],c[tone]),c[0],1.3)
  for(let i=0;i<12;i++){
    const angle=i*2.4,length=Math.sqrt(i/11)*r
    const px=x+Math.sin(angle)*length*.84,py=y+Math.cos(angle)*length*.6
    const j=Math.min(5,tone+Math.max(1,Math.floor(2.9-(py-y)/r*2+rnd())))
    const size=r*(.16+rnd(.09))
    for(let k=0;k<3;k++){
      const tilt=(k-1)*1.03+angle
      e(px+Math.sin(tilt)*size*.9,py-Math.cos(tilt)*size*.8,size*.53,size,
        c[k===1?j+1:j],null,0,tilt)
    }
  }
}

function trunk({p,line,grad}){
  p('M-9 -63Q-8 -36 -22 -47Q-16 -32 -8 -33Q-5 -9 -22 -2Q-8 -2 -5 -5L-9 4Q0 3 3 -5L11 1L11 -5L23 -2Q5 -9 8 -38Q19 -38 28 -55Q14 -44 8 -47L9 -63Z',
    grad(-10,0,9,0,'#a14829','#e69842','#a05125','#6b3428','#4b2b2c'),'#412334',2)
  line('M-5 -35Q-2 -10 -12 -6M-3 -18Q-1 -9 -5 -2M2 -26Q-1 -34 -2 -29M4 -16Q5 -10 12 -7','#ffcf69',1.6)
  line('M-2 -35Q-6 -23 -1 -26T-1 -33M2 -23Q0 -17 2 -12M-1 -8L-2 -5','#6a372a',1.4)
}

function oak(a,rnd,c,variant){
  trunk(a)
  for(const [x,y,r,d] of [[6,-44,27,0],[-25,-46,24,0],[32,-51,24,0],
    [5,-62,36,0],[-35,-66,22,1],[32,-75,22,1],[-17,-83,25,1],[15,-90,26,1],
    [4,-51,17,0],[-14,-65,20,1],[10,-71,18,1],[-6,-98,21,2]])
    tuft(a,rnd,c,x+rnd(9)-5,y+rnd(8)-4,r*(.83+rnd(.26)),d)
  if(variant%2===0)tuft(a,rnd,c,-15,-3,13,1)
}

function fir(a,rnd,c,snow){
  const {ctx,g,grad,p,line}=a
  trunk(a)
  for(let i=0;i<5;i++){
    const y=-22-17*i,w=48-i*7+rnd(4)
    g(0,y,0,()=>{
      ctx.scale(w/50,.78+i*.06)
      const branch='M0 -53Q15 -20 47 -10L37 -9L54 0Q43 1 32 -1L35 4L20 2Q20 5 25 8L10 6L2 12L-9 6L-23 8L-19 2L-32 4L-30 -2L-53 0L-39 -8L-47 -10Q-17 -21 0 -53Z'
      p(branch,grad(-33,-39,8,7,c[5],c[3],c[1],c[0]),c[0],1.8)
      for(const d of [-1,1])g(0,0,0,()=>{
        ctx.scale(d,1)
        p('M0 -51Q13 -26 46 -11L31 -13L40 -6Q24 -7 18 -13L21 -6Q15 -6 6 -16L8 -6L0 0',
          grad(2,-32,7,-4,c[6],c[d===1?3:5],c[d===1?2:4]),null)
        line('M9 -16Q15 -9 18 -6M28 -9L33 -5M21 -4L24 -3M2 -9L1 -5',c[3],2)
      })
      if(snow)p('M0 -53Q14 -26 38 -17Q48 -13 42 -10Q36 -7 28 -14Q25 -7 15 -13Q7 -7 4 -14Q-2 2 -10 -12Q-22 -8 -21 -16Q-30 -10 -38 -11T-36 -18Q-16 -25 0 -53',
        grad(-17,-34,6,-6,'#efffff','#fffefa','#a5d9ef'),null)
      line('M-28 -18Q-15 -24 -8 -32M-7 -26L-11 -21',c[6],2.1)
    })
  }
}

function palm({ctx,p,g,e,line,grad},rnd,c){
  p('M-17 1Q9 -31 -12 -77L-1 -74Q18 -23 7 1Z',grad(-7,-8,11,-8,'#fdb943','#bf6927','#70372a'),'#533332',2.3)
  for(let i=0;i<8;i++){
    const x=Math.sin((i+1)*.52)*6-5,y=-9*i
    line('M'+(x-8)+' '+(y-5)+'q8 6 16 -1','#7f4022',2)
  }
  for(const d of [-1,1])for(let i=0;i<5;i++)g(-4,-69,0,()=>{
    ctx.scale(d,1)
    ctx.rotate(-.97+i*.53+rnd(.13))
    ctx.scale(.72+rnd(.29),1)
    p('M0 1Q28 -43 65 6L50 -1L49 4L39 -4L39 0L29 -9L31 -3L21 -8L15 -4L17 -8Z',
      grad(18,-23,18,4,c[6],c[3],c[1]),c[0],1.5)
    line('M0 0Q25 -30 59 1',c[5],2)
  })
  for(const [x,y] of [[-12,-62],[0,-62],[-5,-54]])e(x,y,5.5,6.5,grad(x-5,y-6,x+2,y+5,'#ffb946','#a9472a','#572d2e'),'#48222a',1.6)
}

function plant(a,rnd,b,variant){
  const {ctx,g}=a
  shadow(a,11,0,56,17)
  shadow(a,1,1,21,7)
  const c=b.leaves
  g(0,0,0,()=>{
    ctx.scale(.91+variant*.032,.95-variant*.018)
    if(b.tree==='pine')fir(a,rnd,c,b.name==='Frostpine')
    else if(b.tree==='palm')palm(a,rnd,c)
    else oak(a,rnd,c,variant)
  })
}

function rock({ctx,e,p,line,g,grad},x,y,r,dry,snow){
  const c=dry?['#512536','#8f3d2c','#bc5d2d','#e88b42','#ffbb5d','#ffec9e']:
    ['#363241','#474760','#66687d','#9794a0','#cec2ba','#fff1d2']
  g(x,y,0,()=>{
    ctx.scale(r/25,r/25)
    e(1,2,27,8,'#1d24384d')
    p('M-24 -2L-21 -18L-12 -29L6 -32L19 -24L26 -4L16 4L-3 6Z',
      grad(-18,-28,9,3,c[4],c[3],c[1]),c[0],1.9)
    p('M-22 -10L-12 -27L6 -30L17 -23L-1 -17Z',grad(-9,-32,1,-17,c[5],c[4]),null)
    p('M-19 -9L-4 -15L-7 -9L-4 1L-14 -1ZM4 -16L17 -21L13 -12L16 -10L12 2L2 4Z',c[3],null)
    p('M-18 -9L-13 -8L-10 -3L-9 -8L-3 -14L-7 -15L-11 -12Z',c[4],null)
    line('M-13 -25L-8 -19L-5 -19L-3 -13M12 -6L8 -1',c[1],1.5)
    if(snow)p('M-23 -17Q-18 -31 -11 -31L4 -34Q14 -34 22 -21Q20 -15 12 -18Q0 -13 -3 -20Q-21 -10 -23 -17',
      grad(-4,-30,3,-17,'#ffffed','#b5ddfd'),null)
  })
}

function pond(a,rnd,b){
  const {p,grad,rad,g,ctx,e,line}=a,c=b.leaves
  const shore='M-77 -15C-70 -43 -47 -38 -42 -51C-23 -72 4 -62 12 -57C45 -53 74 -44 68 -19C89 -3 73 32 55 37C43 57 11 62 -8 53C-38 69 -69 51 -64 31C-87 17 -83 -1 -77 -15Z'
  shadow(a,4,0,95,78)
  p(shore,grad(0,-62,0,64,'#475237','#c29a52','#ffea8b'),'#627635',2)
  g(0,0,0,()=>{
    ctx.scale(.95,.91)
    p(shore,rad(-8,-11,75,'#126198','#078bad','#0fc1c5','#71eed4','#bdfff0'),'#faffed',1.8)
    ctx.clip(new Path2D(shore))
    for(let i=0;i<100;i++){
      const x=rnd(144)-72,y=rnd(104)-52
      e(x,y,.8+rnd(5),.5+rnd(.95),i%4?'#a0fff952':'#07719a49')
    }
    const a=grad(-58,-50,-15,-15,'#feffff42','#dfffff0d')
    p('M-51 -58L-97 29L-85 29L-38 -58ZM-24 -58L-81 70L-41 70L6 -58ZM18 -58L-35 70L-27 70L30 -58Z',a,null)
    for(let i=0;i<10;i++)g(rnd(110)-55,rnd(84)-42,0,()=>{
      line('M-6 0Q-1 1 4 0M6 0H9','#ddfffaaf',1.3)
      if(i%3===0)p('M0 -6L1 -1L6 0L1 1L0 6L-1 1L-6 0L-1 -1Z','#fffbea',null)
    })
  })
  for(let i=0;i<6;i++){
    const angle=Math.PI+.23*i+rnd(.23)
    rock(a,Math.cos(angle)*71,Math.sin(angle)*54,6+rnd(8),b.tree==='palm',b.name==='Frostpine')
  }
  for(const [x,y] of [[-60,34],[65,-26],[52,37],[-45,-41],[65,11]])g(x,y,0,()=>{
    for(let n=0;n<9;n++)g(rnd(11)-5,0,rnd(1.7)-.85,()=>{
      const h=7+rnd(15)
      e(0,-h/2,1.8,h/2,grad(0,-h,0,0,c[5],c[2],c[0]))
      if(n%4===0)e(0,-h,1.8,4.2,'#ac5529','#723930',.7)
    })
  })
  for(const [x,y] of [[21,31],[34,26],[45,-21],[-50,-6],[-37,0]])g(x,y,0,()=>{
    e(0,1.5,10,5,'#09527e87')
    p('M0 0L8 -3A10 5 0 1 0 10 0Z',grad(-6,-4,4,4,'#e1fc63','#76c92b','#2d9230'),'#0f7741',.8)
    if(rnd()<.6){
      for(let j=0;j<5;j++)g(0,-3,(j-2)*.7,()=>e(0,-3,2.1,4,grad(0,-7,0,0,'#fff6f5','#ff97ca','#dc4b8c')))
      e(0,-4,2.5,1.8,'#ffec78')
    }
  })
}

function camp(a,variant){
  const {p,e,line,grad,rad,g}=a
  const c=[
    ['#8c4631','#bd652d','#f79843','#ffd376','#fff9d2'],
    ['#8a2c2d','#c54128','#f67429','#ffbf4a','#fff3b1'],
    ['#34314d','#5f3d71','#9b6cb9','#ce9ddc','#ffd983'],
    ['#213646','#146462','#229588','#7dc690','#ffe885'],
    ['#3b2959','#415395','#548dc4','#8cc3ea','#ffd591']
  ][variant]
  const wood='#52262a'
  shadow(a,5,4,81,30)
  line('M22 -57V-93',wood,4.5)
  p('M23 -92C36 -98 42 -87 55 -90Q37 -76 24 -78Z',
    grad(22,0,52,0,'#a32138','#ffa03d','#dc3431'),wood,1.6)
  e(22,-94,3,3,'#ffd965',wood,1.3)
  p('M-21 -59Q0 -61 21 -71Q31 -38 61 -4L13 11Z',
    grad(8,-60,32,8,c[4],c[3],c[1],c[0]),wood,2.6)
  p('M-14 -53Q3 -56 21 -65Q26 -43 56 -7Q38 -14 22 -41L45 -5L22 1Z',c[3],null)
  line('M3 -63Q14 -29 39 1M-8 -60Q1 -26 25 2',c[1],1.7)
  p('M-20 -61Q-32 -22 -59 7Q-34 2 -20 9L17 11Q-6 -19 -20 -61Z',
    grad(-48,-14,-8,3,c[4],c[3],c[2]),wood,2.5)
  p('M-20 -46Q-22 -13 -44 5L4 7Q-15 -9 -20 -46Z',
    grad(-23,-22,-26,5,'#2e2032','#602126','#f47728'),wood,1.9)
  p('M-26 -34Q-28 -18 -53 2L-40 1Q-24 -11 -21 -34M-16 -32Q-12 -6 0 4L11 7Q-10 -10 -16 -32',
    c[4],c[1],1)
  for(const d of [-1,1]){
    g(-20,0,d*.046,()=>{
      line('M'+(-d*4)+' -69L'+(d*39)+' 11',wood,5)
      line('M'+(-d*4)+' -69L'+(d*39)+' 11','#d98547',2)
    })
  }
  line('M38 -36L74 10','#774432',2)
  line('M72 4L76 15',wood,4)
  g(41,12,0,()=>{
    for(const [x,y] of [[-12,9],[-1,11],[-7,1]]){
      p('M'+x+' '+y+'l16 -5q6 -3 4 -11l-20 6Z','#af5525',wood,2)
      e(x,y-5,6,6,'#ffd073',wood,2)
      e(x,y-5,3,3,'#c36a30')
    }
  })
  g(-20,-33,0,()=>{
    e(0,2,24,24,rad(0,2,24,'#ffc347c9','#ff861500'))
    p('M-5 5L-6 -3L0 -9L6 -3L5 5L0 8Z',grad(0,-5,0,5,'#ffe85e','#ffb43f'),wood,1.8)
    line('M-6 -3H6M-5 5H5',wood,1.5)
    e(0,0,2,4,'#fffdd1')
  })
}

function relic(a,rnd,b){
  const {p,grad,line,e,g}=a
  const dry=b.tree==='palm',c=b.leaves
  const top=dry?'#ffde87':'#fff4d1',base=dry?'#ad5339':'#6d6c78',mid=dry?'#f7a543':'#beb8ae'
  shadow(a,9,0,73,28)
  const stone=(x,y,w,h,ang=0)=>g(x,y,ang,()=>{
    const d=new Path2D()
    d.roundRect(-w/2,-h/2,w,h,2)
    p(d,grad(-w/2,-h/3,w/2,-h/6,top,mid,mid,base),'#483645',1.9)
    line('M'+(-w*.4)+' '+(-h*.33)+'h'+w*.64,top,2)
    line('M'+(-w*.42)+' '+(h*.34)+'h'+w*.76,base,1.5)
  })
  for(const d of [-1,1]){
    stone(d*31,-6,39,14)
    for(let j=0;j<3;j++)stone(d*31,-20-j*16,25,16)
    stone(d*31,-64,36,13)
  }
  p('M-43 -72C-40 -114 40 -114 43 -72H20Q0 -105 -20 -72Z',
    grad(-34,-92,21,-70,top,mid,base),'#483645',2.4)
  for(const d of [-1,1])line('M'+d*26+' -94l'+(-d*10)+' 15','#483645',2)
  stone(0,-92,21,24)
  p('M0 -101L7 -93L0 -85L-7 -93Z','#3c7976','#533745',1.6)
  p('M0 -98L4 -93L0 -91L-4 -93Z','#d4fff0',null)
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const x=s*28+i*5-7,y=-67+i*4
      g(x,y,0,()=>{
        line('M0 0Q-6 12 0 18T1 34',c[0],1.8)
        for(let j=0;j<8;j++)e(Math.sin(j*.72)*-3+(-1)**j*2,4*j,3,5,c[2+j%3],c[0],.4,(-1)**j*.6)
      })
    }
    tuft(a,rnd,c,s*32,-72,14,1)
  }
  stone(21,8,36,14,.2)
  stone(36,15,28,12,-.1)
  tuft(a,rnd,c,-41,0,18,0)
  tuft(a,rnd,c,-25,6,13,1)
}

function sign(a,x,y,dx,dy){
  const {p,grad,e,g,line}=a
  g(x,y,0,()=>{
    e(4,0,15,4,'#102b355c')
    p('M-3 0L-4 -46L3 -46L4 0Z',grad(-3,0,3,0,'#ffb83e','#c46625','#90312c'),'#59272a',2)
    e(-.6,-47,4,4,'#ffd164','#7c3e21',2)
    p('M-18 -35L-15 -41L14 -41L18 -35L16 -19L-16 -19Z',grad(0,-40,4,-21,'#ffd160','#b65421','#83302c'),'#56232a',2.2)
    line('M-13 -38H13M-13 -23H13','#ffc454',1.8)
    for(const d of [-1,1])e(d*12,-30,1.8,1.8,'#ffe49e','#763323',1.1)
    g(0,-30,Math.atan2(-dy,-dx),()=>{
      p('M-7 -2H0V-6L8 0L0 6V2H-7Z','#fff2ab','#7b3726',1)
    })
  })
}

function wildflowers(a,rnd,variant){
  const {e,g,line,p}=a
  const bloom=['#fffbe6','#ff85b4','#fcdd5f','#fffcfa','#bfadff'][variant]
  shadow(a,0,0,17,5)
  for(let n=0;n<10;n++){
    const x=rnd(24)-12,h=7+rnd(9)
    g(x,rnd(4)-2,rnd(1.7)-.85,()=>{
      p('M0 0Q1 -10 -6 -9Q-3 -8 0 0Q4 -8 7 -8Q3 -9 0 -3Z',n%2?'#284d30':'#659e1d',null)
      e(0,-2.5,1.3,4,n%3?'#619015':'#b7ce25',null,0,.4)
    })
    if(n%2)g(x,-h,0,()=>{
      line('M0 '+h+'Q3 3 0 0','#297037',1.2)
      const r=rnd(.8)+1.7
      for(let j=0;j<5;j++){
        const d=j*tau/5
        e(Math.sin(d)*r,Math.cos(d)*r,r*.68,r,bloom,null,0,-d)
      }
      e(0,0,1.36,1.36,'#ff951c')
    })
  }
}

// Feathered grain, highlights and small clusters of grass. Repeated as a
// translucent brush on the continuous lighting field, below the trails.
function grass(a,rnd,b){
  const {e,p,g}=a,c=b.leaves
  for(let i=0;i<460;i++){
    const x=rnd(124)-62,y=rnd(124)-62
    const light=rnd()<.56
    e(x,y,1+rnd(2),rnd(.9)+.4,light?'#ffffa638':'#3e532524',null,0,-.45)
    if(i%4===0)g(x,y,0,()=>{
      p('M0 0Q-1 -5 -4 -6Q0 -6 1 -2Q3 -7 7 -6Q4 -5 3 -2L7 -3L3 0Z',light?c[6]+'51':c[1]+'33',null)
    })
  }
}

// Ground and gateways share the same width, gravel and worn centre line.
function trail(a,rnd,points,b,gate=false){
  if(points.length<2)return
  const {ctx,e}=a,path=new Path2D()
  let prev
  for(const [x,y] of points){
    if(!prev || Math.abs(prev[0]-x)+Math.abs(prev[1]-y)>13)path.moveTo(x,y)
    else path.lineTo(x,y)
    prev=[x,y]
  }
  const [edge,base,light]=b.path
  if(gate){
    for(const [w,color] of [[53,'#698e2888'],[46,'#9fb836']]){
      ctx.strokeStyle=color
      ctx.lineWidth=w
      ctx.stroke(path)
    }
  }
  for(const [w,color] of [[37,b.leaves[2]+'4e'],[33,edge],[31,base],[27,light+'95'],[19,light+'68']]){
    ctx.strokeStyle=color
    ctx.lineWidth=w
    ctx.stroke(path)
  }
  // At atlas scale retain the complete track, thinning subpixel gravel.
  const overview=ctx.getTransform().a<=.5
  for(let i=1;i<points.length;i++){
    if(overview&&i%3!==0)continue
    const [x,y]=points[i],dx=x-points[i-1][0],dy=y-points[i-1][1]
    const len=Math.hypot(dx,dy)
    if(!len || len>9)continue
    for(const d of [-1,1]){
      const offset=d*(15+rnd(4))/len
      const u=x-dy*offset,v=y+dx*offset
      e(u,v,1+rnd(2),1+rnd(1.7),d<0?edge+'7a':base+'ba')
      if(i%2===0 && (gate || i+6<points.length && Math.hypot(x-points[i+6][0],y-points[i+6][1])<40)){
        e(u,v,1.2,3.8,b.leaves[3]+'c9',null,0,.57)
        e(u-2,v,1.1,2.7,b.leaves[5]+'bb',null,0,-.45)
      }
    }
    const px=x+rnd(19)-9,py=y+rnd(15)-7
    if(i%4){
      e(px,py,1+rnd(1.7),.6+rnd(.8),i%2?'#ffffffb0':edge+'9f')
    }else{
      const s=1.6+rnd(5),t=.5+rnd(.26)
      e(px,py+1,s,s*t,'#9b5729a1')
      e(px,py,s,s*t,'#f3d9b8',edge,.7)
      e(px-1,py-s*.26,s*.6,s*.19,'#fff5d5')
    }
  }
}

export function createLandscape({SIZE,biomes,gradients,randomStream,noiseField,chunk,terrainIndex,entrances,bendAt,inTown}){
  const brushes=new Map(),tiles=new Map()
  const groveColors=[
    biomes[5].leaves,
    ['#0a3340','#0c4e46','#12675a','#148063','#2e9f65','#67bf4b','#b6ec5b'],
    ['#124436','#315f2f','#568330','#96b624','#b5d627','#e1ef41','#fffc7e']
  ].map(leaves=>({tree:'oak',leaves}))
  let gateway,ground,area=0
  function brush(kind,index,v){
    if(kind==='flowers'||kind==='tent')index=0
    if(kind==='grass')v=0
    if(kind==='bush'||kind==='ruin'||kind==='pool'||kind==='ridge')v%=2
    if(kind==='tree')v%=3
    const key=kind+'/'+index+'/'+v
    if(brushes.has(key))return brushes.get(key)
    const b=biomes[index]||groveColors[index-biomes.length],rnd=randomStream(1831+291*index+v*1763+kind.charCodeAt(1))
    const [w,h,baseline]={
      flowers:[48,32,23],grass:[128,128,64],tree:[152,158,138],
      bush:[82,50,37],rock:[112,70,50],ridge:[166,114,80],
      pool:[192,162,85],tent:[180,136,104],ruin:[158,144,115]
    }[kind]
    const res=kind==='grass'?1:2
    const image=sheet(w*res,h*res)
    const a=artist(image.getContext('2d')),dry=index===3,snow=index===2
    a.ctx.scale(res,res)
    a.ctx.translate(w/2,baseline)
    switch(kind){
      case 'grass':grass(a,rnd,b);break
      case 'flowers':wildflowers(a,rnd,v);break
      case 'tree':plant(a,rnd,b,v);break
      case 'bush':
        shadow(a,0,0,38,10)
        tuft(a,rnd,b.leaves,-14,-9,16,0)
        tuft(a,rnd,b.leaves,16,-7,14,1)
        tuft(a,rnd,b.leaves,3,-15,17,1)
        break
      case 'rock':
        rock(a,1,1,22+v*3,dry,snow)
        rock(a,24,7,10,dry,snow)
        rock(a,-17,9,10,dry,snow)
        break
      case 'ridge':
        shadow(a,5,0,75,27)
        for(let i=0;i<8;i++)rock(a,rnd(87)-42,i*5-17,14+rnd(12)+(i<4?12:0),dry,snow)
        tuft(a,rnd,b.leaves,-26,13,16,1)
        break
      case 'pool':
        if(v)a.ctx.scale(-1,.94)
        pond(a,rnd,b)
        break
      case 'tent':
        if(v%2)a.ctx.scale(-1,1)
        camp(a,v)
        break
      case 'ruin':relic(a,rnd,b);break
    }
    const item={image,w,h,baseline}
    brushes.set(key,item)
    return item
  }
  function mark(ctx,kind,index,v,x,y,s=1){
    const {image,w,h,baseline}=brush(kind,index,v)
    ctx.drawImage(image,x-w*s/2,y-baseline*s,w*s,h*s)
  }

  function meadow(a,t,rnd){
    const {seed,cx,cy,index}=t,ctx=a.ctx
    // Only the low frequency light and moisture fields need interpolation.
    // Grass, flowers, trees and stone are painted at the tile's display scale.
    const span=SIZE/4
    const light=noiseField(t,16,458,span),texture=noiseField(t,4,701,span)
    const tones=[]
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)tones.push(gradients[terrainIndex(seed,cx+i,cy+j)])
    if(!ground)ground=sheet(span).getContext('2d')
    const data=ground.createImageData(span,span),pixels=data.data
    for(let y=0,n=0;y<span;y++)for(let x=0;x<span;x++,n++){
      const glow=light[n]-.5,cloud=texture[n]-.5
      const shade=Math.min(63,Math.max(0,36+glow*44+cloud*18+rnd(5)|0))
      const brushWidth=43+glow*22+cloud*14.5
      const u=Math.max(0,1-Math.min(x,span-1-x)/brushWidth)
      const v=Math.max(0,1-Math.min(y,span-1-y)/brushWidth)
      const h=u*u*(1.5-u),k=v*v*(1.5-v)
      const dx=x<span/2?-1:1,dy=y<span/2?-3:3
      const one=tones[4][shade],two=tones[4+dx][shade],three=tones[4+dy][shade],four=tones[4+dx+dy][shade]
      for(let j=0;j<3;j++)
        pixels[n*4+j]=(1-k)*((1-h)*one[j]+h*two[j])+k*((1-h)*three[j]+h*four[j])
      pixels[n*4+3]=255
    }
    ground.putImageData(data,0,0)
    ctx.drawImage(ground.canvas,0,0,SIZE,SIZE)
    for(let i=0;i<4;i++)for(let j=0;j<4;j++)mark(ctx,'grass',index,0,64+i*128,64+j*128)
    for(let i=0;i<(index===2||index===3?6:31);i++){
      const x=18+rnd(476),y=18+rnd(476)
      mark(ctx,'flowers',index,i%5,x,y,.6+rnd(.6))
    }
    trail(a,rnd,t.roads.map(p=>[p.x-cx*SIZE,p.y-cy*SIZE]),biomes[index])
  }

  function tile(seed,cx,cy,res){
    const key=[seed,cx,cy,res].join('/')
    const old=tiles.get(key)
    if(old){
      tiles.delete(key)
      tiles.set(key,old)
      return old
    }
    const t=chunk(seed,cx,cy),rnd=randomStream(t.key^2185)
    const image=sheet(SIZE*res)
    const a=artist(image.getContext('2d')),ctx=a.ctx
    ctx.scale(res,res)
    meadow(a,t,randomStream(t.key^872))
    const layer=[]
    for(let j=cy-1;j<=cy+1;j++)for(let i=cx-1;i<=cx+1;i++){
      const other=chunk(seed,i,j)
      for(const f of other.features){
        const x=f.x-cx*SIZE,y=f.y-cy*SIZE+(f.kind==='tree'?20:0)
        if(x<-130||x>SIZE+130||y<-90||y>SIZE+145)continue
        if(f.kind==='tree'&&f.variant>=3&&other.index!==3){
          const d=f.variant===3?-1:1
          layer.push({x:x+d*46,y:y-18,kind:'tree',index:other.index,v:1,s:.74})
          if([1,2,5].includes(other.index))layer.push({x:x-d*42,y:y-27,kind:'tree',index:other.index,v:2,s:.68})
        }
        const size=f.kind==='tree' ? .84+.16*Math.abs(Math.sin(f.x*.214+f.y*.395)) : 1
        layer.push({x,y,kind:f.kind,index:other.index,v:f.variant,s:size})
      }
    }
    for(let i=0;i<(t.index===3?4:14);i++){
      const x=43+rnd(426),y=41+rnd(436),wx=cx*SIZE+x,wy=cy*SIZE+y
      const near=(p,r)=>Math.abs(wx-p.x)<r && Math.abs(wy-p.y)<r
      if(t.roads.some(p=>near(p,49)) || t.features.some(f=>near(f,f.r+21)) || t.resources.some(p=>near(p,39)))continue
      layer.push({x,y,kind:'bush',index:t.index,v:i%5,s:.7+rnd(.4)})
    }
    for(const f of layer.sort((a,b)=>a.y-b.y))mark(ctx,f.kind,f.index,f.v,f.x,f.y,f.s)
    // Keep an atlas view or several recent screens at full size in memory.
    area+=image.width*image.height
    while(area>12*1024*1024 && tiles.size){
      const first=tiles.keys().next().value
      area-=tiles.get(first).width**2
      tiles.delete(first)
    }
    tiles.set(key,image)
    return image
  }

  function borders(){
    const image=sheet(1824,1392),a=artist(image.getContext('2d')),ctx=a.ctx
    const rnd=randomStream(9043)
    ctx.translate(144,224)
    const grove=[]
    const oak=(x,y)=>grove.push({x,y,index:choose(rnd,[0,4,6,6,7,7,7,8]),v:Math.floor(rnd(3)),s:.68+rnd(.53)})
    // The woodland skirt crosses the edge of the painting in irregular
    // clusters. Leave the chimney, two headwaters and all five paths clear.
    for(let x=-32;x<1570;x+=16+rnd(17)){
      if(Math.abs(x-617)>54 && Math.abs(x-190)>51){
        const roof=x>722&&x<907
        mark(ctx,'bush',7,1,x,roof?4:12+rnd(12),1.85)
      }
      if(Math.abs(x-993)>60 && Math.abs(x-256)>63)
        mark(ctx,'bush',7,1,x,1043+rnd(14),1.5)
    }
    for(let n=0;n<2;n++){
      for(let x=-15;x<1570;x+=32+rnd(28)){
        const roof=x>676&&x<926
        const rise=22*Math.sin(x*.025)+13*Math.cos(x*.041)
        if(Math.abs(x-617)>74&&Math.abs(x-190)>55)
          oak(x,roof?-45+23*n+rnd(22):-5+44*n+rise+rnd(29))
        if(Math.abs(x-993)>76&&Math.abs(x-256)>65)
          oak(x,1020+34*n+rise*.74+rnd(26))
      }
      for(let y=10;y<1112;y+=30+rnd(30)){
        if(Math.abs(y-281)>83&&Math.abs(y-767)>83)oak(-32+n*50+rnd(27)+Math.sin(y*.014)*15,y)
        if(Math.abs(y-586)>83)oak(1498+n*42+rnd(34)+Math.sin(y*.018)*17,y)
      }
    }
    for(const [x,y,d,r] of [[190,0,-1,35],[256,1024,1,52]]){
      ctx.save()
      ctx.translate(x,y)
      ctx.scale(1,d)
      ctx.beginPath()
      ctx.rect(-100,0,200,120)
      ctx.clip()
      mark(ctx,'pool',4,0,0,23)
      ctx.restore()
      a.g(x,y,0,()=>{
        ctx.scale(1,d)
        ctx.fillStyle=a.grad(0,-26,0,43,'#0ebbc300',[.33,'#07aac0'],'#0ea6bc','#0aaaba00')
        ctx.fillRect(-r-3,-26,2*r+6,69)
        for(let i=0;i<42;i++)a.e(rnd(2*r)-r,rnd(47)-15,1+rnd(6),.5+rnd(1),'#aafffbb3')
        for(const side of [-1,1]){
          for(let j=0;j<5;j++)rock(a,(r+6)*side,j*8,9+rnd(7),false,false)
          rock(a,(r+21)*side,2,17,false,false)
          oak(x+side*(r+52),y+79)
        }
      })
    }
    for(const t of grove.sort((a,b)=>a.y-b.y)){
      mark(ctx,'tree',t.index,t.v,t.x,t.y,t.s)
      const roof=t.y<92&&t.x>681&&t.x<922
      if(roof||rnd()<.63){
        const x=t.x+(rnd(28)-14),y=roof?Math.min(3,t.y+21):t.y+rnd(15)
        mark(ctx,'bush',choose(rnd,[4,6,7,7,8]),t.v,x,y,.68+rnd(.59))
        if(!roof&&rnd()<.64)mark(ctx,'flowers',0,Math.floor(rnd(5)),x+rnd(14)-6,y+5,.85)
      }
    }
    for(const {x,y,dx,dy,length,bend} of entrances){
      const xy=(i,s=0)=>{
        const offset=bendAt(i,dy,length,bend)+s
        return [x+2*(dx*i+dy*offset),y+2*(dy*i+dx*offset)]
      }
      // Feather each end so the hand-painted track and the biome's
      // trail both flow into the gateway, whatever the ground palette.
      const points=[]
      for(let i=-13;i<length;i+=2)points.push(xy(i))
      const [ex,ey]=xy(length)
      const left=Math.min(x,ex)-56,top=Math.min(y,ey)-56
      const path=sheet(Math.ceil(Math.abs(x-ex))+112,Math.ceil(Math.abs(y-ey))+112)
      const road=artist(path.getContext('2d'))
      road.ctx.translate(-left,-top)
      trail(road,rnd,points,{leaves:biomes[0].leaves,path:['#de9d57','#ffc279','#ffe0ac']},true)
      road.ctx.globalCompositeOperation='destination-in'
      road.ctx.fillStyle=road.grad(x-23*dx,y-23*dy,x+(2*length+3)*dx,y+(2*length+3)*dy,
        '#0000',[Math.min(.19,8/length),'#000'],[1-Math.min(.31,29/length),'#000'],'#0000')
      road.ctx.fillRect(left,top,path.width,path.height)
      ctx.drawImage(path,left,top)
      for(const d of [-1,1])for(let j=0;j<(dy?3:6);j++){
        const s=d*(j<3?23+rnd(5):40+rnd(7)),i=-16+(j%3)*16
        const [u,v]=xy(i,s)
        mark(ctx,'bush',j%2?6:0,j%2,u,v+10,.83)
        mark(ctx,'flowers',0,j%5,u+2,v+17,.84)
      }
      // Blend the shoulders with each neighboring biome around the sign.
      for(const d of [-1,1]){
        const [u,v]=xy(0,d*(dy?27:18))
        mark(ctx,'bush',7,1,u,v+(dy?11:d<0?6:23),.96)
        mark(ctx,'flowers',0,1,u+4,v+(dy?5:d<0?4:14),.84)
      }
      sign(a,...xy(2,17),dx,dy)
    }
    return image
  }

  return {
    draw(ctx,seed,x0,y0,x1,y1){
      ctx.save()
      ctx.imageSmoothingEnabled=true
      const scale=ctx.getTransform().a
      // Pick a stable detail level for the viewport even as a pan adds a row.
      const cells=(1+Math.ceil(ctx.canvas.width/(SIZE*scale)))*(1+Math.ceil(ctx.canvas.height/(SIZE*scale)))
      const res=(cells>42||scale<.62) ? .5 : scale>1.5&&cells<=12 ? 2 : 1
      for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
        if(inTown(i,j))continue
        ctx.drawImage(tile(seed,i,j,res),i*SIZE,j*SIZE,SIZE,SIZE)
      }
      ctx.restore()
    },
    gates(ctx){
      gateway??=borders()
      ctx.save()
      ctx.imageSmoothingEnabled=true
      ctx.drawImage(gateway,-144,-224)
      ctx.restore()
    }
  }
}
