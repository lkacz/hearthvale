import {artist} from './illustration.js'

// All coordinates are in world units. Bake the stationary details once per
// variant, leaving moving parts and light on the live canvas.
const plates=new Map()
const ink='#442535',oak='#6b3429',ivory='#fff3c9',honey='#ffbf4e'
function brushes(ctx){
  const a=artist(ctx)
  function box(x,y,w,h,r,fill,stroke=ink,weight=.8){
    const path=new Path2D()
    path.roundRect(x,y,w,h,r)
    a.p(path,fill,stroke,weight)
  }
  const gold=(x,y,w,h)=>a.grad(x,y,x+w,y+h,'#fff2a1','#ffbc48','#be5427','#ffe989')
  const board=(x,y,w,h)=>a.grad(x,y,x+w,y+h,'#f1a459','#af5930','#71332b')
  const steel=(x,y,h)=>a.grad(x,y,x,y+h,'#fff3d3','#cab6aa','#967987','#56445a')
  return {...a,box,gold,board,steel}
}
function plate(ctx,key,x,y,width,height,paint){
  let tile=plates.get(key)
  if(!tile){
    tile=document.createElement('canvas')
    tile.width=width*6
    tile.height=height*6
    const c=tile.getContext('2d')
    c.scale(6,6)
    paint(brushes(c))
    plates.set(key,tile)
  }
  ctx.drawImage(tile,x,y,width,height)
}

function plank(a,x,y,u,v,size=3){
  const {g,box,board,line,e}=a
  const w=Math.hypot(u-x,v-y)
  g(x,y,Math.atan2(v-y,u-x),()=>{
    box(0,-size/2,w,size,.6,board(0,-size/2,0,size))
    line('M1 '+(-size*.2)+'q'+w*.43+' .4 '+(w-2)+' 0','#ffcf7366',.4)
    for(const n of [1.4,w-1.4])e(n,0,.5,.5,ink)
  })
}
function stonework(a,y,start,count,w,h){
  const {box,steel,line}=a
  for(let i=0;i<count;i++){
    const x=start+i*w
    box(x,y,w,h,1,steel(x,y,h),'#503845',.7)
    line('M'+(x+1)+' '+(y+1.3)+'h'+w*.5,ivory,.6)
    line('M'+(x+w*.82)+' '+(y+h)+'l-.9 -1 .4 -.8','#68425877',.5)
  }
}
function timberPile(a){
  const {box,board,e,line}=a
  for(let i=0;i<5;i++){
    const x=8+(i%2)*2+(i===4?5:0),y=94-i*4
    box(x,y,27,4.6,2,board(x,y,0,4))
    line('M'+(x+3)+' '+(y+2)+'q12 -.8 16 0','#82432f',.6)
    e(x+26,y+2.3,2.2,2.3,'#fec77a',oak,.8)
    e(x+26,y+2.3,1.2,1.2,null,'#c57344',.6)
  }
}
function chimney(a){
  const {box,line,e,grad}=a
  box(80,5,12,30,1,grad(80,5,92,5,'#ffe8b1','#db9770','#955254'),ink,1.3)
  for(let y=9;y<32;y+=4){
    line('M80 '+y+'h12m-'+(y%8===1?4:8)+' -4v4','#8d4034',.65)
    line('M81 '+(y+.6)+'h3','#ffcf9490',.7)
    e(82+(y%3)*3,y+1.7,.8,.5,'#ffdcaa99')
  }
  box(79,5,14,3,.6,'#864335')
  box(77.8,2,16.4,4,.9,grad(78,2,96,5,'#ffde8a','#d7572f','#9f302a'),ink,1.1)
  box(79,1,14,2,.8,'#543242',oak,.8)
}

