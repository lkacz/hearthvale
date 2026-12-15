import {hat} from './illustrated-hats.js'
import {features} from './illustrated-faces.js'

const ink='#352133',rim='#fff4c8',bronze='#863c32'
function flower({p,e,g,grad},x,y,size,fill){
  g(x,y,.19,()=>{
    for(let i=0;i<5;i++)g(0,0,i*1.257,()=>{
      e(0,-size*.57,size*.42,size*.52,grad(0,-size,0,0,rim,fill),'#763846',1.45)
    })
    e(0,0,size*.38,size*.38,'#ffb32e',bronze,1.5)
    e(-1,-1.7,1.8,1.8,'#fff4ad')
  })
}
function jewel({p,grad,e},x,y,r){
  e(x,y+1,r+3,r+3,grad(x,y-r,x,y+r,'#fffbbb','#ffbc39','#a4452f'),bronze,1.7)
  e(x,y,r,r,grad(x,y-r,x,y+r,'#103d57','#009697','#79f3dc'),'#794230',1.4)
  e(x-1.6,y-2.5,r*.41,r*.38,'#fffef9')
}
function ornament(art,pose){
  const {p,e,g,ctx,line,grad,rad}=art
  const {style,side,colors:c}=pose
  if(style===4){
    // Coils of dark hair, bound with a pair of silk cords.
    for(const s of [-1,1]){
      g(side?(s<0?63:179):120+s*61,52,s*.22,()=>{
        if(side && s>0)ctx.scale(.8,.8)
        e(0,0,35,34,rad(-9,-16,48,c.j,c.i,c.h),ink,4)
        for(let i=0;i<9;i++)g(0,0,i*.698,()=>{
          p('M-16 -23C-17 -36 2 -41 10 -32Q19 -21 5 -10Q10 -23 -4 -24Q-13 -23 -10 -14Z',
            grad(2,-36,3,-13,c.j,c.i,c.h),c.h,2)
          line('M-12 -30Q-3 -38 4 -32',c.k,1.8)
        })
        e(0,-2,18,18,rad(-7,-12,28,c.k,c.i,c.h))
        line('M-10 -4Q-4 -16 7 -9Q15 0 4 5Q-4 7 -2 0',c.j,2.4)
      })
    }
  }
  if(style===7){
    g(side?94:120,38,-.09,()=>{
      e(0,-2,36,29,rad(-10,-19,52,c.k,c.j,c.i,c.h),ink,4)
      p('M-32 9C-40 -15 -19 -33 5 -29C-13 -26 -21 -16 -22 5Q-13 -15 12 -22C-4 -9 -6 0 -6 14Z',c.j,c.h,2.1)
      line('M-29 -2Q-22 -25 0 -26M4 13Q3 -7 21 -20M17 10Q19 -3 28 -12',c.k,2.8)
      p('M-34 7Q0 -4 33 8L30 20H-32Z',grad(-32,0,32,12,'#dc7926',rim,'#e99b26'),bronze,2)
      line('M-28 9Q-14 3 19 8',rim,2)
    })
  }
}

