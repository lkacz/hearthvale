// Headdresses share the cloth and trim swatches with the original sprites.
// Front and rear pieces sandwich the hair so broad brims and turned hoods
// can extend past the head without obscuring the face.
const ink='#352133',cream='#fff5cf',edge='#fff4c98c',shade='#2f173b42'
const brass='#994426'
const gold=({grad},x,y,r)=>grad(x-r,y-r,x+r,y+r,'#fffbc8','#ffdc66','#f09b31','#ffe69c')

function star(art,x,y,r){
  const {p,e,g}=art
  g(x,y,0,()=>{
    p('M0 -'+r+' Q1 -1 '+r+' 0 Q1 1 0 '+r+' Q-1 1 -'+r+' 0 Q-1 -1 0 -'+r+'Z',
      gold(art,0,0,r),brass,r*.12)
    e(-.6,-.9,r*.21,r*.21,'#fffdd1')
  })
}

function stitches({ctx,line},path,color=cream){
  ctx.save()
  ctx.setLineDash([3.5,4])
  line(path,color,1.55)
  ctx.restore()
}

// Pip wears a quilted riding hood. Kit's version adds a white fur ruff,
// dark ear tips and a little fox muzzle at the crown of the opening.
function foxEars({p,line,g,ctx,grad},{side,back,colors:{a,b,c,e}}){
  for(const sign of [-1,1]){
    const far=side && sign===1
    g(far?166:120+sign*53,51,sign*(far?.07:.15),()=>{
      ctx.scale(sign*(far ? .79 : 1),far ? .91 : 1)
      p('M-29 1 Q-10 -25 22 -41 C30 -45 35 -44 36 -35 Q42 0 29 32 Z',
        grad(0,-39,20,20,a,b,c,e))
      p('M-2 -22 Q17 -38 28 -40 Q36 -43 34 -24 L33 -13 L27 -22 L22 -15 L21 -26 L15 -18 L14 -23Z',ink,null)
      if(!back){
        p('M-12 0 Q5 -17 23 -24 Q30 -4 23 22Z',grad(0,-15,14,20,'#b7554b','#ffb17a','#fff2c6'),a,2.4)
        p('M-10 4 L-3 -5 L-2 -1 L13 -14 L10 -4 L20 -10 L16 1 L22 2 L21 14Z',cream,null)
      }
      line('M-17 -8 Q-5 -21 19 -34',edge,2.5)
    })
  }
}
function hood(art,pose,behind){
  const {p,grad,rad,g,e,line}=art
  const {style,side,back,colors:{a,b,c,e:light}}=pose
  const fox=style===8
  const outside='M60 167 C31 160 24 122 30 88 C35 53 60 23 105 19 Q119 16 131 19 C178 22 206 54 211 96 Q219 152 183 166'
  if(behind){
    p(outside+' Q120 181 60 167Z',a)
    return
  }
  if(fox)foxEars(art,pose)
  const opening=side?'Q202 165 205 144 C209 105 192 76 146 76 C85 76 66 110 86 166 Q77 173 60 167':
    'Q168 171 170 160 C198 114 179 78 120 78 C61 78 42 114 70 160 Q72 171 60 167'
  const shell=outside+(back?' Q120 181 60 167':opening)+'Z'
  p(shell,rad(84,39,132,light,c,b,a),ink,4.7)
  p('M38 85 C50 39 88 16 142 25 Q110 25 95 39 Q101 33 120 32 Q72 37 63 60 L71 56 Q47 68 38 85Z','#fff2b952',null)
  line('M46 63 Q65 33 94 29',edge,3.2)
  e(55,61,5,2,'#fff4cf9e',null,0,-.8)
  if(!fox){
    // Stiff fabric gathers above each shoulder.
    p('M35 113 Q32 140 51 152 Q42 139 43 118 Q41 129 35 113Z M181 163 Q206 151 209 115 Q202 138 185 144 Q196 144 181 163Z',shade,null)
    line('M32 98 Q34 122 42 129 M41 141 L48 150',edge,2.1)
  }
  const seam=side?'M103 20 Q72 33 59 72':'M120 20 Q116 42 120 66'
  line(seam,shade,2)
  if(!fox)stitches(art,side?'M110 21 Q80 41 65 74':'M114 22 Q110 43 114 64','#fff4c986')
  if(back){
    p('M34 110 Q53 164 112 157 C168 157 197 119 207 90 Q218 163 174 167 Q113 180 65 166 Q35 155 34 110Z',shade,null)
    line('M120 66 C134 125 110 138 119 170',shade,2)
    stitches(art,fox?'M115 25 C105 62 133 81 112 156':'M114 64 Q121 109 112 156','#ffe3aa9e')
    line('M47 135 Q117 177 195 132 M57 148 Q119 181 187 146',a,2)
    stitches(art,'M51 142 Q119 180 193 139')
    if(!fox)star(art,118,116,16)
    return
  }
  const rim=side?'M80 159 C59 110 86 70 145 70 Q205 70 208 125':
    'M64 158 C37 111 57 71 120 71 C183 71 203 111 176 158'
  line(rim,a,9)
  line(rim,fox?'#ffe9b7':c,5.6)
  if(!fox){
    stitches(art,rim)
    if(side){
      line('M41 113 Q44 83 66 66','#ffcd83',1.8)
      for(let i=0;i<3;i++){
        const x=44+i*i*2,y=103-i*12
        e(x-3,y-6,2.4,6.6,'#ffe599',null,0,-.38)
        e(x+7,y-1,2.5,6.6,'#ffb858',null,0,.96)
      }
      star(art,58,65,6)
    }
    const x=side?80:171
    g(x,77,side?-.28:.26,()=>{
      p('M0 6 Q-9 23 -18 26 L-16 17 L-26 16 Q-14 3 -12 0 M3 5 Q15 18 23 18 L17 11 L24 7 Q15 7 11 1',b,a,2.6)
      e(0,0,14,14,a,ink,2.7)
      e(0,0,12,12,'#773346',gold(art,0,0,12),2.2)
      p('M0 -16 L5 -6 L16 -5 L8 3 L10 14 L0 9 L-10 14 L-8 3 L-16 -5 L-5 -6Z',gold(art,0,-2,10),brass,2)
      p('M0 -15 L2 0 L15 -5 L0 2 L-9 13 L-2 0 L-14 -5 L0 -3Z',cream,null)
      e(-1,-2,2,2,'white')
    })
    return
  }
  // White temple patches flank two short embroidered arcs.
  g(side?145:120,60,0,()=>{
    p('M-57 8 Q-45 -8 -29 -3 Q-19 0 -7 12 L-29 9 L-27 4 Q-46 5 -57 8Z M50 6 Q42 -7 31 -4 Q20 -1 9 11 L27 9 L26 4 Q40 3 50 6Z',cream,null)
    line('M-41 -9 Q-32 -19 -20 -10 M17 -10 Q29 -18 37 -9',a,4)
    p('M-10 11 Q-11 5 -1 5 Q11 5 10 11 Q4 20 0 20 Q-4 19 -10 11Z',ink,ink,1)
    e(-3,9,3.5,1.8,'#ffb991')
  })
  const ruff=(x,y,flip)=>g(x,y,0,()=>{
    art.ctx.scale(flip*.93,.93)
    p('M6 -27 L15 -9 Q10 -3 26 -6 Q23 8 18 12 L24 11 Q20 31 1 36 Q-15 28 -19 11 L-11 15 L-14 1 L-3 6Z',
      grad(2,-16,11,32,'#fffef1','#ffeabf','#d48650'),ink,3)
    line('M0 26 Q-4 22 -7 14 M6 18 L11 8 M10 22 L13 18','#bc6449',2)
  })
  ruff(side?57:40,134,1)
  if(!side)ruff(200,134,-1)
}