const roofs=[
  ['#ffd078','#f87938','#bc3430','#772637'],
  ['#bcf2fa','#679cd8','#3a5296','#392e66'],
  ['#dcf67c','#84c453','#258771','#124657']
]
function shingles(a,x,y,w,h,topWidth,palette,rows){
  const {ctx,p,grad,line}=a
  const r=w/2,u=topWidth/2
  const shape=new Path2D('M'+(x-u)+' '+y+'H'+(x+u)+'Q'+(x+r-13)+' '+(y+h*.66)+' '+(x+r)+' '+(y+h)+'Q'+x+' '+(y+h+5)+' '+(x-r)+' '+(y+h)+'Q'+(x-r+13)+' '+(y+h*.66)+' '+(x-u)+' '+y+'Z')
  const [light,mid,dark,deep]=palette
  p(shape,deep,ink,2.5)
  ctx.save()
  ctx.clip(shape)
  const dy=h/rows
  for(let j=rows;j>0;j--){
    const bottom=y+j*dy+.15
    const dir=j%2?0:4.5
    for(let i=0;i<=Math.ceil((w+8)/9);i++){
      const left=x-r-6+9*i+dir
      const color=grad(left,bottom-dy,left+1,bottom,(j+i)%7===0?dark:deep,mid,(i*j)%5?mid:light,(i+j)%3===0?deep:dark)
      p('M'+left+' '+(bottom-2)+'l1 -9h7l1 9q-.5 2.5 -4.5 2.5t-4.5 -2.5Z',color,deep,.65)
      line('M'+(left+1.5)+' '+(bottom-2.2)+'q.5 1.6 3.4 1.6',light,.6)
    }
  }
  p(shape,grad(x-r,y,x+r,y+h,'#ffef9f50','#fbc98b00','#350b373b'),null)
  ctx.restore()
  p(shape,null,ink,1.4)
  boxRidge(a,x-u-1,y-2,topWidth+2,palette)
}
function boxRidge(a,x,y,w,palette){
  const {box,grad,line}=a
  box(x,y,w,4.3,1.5,grad(0,y,0,y+4.3,...palette),ink,1.1)
  for(let j=1;j<w;j+=8)line('M'+(x+j)+' '+y+'q-1 2 0 4',palette[3],.65)
}

function flowerBox(a,x,y,rose=true){
  const {g,e,box,board}=a
  g(x,y,0,()=>{
    box(-8,0,16,5,1,board(0,0,0,5),ink,.9)
    box(-9,-.6,18,2,.5,'#fcad50',oak,.65)
    for(let i=0;i<11;i++){
      const x=-7.5+1.5*i,y=-1+Math.sin(i*1.6)
      e(x,y,1.7,2.8,i%2?'#b8da55':'#5fbc67','#19585b',.5,i*1.9)
      if(i%2){
        e(x,y-1.5,1.5,1.5,rose?'#ff6480':'#fff39c',rose?'#ad394c':'#b45328',.42)
        e(x-.3,y-1.9,.7,.7,'#fff4c4')
      }
    }
  })
}
function windowPane(a,x,y,circular=false){
  const {g,box,p,grad,line,e}=a
  g(x,y,0,()=>{
    const glass=grad(0,-7,0,7,'#694268','#67b8d5','#ffefae')
    if(circular){
      e(0,0,7,7,'#f89d45',ink,1.4)
      e(0,0,5.4,5.4,glass,oak,.9)
      line('M0 -5.3v11M-5.3 0H5.3',oak,1.3)
      line('M-3 -1l2 -2',ivory,.75)
    }else{
      box(-9,-9,18,18,2.5,'#a0472e',oak,1.2)
      box(-7,-7,14,14,1.5,glass,ink,1)
      p('M-6.5 6V-6.4H-3Q-5.5 -2 -5 5ZM6.5 6V-6.4H3Q5.5 -2 5 5Z','#fff2c9c7',null)
      line('M0 -7V7M-7 0H7',oak,1.4)
      line('M-3 -1.5l1 -1M1.5 4l2 -2','#fffbbe',.8)
      box(-10,-10,20,2,.5,'#ffc056',oak,.8)
      box(-10,7,20,2,.5,'#ffc056',oak,.8)
    }
  })
}

