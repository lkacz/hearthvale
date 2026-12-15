import {avatarStyle} from './appearance.js'
import {paintWildlife,alertMark} from './illustrated-wildlife.js'

// Native-resolution pixel art. Sprites and item marks share one palette and
// only allocate a canvas on the first use of a particular animation frame.
const palette = {
  X:'#29213a', D:'#39314c', d:'#454568', s:'#556393', g:'#768ebc',
  G:'#a3c2d7', C:'#d7e8df', W:'#fff9e4', P:'#f996b6', p:'#b45786',
  V:'#462d66', v:'#6d429c', u:'#9e66d6', U:'#d69aff', B:'#71463f',
  b:'#a86337', t:'#dc904f', T:'#f9c378', R:'#fa4c5f', r:'#c42c58',
  Y:'#ffd35a', y:'#ff9835', E:'#91ffe8', e:'#46cace', f:'#387ab0',
  F:'#384b84', n:'#28795c', L:'#a7e685', l:'#5cb970',
}
const frames=new Map()
function tile(w,h) {
  const cells=new Array(w*h)
  function dot(x,y,key) {
    if(x>=0 && x<w && y>=0 && y<h && key!=='.')cells[y*w+x]=key
  }
  function stamp(x,y,rows) {
    for(const row of rows.trim().split(/\s+/)){
      for(let i=0;i<row.length;i++)dot(x+i,y,row[i])
      y++
    }
  }
  function line(x,y,endX,endY,key) {
    const count=Math.max(1,Math.abs(endX-x),Math.abs(endY-y))
    for(let i=0;i<=count;i++)dot(Math.round(x+(endX-x)*i/count),Math.round(y+(endY-y)*i/count),key)
  }
  function render(flip=false) {
    const bitmap=document.createElement('canvas')
    bitmap.width=w
    bitmap.height=h
    const ctx=bitmap.getContext('2d')
    for(let i=0;i<cells.length;i++){
      const x=i%w,y=Math.floor(i/w)
      const adjacent=(x>0 && cells[i-1]) || (x<w-1 && cells[i+1]) || cells[i-w] || cells[i+w]
      if(!cells[i] && !adjacent)continue
      ctx.fillStyle=palette[cells[i]||'X']
      ctx.fillRect(flip?w-1-x:x,y,1,1)
    }
    return bitmap
  }
  return {stamp,line,dot,render}
}

function sprite(ctx,key,build,x,y,width,height) {
  if(!frames.has(key)) frames.set(key,build())
  const smoothing=ctx.imageSmoothingEnabled
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(frames.get(key),Math.round(x),Math.round(y),Math.round(width),Math.round(height))
  ctx.imageSmoothingEnabled=smoothing
}

function wolf(step,blink,alert,flip,wag) {
  const {stamp,line,render}=tile(36,26)
  // Stagger the pairs of paws, with the far side in shade.
  function paw(x,k,far) {
    const foot=x+k*2
    const y=far?20:22
    for(let i=0;i<3;i++)line(x+i,16,foot+i,y,far?'d':i===2?'s':'g')
    stamp(foot,y,far?'ddds dddd':'gGGC sGGg')
  }
  paw(12,step,true)
  paw(20,-step,true)
  stamp(1,8+wag,`
    .WW.........
    CWCC....G...
    .WCGG..GGg..
    .CCGGgggsd..
    ..GGggggss..
    ..Gggdsggss.
    ...sggsdssss
    ....dssssd..
    ......ddd...`)
  stamp(8,9,`
    ....GGGg..GGGGg...
    ..GGgggGGgggggsg..
    .Ggggssssssssddsg.
    Gggsgssssssdddsdd.
    ggsgssssssssggdssg
    ggggggssssgggggssg
    sgggggsggggGGGGGgg
    ssggggGCGGCCCCCGgs
    .dsdgggGGCGCGGGgs.
    ..ddd..ddgGgddds..`)
  paw(10,-step,false)
  paw(19,step,false)
  const y=step?1:2
  stamp(17,y,`
    .s...........s...
    .gs.........sg...
    .ggs....G..sgg...
    .gpgs.GGgGsgpg...
    .gPpsGgggggpPs...
    .sPsggggggggsd...
    ..sgggGGGGgggs...
    .GgggggggGGgggG..
    Ggggsssssggsssg..
    .gggGGGggssgggg..
    sgggGGCggsgGCggs.
    .sgGGGCCgsgCCGGg.
    sggGGCCWCCCCCWWWs
    .sGGCCWWWWWWWWXX.
    ..gGGGCWWWWWWWXX.
    ...gGGCCWWWWXX...
    ...GgCGGCCCCC....
    ....GCGCgGG......
    .....gCgG........
    ......gg.........`)
  stamp(24,y+9,blink?'....X..X. XXXX..XXX':alert?'XXX...XXX XRYX..XRY XRyX..XRy':'XXX...XXX XYYX..XYY XyXX..XyX')
  return render(flip)
}