// Feathers are drawn individually so that the shaft crosses the hat band.
function feather({p,line,grad,g},x,y,angle){
  g(x,y,angle,()=>{
    p('M1 0 C-9 -8 -23 -12 -29 -26 L-20 -24 Q-34 -33 -32 -55 Q-26 -45 -23 -44 L-26 -61 Q-8 -55 0 -41 L-1 -46 Q11 -35 7 -20 L13 -27 Q16 -13 1 0Z',
      grad(-22,-45,10,-10,'#fffef3','#fff9cd','#8ccfae','#608079'),ink,3.8)
    line('M-25 -45 Q-10 -36 2 6','#83574d',2.4)
    line('M-15 -37 L-19 -48 M-11 -30 L-23 -36 M-6 -22 L-6 -34 M-3 -14 L-14 -20','#c5a368',1.8)
  })
}
function cap(art,pose,behind){
  const {p,line,e,grad,rad,g}=art
  const {side,back,colors:{a,b,c,e:light}}=pose
  if(behind){
    e(114,84,97,26,a,ink,4.4,-.08)
    return
  }
  p('M39 79 Q18 66 40 47 Q68 16 117 20 C150 22 161 17 185 8 Q176 24 164 30 Q193 42 195 74 L161 79Z',
    rad(76,28,111,light,c,b,a),ink,4.4)
  p('M41 51 Q66 27 93 29 L84 25 Q117 26 145 24 Q134 28 103 34 Q66 36 41 51Z','#fffcce63',null)
  line('M169 38 Q156 32 131 36 M61 44 Q51 47 45 53',shade,2.4)
  p('M49 66 Q128 39 186 52 L194 69 Q122 62 47 84Z',grad(60,47,197,72,'#b56329','#ffeaaa','#ffb742','#ae552a'),a,3.1)
  line('M70 62 Q118 50 177 54',cream,2.4)
  p('M21 88 Q60 62 131 62 Q177 62 189 58 Q207 52 213 57 C211 78 193 92 156 87 Q80 80 21 93Z',
    grad(108,58,112,89,b,c,light,b),ink,4.3)
  line('M30 88 Q85 64 159 68 Q190 69 207 59',edge,3.4)
  stitches(art,'M37 88 Q102 74 157 81 Q188 85 202 72','#ffe7a483')
  const x=back?179:side?82:55
  g(x,75,0,()=>{
    if(back)art.ctx.scale(-1,1)
    feather(art,0,0,-.045)
    p('M2 -1 Q7 -19 25 -17 Q20 -2 2 -1Z',grad(2,-1,24,-15,b,light),a,2.2)
    line('M4 -2 L18 -12',cream,1.4)
    e(0,0,10,10,gold(art,0,0,11),ink,3)
    e(0,0,5.4,6.1,rad(-2,-3,8,'#fffa8a','#df5231','#7f1d3d'),brass,1.6)
    e(-2,-2,1.8,1.8,cream)
  })
}