function doorway(a,id){
  const {p,grad,box,e,line,rad}=a
  const color=id===2?'#336873':id===1?'#ba6740':'#b34c37'
  p('M47 93V72a13 13 0 0 1 26 0V93Z',grad(47,68,72,86,'#ffcc7b','#9c492b','#6f3226'),ink,1.3)
  p('M50 92V72a10 10 0 0 1 20 0V92Z',grad(50,65,57,98,'#662630',color,color,'#6d322d'),ink,1.4)
  for(let i=53;i<69;i+=3.5)line('M'+i+' 67V91','#451f2d85',.75)
  e(60,71,5.5,5.5,'#f3a342',ink,1)
  e(60,71,4,4,rad(59,73,6,'#fff6b8','#ff992e','#9b3544'),oak,.6)
  line('M60 67v8M56 71h8',oak,.9)
  for(const y of [78,87]){
    box(49.5,y,6,1.6,.6,'#463042')
    e(54.5,y+.7,.5,.5,honey)
  }
  e(66.5,82,1.7,1.7,honey,ink,.8)
  e(66,81.4,.7,.7,'#fff7c0')
  for(let i=0;i<3;i++){
    const w=12+i*2
    box(60-w,91+i*3,2*w,4,1,a.steel(0,91+i*3,4),ink,.6)
  }

}

function blossoms(a,x,y,variant){
  const {p,e,g,grad}=a
  const bloom=['#ff4076','#ffce46','#fff4cc'][variant]
  g(x,y,0,()=>{
    for(let i=0;i<5;i++){
      const dx=i*3-6,h=3+3*Math.sin(i*.68+x)**2
      e(dx,-h/2,4,h,grad(0,-h*1.5,0,3,'#cfdf5a','#57954d','#175252'),'#285633',.5)
      for(let j=0;j<3;j++){
        g(dx+j-2,-h,Math.sin(i*8+j*4)*1.6,()=>{
          p('M0 0Q-2 -2 0 -4Q2 -2 0 0','#9aca4d','#396338',.23)
        })
      }
    }
    for(let i=0;i<6;i++)g(i*3-7,-3.5+Math.sin(i*2.7+x)*3.2,0,()=>{
      e(0,0,1.8,1.8,bloom,'#ad483c',.4)
      e(-.4,-.4,.8,.8,ivory)
    })
  })
}

function lamp(a){
  const {e,p,line,box,rad,grad}=a
  line('M76 56h-4v8',ink,1.2)
  e(72,62,1.6,1.6,null,oak,.75)
  box(68.9,65,6,8,1,grad(72,65,72,73,'#ff9b24','#fffcb3','#ff7b13'),ink,1)
  line('M72 65v8M69 72h6',oak,.65)
  p('M68 65L72 62L76 65Z','#633743',ink,.8)
  e(72,74,1.2,1.2,honey,ink,.5)
  e(72,69,11,11,rad(72,69,11,'#fffeae','#ffb42669','#ff660000'))
}