function spider(step,blink,alert) {
  const {stamp,line,dot,render}=tile(36,26)
  // Each leg has its own articulated knee and alternating gait.
  for(const sign of [-1,1]) {
    const mid=sign<0?17:18
    const legs=[[9,5,10,14],[13,9,15,16],[13,14,16,20],[10,17,11,23]]
    for(const [i,[knee,h,foot,y]] of legs.entries()) {
      const motion=step*sign*(i%2?1:-1)
      const x=mid+sign*knee, tip=mid+sign*foot
      line(mid,14,x,h+motion,'v')
      line(mid,15,x,h+1+motion,'V')
      line(x,h+motion,tip,y+motion,'V')
      line(x+sign,h+motion,tip,y+motion,'v')
      dot(x,h+motion,'U')
      dot(x-sign,h+motion,'u')
      dot(x+sign,h+2+motion,'P')
      dot(tip,y+motion,'X')
    }
  }
  stamp(10,step?1:2,`
    ....uUUUUUUu....
    ..uUUuvvvvuUUu..
    .uUuvvvRRvvvvUu.
    uUuvvvRYYRvvvvuu
    uuvRRRyyyyRRRvvu
    uvvvRryYYyrRvvvv
    vvvvvRrYYrRvvvvv
    VvvvVVvrrvVVvvvV
    .VVVvvvvvvvvVVV.
    ..VVVVvvvvVVVV..
    ....VVVVVVVV....`)
  stamp(10,10,`
    .....uuuuuu.....
    ...uUuuuuuuuV...
    ..uuvvvvvvvvvV..
    .uvvPPvvvvPPvvV.
    .vvvRRvvvvRRvvV.
    vvVXXXXvvXXXXVVV
    vVVXXXXVVXXXXVVV
    VVVXXXXVVXXXXVVV
    .VvXXXXVVXXXXvV.
    ..VvvvVVVVvvvV..
    ...VVCVVVVCVV...
    .....GW..WG.....
    ......G..G......`)
  for(const x of [13,19]) {
    stamp(x,15,blink?'.... XXXX uuuu ....':alert?'.RR. RWYR RYYR .rr.':'.PP. PWUP PUUP .rr.')
  }
  return render()
}

const icons={
  sword:`
    ...........EEW
    ..........EWWG
    .........EWWeg
    ........EWWeg.
    .......EWWeg..
    ...Y..EWWeg...
    ...yYEWWeg....
    ....yYYeg.....
    ....bYEYy.....
    ...tBt.yYy....
    ..tBt....Y....
    YtBt..........
    yYt...........
    .y............`,
  axe:`
    .....UGG......
    ....UWWGG..Y..
    ...UWWuVVYYy..
    ..UWUuVvYYtt..
    .UWUuvYeYvVGG.
    .UWUvvYyBvuuWG
    UWWuvYyB.VvuWG
    .WUuXtB...VuWG
    .UuXtB....VUG.
    ...tB......G..
    ..tB..........
    YtB...........
    yY............
    .b............`,
  shield:`
    ......YY......
    ....YYYYyy....
    .YYYllllnnyyy.
    WYllLllnnnnnyy
    WYllLlWWnnnnyy
    WYlllWYYWnnnyy
    WYllWYYYYWnnyy
    .YllnWYYWnnny.
    .YYlnnWWnnnyy.
    ..Ylnnnnnnny..
    ...YYnnnnny...
    ....YYnnyy....
    .....YYyy.....
    ......yy......`,
  crystal:`
    .....E........
    ....EWE.......
    ...EWWGe..E...
    ...EWGeefEWE..
    ...EWeEefEGef.
    .EWEEeEefGgef.
    EWEEEefgfegeF.
    EWeEeefffeefF.
    .GgeefFffeeF..
    .eeefFFfefFF..
    ..eeffFfFF....
    ...ffFfFF.....
    ....FFF.......`,
  fiber:`
    ....CCCCCC....
    ..CWWGCGGCW...
    .CWWGCWGCCGC..
    CWWGCWGCWGCWG.
    CWGCWGCWGCGWG.
    GGCWGCWGCGWGC.
    GCWGCWGGGWGCG.
    GWGCWGGGWGCG..
    .GCWGGGWGCG...
    ..GGGGGGGgs...
    ...Gggggs.G...
    ...........G..
    ............CG
    .............C`,
  porridge:`
    ......G..G....
    .....W..W.....
    ......C..C....
    ...YYYYYYY....
    .WtTTTYTTtCW..
    WGTTyYYTTTCGWG
    CCWWWWWWWWCCGG
    .GCCCCCCCGGGg.
    .ffEEeEEeffFg.
    ..GeefefffGg..
    ...CGGGGGgg...
    ....gggggg....`,
  chowder:`
    .....G..C.....
    ....W....W....
    .....C..G.....
    ...WWlllWWW...
    .CWYYLLLyRyWg.
    WGrtYYYyYtttgG
    CCWWWWWWWWCCgg
    .RTTRRRRRRrrr.
    .rRTrrrrrrrrb.
    ..YYtYYYYtyy..
    ...brrrbrbb...
    ....bbbbbb....`,
  cordial:`
    .....Tttt.....
    .....bbbb.....
    ....WEEGeG....
    .....WEeg.....
    ....WE..eg....
    ...WE....eg...
    ..WEPPPPPReg..
    .WEPWPRRRRReg.
    .EWWPRrRrRrfg.
    .EWPrrRRRrrfg.
    .GRrrrRRrrrfg.
    ..Grprrrrrgg..
    ...Ggggggg....
    ....fffff.....`,
  tart:`
    ...tTTtTTt....
    .tTYYRRPYYTt..
    tTYRYTRYYTRYt.
    TYRrRYyTRRRYTt
    YTRTYRRyTRTYTt
    TYTYrRPRYYTYtt
    tTRYTYRTYRYTbb
    btTTyYYYTTtttb
    .btTttTttTbtb.
    .bbttbttbbbbb.
    ..bbbbbbbbbb..`,
  wolf:`
    s............s
    gs..........sg
    ggs...GG...sgg
    gpgsGGggGGsgpg
    gPsggggggggsPg
    sgsgGGGGGGgsgs
    .gGGssggssGGg.
    ggXXYYggYYXXgg
    sgGXXgGGgXXGgs
    GGGCGGCCGGCGGG
    .GCCWWWXWWCCG.
    ..GCCWXXWCCG..
    ....GCCCCG....
    ......GG......`,
  spider:`
    ...uvRRRRvu...
    .UvvRryyrRvvu.
    u.vvvvrrvvvv.u
    vV.VvvvvvvV.Vv
    .vVuuuuuuvvVv.
    UvuvvRRRRvvuvu
    VvVvRvVVvRvVvV
    .vXXRRXXRRXXv.
    uvVXWPVVPWXVvu
    VvVrPPVVPPPVvV
    V.VVvVVVVvVV.V
    ..v.CG..GC.v..
    .v...G..G...v.`,
}