// Overlapping locks use their own curved highlights rather than flat bands.
function hair(art,pose){
  const {g,ctx,p,line,e,grad,rad}=art
  const {side,back,colors:c,style}=pose
  const hood=style===1||style===8
  const loose=[0,4,7,9].includes(style)
  const long=[1,3,7,9].includes(style)
  const sweep=grad(85,33,133,122,c.k,c.j,c.i,c.h)
  const base=rad(94,57,112,c.j,c.i,c.h,ink)
  const stroke=c.h,shine=c.k
  const lock=(d,highlight,paint=sweep)=>{
    p(d,paint,stroke,2.2)
    if(highlight)line(highlight,shine,2.5)
  }
  hat(art,pose,'behind')
  ornament(art,pose)
  if(hood && back){hat(art,pose,'front');return}

  // The nape, curls and rear locks sit under the cheeks.
  g(side?3:0,0,0,()=>{
    if(long && !hood){
      p('M54 82Q43 124 48 151Q49 165 38 172Q54 176 63 160Q60 178 48 184Q69 188 85 168Q108 178 161 173Q168 186 190 181Q179 171 182 151Q196 168 202 156Q192 150 192 119L177 69Z',
        grad(47,102,211,149,c.j,c.i,c.h,c.j,c.h),ink,4)
    }
    const crown=loose?'M49 129Q34 101 49 69Q67 27 121 32C177 31 204 75 188 124L183 145L178 139L174 156Q134 167 72 155L62 145L62 154Z':
      'M55 108C44 57 77 44 120 44Q184 45 185 102L186 144L177 135L174 150Q112 174 63 139L58 151Q45 143 55 108Z'
    p(crown,base,ink,4)
    if(back){
      for(const s of [-1,1])g(120,76,0,()=>{
        ctx.scale(s,1)
        lock('M6 -20Q64 -25 65 34Q64 56 74 61Q60 63 52 47Q54 69 44 76L36 64Q34 84 21 86Q23 77 18 69Q10 87 -5 83Q4 76 -3 54Z',
          'M34 3Q50 11 52 28M23 18Q34 38 29 55',grad(0,-13,16,83,c.j,c.i,c.h))
        line('M11 68Q22 45 13 34M44 58Q41 55 41 45',stroke,2.3)
      })
      p('M75 68Q117 30 157 66Q162 103 129 129L126 113Q122 136 100 149Q108 130 102 115L88 122Q101 88 75 68Z',base,null)
      line('M120 75Q130 91 119 110M106 78Q99 82 100 90',c.j,3.8)
    }
  })
  if(!back)features(art,pose)
  if(back){
    if(style===0 || style===9)tufts(art,pose,true)
    hat(art,pose,'front')
    return
  }
  if(!loose){
    g(side?17:0,0,0,()=>{
      // Hair under each hat. The shape of the fringe remains visible below
      // the brim, with a different parting for each resident.
      for(const s of [-1,1])g(120,0,0,()=>{
        ctx.scale(s,1)
        const tail=style===3
          ?'M53 68Q78 83 73 125Q67 154 79 174Q57 170 57 147Q54 158 57 162C42 150 51 115 49 101Z'
          :'M53 65Q74 76 72 117L65 110Q65 128 56 131L58 119L49 122L44 83Z'
        lock(tail,'M61 91Q67 104 61 113',grad(48,120,75,120,c.h,c.j,c.i,c.h))
        if(style===3){
          line('M60 114Q50 152 67 165',c.k,2.7)
          jewel(art,61,141,3.4)
        }
      })
      if(style===1||style===3){
        lock('M54 65Q79 43 139 54Q127 88 87 94Q99 88 102 79Q84 98 57 102Q66 88 54 65Z','M74 85Q98 74 102 66')
        lock('M111 64Q144 40 177 68Q175 92 191 103Q162 102 148 82L151 91Q119 87 111 64Z','M135 71Q152 72 159 84')
      }else if(style===5||style===8){
        lock('M61 66L153 51Q169 74 185 94L163 90L170 99Q142 96 128 81Q124 99 104 105L107 89Q88 101 74 101L80 90L55 103Z','M93 89L104 81M121 85L118 91M143 79L154 86')
      }else{
        lock('M61 65Q146 48 182 65L185 107Q166 98 162 89L158 96Q144 94 137 81Q135 92 129 96L122 86Q113 101 91 104L98 94Q82 96 69 90L53 110Z','M107 86L101 93M79 83L88 85M150 80L157 88')
      }
    })
  }else if(style===0 || style===9)tufts(art,pose,false)
  else{
    // Buns and a smooth swept fringe for Cleo and Iris.
    g(side?14:0,0,0,()=>{
      const waves=style===4
      p('M50 119C26 53 89 26 120 37C159 25 206 57 189 117L179 129Q172 82 147 79Q131 85 118 63Q103 92 68 93L60 128Z',sweep,ink,3.8)
      for(const s of [-1,1])g(120,60,0,()=>{
        ctx.scale(s,1)
        lock('M-1 -11C18 -31 62 -8 68 26Q53 12 36 14L43 21Q14 19 -1 1Z','M13 -10Q32 -17 54 5')
        line('M15 -2Q34 -2 50 9',c.j,3.5)
        if(waves){
          for(let i=0;i<4;i++)g(17+i*13,9+i*4,.42,()=>{
            p('M-11 -7C-21 7 0 26 11 12C14 2 5 -5 1 4Q4 9 7 7Q1 17 -6 8Q-12 1 -11 -7Z',c.i,c.h,1.6)
            line('M-9 3Q-7 12 -1 12',c.k,2.4)
          })
        }else{
          lock('M5 -8Q35 -7 58 13Q71 28 62 70Q59 58 49 52Q57 33 34 22Q12 17 5 -8Z','M31 9Q63 19 59 47')
          line('M67 39Q68 74 59 84',c.j,2.6)
        }
      })
      if(waves){
        line('M65 70Q114 19 177 71','#efa534',3.3)
        flower(art,61,75,15,'#ffba3d')
        flower(art,73,61,9,'#ffeb79')
        jewel(art,120,46,5.3)
      }else{
        p('M69 51L96 55L76 62L59 84L60 64L45 60Z',grad(49,54,69,67,rim,'#ffc540','#a34838'),bronze,1.6)
        jewel(art,69,59,6)
      }
    })
  }
  hat(art,pose,'front')
}
function tufts(art,pose,back){
  const {p,e,line,ctx,g,grad,rad}=art
  const {side,style,colors:c}=pose
  const copper=style===0
  g(side?13:0,back?-5:0,0,()=>{
    const root=rad(101,38,95,c.k,c.j,c.i,c.h)
    const glint=grad(75,41,108,77,c.k,c.j,c.i)
    if(copper){
      p('M45 115Q32 109 40 85L32 88Q37 68 52 62L42 61Q47 47 70 48Q73 28 107 29L102 18Q118 15 130 29Q139 14 153 15L149 28Q178 26 193 54L183 51Q202 71 199 95L188 90L191 118Q175 111 171 88Q167 80 152 77L91 79L68 93L60 125L52 107Z',root,ink,4)
      // Windswept copper cowlicks.
      p('M42 83Q47 57 81 53Q78 35 113 31Q108 47 97 55Q89 76 63 77L68 69Z',glint,c.i,2)
      p('M97 59Q109 36 129 32Q153 17 161 22Q146 28 140 43Q160 39 176 57Q141 44 131 68Z',root,null)
      line('M64 60Q77 53 89 53M86 46Q94 39 104 39M109 51Q120 44 126 43M141 49Q163 42 177 59M51 74Q57 69 60 68',c.k,3.8)
      if(back){
        p('M50 76Q81 55 108 64Q142 48 177 66L180 104Q171 84 162 89Q140 94 127 119L123 94L91 110L93 87Q66 90 59 106Z',root,null)
        line('M71 80Q88 72 92 64M108 94Q130 73 127 58M141 66Q166 68 173 83',c.k,3)
        line('M58 108Q66 87 80 86M95 105Q118 82 114 66M137 96Q147 83 146 73',c.i,2.25)
      }else{
        const fiery=grad(82,53,92,99,c.j,c.i,c.h)
        p('M60 66Q59 88 47 103Q70 100 80 84L76 97Q92 95 108 79Q113 98 105 107Q132 102 139 77Q150 91 169 92L163 80Q177 90 186 86Q182 61 147 55',fiery,c.h,2.4)
        p('M96 53Q86 68 60 82Q94 79 113 63Q113 80 125 86Q127 61 143 52Q117 48 96 53Z',grad(96,49,103,87,c.j,c.i),null)
        line('M74 75Q107 60 115 45M117 55Q136 42 146 55M165 65Q176 71 178 76M116 95L121 90',c.k,2.7)
        line('M59 76Q71 72 77 63M89 85Q101 79 110 67M147 58Q148 74 156 78',c.i,2)
      }
      for(const [x,y,r] of [[63,48,3],[95,53,4],[101,48,1.9],[153,39,2.9],[58,69,1.6]])e(x,y,r,r*.75,'#fff2bda6')
    }else{
      // Sage wears a loose braid with silk ties on the shoulder.
      const braid=side?55:48
      for(let i=5;i>=0;i--)g(braid+Math.sin(i*.65)*8,107+i*12,.18,()=>{
        ctx.scale(1-i*.05,1)
        if(i===5){
          p('M-3 7Q-12 21 3 26Q-1 22 2 17Q6 24 11 22Q3 16 6 8Z',root,c.h,2.4)
          e(0,8,11,4,c.u,bronze,2)
        }
        p('M0 -7C-14 -22 -23 -2 -5 9L0 15L8 4Q19 -14 0 -7Z',grad(-16,0,15,0,c.h,c.j,c.i,c.h),ink,2.5)
        line('M-11 -7Q-12 -1 0 6M8 -5L5 -2',c.k,2.5)
      })
      p('M38 118C27 70 58 22 117 29C143 18 179 40 186 65Q202 93 183 133L174 104Q169 86 144 69Q110 103 83 92L92 87Q81 96 59 98L60 112L47 100Z',root,ink,4)
      p('M142 49C142 70 104 85 61 83Q78 79 85 69L48 86Q62 37 121 34Z',grad(85,36,95,80,c.j,c.i),null)
      line('M69 68Q97 54 128 53M90 73Q114 72 130 60M58 71Q68 48 90 44M155 51Q177 62 180 89',c.k,3.4)
      line('M76 74Q113 62 137 52M99 81Q116 77 124 72M144 45Q138 53 141 61M122 37Q83 31 61 53',c.i,2.2)
      p('M166 78Q157 88 153 97Q147 83 151 75Q151 54 167 49Q166 56 169 59Q176 46 191 48Q175 61 179 76Q190 79 193 96Q181 87 169 88Z',c.t,'#174954',2)
      flower(art,164,72,17,'#ffe0ab')
      flower(art,181,83,10,'#ffb1ab')
      jewel(art,164,72,5.4)
    }
  })
}
export {hair as head}