function gable(a,id){
  const {p,grad,e,g,line}=a
  const peak=[20,14,24][id]
  const timber='M32 56Q48 42 60 '+peak+'Q73 42 88 56L83 60Q68 46 60 '+(peak+9)+'Q52 46 37 60Z'
  p('M38 61V52L60 '+(peak+5)+'L82 52V61Z',grad(60,peak,60,61,'#bf5e39','#ffe2ad','#fcb661'),oak,1)
  for(const s of [-1,1]){
    plank(a,60+s*7,42,60+s*17,54,2.4)
    plank(a,60+s*20,53,60+s*16,92,3.8)
  }
  plank(a,39,55,81,55,4)
  p(timber,grad(60,peak,60,60,...roofs[id]),ink,1.4)
  line('M34 56Q48 43 60 '+(peak+2)+'Q73 43 86 56',roofs[id][0],1.2)
  windowPane(a,60,44,true)
  lamp(a)
  if(id===1){
    e(60,31,4,4,'#4d5187',ink,.9)
    p('M61 27A3.8 3.8 0 1 0 64 32Q58 33 61 27',ivory,oak,.5)
    for(const s of [-1,1])for(let i=0;i<4;i++){
      const x=60+s*(30+i*5),y=51-(i%2?1:0)
      line('M'+x+' '+y+'v'+(i%2?4:7),honey,.7)
      twinkle(a,x,y+(i%2?4:7),2.6,ivory)
    }
  }else if(id===2){
    for(const s of [-1,1]){
      g(60,0,0,()=>{
        a.ctx.scale(s,1)
        line('M25 51Q36 65 47 50Q50 58 47 63','#365633',1.8)
        for(let i=0;i<9;i++){
          const x=26+i*2.4,y=51+7*Math.sin(i*.39)
          e(x,y+1.3,1.6,2.4,i%2?'#b8da55':'#5fbc67','#19585b',.5,i*1.9)
          if(i%3===0)e(x,y,1.4,1.4,'#ffeaba','#c7593f',.55)
        }
      })
    }
  }else{
    for(const x of [44,76])e(x,54,1.2,1.2,honey,oak,.6)
  }
  g(60,peak+1,0,()=>{
    p('M-3 0L0 -5L3 0L0 5Z',honey,oak,.9)
    e(0,-1.3,1,1,ivory)
  })
}
function cottage(a,stage){
  const {p,e,g,box,grad,board}=a
  const id=stage<3?0:stage-3
  e(63,94,58,8,'#20213444')
  e(58,94,48,7,'#2c221968')
  p('M13 86L19 52H101L107 86V92H13Z','#804333',ink,1)
  for(let i=0;i<6;i++)box(15,53+i*6,90,6,1,board(0,53+i*6,0,6),oak,.7)
  stonework(a,86,12,10,9.6,6)
  stonework(a,91,10,10,10,5)
  if(stage===0){
    for(const x of [14,100])for(const y of [44,81])box(x,y,6,9,1,board(x,y,6,0))
    stonework(a,51,14,9,10.2,5)
    for(const x of [12,98])for(let i=0;i<4;i++)stonework(a,56+i*8,x,1,9,8)
    timberPile(a)
    stonework(a,88,74,3,7,5)
    stonework(a,84,76,2,7,5)
    return
  }
  if(stage>1){
    box(15,46,90,41,1,grad(0,46,0,88,'#9b4537','#e39a55','#ffe9b6','#ffd98f'),ink,1.5)
    for(let i=0;i<15;i++){
      const y=61+i%5*5
      box(17+(i*29)%80,y,3+i%3,2,1,'#da694d45',null)
    }
  }
  for(const x of [15,42,78,105])plank(a,x,47,x,88,4.2)
  plank(a,14,86,106,86,4)
  if(stage<3){
    for(const x of [15,42,78,105])plank(a,x,51,60+(x-60)*.59,14,3.6)
    plank(a,33,13,87,13,4)
    plank(a,10,50,110,50,4)
    plank(a,18,85,40,52)
    plank(a,80,85,104,52)
    plank(a,25,30,95,30)
    plank(a,12,58,104,58)
  }
  if(stage>1){
    for(const x of [28,92]){
      windowPane(a,x,69)
      if(stage>2)flowerBox(a,x,80,id!==1)
    }
    if(stage>2){
      doorway(a,id)
      for(const x of [13,34,86,105])blossoms(a,x,94,(id+x)%3)
    }
    plank(a,8,50,112,50,6)
    chimney(a)
    if(stage===2){a.ctx.save();a.ctx.beginPath();a.ctx.rect(50,0,70,100);a.ctx.clip()}
    shingles(a,60,12,112,36,[63,52,69][id],roofs[id],5)
    if(stage===2)a.ctx.restore()
    else {
      p('M8 50Q60 57 112 50L105 59Q60 55 15 60Z','#54203538',null)
      gable(a,id)
    }
  }
  if(stage<3){
    g(45,34,.31,()=>{
      for(let y=0;y<63;y+=7)plank(a,0,y,11,y,2)
      plank(a,0,-3,0,65,2.5)
      plank(a,11,-3,11,65,2.5)
    })
    timberPile(a)
    if(stage===2)plank(a,49,61,72,61,3)
  }
}

