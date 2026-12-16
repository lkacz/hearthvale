// Hand-drawn garments for the 240 × 280 illustrated villagers. Local x=0
// is the spine. Legs articulate separately so the supporting sole stays
// planted while the head and shoulders rise and fall.
const ink='#352133',rim='#fff4c8',bronze='#743532'
const gold='#ffc762',ivory='#ffefd2',shadow='#260e3a40'
const star='M0 -7 Q1 -2 6 0 Q1 1 0 7 Q-1 1 -6 0 Q-1 -2 0 -7Z'

export function outfit(art,pose){
  const {ctx,p,e,line,grad,rad,g}=art
  const {style,side,back,phase,walk,rest,carry,bob,colors:c}=pose
  const stride=walk?Math.sin(phase):0
  const swing=walk?Math.cos(phase):0
  const sway=walk?Math.sin(phase-.58):0
  const coat=grad(-39,155,37,219,c.e,c.c,[.74,c.b],c.a)
  const trim=grad(-37,170,34,205,c.u,c.t,[.71,c.g],c.f)
  const leather=grad(-30,192,30,225,'#d78445','#92402f','#512639')
  const silk=grad(-24,178,15,223,'#fff5ce','#ffca61','#c26832')
  const cream=grad(-26,181,24,222,'#fffae0','#ffdca5','#c18875')
  const skirt=[1,3,4,7,9].includes(style)
  const dark=style===3 || style===7
  const mitten=style===5 || style===8

  function leg(sign){
    const s=sign<0?1:-1
    const front=s*stride*(back?-1:1)
    const lift=walk?Math.max(0,swing*s):0
    const hip=sign*(side?11:16)
    const x=sign*(rest?29:side?(walk?4:11):18)+(side?26*front:2*sign*lift)
    const y=rest?275:(side?(sign<0?275:270)-11*lift:274+front*2-10*lift)
    const knee=hip+(x-hip)*.6+(side?lift*9:sign*(rest?8:1))
    const path='M'+hip+' '+(217+bob)+' Q'+knee+' '+(235+bob-5*lift)+' '+x+' '+(y-14)
    line(path,ink,28)
    line(path,skirt?c.f:'#493346',21)
    line(path,skirt?c.t:'#674257',12)
    g(x,y,side?(.09*front-.22*lift):0,()=>{
      if(!side)ctx.scale(sign,1)
      if(rest && !side)ctx.scale(1.05,.87)
      const boot=dark || style===4 || style===9?grad(-12,-19,16,0,c.a,c.b,c.c,'#462438'):
        grad(-16,-28,18,-7,'#542336','#9f4d32','#ad643a','#462438')
      p('M-13 -29 L11 -29 L13 -14 Q24 -12 23 -4 Q22 1 3 1 L-10 0 Q-17 -2 -15 -10Z',boot,ink,4)
      p('M-14 -7 Q5 -3 23 -7 L23 -3 Q22 2 3 2 L-12 1 Q-16 0 -14 -7Z','#513043',ink,2.7)
      line('M-7 -14 Q2 -19 12 -14','#692837',3)
      line('M8 -12 Q13 -14 17 -10',skirt?c.e:'#efac66',2.4)
      if(!back && !rest && !skirt)line('M-3 -17 L4 -10 M-3 -10 L4 -17','#edb675',1.8)
      p('M-15 -32 Q0 -29 14 -33 L14 -24 Q4 -18 -14 -22Z',
        mitten?grad(-10,-30,10,-20,ivory,'#ce957b'):skirt?grad(-13,-28,12,-24,c.f,c.t,c.g):
          grad(-13,-28,12,-24,'#7f3834','#d68a4e','#803936'),ink,3)
      line('M-8 -28 Q-1 -26 9 -28',mitten?rim:skirt?c.u:'#ecad69',1.8)
      e(8,-23,3.8,3.8,gold,bronze,1.8)
      if(rest && !side){
        e(5,-9,15,10,'#593444',ink,3)
        line('M-5 -11 Q1 -15 12 -12 M-4 -6 L13 -7','#a36449',2)
      }
      if(side && sign>0)e(2,-16,15,12,'#34134033')
    })
  }

  // Sleeves start at each shoulder. The inner arm swings against the
  // leading foot, with a folded elbow while carrying an object.
  function arm(sign){
    const holding=carry && sign===1 && !back
    const reach=holding?(side ? .77 : .45):rest ? .03 : side ? .12+.59*stride : .29+.14*stride
    const angle=-sign*reach
    const bend=holding?(side?44:36):rest?43:48+(side?0:sign*stride*5)
    const x=side?(sign<0?-19:32):sign*32
    g(x,170+bob,angle,()=>{
      if(sign<0)ctx.scale(-1,1)
      const sleeve=grad(-16,3,17,28,c.a,c.c,c.e,c.b)
      const fold=style===3 || style===4
      const glove=mitten?grad(-9,bend-5,10,bend+6,'#a6442e','#da7541','#872d33'):
        rad(4,bend-4,17,c.l,c.s,c.d)
      g(0,bend,holding ? .65 : rest ? .2 : 0,()=>{
        p('M-9 -9 Q0 -13 9 -8 Q16 3 8 9 Q3 14 -6 10 Q-14 6 -9 -9Z',glove,ink,3.7)
        p('M-4 -5 Q-11 -7 -12 0 Q-12 5 -6 5 L-3 3',glove,ink,2.4)
        line('M3 8 Q6 7 7 5',mitten?'#ffbf6a':c.r,1.5)
      })
      g(0,0,0,()=>{
        ctx.scale(1,(bend-4)/44)
        p(fold?'M-13 3 Q0 -13 12 2 C19 10 11 20 24 32 Q12 46 -20 40 L-12 14Z':
          'M-13 3 Q-7 -9 5 -3 Q19 2 14 17 L12 38 Q2 43 -13 37Z',sleeve,ink,4)
        p(fold?'M-8 9 L-1 29 L-15 37Z':'M-10 10 Q-9 23 3 23 L-10 32Z',c.b,null)
        line('M8 7 Q11 11 9 15',rim+'94',2.4)
        if(style===2 || style===6 || style===0){
          p('M-13 22 Q0 26 13 20 L14 37 Q4 44 -12 39Z',
            grad(-12,26,15,29,'#5d2739','#b45937','#9a4a31'),ink,3)
          line('M-8 28 Q1 31 12 26','#f7a851',2)
          e(5,32,2.5,2.5,gold)
        }else if(fold){
          p('M-18 33 Q4 35 21 25 L24 33 Q11 45 -20 40Z',c.t,ink,2.8)
          line('M5 5 L5 16 L14 24',c.u,2)
          e(5,20,2.6,2.6,c.u)
        }else{
          p('M-13 30 Q1 33 14 28 L15 38 Q4 44 -14 39Z',mitten?cream:c.t,ink,3)
          line('M0 34 L11 32',mitten?rim:c.u,2.5)
          if(style===9){
            p('M2 14 C9 4 15 15 3 23 C-12 17 -5 5 2 14Z',ivory,c.a,1.9)
            e(3,18,2,2,gold)
          }
        }
      })
    })
  }
function mantle(){
    if(style===8){
      // A soft fox tail swung behind the coat.
      g(back?18:-23,211,(back?.22:.06)+sway*.10,()=>{
        if(back)ctx.scale(-1,1)
        p('M9 10 C-28 41 -85 4 -78 -64 Q-72 -51 -60 -51 L-63 -62 Q-20 -50 -17 -11 Q-9 -2 9 -7Z',
          grad(-58,-42,-35,16,c.e,c.c,c.b,c.a),ink,4)
        p('M-77 -63 Q-72 -52 -60 -51 L-62 -60 Q-40 -53 -34 -44 L-42 -37 L-39 -25 L-49 -30 L-57 -16 L-61 -24 L-70 -18 Q-82 -39 -77 -63Z',cream,ink,3)
        line('M-60 -12 Q-49 4 -36 2',c.e,3)
      })
    }
    const cape=style===1 || style===2 || style===3 || style===7
    if(!cape)return
    g(side?-8:0,161,.06*sway+(side?.13:0),()=>{
      p('M-28 1 C-39 4 -38 48 -65 70 Q-54 74 -44 71 Q-33 82 0 80 Q36 81 53 73 Q31 45 32 6Z',
        grad(-45,0,45,68,c.b,c.a,'#301a3b'),ink,4)
      line('M-56 68 Q-47 71 -42 66 Q-27 79 4 75 Q25 75 37 73',c.g,3)
    })
  }

  function hem(){
    g(0,208,.055*sway,()=>{
      if(rest)ctx.scale(1.09,.75)
      const silkFold=grad(-41,9,47,19,c.a,c.c,c.b,c.c,c.b,c.a)
      if(style===3){
        p('M-32 -6 Q-37 25 -55 40 Q-29 54 0 43 Q30 54 55 40 Q39 21 32 -6Z',silkFold,ink,4)
        p('M0 0 L12 46 L0 42 L-12 46Z',c.a,ink,2.4)
        line('M-45 38 Q-30 45 -14 40 L-6 7 M6 7 L14 40 Q30 45 45 38',gold,3.8)
        for(const x of [-27,27])g(x,28,0,()=>p(star,ivory,null))
      }else if(style===2 || style===8){
        p('M-31 -5 L-45 22 L-30 29 L-20 23 L-5 36 L8 25 L18 33 L31 23 L38 28 L45 21 L30 -6Z',silkFold,ink,4)
        line('M-37 20 L-31 23 L-23 13 M-18 17 L-6 29 L7 18 M14 20 L18 25 L36 14',c.t,3)
      }else if(skirt){
        p('M-28 0 Q-38 15 -50 31 Q-42 42 -26 39 Q-14 46 0 42 Q17 45 27 38 Q41 42 50 31 Q37 18 28 0Z',cream,ink,4)
        p('M-29 -6 Q-33 6 -51 28 Q-39 38 -26 32 Q-15 41 0 36 Q13 41 26 32 Q41 37 51 28 Q33 7 30 -6Z',silkFold,ink,3)
        p('M-17 1 L-32 31 L-25 29Z M13 5 L26 32 L20 30Z M0 4 L-6 35 L-1 35Z',shadow,null)
        line('M-43 26 Q-37 31 -24 26 Q-12 35 0 30 Q13 35 24 26 Q37 31 43 26',c.t,3.5)
        if(style===9){
          for(let n=-2;n<=2;n++)g(n*12,4-Math.abs(n*2),-n*.25,()=>{
            p('M-10 0 Q-11 20 0 25 Q10 19 10 -1Z',grad(0,3,1,25,c.b,c.c,c.e),c.a,2)
            line('M0 7 L0 18',c.e,1.8)
          })
        }else if(style===1 || style===4){
          p('M-18 -3 Q-19 13 -25 24 Q-6 37 22 28 L17 -3Z',style===4?trim:cream,c.a,2.8)
          line('M-17 22 Q-4 30 16 24',style===4?c.u:c.c,2.5)
          if(style===4)g(0,15,0,()=>p(star,gold,null))
          else p('M0 15 C7 7 11 17 0 23 C-11 17 -8 7 0 15Z',c.c,c.a,1.3)
        }
      }else{
        p('M-30 -6 L-41 22 Q-23 30 -6 29 L0 21 L6 29 Q27 30 41 22 L30 -6Z',silkFold,ink,4)
        if(style===5){
          p('M-39 13 Q-5 27 39 13 L42 23 Q19 35 0 28 Q-26 33 -42 23Z',cream,ink,3)
          line('M-29 19 L-22 25 L-13 22 M11 22 L20 25 L27 19',c.g,2)
        }else line('M-35 18 L-13 23 L-8 15 M8 15 L13 23 L35 18',c.g,3)
      }
    })
  }

  function clasp(y,gem){
    // Faceted metal rim and cut stone.
    g(0,y,0,()=>{
      p('M-11 0 L0 -11 L11 0 L0 13Z',silk,bronze,2.5)
      p('M-6 0 L0 -6 L6 0 L0 7Z',gem,c.a,1.4)
      e(-1,-3,2.1,2.1,rim)
    })
  }
  function belt(){
    const sash=style===4 || style===9
    p('M-33 200 Q-1 208 33 200 L35 213 Q5 223 -35 213Z',sash?trim:leather,ink,3.8)
    line('M-29 205 Q0 211 29 205',sash?c.u:'#ea9554',2.4)
    if(back)return
    if(sash){
      g(17,213,-.27+.14*sway,()=>{
        p('M0 -3 Q6 7 15 13 L13 28 L2 21 L-4 26 L-6 1Z',trim,c.a,2.8)
        line('M2 3 L6 17',c.u,2)
      })
      clasp(211,c.t)
    }else{
      p('M-9 206 L9 206 L9 219 L-9 219Z M-4 210 L-4 215 L4 215 L4 210Z',gold,bronze,1.9)
      line('M-6 208 L2 208',rim,1.8)
      e(-22,210,2,2,gold)
      if(style===7){
        line('M-17 211 Q-2 245 22 212',bronze,4)
        line('M-17 211 Q-2 245 22 212',gold,2.6)
        g(22,210,.17*sway,()=>{
          line('M0 0 L0 11',gold,3)
          e(0,15,8.5,9,gold,ink,2.5)
          e(0,15,5.8,5.8,ivory,bronze,1.3)
          line('M0 11 L0 15 L4 16',ink,1.6)
        })
      }
      if(!side && (style===0 || style===2 || style===6 || style===8)){
        g(26,215,-.17-.14*sway,()=>{
          p('M-11 -7 Q-16 7 -10 15 Q-2 22 11 15 Q16 10 11 -7Z',grad(-10,-5,9,14,'#dc8143','#6a2a27'),ink,2.8)
          p('M-11 -7 L12 -7 L12 1 Q2 12 -12 1Z','#ce7742',ink,2.4)
          e(0,4,3.5,3.5,gold,bronze,1.7)
        })
      }
    }
  }
function tunic(){
    p('M-25 156 Q0 147 25 156 L40 170 Q32 185 32 205 L-32 205 Q-31 184 -40 170Z',coat,ink,4)
    if(back)return
    p('M-34 165 Q-28 192 -18 197 L-29 204Z M30 167 L27 195 L13 201 L31 204Z',shadow,null)
    if(style===6){
      // A leather garden apron and stitched patch pocket.
      p('M-26 169 L-15 169 L-13 185 L14 185 L19 164 L29 166 L23 194 L29 232 Q-3 243 -30 232 L-22 187Z',leather,ink,3)
      line('M-23 228 Q-3 233 21 228 M-13 189 L13 189','#f2a765',2.4)
      e(-16,185,3,3,gold)
      e(16,185,3,3,gold)
      line('M-5 231 L9 221 M0 227 L0 222 M2 226 L8 228 M6 223 L7 219 M8 223 L12 224',gold,2.3)
      return
    }
    if(style===1 || style===7){
      p('M-21 166 L0 203 L21 166Z',cream,c.a,3)
      line('M-9 183 L8 189 M9 183 L-8 189 M-5 193 L5 197 M5 193 L-5 197',style===7?c.g:c.b,2.4)
      for(const x of [-18,18]){
        e(x,188,3,3,gold,bronze,1.4);e(x,198,3,3,gold,bronze,1.4)
      }
    }else if(style===4 || style===9){
      p('M-27 163 L14 190 L22 184 L-17 157Z',trim,c.a,2)
      p('M25 161 Q14 182 -23 203 L-11 206 Q21 187 35 166Z',trim,c.a,2)
      line('M29 166 Q21 181 -13 202',c.u,2)
    }else if(style===0 || style===2 || style===8){
      line('M0 173 L0 204',c.a,3)
      for(const y of [187,197])e(4,y,2.8,2.8,gold,bronze,1.3)
      p('M18 167 L32 168 L-23 211 L-32 201Z',leather,ink,3.3)
      line('M21 171 L-26 204','#ffc06d',2.3)
    }else if(style===3){
      p('M-29 170 Q-19 201 0 202 Q18 201 29 170 L0 157Z',c.a,null)
      line('M-22 173 Q0 214 22 173 M-25 177 Q0 226 25 177',gold,2.1)
    }else if(style===5){
      line('M-28 190 L-19 199 L-9 190 L1 199 L11 190 L21 199 L29 192',c.u,3)
    }
  }

  function collar(){
    if(back)return
    if(style===0 || style===6 || style===5){
      // A folded scarf with a bouncing loose end.
      g(-25,173,.14*sway-.12,()=>{
        p('M-4 -9 C-10 6 -17 22 -31 26 L-15 34 Q-4 33 4 2 L5 -3Z',trim,ink,3)
        line('M-9 24 Q-11 28 -21 29',c.u,2)
      })
      p('M-36 154 C-22 170 9 170 34 153 L36 170 Q13 183 -7 183 Q-26 181 -36 171Z',trim,ink,3.8)
      line('M-23 169 Q-4 177 15 170',c.u,3.2)
      if(style===6)line('M-14 175 L-9 179 M9 177 L13 173 M19 173 L23 169','#ffcd88',2.8)
      if(style===5){
        p('M-36 164 Q-19 170 7 172 Q24 169 37 161 L34 176 Q27 181 15 179 L11 184 L2 181 Q-19 190 -37 176 L-32 174Z',cream,ink,3)
        line('M-22 175 L-11 179 L-5 175 L2 178 L9 175',rim,3)
      }else clasp(178,style===0?c.c:c.t)
    }else if(style===8){
      p('M-30 151 Q-25 168 0 168 Q26 165 32 151 L43 163 L38 170 L48 181 L29 180 L33 189 L13 185 L0 195 L-10 187 L-29 191 L-27 183 L-46 182 L-37 172 L-44 166Z',cream,ink,4)
      line('M-19 172 Q-6 177 4 172 M10 178 L22 173',rim,3)
      clasp(187,c.c)
    }else if(style===2){
      p('M-35 152 Q-7 167 28 152 Q42 172 46 186 L32 182 L35 190 Q18 186 6 177 Q-17 196 -49 191 L-38 181 L-48 179Z',coat,ink,3.5)
      line('M-39 186 Q-17 185 1 173 L24 180',c.e,3.5)
      p('M-4 171 Q-3 147 17 158 Q20 182 3 180Z',trim,c.a,3)
      line('M-8 180 L11 162',c.u,2.6)
      e(-6,178,4,4,gold,bronze,1.7)
    }else if(style===1 || dark){
      p('M-32 151 Q-5 162 33 149 Q42 159 50 182 Q32 188 3 174 Q-15 186 -50 182 Q-43 159 -32 151Z',coat,ink,4)
      line('M-41 177 Q-18 181 1 169 Q28 181 42 177',c.t,3.6)
      if(style===3){
        p('M6 169 A11 11 0 1 0 12 183 A10 10 0 0 1 6 169Z',gold,bronze,2)
        p('M8 169 L10 174 L15 176 L10 178 L7 182 L6 178 L1 176 L6 174Z',ivory,null)
      }else clasp(174,style===7?'#6ccee4':c.c)
    }
  }

  function pack(){
    // Two straps, a buckle and a tightly rolled bedroll.
    p('M-30 175 Q-38 195 -30 224 Q-26 235 19 232 Q32 232 33 214 L32 182 Q29 172 18 174Z',leather,ink,4)
    p('M-30 182 L31 181 L31 195 Q18 206 4 207 Q-22 203 -31 196Z','#ce7942',ink,3)
    line('M-22 195 Q1 205 25 194','#f7a550',2.2)
    line('M-21 221 Q-4 228 20 222','#d28550',2.1)
    p('M-6 197 L6 197 L6 212 L0 218 L-6 212Z','#7e3b2e',ink,2.4)
    e(0,207,4,4,gold,bronze,1.5)
    p('M-29 169 L28 169 Q40 171 36 182 Q35 190 27 190 L-30 190 Q-39 191 -38 178 Q-38 170 -29 169Z',
      grad(2,169,2,190,c.t,c.u,c.g,c.f),ink,3.4)
    e(-31,180,7.3,10,c.t,c.f,2)
    line('M-34 178 Q-33 174 -30 175 Q-26 181 -30 184 L-32 182',c.f,2)
    for(const x of [-18,18])g(x,180,0,()=>{
      p('M-4 -10 L4 -10 L4 10 L-4 10Z','#9a4c32',ink,2.2)
      line('M-2 -6 L-2 2','#e99352',2.1)
    })
  }

  g(120,0,0,()=>{
    const first=side?1:stride*(back?-1:1)>0?1:-1
    if(!pose.seated){
      leg(first)
      leg(-first)
    }
    g(0,bob,0,()=>{
      mantle()
      if(side){
        g(-34,4,-.014,()=>{
          ctx.scale(.68,1)
          pack()
        })
        if(pose.seated!=='bicycle')arm(1)
      }
      g(side?5:0,rest?-5:0,0,()=>{
        if(side)ctx.scale(.87,1)
        hem()
        tunic()
        belt()
      })
      if(pose.seated!=='bicycle'){
        arm(-1)
        if(!side)arm(1)
      }
      if(back)pack()
      else g(side?11:0,0,0,()=>{
        if(side)ctx.scale(.87,1)
        collar()
      })
    })
  })
}