export function drawExtraIcon(ctx,type,x,y,size) {
  if(!Object.hasOwn(icons,type))return false
  sprite(ctx,type,()=>{
    const sheet=tile(16,16)
    sheet.stamp(1,Math.floor((16-icons[type].trim().split(/\s+/).length)/2),icons[type])
    return sheet.render()
  },x,y,size,size)
  return true
}

/** Feet at (x,y). Unit and time use the same scale as drawVillager. */
export function drawBeast(ctx,b,x,y,unit,time) {
  if(b.health<=0)return
  const t=time+b.phase
  const step=b.moving?[0,1,0,-1][Math.floor(t*8)%4]:0
  const blink=!b.alert && t%4.5>4.33
  const wag=Math.floor(t*2)%2
  const flip=b.left
  const hit=time<b.hitUntil
  const rise=b.moving?0:Math.floor(t*1.5)%2
  const key=[b.type,step,blink,b.alert,flip,wag].join('/')
  ctx.save()
  ctx.fillStyle='rgba(28,21,36,.33)'
  ctx.beginPath()
  ctx.ellipse(x,y-unit,13*unit,3*unit,0,0,Math.PI*2)
  ctx.fill()
  if(b.flashUntil>time) x+=(flip?-1:1)*unit*2
  if(hit && Math.floor(time*15)%2)ctx.globalAlpha=.5
  const detailed=avatarStyle()==='detailed'
  if(detailed)paintWildlife(ctx,b,x,y,unit,time,blink)
  else sprite(ctx,key,()=>b.type==='wolf'?wolf(step,blink,b.alert,flip,wag):spider(step,blink,b.alert),
    x-18*unit,y-(26+rise)*unit,36*unit,26*unit)
  ctx.globalAlpha=1
  if(b.alert || b.health<100) {
    const width=Math.max(22,Math.round(20*unit)),center=Math.round(x),top=Math.round(y-30*unit)
    const left=Math.round(center-width/2)
    ctx.fillStyle=palette.X
    ctx.fillRect(left-1,top-1,width+2,5)
    ctx.fillStyle=palette.R
    ctx.fillRect(left,top,Math.round(width*b.health/100),3)
    if(b.alert && detailed)alertMark(ctx,center,top)
    else if(b.alert) {
      ctx.fillStyle=palette.X
      ctx.fillRect(center-3,top-15,7,13)
      ctx.fillStyle=palette.Y
      ctx.fillRect(center-1,top-14,3,7)
      ctx.fillRect(center-1,top-6,3,3)
    }
  }
  ctx.restore()
}