export function paintHouse(ctx,x,y,stage,progress){
  plate(ctx,'cottage'+stage,x-62,y-102,124,106,a=>{
    a.ctx.translate(2,2)
    cottage(a,stage)
  })
  if(progress<1){
    const {box}=brushes(ctx)
    box(x-34,y+6,68,9,4,'#1c2033','#d6ab67',1)
    if(progress>0)box(x-32,y+8,64*progress,5,2.5,'#ffce72',null)
  }
}

function coffer(a,camp){
  const {p,e,g,line,box,grad,gold}=a
  const slats=camp?['#399eaa','#366283','#333667']:['#fc9e3f','#bf4c29','#702c32']
  box(3,19,66,39,5,grad(0,19,0,58,...slats),ink,2.7)
  for(const y of [34,43,51]){
    line('M5 '+y+'h62',ink,1.5)
    line('M7 '+(y+1.6)+'h58',slats[0],.9)
    for(let i=0;i<3;i++)line('M'+(7+i*19)+' '+(y+4)+'q3 1 11 -.5',slats[2],.6)
  }
  p('M2 25Q2 4 15 2H57Q70 4 70 25V29H2Z',grad(0,2,1,28,slats[1],slats[0],slats[1],slats[2]),ink,2.6)
  for(const y of [7,15,22]){
    line('M6 '+y+'H66',slats[2],1.3)
    line('M6 '+(y+.9)+'H66',slats[0],.9)
  }
  for(const side of [-1,1]){
    g(36,0,0,()=>{
      a.ctx.scale(side,1)
      p('M12 2H21Q31 7 30 25H23Q24 6 12 2Z',gold(24,2,0,22),oak,1)
      box(23,29,7,27,1,gold(23,29,7,0),oak,1.4)
      p('M13 52L29 37V53Z',gold(22,39,3,15),oak,1)
      for(const [x,y] of [[22,6],[26,15],[26.5,35],[25,48]])e(x,y,1.5,1.5,ivory,oak,.8)
    })
  }
  box(2,51,68,6,2,gold(0,51,0,6),ink,1.5)
  box(1,23,70,7,2,gold(0,23,0,7),ink,1.6)
  p('M36 17L49 25L46 39L36 45L26 39L23 25Z',gold(25,21,21,16),ink,2.3)
  e(36,30,8,9,'#ffcc4f',oak,1.2)
  e(36,28,3.4,3.4,ink)
  p('M35 28H37L39 35H33Z',ink,null)
  line('M7 25h11M8 53h21M47 54h15',ivory,1.1)
  p('M13 1L14 8L21 9L14 10L13 16L12 10L6 9L12 8Z','#fff7cc',null)
}

export function paintChest(ctx,x,y,w,h,camp){
  ctx.save()
  ctx.imageSmoothingQuality='high'
  ctx.translate(x,y-h)
  ctx.scale(w/72,h/60)
  plate(ctx,camp?'camp':'vault',-36,0,72,60,a=>coffer(a,camp))
  ctx.restore()
}