// Luna's asymmetrical cone sits on a broad, dark, turned-up brim. Its
// crescent pin and the two drops are actual separate pieces of jewelry.
function witch(art,pose,behind){
  const {p,line,e,rad,g,grad}=art
  const {side,back,colors:{a,b,c,e:light}}=pose
  if(behind){
    e(120,88,109,29,grad(75,70,100,115,a,ink,a),ink,4.5,-.025)
    return
  }
  p('M39 78 Q51 54 65 44 C95 25 99 4 136 7 Q150 9 166 27 Q181 38 187 26 Q187 47 165 44 Q182 53 198 79Z',
    rad(94,23,88,light,c,b,a),ink,4.6)
  p('M64 50 C106 28 95 16 130 11 Q115 16 100 37 L114 32 Q106 43 90 49Z','#fff2c43b',null)
  line('M98 33 Q107 23 119 18',edge,2.8)
  line('M161 44 Q149 29 131 30 M149 42 Q138 37 125 38',shade,3.5)
  line('M90 44 L125 24 L142 28 M105 32 L117 37 L132 29','#fff9bd80',1.3)
  star(art,102,37,4.2)
  star(art,125,24,5.8)
  e(141,28,2.5,2.5,'#ffdf87')
  e(115,33,1.8,1.8,cream)
  e(139,16,1.2,1.2,cream)
  e(90,40,1.4,1.4,cream)
  p('M50 60 Q96 40 177 51 L193 69 Q125 59 42 79Z',grad(53,53,190,70,'#7c3e30','#d9853a','#ffe290','#cb7933','#722f3a'),ink,3.2)
  line('M60 59 Q114 45 176 54','#ffdf84',2)
  p('M11 92 C31 74 65 62 108 63 Q163 64 178 59 Q207 54 226 80 Q230 91 218 96 Q165 82 110 86 Q35 91 16 99 Q9 100 11 92Z',
    grad(120,60,122,94,b,c,light,b,a),ink,4.7)
  p('M26 86 Q61 65 105 67 Q122 67 150 66 Q105 69 81 74 L98 73 Q53 79 26 86Z',edge,null)
  line('M16 95 Q61 82 122 82 Q177 81 218 92','#ffd179',2.5)
  for(const [x,y] of [[49,83],[71,79],[92,77],[144,75],[179,72],[199,74]])e(x,y,1.5,1.5,cream)
  if(!back){
    g(side?105:75,61,.05,()=>{
      e(0,0,19,19,gold(art,0,0,20),ink,3)
      e(0,0,15,15,rad(-1,1,16,b,a,ink),brass,1.3)
      p('M3 -13 C-10 -7 -7 8 8 6 C-2 20 -18 3 -9 -9 Q-5 -13 3 -13Z',
        gold(art,-3,-5,9),null)
      star(art,6,-3,6)
    })
  }
  const x=back?205:side?31:37
  g(x,94,0,()=>{
    line('M0 0 L0 19',brass,3.7)
    line('M0 0 L0 19','#ffdb71',1.7)
    e(0,4,3.6,3.6,cream,brass,1.7)
    star(art,0,24,9.5)
    e(-.4,31,2,2,cream)
  })
}

