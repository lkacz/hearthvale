import {artist} from './illustration.js'

// The map, trays, inventories and carried objects share these stamps. Every
// path is on a 100-unit square, with its own rim light and contact shading.
const tiles=new Map()
export function drawDetailedIcon(ctx,type,x,y,size){
  let tile=tiles.get(type)
  if(!tile){
    tile=document.createElement('canvas')
    tile.height=tile.width=144
    const brush=tile.getContext('2d')
    brush.translate(5,5)
    brush.scale(1.34,1.34)
    if(!paint(brush,type))return false
    tiles.set(type,tile)
  }
  ctx.save()
  ctx.imageSmoothingEnabled=true
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(tile,x,y,size,size)
  ctx.restore()
  return true
}

const ink='#362136',ivory='#fff9df'
const gold=['#fff5a4','#ffb42b','#bc501b']
const bronze=['#ffd692','#db803e','#773635']
const steel=['#fcfffe','#a8ccda','#4c5178']
const red=['#ffb293','#fa334d','#8f1743']
const jade=['#d3ff91','#3cb770','#115358']
const aqua=['#bdfff2','#27cedc','#324aaf']
const plum=['#ffcfef','#be69fd','#49307e']
const cream=['#fffefa','#ffe9b7','#c67454']
const wood=['#f8bd68','#bd5b2c','#722831']
function paint(ctx,type){
  const {p,e,g,line,grad,rad}=artist(ctx)
  const vertical=(y,h,c)=>grad(0,y,0,y+h,...c)
  const shine=(x,y,r,c)=>rad(x,y,r,...c)
  const disc=(x,y,r,c,edge=ink,weight=4)=>e(x,y,r,r,shine(x-.34*r,y-.5*r,r*1.52,c),edge,weight)
  const twinkle=(x,y,r=8,color='#ffffef')=>g(x,y,0,()=>{
    ctx.scale(r/10,r/10)
    p('M0 -12Q1 -1 10 0Q1 1 0 12Q-1 1 -10 0Q-1 -1 0 -12',color,null)
  })
  const beam=(path,c,width,edge=ink)=>{line(path,edge,width+7);line(path,c,width)}
  const medallion=(x,y,r,c)=>{
    disc(x,y,r+3,gold,ink,3)
    disc(x,y,r,c,'#803235',2)
    twinkle(x-2,y-2,r*.74)
  }
  const leaf=(x,y,angle,s=1,c=jade)=>g(x,y,angle,()=>{
    ctx.scale(s,s)
    p('M0 0Q-30 -17 2 -43Q21 -12 0 0Z',vertical(-42,42,c),'#263738',3.3)
    line('M0 -2Q-4 -14 1 -31',c[2],2.2)
  })
  const drop=(x,y,s=1)=>g(x,y,0,()=>{
    ctx.scale(s,s)
    p('M0 -43C-6 -26 -33 0 -33 17C-33 56 33 56 33 17C33 0 7 -24 0 -43Z',vertical(-38,84,['#bafff7','#1cd6f6','#2a49af']),ink,4.7)
    p('M-28 15C-28 42 21 32 28 8C36 41 -18 59 -28 15','#6df5fd',null)
    e(-14,6,6,12,'white',null,0,.49)
    e(-19,22,3.8,3.8,'#daffff')
    twinkle(12,12,6)
  })
  const loaf=(x,y,angle,s)=>g(x,y,angle,()=>{
    ctx.scale(s,s)
    p('M-48 5Q-48 -23 -4 -24Q48 -25 48 4Q48 25 0 25Q-48 25 -48 5Z',vertical(-21,45,['#fff4a8','#ffb340','#b64b1d']),ink,4.5)
    line('M-41 11Q-29 16 -12 17M9 17Q35 16 41 10','#ffcf6d',3)
    for(const i of [-23,-2,19])g(i,0,0,()=>{
      p('M-8 -17Q8 -16 7 -3Q-3 -4 -8 -17','#fff5a0','#cd7228',2.2)
    })
  })
  const log=(x,y,angle,s=1)=>g(x,y,angle,()=>{
    ctx.scale(s,s)
    p('M0 -17L55 -18C71 -18 72 16 55 16L0 17Z',vertical(-17,34,wood),ink,4)
    line('M12 -10L47 -12M33 -6L58 -7','#ffcf79',3)
    line('M14 5L39 3M43 9L55 7','#873828',3)
    e(0,0,14,17,vertical(-17,34,bronze),ink,4)
    e(0,0,9,12,'#ffc976','#a95428',2)
    line('M4 6C-5 10 -7 -8 -1 -6Q6 -4 1 1','#af5e2c',2.7)
  })
  const cut=(x,y,angle,s,c)=>g(x,y,angle,()=>{
    ctx.scale(s,s)
    p('M0 -49L18 -22L16 21L-2 34L-18 17L-18 -22Z',vertical(-45,72,c),ink,4)
    p('M0 -46L-6 -16L-16 -23Z M-6 -16L-6 23L-16 15L-16 -20Z','#edffff',null)
    p('M-4 -15L16 -22L14 19L-5 29Z',vertical(-18,50,c),null)
    p('M3 -44L16 -23L-3 -17Z',c[1],null)
    p('M-4 14L15 -16L13 -1L-4 25Z','#fffcff73',null)
  })
  const fish=(x,y,s,skin=aqua,fins=gold)=>g(x,y,0,()=>{
    ctx.scale(s,s)
    p('M-30 -6Q-45 -16 -46 -23L-47 20L-26 8M-10 -15Q-10 -39 17 -17M-9 13Q-7 34 14 17',vertical(-27,52,fins),ink,4)
    p('M-32 -6C-4 -40 38 -22 45 -1Q22 39 -32 7Z',vertical(-19,40,skin),ink,4)
    p('M-19 6Q19 18 42 -2Q23 31 -19 6','#fff4d5',null)
    line('M12 -16Q1 -3 13 12',skin[2],3)
    p('M4 -2Q-15 -4 -16 12Q-3 10 4 -2',fins[1],ink,2.4)
    line('M-10 -10L-5 -12M-19 -5L-17 -6',ivory,3)
    disc(26,-5,6.6,[ivory,ivory,'#4e325c'],ink,2)
    e(27,-5,4.7,5,ink)
    e(25,-7,1.8,1.8,'white')
  })
  const corn=(x,y,s,angle)=>g(x,y,angle,()=>{
    ctx.scale(s,s)
    line('M0 0L0 -66','#843335',8)
    line('M0 0L0 -66','#ffcd38',4.5)
    for(let i=0;i<3;i++)for(const d of [-1,1])g(0,-14*i-17,d*.74,()=>{
      p('M0 0Q-19 -12 0 -28Q15 -11 0 0Z',vertical(-25,26,gold),'#8f3b2b',3)
      line('M-4 -11L-3 -17','#fff7ad',2.6)
    })
    p('M0 -53Q-16 -66 0 -84Q17 -66 0 -53Z',vertical(-80,30,gold),'#85312b',3)
  })
  switch(type){
    case 'berries':
      leaf(50,34,-1.15,1.04)
      leaf(49,33,.98,1.06)
      line('M39 47Q57 30 48 7','#443036',5)
      for(const [x,y,r] of [[53,73,21],[70,48,21],[31,51,24]]){
        disc(x,y,r,red)
        e(x-7,y-8,7,4,ivory,null,0,-.8)
        line('M'+(x+2)+' '+(y+14)+'l6 -3','#ff6290',2.5)
      }
      break
    case 'apple':
      p('M50 30C2 4 -4 69 29 91Q37 97 50 91Q66 97 75 88C101 64 96 4 50 30Z',shine(33,34,62,red),ink,4.6)
      line('M35 32Q50 40 61 32M49 34Q48 19 63 8','#703132',6)
      line('M51 27Q53 18 64 9','#cf8643',2)
      leaf(51,26,-1.13,.87)
      line('M21 54Q21 43 29 41',ivory,7)
      e(22,65,3,3,'#fffada')
      line('M60 86Q77 84 81 64','#ff738a',3)
      break
    case 'mushroom':
      p('M38 43Q38 70 29 79Q27 95 50 95Q74 96 70 79Q61 65 64 43Z',grad(31,83,66,79,...cream),ink,4)
      e(50,57,42,11,'#823343',ink,4)
      p('M6 57C17 -12 81 -11 94 57Q45 45 6 57Z',shine(31,14,59,red),ink,4.5)
      for(const [x,y,rx,ry,r] of [[23,39,7,11,.4],[43,19,10,7,-.3],[73,27,6,9,-.6],[52,42,9,6,0],[84,46,5,4,.3]])e(x,y,rx,ry,ivory,null,0,r)
      line('M38 71L36 79',ivory,3)
      break
    case 'wheat':
      corn(61,89,.94,-.67)
      corn(36,90,.93,.73)
      corn(50,87,1,0)
      beam('M36 72Q50 76 63 71','#e54830',7)
      line('M39 70L47 71','#ffb054',3)
      break
    case 'bread':loaf(50,50,-.76,1.08);break
    case 'fish':ctx.translate(51,48);ctx.rotate(-.63);fish(0,0,.98);break
    case 'wood':
      log(39,77,-.46,.92)
      log(20,59,-.5,.96)
      log(33,51,-.47,1.02)
      break
    case 'water':drop(50,49,1);break
    case 'stone':case 'ore':{
      const mineral=type==='ore'
      const rock=(x,y,s)=>g(x,y,0,()=>{
        ctx.scale(s,s)
        const colors=mineral?['#c9e6ef','#5c678b','#35304f']:['#fff9e4','#a2b3c0','#535374']
        p('M-35 6L-19 -22L4 -28L24 -23L34 7L20 21L-7 27L-32 19Z',vertical(-27,50,colors),ink,4.5)
        p('M-31 6L-17 -20L4 -25L12 -18L-12 0Z',colors[0],null)
        p('M13 -16L31 5L15 17L-5 23Z',colors[2],null)
        if(mineral){
          p('M-29 4L-13 -2L-5 -15L4 -9L-2 6L-13 12L-17 18Z M9 -22L21 -19L26 -4L13 2L8 -10Z',vertical(-18,34,gold),'#763732',2.8)
          line('M-24 5L-16 2M13 -18L17 -16',ivory,3)
        }
      })
      rock(45,34,1.05);rock(68,67,.83);rock(23,78,.52)
      break
    }
    case 'crystal':
      cut(75,58,.38,.76,aqua)
      cut(25,65,-.42,.66,aqua)
      cut(46,57,.06,1.05,aqua)
      twinkle(37,34,14)
      twinkle(70,62,7)
      break
    case 'amber':
      p('M9 43L21 18L47 6L74 14L90 41L84 71L59 94L30 86L9 67Z',shine(37,32,63,gold),ink,4.8)
      p('M14 40L23 21L47 9L63 15L32 29L15 60Z','#fff6a0',null)
      p('M14 67L45 80L75 66L84 36L81 69L58 91L33 84Z','#ff9116',null)
      p('M33 53Q22 33 49 47Q67 14 69 47Q65 58 54 54L41 69Z','#a23525',null)
      e(26,38,10,5,'white',null,0,-.84)
      twinkle(64,68)
      break
    case 'pearl':
      disc(46,55,39,['#fff9fe','#ffd7ff','#aa7bee'])
      p('M11 53Q38 97 81 50Q64 105 24 79Z',vertical(50,40,['#39e2eb','#fff3fe']),null)
      e(36,41,20,16,'#fffefc',null,0,-.75)
      e(16,54,4,4,'#fff7fd')
      twinkle(78,20,13,'#ffc375')
      twinkle(78,20,8)
      break
    case 'fiber':
      beam('M50 78Q62 65 75 80Q82 91 92 85',ivory,5)
      disc(45,47,39,steel)
      ctx.save()
      ctx.beginPath();ctx.arc(45,47,37,0,7);ctx.clip()
      for(let i=0;i<5;i++){
        const d=9*i
        line('M11 '+(15+d)+'Q59 '+(20+d)+' 86 '+(73+d),'#5f5e74',3)
        line('M11 '+(18+d)+'Q59 '+(23+d)+' 86 '+(76+d),ivory,4)
      }
      for(let i=0;i<4;i++){
        const d=i*10
        line('M'+(85+d)+' 8Q'+(39+d)+' 2 '+(16+d)+' 95','#5f5e74',12)
        line('M'+(85+d)+' 8Q'+(39+d)+' 2 '+(16+d)+' 95',vertical(6,87,['white','#fff6d8','#afa6a1']),9)
      }
      ctx.restore()
      break
    default:return symbol()
  }
  return true

  function symbol(){
    switch(type){
      case 'sun':
        for(let i=0;i<8;i++)g(50,50,i*Math.PI/4,()=>{
          p('M-6 -33L0 -47L6 -33L0 -29Z',vertical(-47,18,gold),ink,3)
        })
        disc(50,50,25,['#fffee2','#ffda4b','#ff8716'])
        line('M32 46Q33 40 41 36',ivory,4)
        break
      case 'moon':
        p('M48 6C-11 13 -7 95 52 94Q87 93 95 51Q76 74 53 60Q27 42 48 6Z',vertical(7,84,[ivory,'#ffe66e','#f99527']),ink,4)
        line('M15 50Q18 77 41 82',ivory,4)
        twinkle(72,24,16,'#ffb436')
        twinkle(72,24,10)
        twinkle(54,41,6,'#ffe379')
        break
      case 'energy':
        p('M44 7H83L58 42H85L23 94L37 58H13Z',vertical(6,84,gold),ink,5)
        p('M47 10H75L51 44H83L28 50Z','#ffed5b',null)
        line('M51 15L33 41','#fffedb',6)
        break
      case 'heart':
        p('M50 24C25 -7 -14 27 16 61Q25 72 50 91Q78 69 84 60C117 24 72 -6 50 24Z',shine(33,24,60,red),ink,5)
        line('M18 40Q17 24 31 24',ivory,8)
        line('M58 76Q84 54 84 43','#ff7790',4)
        break
      case 'coin':
        disc(50,50,43,gold)
        e(50,49,32,33,vertical(15,68,[gold[2],gold[1]]),'#a84b22',3)
        p('M50 20L70 48L50 79L30 48Z',vertical(20,54,gold),'#843622',3)
        p('M34 48L50 25V73Z',ivory,null)
        twinkle(24,20,12)
        break
      case 'chat':
        p('M28 71C-16 51 9 10 49 10C117 10 107 83 48 76L22 93Z',vertical(9,72,['#fffef9','#fff1d2','#95a7ca']),ink,5)
        for(const x of [28,50,72])e(x,45,6.6,7.5,'#433458')
        break
      case 'skull':
        p('M27 68C-1 67 2 9 49 8C99 8 100 65 73 68L71 88Q50 96 29 88Z',vertical(8,83,[ivory,'#ebf3ee','#9787ac']),ink,5)
        for(const x of [32,68])e(x,46,13,14,ink)
        p('M50 54L55 65H45Z',ink,ink,2)
        line('M42 79V91M58 79V91',ink,5)
        break
      case 'fire':
        log(24,81,-.37,.91)
        log(77,81,3.53,.91)
        p('M21 71Q1 56 19 29Q19 40 30 39Q51 22 40 5Q65 13 68 43Q78 37 77 27Q107 78 55 82Q34 83 21 71Z',vertical(5,74,['#ffc332','#ff5924','#bd1d3c']),ink,4)
        p('M38 77Q18 64 29 49L36 54Q55 40 51 25Q65 39 61 57L73 46Q84 77 51 80Z',vertical(25,57,['#fff89a','#ffbb1a','#ff7b13']),null)
        p('M41 78Q35 72 50 52Q64 68 57 78Z',ivory,null)
        twinkle(25,18,7,'#ffda56');twinkle(72,10,5,'#ffa32b')
        break
      case 'altar':
        p('M15 48H85V57L75 60V76L91 79L94 91H6L10 79L26 76V60L15 57Z',vertical(47,45,steel),ink,4)
        line('M13 78H85M22 56H79','#484370',3)
        beam('M13 45H87',gold[1],6)
        for(const x of [14,86])twinkle(x,31,9,'#ffd44a')
        p('M50 5L66 25L50 47L34 25Z',vertical(5,38,aqua),'#7a3d25',4)
        p('M50 9L50 41L37 25Z',ivory,null)
        disc(50,66,8,aqua,gold[2])
        break
      case 'wolf':
        p('M15 40L11 7L36 24Q49 18 64 24L89 7L85 40L95 63L82 61L86 75L50 93L13 75L18 60L5 63Z',vertical(10,78,['#c7e4f6','#647db2','#393457']),ink,4.2)
        for(const d of [1,-1])g(50,0,0,()=>{
          ctx.scale(d,1)
          p('M18 28L33 16L29 37Z','#ffb9ab','#694368',2)
          p('M1 86Q-4 60 17 61L34 53L28 62L37 62Z','#f0f9ff',null)
          p('M8 47L28 42Q22 64 8 47Z',gold[1],ink,3)
          line('M18 46V51',ink,4)
        })
        p('M41 65Q50 61 59 65L50 74Z',ink)
        break
      case 'spider':
        for(const d of [1,-1])g(50,0,0,()=>{
          ctx.scale(d,1)
          for(let i=0;i<4;i++)g(i%2?-1:4,15*i+14,0,()=>beam('M19 11L33 0L40 21',plum[1],4))
        })
        disc(50,35,27,plum)
        twinkle(50,26,13,'#ff5a63')
        p('M32 74L41 94L48 74M53 74L59 94L68 74',ivory)
        e(50,59,30,23,vertical(30,52,['#c574df','#4a225e']),ink,4)
        for(const x of [38,62])disc(x,59,10,red)
        break
      default:return crafted()
    }
    return true
  }

  // The frame identifies the product family. Tints, garnishes and labels
  // distinguish variants even where they share the same vessel.
  function crafted(){
    const rose=['#fff2e4','#fa7595','#a82053']
    const ocean=['#fff','#81cfee','#4061bb']
    const berry=['#ffbdd2','#ec3c96','#852062']
    const lime=['#fdff9d','#acdc4c','#378742']
    const cocoa=['#f5bb78','#b04c33','#5b252a']
    const white=['#fff','#e8faff','#9793ce']
    const teals=['#a4fff9','#39bfb6','#20557f']
    const dot=(x,y,r,c)=>disc(x,y,r,c,ink,2.4)
    const candy=(x,y,s,c)=>g(x,y,0,()=>{
      ctx.scale(s,s)
      p('M-16 -5L-40 -21V21L-16 5M16 -5L40 -21V21L16 5',vertical(-20,40,c),ink,4)
      disc(0,0,22,c)
      line('M-11 -15Q6 -8 10 16M-14 -4Q-4 3 -3 13',ivory,5)
    })
    const plate=()=>{
      e(50,72,44,17,vertical(54,34,steel),ink,4)
      e(50,68,42,12,'#e1fbff','#fff8e4',3)
    }
    const steam=()=>line('M38 27C48 19 29 18 39 7M57 25C67 15 49 15 61 6','#fff9ec',4.8)
    const bowl=(soup,rim,serve)=>{
      p('M30 74V88Q48 97 70 88V74Z',vertical(74,18,bronze))
      p('M6 48Q13 88 50 86Q88 88 94 48Z',vertical(48,38,rim),ink,4)
      e(50,48,44,14,ivory,ink,4)
      e(50,49,38,10,vertical(40,18,soup))
      line('M20 66Q46 79 80 66',ivory,3)
      if(serve==='fruit'){
        for(let i=0;i<3;i++)dot(27+i*22,44+(i%2?-8:0),12,i===2?red:soup)
        leaf(58,38,.96,.8)
      }else if(serve==='cream'){
        p('M19 48Q13 39 30 33Q26 26 40 22Q51 19 47 10Q73 13 66 27Q81 29 75 37Q87 44 79 50Z',vertical(9,43,soup),'#67313c',3)
        line('M30 34Q48 36 61 29M47 44Q67 44 74 37',ivory,3)
        dot(57,18,8,red)
      }else{
        steam()
        for(let i=0;i<4;i++)e(23+i*17,44+(i%2)*5,7,5,i===2?'#5ea535':soup[0],soup[2],2,-.3)
      }
    }
    const meals={
      porridge:[gold,aqua],chowder:[cream,red],salad:[lime,steel,'fruit'],ceviche:[rose,teals,'fruit'],
      stuffing:[cocoa,bronze,'fruit'],puree:[gold,red,'cream'],sorbet:[lime,plum,'cream'],
      broth:[bronze,teals],bisque:[rose,plum],dumplings:[cream,plum,'fruit'],
      pudding:[cream,aqua,'cream'],soup:[cream,jade],stew:[cocoa,gold]
    }
    if(Object.hasOwn(meals,type)){bowl(...meals[type]);return true}
    const drinks={cordial:red,compote:rose,cider:gold,nectar:lime,syrup:berry,flask:cocoa,extract:plum,
      remedy:jade,spring:ocean,frost:white,thermos:steel,infusion:bronze,elixir:aqua,tonic:['#fff','#f76ec4','#5739ad']}
    if(Object.hasOwn(drinks,type)){
      const c=drinks[type]
      const tall=type==='thermos'||type==='syrup'||type==='cider'
      const neck='M36 17H64V31'
      p(neck+(tall?'Q77 34 77 45V85Q76 96 50 95Q23 96 23 85V45Q23 34 36 31Z':'C64 38 87 42 87 65Q87 95 50 95Q13 95 13 65C13 42 36 38 36 31Z'),vertical(17,79,['#e9fff7','#b2f6fe','#79aada']),ink,4.2)
      p(tall?'M28 45H72V84Q72 91 50 90Q28 91 28 84Z':'M23 51Q36 47 49 51Q62 55 77 51C106 102 -4 105 23 51Z',vertical(48,42,c),c[2],2)
      p('M37 6H63L61 21H39Z',vertical(5,14,bronze))
      beam('M34 22H66',type==='tonic'?gold[0]:steel[0],5)
      e(32,59,5,10,'#fffdf3',null,0,.32)
      e(35,74,3.8,3.8,'#fffced')
      if(type==='tonic'||type==='elixir')twinkle(58,67,13)
      else if(type==='remedy')line('M55 58V79M44 68H66',ivory,7)
      else{
        e(62,60,4,4,c[0])
        e(53,76,3,3,c[0])
      }
      if(type==='tonic'||type==='elixir'||type==='frost')twinkle(82,34,10)
      if(type==='nectar'||type==='infusion')leaf(62,34,1,.71)
      if(type==='cider')leaf(61,62,.91,.44)
      if(type==='flask')beam('M19 54L39 66L61 66L81 54',gold[1],5)
      if(type==='frost')line('M47 64H68M52 56L64 73M64 56L52 73',aqua[2],2.7)
      if(type==='thermos')line('M31 47H69M31 84H69',steel[2],5)
      return true
    }
    const jars={balsam:teals,preserves:red,marinade:gold,relish:jade,jam:berry,jelly:plum,pate:bronze,paste:cocoa,salve:rose}
    if(Object.hasOwn(jars,type)){
      const c=jars[type]
      p('M28 25H72L79 37Q88 64 79 87Q50 96 21 87Q12 64 21 37Z',vertical(23,69,c),ink,4.4)
      p('M17 24L21 12Q50 4 79 12L83 24L73 31Q50 36 27 31Z',vertical(12,21,bronze),ink,4)
      line('M27 27Q50 31 73 27','#72302c',3)
      line('M28 42L26 56M26 64V66',ivory,4)
      if(type==='balsam'||type==='salve')line('M50 46V76M35 61H65',ivory,9)
      else{
        p('M36 46Q51 41 73 46L72 72Q55 78 36 72Z',vertical(43,30,cream),'#713130',2)
        if(type==='pate'||type==='marinade'){
          fish(55,60,.32,type==='pate'?bronze:aqua)
        }else if(type==='relish'||type==='paste'){
          p('M44 58Q54 38 66 58H58V69H51V58Z',vertical(50,20,c),ink,1.8)
        }else if(type==='jam'||type==='jelly'){
          dot(50,57,5,c);dot(59,56,5,c);dot(55,65,5,c)
        }else{
          dot(55,60,8,c)
          leaf(56,55,.88,.29)
        }
      }
      return true
    }
    switch(type){
      case 'candy':
        g(40,34,-.6,()=>candy(0,0,.88,red))
        g(57,67,.37,()=>candy(0,0,.93,plum))
        break
      case 'tart':
        p('M8 45Q50 -6 92 45L85 72Q50 94 15 72Z',vertical(39,44,bronze),ink,4)
        e(50,43,43,22,vertical(27,30,red),'#962f20',5)
        for(const x of [30,50,70])line('M'+(x-12)+' 32l24 21M'+(x+12)+' 32l-24 21',gold[0],5.5)
        e(50,43,43,22,null,'#ffb13e',5)
        break
      case 'caramel':
        beam('M50 44L68 6',ivory,5)
        disc(49,60,34,bronze)
        p('M18 53Q25 23 51 24Q76 25 80 53Q65 40 64 61Q52 72 49 55Q48 40 40 60Q30 74 30 52Z',vertical(26,35,gold),'#8f3227',3)
        twinkle(33,38,10)
        break
      case 'muffin':
        p('M16 46L26 87Q50 94 74 87L84 46Z',vertical(46,45,bronze))
        for(let i=0;i<5;i++)line('M'+(23+13*i)+' 50L'+(32+9*i)+' 83','#fee390',4)
        p('M11 45Q11 19 49 17Q87 19 89 45Q91 62 72 54Q61 66 51 57Q31 65 24 54Q10 59 11 45Z',vertical(14,44,rose))
        for(const x of [28,48,70])dot(x,x===48?17:36,9,plum)
        break
      case 'wafer':
      case 'biscuit':
        disc(50,50,41,gold)
        if(type==='wafer'){
          for(let i=-1;i<=1;i++)g(50,50,.67,()=>{
            const x=i*18
            line('M'+x+' -28v56M-28 '+x+'h56','#ce6622',6)
          })
        }else{
          for(const [x,y] of [[29,35],[55,28],[52,60],[76,43],[33,68],[68,76]])dot(x,y,6,cocoa)
        }
        break
      case 'fishcake':
        plate();loaf(49,49,.06,.87)
        line('M31 49L52 58L70 46','#ce5035',4)
        break
      case 'skewer':
        beam('M9 91L89 11',gold[0],5)
        for(let i=0;i<3;i++)disc(29+i*20,70-i*20,15,[bronze,red,jade][i])
        break
      case 'kipper':case 'fillet':case 'sashimi':case 'glaze':
        plate()
        fish(49,46,.92,({kipper:cocoa,fillet:rose,sashimi:ocean,glaze:gold})[type],cream)
        leaf(22,62,-.51,.61)
        break
      case 'feast':
        steam();plate()
        leaf(21,70,-.31,.91);leaf(76,70,.36,1)
        loaf(49,52,-.1,.77)
        for(const x of [19,69,82])dot(x,70,8,red)
        break
      case 'ration':
        loaf(49,65,.06,.88);loaf(48,36,-.09,.86)
        beam('M43 14V89',red[1],9)
        medallion(43,52,10,lime)
        break
      default:return gear()
    }
    return true
  }

  function gear(){
    const bar=(path,c=bronze,w=8)=>beam(path,vertical(15,76,c),w)
    const weave=()=>{
      for(let y=55;y<80;y+=9)line('M23 '+y+'h54','#854330',3)
      for(let x=28;x<=72;x+=11)line('M'+x+' 51v26','#ffdb8d',3)
    }
    switch(type){
      case 'tool':case 'sword':case 'axe':case 'staff':
        bar('M15 85L65 35',bronze,10)
        disc(15,85,8,gold,ink,3)
        if(type==='sword'){
          p('M26 56L68 14L94 6L86 32L44 74Z',vertical(7,62,aqua),ink,4)
          p('M31 55L69 17L87 12L37 61Z',ivory,null)
          bar('M14 48Q40 50 51 84',gold,9)
          medallion(37,61,7,aqua)
        }else if(type==='staff'){
          p('M50 20Q42 55 78 49L69 55L45 51Z',vertical(21,29,gold))
          medallion(69,29,20,plum)
          twinkle(88,9,7,'#fffa8a')
        }else if(type==='axe'){
          p('M17 37Q27 11 57 7L61 21L78 37L92 41Q92 65 68 75Q74 53 53 41Q36 25 17 37Z',vertical(7,63,plum),ink,4.5)
          line('M24 30Q33 16 53 12M87 45Q85 57 75 65',ivory,5)
          medallion(62,34,10,aqua)
        }else{
          p('M35 10L45 6L71 32L80 25L94 39L72 61L58 47L47 34L22 25Z',vertical(8,50,steel),ink,4)
          line('M31 24L43 12M69 51L85 35',ivory,4)
        }
        break
      case 'shield':
        p('M50 5Q64 18 91 19Q86 78 50 95Q13 78 9 19Q33 18 50 5Z',vertical(7,84,gold),ink,4.4)
        p('M50 16Q63 27 81 27Q75 67 50 84Q24 67 19 27Q34 27 50 16Z',vertical(16,65,jade),'#783226',3)
        p('M50 19L50 81Q24 57 22 30Z','#fff9ce48',null)
        p('M50 27L66 48L50 70L34 48Z',vertical(26,41,gold),'#884a27',2)
        twinkle(50,48,9)
        break
      case 'drill':
        beam('M51 18Q82 -5 92 32Q92 47 77 52',steel[1],8)
        p('M34 43L57 65L7 93Z',grad(25,60,40,77,...steel))
        for(let i=0;i<3;i++)line('M'+(21+i*9)+' '+(72-i*11)+'l'+(6+i*5)+' '+(7+i*4),ink,4)
        p('M29 36L55 13L86 45L61 70Z',vertical(13,50,gold))
        line('M46 30L68 53',ivory,4)
        break
      case 'cloak':
        p('M23 45Q20 5 50 5Q80 5 77 45L93 88Q58 97 50 78Q42 97 7 88Z',vertical(5,90,plum),ink,4.5)
        p('M28 34Q47 -1 72 34L51 48Z','#35203e')
        line('M28 37Q50 56 72 37M14 81Q38 86 47 64M85 81Q62 86 54 64',gold[0],4)
        medallion(50,48,8,aqua)
        break
      case 'picker':case 'net':case 'sieve':case 'lens':case 'loupe':case 'pendant':{
        const spec=type==='lens'||type==='loupe'
        const gem=type==='pendant'
        const c=({lens:aqua,loupe:gold,pendant:plum,sieve:steel,picker:jade,net:aqua})[type]
        if(gem){
          bar('M20 6Q23 34 50 51Q77 34 80 6',gold,5)
          medallion(50,62,27,c)
          break
        }
        if(spec){ctx.translate(100,0);ctx.scale(-1,1)}
        bar('M12 88L41 58',bronze,11)
        line('M17 77L31 63',gold[0],3)
        disc(59,40,34,spec?gold:bronze)
        if(spec){
          disc(59,40,26,c,ink,3)
          line('M42 42Q45 26 58 24','white',5)
          twinkle(68,46,8)
        }else{
          e(59,40,25,25,'#363348',ink,4)
          for(let n=-1;n<=1;n++){
            line('M'+(59+n*13)+' 18v44M37 '+(40+n*13)+'h44',c[1],4)
          }
          if(type==='picker'){disc(61,41,13,red,ink,2.4);leaf(63,31,.94,.33)}
          if(type==='sieve')disc(67,51,9,cream,ink,2)
        }
        break
      }
      case 'loom':
        p('M16 19H84V79H16Z',vertical(21,51,jade))
        for(let i=0;i<6;i++)line('M'+(22+i*11)+' 12V86',ivory,4)
        bar('M11 12H89M11 85H89M13 16V81M87 16V81',bronze,10)
        bar('M27 58L72 36',red,9)
        break
      case 'thresher':case 'comb':{
        const c=type==='comb'?red:gold
        bar('M50 85V42',bronze,11)
        bar('M17 36V12M39 36V12M61 36V12M83 36V12',steel,7)
        p('M9 33H91V50H9Z',vertical(33,18,c),ink,4)
        line('M15 37H82',ivory,3)
        break
      }
      case 'flour':case 'satchel':case 'waterskin':{
        const c=({flour:cream,satchel:bronze,waterskin:aqua})[type]
        p('M23 10L43 16L52 7L78 11L66 31C95 62 100 93 50 93Q-7 93 33 31Z',vertical(9,88,c),ink,4.4)
        bar('M31 30Q50 34 68 30',gold,5)
        line('M34 46Q26 57 26 66',ivory,4)
        if(type==='waterskin')drop(54,63,.41)
        if(type==='satchel')medallion(53,64,13,jade)
        if(type==='flour')corn(47,78,.46,.3)
        break
      }
      case 'bucket':case 'basket':
        bar('M20 45Q30 -25 79 41',type==='bucket'?steel:bronze,7)
        if(type==='basket'){
          leaf(29,48,-.64,.8)
          leaf(69,50,.72,.95)
          for(const x of [30,53,70])disc(x,x===53?34:41,13,x===70?gold:red,ink,3)
        }
        p('M8 45H92L79 87Q50 97 21 87Z',vertical(45,45,bronze),ink,4.5)
        if(type==='bucket'){
          for(let x=27;x<=78;x+=16)line('M'+x+' 51V82','#713531',2.8)
          bar('M14 51H86M22 79H78',steel,5)
          e(50,45,42,10,vertical(35,21,aqua),ink,3)
        }else{
          weave()
          bar('M9 46H91',gold,6)
        }
        break
      case 'prism':
        p('M50 8L94 83L5 83Z',grad(18,70,72,48,...plum),ink,4)
        p('M50 11L64 58L8 81Z',vertical(11,70,aqua),'#ecffff',2)
        p('M11 81L64 59L91 81Z',grad(27,75,90,76,...gold),null)
        twinkle(50,45,13)
        break
      case 'lantern':case 'warmer':
        e(50,22,17,17,null,steel[0],3)
        p('M16 36L30 21H70L84 36L73 77L80 91H20L27 77Z',vertical(21,68,bronze),ink,4.5)
        p('M27 37H73L66 76H34Z',vertical(40,38,type==='lantern'?gold:red))
        twinkle(50,56,16)
        line('M29 85H71',gold[0],3)
        break
      case 'hammock':
        bar('M10 15L22 85M90 15L78 85')
        p('M11 22Q50 70 89 22Q82 71 50 78Q18 71 11 22Z',vertical(30,48,jade))
        line('M23 49Q50 81 77 49',ivory,4)
        break
      case 'toolbox':
        beam('M33 31V15H67V31',steel[1],8)
        p('M8 41L18 28H82L92 41V84H8Z',vertical(29,55,red),ink,4.5)
        line('M10 54H90',ink,6)
        for(const x of [25,75])beam('M'+x+' 46V62',gold[1],8)
        break
      case 'magnet':
        beam('M22 19V53C22 95 78 95 78 53V19',red[1],20)
        for(const x of [11,67])g(x,0,0,()=>p('M0 9H22V31H0Z',vertical(11,19,steel)))
        line('M17 37V53Q18 66 23 70',ivory,4)
        break
      default:return village()
    }
    return true
  }

  function village(){
    const woodBar=(path,w=7)=>beam(path,vertical(15,76,bronze),w)
    const wheel=(x,y,r)=>{
      disc(x,y,r,bronze)
      e(x,y,r*.62,r*.62,'#43314d',ink,2)
      line('M'+(x-r*.6)+' '+y+'h'+r*1.2+'M'+x+' '+(y-r*.6)+'v'+r*1.2,gold[1],3)
      disc(x,y,r*.27,steel,ink,1.8)
    }
    const flag=(x,y,c)=>g(x,y,0,()=>{
      beam('M0 0V-26',gold[1],3)
      p('M2 -26Q15 -30 29 -23L19 -15L26 -9L2 -12Z',vertical(-26,18,c),ink,2)
    })
    switch(type){
      case 'cart':
        p('M12 17L80 20L70 57H27Z',vertical(19,40,bronze))
        line('M18 29H76M22 43H72','#97432d',3)
        beam('M27 21L37 52M65 23L61 52',steel[1],5)
        woodBar('M16 59H91M70 64V81')
        wheel(38,70,19)
        break
      case 'pump':
        p('M18 79L23 38H48L51 79L61 92H9Z',vertical(36,54,steel),ink,4)
        woodBar('M12 28L82 10M36 22V72M37 45H82V57',8)
        disc(36,24,10,gold)
        drop(82,77,.36)
        break
      case 'mill':
        p('M22 91L33 33H67L78 91Z',vertical(30,60,steel))
        p('M41 91V74Q50 63 59 74V91Z','#5c3031')
        p('M25 42L50 15L75 42Z',vertical(18,26,red))
        for(let i=0;i<4;i++)g(50,42,.61+i*Math.PI/2,()=>{
          p('M-3 -5V-42L13 -46L9 -21Z',vertical(-47,39,cream),ink,3)
          line('M-1 -32L11 -36M-1 -25L8 -26','#905339',2)
        })
        disc(50,42,9,gold)
        break
      case 'wagon':case 'caravan':{
        const covered=type==='caravan'
        if(covered){
          p('M12 49Q8 10 34 10H61Q88 10 85 51Z',vertical(9,43,cream),ink,4)
          p('M17 49Q16 17 34 17Q48 17 47 49Z','#543353')
          line('M57 16Q70 25 68 45','#ca7338',4)
        }else{
          leaf(29,42,-.45,.8);leaf(57,48,.67,1)
          loaf(34,31,-.42,.51)
          disc(67,35,12,red)
        }
        woodBar('M10 69H92')
        p('M9 42H86V67H9Z',vertical(42,27,covered?jade:aqua),ink,4)
        line('M16 48H79',ivory,3)
        for(const x of [25,69])wheel(x,78,15)
        break
      }
      case 'bicycle':
        for(const x of [22,78]){
          e(x,65,20,20,'#1637468c',ink,9)
          e(x,65,20,20,null,vertical(45,40,steel),4)
          g(x,65,0,()=>line('M-16 0H16M0 -16V16M-12 -12L12 12M-12 12L12 -12','#d1fcff',1.8))
        }
        beam('M22 65L40 40L49 66L22 65M40 40H69L49 66M78 65L66 25',vertical(25,40,aqua),5)
        beam('M40 40L37 29M66 25L71 16H58',steel[1],3)
        beam('M29 28H42M58 16H63',bronze[1],5)
        for(const x of [22,78])disc(x,65,4,gold,ink,2)
        disc(49,66,8,gold,ink,3)
        beam('M49 66L55 77H60',ivory,2)
        disc(73,31,5,gold,ink,2)
        break
      case 'sled':
        beam('M9 81H77Q90 81 91 61',steel[1],7)
        woodBar('M22 56V78M67 56V78M12 54H78M13 54V28H20')
        p('M16 29H73V50H16Z',vertical(28,21,bronze))
        line('M21 39H69','#a85120',3)
        break
      case 'chariot':
        flag(20,36,red)
        woodBar('M24 64H93')
        p('M12 39Q54 53 73 22Q81 56 60 65H19Z',vertical(28,40,red),ink,4)
        line('M19 46Q51 56 69 36',gold[0],5)
        wheel(39,73,20)
        break
      case 'tent':
        flag(48,33,jade)
        p('M7 87L48 31L94 87L70 90L38 89Z',vertical(28,63,gold),ink,4)
        p('M22 88L48 39L52 88Z','#663035')
        line('M51 40L71 85',ivory,4)
        break
      case 'pavilion':
        flag(49,33,gold)
        p('M19 49H81V82H19Z','#542d4d',ink,4)
        p('M17 50H37Q28 68 37 81H17ZM63 50H83V81H63Q72 64 63 50Z',vertical(51,30,aqua))
        p('M7 50Q28 48 50 23Q68 46 93 50Q84 65 71 52Q61 63 50 52Q38 66 27 52Q16 62 7 50Z',vertical(22,39,aqua))
        line('M48 30L33 50M52 30L67 50',ivory,3)
        woodBar('M9 86H91')
        break
      case 'crane':
        woodBar('M53 82V9M9 31H90',9)
        line('M15 24L52 9L86 24M34 38L49 54',steel[1],4)
        p('M70 36H89V54H70Z',vertical(36,19,red))
        beam('M18 38V61C7 65 18 80 28 68',steel[1],4)
        beam('M33 87H72',steel[1],9)
        break
      case 'hoist':
        woodBar('M16 85V41L50 9L84 41V85M16 41H84')
        beam('M10 88H90',steel[1],7)
        beam('M50 41V69',gold[1],4)
        wheel(50,41,12)
        p('M36 65H64V80H36Z',vertical(65,15,gold))
        break
      case 'greenhouse':
        p('M10 85V39L32 10H65L90 39V85Z',vertical(10,76,aqua),ink,4)
        for(const x of [28,48,68]){
          leaf(x,78,-.59,.66)
          leaf(x,76,.36,.83)
        }
        line('M12 38H88M30 82V37L48 12L69 37V82M48 12H57',ivory,4)
        line('M20 33L33 16',ivory,4)
        woodBar('M10 87H90')
        break
      case 'bakery':case 'clinic':case 'granary':{
        const clinic=type==='clinic'
        const barn=type==='granary'
        if(type==='bakery')beam('M73 33V14',steel[1],10)
        p('M15 38H85V88H15Z',vertical(41,49,clinic?steel:barn?wood:bronze),ink,4)
        p('M6 45L50 7L94 45L83 53L50 25L16 53Z',vertical(8,44,clinic?jade:barn?gold:red),ink,4.2)
        line('M15 42L49 14',ivory,4)
        if(barn)corn(50,83,.57,0)
        else if(clinic){
          line('M50 45V78M33 62H67',ivory,16)
          line('M50 45V78M33 62H67',red[1],11)
        }else{
          p('M25 82V68C25 37 75 37 75 68V82Z','#46253c')
          loaf(50,67,-.1,.42)
        }
        break
      }
      default:return false
    }
    return true
  }
}