function shrine(a){
  const {p,box,g,e,grad,gold,line,rad,steel}=a
  a.ctx.translate(46,78)
  e(0,-53,20,20,gold(-10,-73,20,40),ink,1.8)
  e(0,-53,17,17,rad(0,-53,19,'#268cb2','#15447e','#211f53'),oak,1)
  e(0,-53,14,14,null,'#ffc252',.7)
  for(let i=0;i<16;i++){
    g(0,-53,i*Math.PI/8,()=>{
      if(i%4===0){
        p('M-3 -18L0 -23L3 -18L0 -12Z',gold(-2,-21,5,8),oak,.7)
        e(0,-18,1.2,1.7,'#3cfbe4',oak,.4)
      }else if(i%2===0)p('M-1.6 -16L0 -19L1.6 -16L0 -10Z',honey,oak,.5)
      else e(0,-15.4,.75,.75,ivory)
    })
  }
  for(let i=0;i<3;i++){
    const y=-6-6*i,s=41-5*i
    box(-s,y-2,2*s,7,2,steel(0,y-3,9),ink,1.4)
    for(let n=-2;n<=2;n++)line('M'+(n*s/3-i%2*4)+' '+(y-.8)+'v5','#755d77',.6)
    box(-s+.4,y-2,2*s-.8,2.4,.8,'#fff0c8',null)
  }
  for(const s of [-1,1]){
    for(const x of [30*s,15*s]){
      box(x-4,-35,8,19,1,grad(x-4,-30,x+4,-30,'#c7b8ae','#fff0da','#c6bdcb','#766085'),ink,1.2)
      line('M'+x+' -30v10','#967792',.8)
      for(const y of [-35,-22])box(x-5,y,10,3,.8,gold(x-1,y,2,3))
      box(x-6,-19,12,4,1,steel(x,-19,4))
    }
    g(30*s,-37,0,()=>{
      p('M-7 -3H7Q6 3 0 3T-7 -3Z',gold(-6,-3,9,6),ink,1.2)
      box(-7.5,-4,15,2.5,1,gold(0,-4,0,2.5))
      e(0,0,1.5,1.4,'#e34147',oak,.6)
    })
  }
  box(-20,-30,40,4,1,gold(-16,-30,32,1))
  box(-23,-39,46,9,1.8,steel(0,-39,9),ink,1.5)
  box(-23,-39,46,3,1,ivory,oak,.8)
  p('M-10 -38H10V-13L0 -6L-10 -13Z',grad(-10,-30,10,-10,'#ed4983','#84256f','#411e62'),ink,1.3)
  line('M-9 -36V-14L0 -7L9 -14V-36',honey,1)
  p('M0 -33L6 -23L0 -14L-6 -23Z',gold(-3,-29,6,12),oak,.7)
  p('M0 -29L3 -23L0 -18L-3 -23Z','#3ff4eb','#104e80',.9)
  e(-.4,-24,.9,1.3,'#ecffff')
  e(0,-7,1.5,1.5,honey,oak,.7)
  p('M-10 -41Q-8 -35 0 -35T10 -41Z',gold(-7,-41,15,1),oak,1.1)
  e(0,-41,10,2,'#763c44',honey,1)
}

export function paintShrine(ctx,x,y){
  ctx.save()
  ctx.imageSmoothingEnabled=true
  ctx.imageSmoothingQuality='high'
  ctx.translate(x,y)
  const {e}=artist(ctx)
  e(3,-1,48,11,'#21203666')
  plate(ctx,'altar',-46,-78,92,80,shrine)
  ctx.restore()
}

function twinkle(a,x,y,r,color){
  a.g(x,y,0,()=>{
    a.ctx.scale(r,r)
    a.p('M0 -1Q.05 -.08 .75 0Q.06 .09 0 1Q-.06 .09 -.75 0Q-.05 -.08 0 -1',color,null)
  })
}

export function shrineLights(ctx,x,y,t,lastAt){
  const a=brushes(ctx)
  const {g,e,p,grad,rad}=a
  g(x,y,0,()=>{
    for(const x of [-30,30]){
      g(x,-41,Math.sin(t*7+x)*.13,()=>{
        e(0,-6,25,25,rad(0,-6,25,'#ffec70ee','#ff813177','#ff602100'))
        p('M-5 0Q-8 -4 -4 -10L-3 -7Q0 -11 -1 -17Q6 -12 4 -6L6 -8Q7 -2 5 0Q0 3 -5 0',grad(0,-14,0,0,'#ff9927','#ff7021','#ff4826'),'#ffb833',.6)
        p('M-3 0Q-5 -3 0 -10Q0 -6 3 -5Q7 2 -3 0',grad(0,0,0,-8,'#ffffd3','#ffe250'),null)
      })
      for(let i=0;i<3;i++){
        const age=(i/3+t*.84)%1
        e(x+3*Math.sin(age*5+i),-50-age*13,1-age,2-age*2,honey)
      }
    }
    const cy=-53+Math.sin(2.7*t)*1.8
    e(0,cy,26,26,rad(0,cy,26,'#d8ffff','#4cffd987','#42edff00'))
    for(let i=0;i<4;i++)g(0,cy,i*Math.PI/2+.79,()=>e(0,8,.95,1.9,'#aafff8'))
    twinkle(a,0,cy,11,'#80ffff')
    twinkle(a,0,cy,8,'#ffffe5')
    const age=t-lastAt
    if(!Number.isFinite(lastAt)||age<0||age>=2.4)return
    const f=age/2.4
    ctx.globalAlpha=1-f*f
    e(0,-37,102,102,rad(0,-37,102,'#ffffc4e6','#ffc43874','#ffb42700'))
    for(let i=0;i<20;i++){
      const angle=Math.PI*i/10+f*.8
      const d=18+70*(1-(1-f)**3)
      const u=Math.cos(angle)*d,v=Math.sin(angle)*d*.35
      twinkle(a,u,v-3,4,i%2?honey:ivory)
      twinkle(a,u*.73,v-42-(42+i%5*11)*f,4+i%3,i%2?'#99fff5':ivory)
    }
  })
}