function beanie(art,pose,behind){
  if(behind)return
  const {p,e,g,line,grad,rad}=art
  const {side,back,colors:{a,b,c,e:light}}=pose
  p('M37 78 C40 34 71 20 120 22 C171 21 200 47 200 80Z',rad(84,39,110,light,c,b,a),ink,4.6)
  // Curved raised ribs continue over the crown to the wool pompon.
  for(let i=-4;i<=4;i++){
    const left=side?88:120,x0=left+i*4,x1=120+i*17
    const path='M'+x0+' 28 Q'+(x1+i*3)+' 38 '+x1+' 71'
    line(path,shade,2.4)
    stitches(art,path,edge)
  }
  g(side?85:121,28,0,()=>{
    p('M-16 9 Q-26 -1 -16 -8 Q-16 -21 -5 -16 Q5 -24 9 -15 Q21 -15 17 -7 Q28 4 17 10 Q16 21 3 16 Q-9 23 -11 14 Q-20 17 -16 9Z',
      rad(-8,-9,28,'#fffdee','#fff1c1','#df996f'),ink,3.8)
    line('M-14 -1 Q-9 -4 -10 -9 M-2 -10 L2 -12 M6 12 Q9 7 11 8',cream,3.4)
    e(-7,1,2.6,3,'white')
  })
  p('M32 81 Q27 68 41 63 Q114 46 197 65 Q212 71 204 91 Q201 101 192 97 C173 85 80 77 41 98 Q30 97 32 81Z',
    grad(38,70,201,87,'#d28457','#fff1bd','#fff6da','#ffcf81','#b7614c'),ink,4.2)
  line('M42 67 Q110 50 193 68',cream,3.3)
  line('M42 92 Q119 68 194 92',brass,2.1)
  for(let i=-4;i<=4;i++){
    const x=119+18*i+(side?4:0)
    g(x,69+.57*i*i,i*.064,()=>{
      if(i%2===0){
        p('M0 -7 L7 0 L0 7 L-7 0 Z',b,a,1.3)
        e(0,0,2.3,2.3,cream)
      }else line('M-6 3 Q0 -3 0 -7 Q1 -2 6 3 M0 4 L0 6',b,2.5)
    })
  }
  if(!back){
    g(side?82:59,80,-.18,()=>{
      p('M-10 -10 L9 -10 L9 14 Q1 18 -10 14Z',grad(-10,-8,2,14,'#dc9154',brass,'#713334'),ink,2.3)
      line('M-6 6 L-1 -5 L5 6 M-3 6 L-1 1 L1 6',cream,1.8)
    })
  }
}
function straw(art,pose,behind){
  const {e,p,line,g,grad,rad}=art
  const {side,back,colors:{a,b,c,e:light,t,g:ribbon,f:dark}}=pose
  if(behind){
    e(120,87,108,27,grad(120,77,120,112,b,a,ink),ink,4,.028)
    if(side||back){
      g(back?185:44,76,back?-.15:.28,()=>{
        p('M-10 -4 Q-27 21 -10 45 L-4 35 L6 42 Q-4 19 14 2Z',grad(0,5,-4,45,t,ribbon,dark),ink,3)
      })
    }
    return
  }
  p('M49 73 C49 37 66 23 119 23 C166 22 188 38 192 75Z',
    rad(89,28,97,light,c,b,a),ink,4.3)
  line('M86 34 Q110 45 148 31 M70 40 Q101 54 148 40',shade,2.2)
  line('M71 37 Q82 29 104 29 M140 28 Q159 30 166 38',edge,2.6)
  stitches(art,'M60 48 C93 33 151 35 181 49',shade)
  stitches(art,'M61 52 C99 37 151 38 181 53',shade)
  p('M50 54 Q119 37 188 55 L192 74 Q117 61 47 73Z',
    grad(49,54,187,69,dark,ribbon,t,ribbon,dark),ink,3.2)
  line('M65 55 Q117 43 171 54','#ffddb584',2)
  p('M12 85 Q71 50 183 66 Q212 72 227 91 Q224 115 189 99 Q108 72 29 100 Q13 100 12 85Z',
    grad(102,61,103,103,b,c,light,c,b),ink,4.5)
  line('M17 86 Q98 51 203 81 L220 89 M29 95 Q110 67 193 94 L215 100',a,1.7)
  line('M45 79 Q96 64 150 71',cream,2.4)
  stitches(art,'M25 89 Q112 58 216 94',a)
  stitches(art,'M24 92 Q112 61 215 97',shade)
  g(back?170:side?77:56,67,.12,()=>{
    p('M1 -4 Q-19 -16 -21 -7 L-19 5 Q-17 10 -2 1 Q10 13 17 8 L20 -7 Q19 -14 1 -4Z',
      grad(-18,-5,18,4,dark,t,ribbon,t),ink,3)
    line('M-15 -4 L-3 0 L10 -1',dark,2)
    e(0,0,6,6,t,dark,2)
    if(back)return
    line('M0 5 Q-5 -12 8 -34',a,3)
    for(let i=0;i<4;i++){
      e(-6+i*i*.62,-6-i*7,3.25,6,light,a,1.3,-.6)
      e(4+i*i*.74,-7-i*7,3.25,6,light,a,1.3,.96)
    }
    e(7,-35,3.25,7,cream,a,1.5,.4)
  })
}

const designs={1:hood,2:cap,3:witch,5:beanie,6:straw,8:hood}
export function hat(art,pose,layer){
  designs[pose.style]?.(art,pose,layer==='behind')
}