function workshop(a,kind){
  const {p,box,g,e,grad,gold,line,board,steel}=a
  a.ctx.translate(30,58)
  e(1,-2,23,4,'#291d3970')
  box(-19,-7,38,7,1.8,steel(0,-7,7),ink,1.1)
  if(kind==='pump'){
    box(-11,-17,13,13,2,board(-11,-16,13,0))
    box(-9,-36,9,20,1,grad(-9,-32,0,-32,'#1f3969','#68d9e3','#32799c','#204268'),ink,1.3)
    for(const y of [-34,-19,-10])box(-12,y,15,4,1,gold(-11,y,14,0))
    p('M0 -29H9Q16 -29 16 -21V-17H10V-21Q10 -23 7 -23H0Z',gold(0,-29,0,9),ink,1.3)
    p('M-3 -35L-16 -40L-23 -22L-20 -21L-14 -34L-4 -31Z',board(-10,-41,0,10),ink,1.2)
    e(-5,-33,3,3,honey,ink,1)
    box(4,-9,16,6,2,steel(0,-9,6))
    e(12,-8.5,7,1.6,'#50d5eb','#195b85',.7)
    return
  }
  if(kind==='mill'||kind==='granary'){
    p('M-16 -5L-11 -33H11L16 -5Z',grad(-15,0,15,0,'#dfa05e','#ffedb9','#d98349','#974538'),ink,1.4)
    for(const y of [-26,-15,-7])box(-15,y,30,3,1,board(0,y,0,3))
    box(-5,-14,10,12,2,board(-5,-14,10,3))
    e(2,-7,1,1,honey)
    if(kind==='granary'){
      for(const x of [-10,-6,6,10])plank(a,x,-22,x,-16,1.8)
      for(const s of [-1,1])g(s*11,-11,.38*s,()=>{
        line('M0 5V-12',oak,1.7)
        for(let i=0;i<5;i++)e(i%2?-1.4:1.4,-4-i*2,1.7,3,honey,oak,.5,i%2?-.7:.7)
      })
    }
    shingles(a,0,-44,34,14,5,kind==='mill'?roofs[0]:['#fffdb8','#ffca49','#ba5526','#673233'],2)
    return
  }
  if(kind==='greenhouse'){
    p('M-20 -3V-26L0 -43L20 -26V-3Z',grad(-14,-42,10,-8,'#ceffff','#39c7c3','#2c688b'),ink,1.4)
    for(let i=0;i<6;i++){
      const x=-14+i*5.5,h=7+Math.sin(i*1.3)**2*8
      line('M'+x+' -6v-'+h,'#316d3f',1)
      for(let j=0;j<4;j++)e(x+(j%2?1.8:-1.8),-8-h*j/4,1.9,3.4,
        grad(x,-14-h*j/4,x,-5-h*j/4,'#e1f74b','#73d936','#217363'),'#176968',.5,j%2?.85:-.85)
      e(x,-8-h,2.1,2.1,'#ff6549','#8d302c',.6)
      e(x-.4,-9-h,.7,.7,'#ffe7b0')
    }
    for(const x of [-19,-10,0,10,19])line('M'+x+' -6V'+(-42+Math.abs(x)*.84),'#fff7cd',1.45)
    p('M-20 -6L-8 -36L-2 -40L-12 -6ZM2 -6L11 -33L15 -29L6 -6Z','#ffffff59',null)
    plank(a,-22,-25,0,-44)
    plank(a,0,-44,22,-25)
    for(const y of [-5,-25])plank(a,-21,y,21,y)
    return
  }
  if(kind==='bakery'){
    box(7,-40,8,19,1,board(7,-40,8,0))
    box(5,-41,12,4,.8,board(5,-41,0,4))
    p('M-19 -6Q-20 -33 0 -33T19 -6Z',grad(0,-33,0,-6,'#ffc075','#d94d2b','#87383a'),ink,1.5)
    for(const y of [-26,-21,-16])line('M-13 '+y+'h26','#873633',.8)
    p('M-12 -6Q-12 -23 0 -23T12 -6Z',grad(0,-21,0,-4,'#38243d','#972634','#ff8d21'),'#ffb979',1.8)
    for(const x of [-5,0,5]){
      e(x,-9,2.7,4.2,grad(x,-13,x,-6,ivory,'#ffbe39','#b93918'),oak,.5,.18)
      line('M'+(x-1)+' -11l2 -1m-2 3l2 -1','#d96029',.7)
    }
    stonework(a,-6,-20,6,6.6,4)
  }else if(kind==='clinic'){
    box(-17,-29,34,25,1,grad(-17,-27,15,-8,'#ffdea4','#fff4d5','#ffbd77'),ink,1.3)
    for(const x of [-15,15])plank(a,x,-26,x,-6)
    shingles(a,0,-40,42,12,24,roofs[2],2)
    box(-7,-16,14,12,1,board(-7,-16,15,0))
    e(0,-23,10,10,ivory,'#763b2e',1.3)
    line('M0 -29V-17M-6 -23H6','#e54346',4.4)
  }
}

function rotor(a){
  const {g,e,line,box,board}=a
  a.ctx.translate(27,27)
  for(let i=0;i<4;i++)g(0,0,i*Math.PI/2,()=>{
    box(-.4,-24,7.2,17,.6,ivory,oak,.9)
    for(let j=0;j<4;j++)line('M0 '+(-23+j*4)+'h6','#d78b40',.7)
    box(-1.6,-24,2.8,24,.4,board(-1,-18,2,0),ink,.85)
  })
  e(0,0,4,4,'#af5030',ink,1.2)
  e(0,0,2.3,2.3,honey,oak,.7)
}

export function paintWorkshop(ctx,x,y,kind,t){
  ctx.save()
  ctx.translate(x,y)
  ctx.imageSmoothingEnabled=true
  ctx.imageSmoothingQuality='high'
  plate(ctx,kind,-30,-58,60,62,a=>workshop(a,kind))
  const a=brushes(ctx)
  if(kind==='mill'){
    ctx.translate(0,-29)
    ctx.rotate(t*.65+.64)
    plate(ctx,'sails',-27,-27,54,54,rotor)
  }else if(kind==='pump'){
    a.e(13,-13+(t*15)%6,1.3,2.4,'#bdfbff','#258fb4',.5)
  }else if(kind==='bakery'){
    for(let i=0;i<4;i++){
      const age=(t*.45+i/4)%1
      ctx.globalAlpha=.78*(1-age)
      a.e(11+Math.sin(age*5+t)*3+age*7,-42-age*28,3+age*4,4+age*3,'#fff5df')
    }
  }else if(kind==='clinic'){
    const age=t*.58%1
    ctx.globalAlpha=Math.sin(age*Math.PI)
    a.g(-13,-36-age*22,0,()=>a.line('M-4 0H4M0 -4V4','#b9ffdf',2.4))
  }else for(let i=0;i<2;i++){
    ctx.globalAlpha=Math.max(0,Math.sin(t*2.7+i*Math.PI))
    twinkle(a,i?11:-12,i?-36:-26,6,kind==='greenhouse'?'#d8ffff':'#fff4aa')
  }
  ctx.restore()
}
