import {$,icon,refreshArtwork} from './ui.js'
import {roster} from './roster.js'
import {drawAvatar} from './avatars.js'
import {worldStyle,is3DStyle,landscape,setAvatarStyle,northFaces} from './appearance.js'
import {artist} from './illustration.js'
import {expressionFor} from './experience.js'

const styles=[
  ['pixel','2D – Pixel'],['detailed','2D – Detailed'],
  ['3d','3D – North'],['iso','3D – Isometric']
]
const turns=['down','right','up','left']
function choices(world=false){
  return `<div id="avatarStyles" role="group" aria-label="World art style">
    ${styles.map(([style,name])=>`<button data-style="${style}" aria-pressed="${style===worldStyle()}">
      <canvas width="${world?480:168}" height="${world?240:184}" aria-hidden="true"></canvas>
      <span>${name}</span><i>${icon('tick',14)}</i>
    </button>`).join('')}
  </div>`
}
export function avatarSetting(w){
  return `<section class="avatar-setting"><div class="row split"><h3>World art style</h3>
    ${roster(w).length?`<button class="mini" id="browseAvatars">View characters ${icon('right',13)}</button>`:''}</div>
    ${choices(true)}</section>`
}
function compare(index){
  for(const button of $('avatarStyles').children){
    const c=button.querySelector('canvas'),ctx=c.getContext('2d')
    const style=button.dataset.style
    if(is3DStyle(style)){
      const preview=new Image()
      const world=button.closest('.avatar-setting')
      preview.onload=()=>{
        if(!c.isConnected)return
        if(world)ctx.drawImage(preview,0,0,c.width,c.height)
        else{
          const size=preview.naturalWidth/10
          ctx.clearRect(0,0,c.width,c.height)
          ctx.drawImage(preview,(index%10)*size,0,size,size,0,16,c.width,c.width)
        }
      }
      preview.src=world?(style==='iso'?'isometric.png':'north.png'):northFaces(index)
      continue
    }
    const pose={time:-(index*.317)}
    if(!button.closest('.avatar-setting')){
      ctx.clearRect(0,0,c.width,c.height)
      drawAvatar(ctx,index,c.width/2,179,6,pose,style)
      continue
    }
    const scene=landscape(style)
    function paint(){
      if(!c.isConnected)return
      ctx.imageSmoothingEnabled=style==='detailed'
      ctx.drawImage(scene,scene.naturalWidth*620/1536,scene.naturalHeight*348/1024,
        scene.naturalWidth*380/1536,scene.naturalHeight*190/1024,0,0,480,240)
      artist(ctx).e(338,211,61,15,'#30262369')
      drawAvatar(ctx,index,338,214,6.85,pose,style)
    }
    if(scene.naturalWidth)paint()
    else scene.addEventListener('load',paint,{once:true})
  }
}
function controls(options,save,redraw){
  for(const button of $('avatarStyles').children)button.onclick=()=>{
    if(worldStyle()===button.dataset.style)return
    options.avatarStyle=setAvatarStyle(button.dataset.style)
    for(const choice of $('avatarStyles').children)
      choice.setAttribute('aria-pressed',String(worldStyle()===choice.dataset.style))
    refreshArtwork()
    save()
    redraw?.()
  }
}
export function bindAvatarSetting(w,selected,options,save,open){
  const first=selected??roster(w)[0]?.id??0
  compare(first)
  controls(options,save)
  if($('browseAvatars'))$('browseAvatars').onclick=()=>open(first)
}

// An isolated illustrated stage. It never advances world time or samples the
// world's random source. The tall pines also frame low-resolution portraits.
function backdrop(ctx){
  const {p,e,g,line,grad,rad}=artist(ctx)
  ctx.fillStyle=grad(0,0,0,336,'#172842','#315877',[.7,'#ffb981'],'#63396a')
  ctx.fillRect(0,0,580,336)
  e(290,168,242,242,rad(290,168,240,'#ffde98','#f9bd8055','#e7c7a000'))
  e(290,165,141,141,null,'#fff4c34d',1.25)
  e(290,165,132,132,null,'#fff4c328',1)
  for(let i=0;i<78;i++){
    const x=(i*167.1)%580,y=((Math.cos(i*13.85)+1)*77+9)|0
    e(x,y,.45+i%5*.22,.45+i%5*.22,'#fff4c2b5')
    if(i%11===1)g(x,y,0,()=>p('M-3.5 0Q0 -.5 0 -7Q0 -.5 3.5 0Q0 .5 0 7Q0 .5 -3.5 0','#ffe9b7',null))
  }
  p('M0 204L68 156L99 177L162 120L184 147L196 144L243 198L292 156L352 190L400 137L460 183L497 136L580 181V294H0Z',
    grad(0,135,0,256,'#575d80','#ce9996'),null)
  p('M112 166L162 120L184 147L165 136L168 150L155 139L141 159L143 150Z M400 137L434 163L404 151L405 159L395 151L375 167Z','#fec599a8',null)
  p('M0 177Q80 171 170 215Q319 242 439 197Q503 163 580 173V336H0Z',
    grad(0,178,0,311,'#453f65','#879598'),null)
  for(let row=0;row<3;row++){
    const y=234+row*32
    const paint=['#415274','#244863','#132d40'][row]
    for(let i=0;i<39;i++){
      const x=i*16-7
      const h=(.3+Math.pow(Math.abs(x-290)/290,2))*(.4+row*.36)*(115+115*Math.sin(i*8.6+row)**2)
      g(x,y,0,()=>{
        ctx.scale(.72*h/140,h/140)
        p('M0 -140L19 -88L10 -91L30 -58L19 -65L36 -32L26 -34L47 4H-45L-24 -38L-36 -30L-15 -66L-28 -56L-10 -92L-17 -86Z',paint,null)
      })
    }
    p('M0 '+y+'Q290 '+(y+22)+' 580 '+y+'V336H0Z',paint,null)
  }
  e(290,310,229,35,grad(0,282,0,328,'#395956','#142c39'))
  e(290,303,125,18,'#234144')
  e(290,301,117,15,null,'#ffdb9085',1.4)
  e(290,301,98,12,null,'#ffe7a04d',1.1)
  e(290,302,78,10,'#0e202d88')
  for(const x of [126,454]){
    line('M'+(x-18)+' 301h36','#ffde9070',1)
    g(x,301,0,()=>p('M-6 0L0 -3L6 0L0 3Z','#ffe7a0',null))
  }
  for(let i=0;i<30;i++){
    const x=55+(i*153.7)%470,y=160+(i*31.7)%152
    e(x,y,8,8,rad(x,y,8,'#ffc5545e','#fbb83400'))
    e(x,y,1.3,1.7,'#ffdb7dbf')
  }
}

export function avatarStudio(w,id,options,save,showDialog,back){
  const people=roster(w)
  if(!people.length)return
  let slot=Math.max(0,people.findIndex(a=>a.id===id)),turn=0,mode='idle'
  showDialog('Character preview',`<div id="avatarStudio" class="body">
    <div class="row split avatar-name">
      <button id="avatarPrev" class="outline" aria-label="Previous villager" ${people.length===1?'disabled':''}>${icon('left')}</button>
      <div aria-live="polite"><h3 id="avatarName" translate="no"></h3><span class="fine" id="avatarIndex"></span></div>
      <button id="avatarNext" class="outline" aria-label="Next villager" ${people.length===1?'disabled':''}>${icon('right')}</button>
    </div>
    <div class="avatar-stage">
      <canvas id="avatarBackdrop" width="1160" height="672" aria-hidden="true"></canvas>
      <canvas id="avatarPreview" width="540" height="672"></canvas>
    </div>
    <div class="pose-controls">
      <div role="group" aria-label="Preview pose">
        <button data-pose="idle" aria-pressed="true">Stand</button>
        <button data-pose="walk" aria-pressed="false">Walk</button>
        <button data-pose="rest" aria-pressed="false">Rest</button>
      </div>
      <button id="avatarTurn" class="outline">${icon('rotate',17)}Turn</button>
    </div>
    <div class="fine">Art style for the entire world</div>
    ${choices()}
    ${back?`<button class="mini" id="avatarBack">${icon('back',15)}World settings</button>`:''}
  </div>`)
  const canvas=$('avatarPreview'),ctx=canvas.getContext('2d')
  const bg=$('avatarBackdrop').getContext('2d')
  bg.scale(2,2)
  backdrop(bg)
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let mood='',start=performance.now(),last=0,studio,loader
  function paint(now=performance.now()){
    const current=people[slot]
    const time=reduced && mode!=='walk'?0:(now-start)/1000
    if(is3DStyle()){
      if(!loader)loader=import('./figure3d.js').then(({portraitStage})=>{
        if(canvas.isConnected && $('modal').open){studio=portraitStage();paint()}
      }).catch(()=>{})
      if(studio){
        studio.render(ctx,current.id,turn,{time,resting:mode==='rest',walking:mode==='walk',expression:mood})
        return
      }
    }
    ctx.clearRect(0,0,canvas.width,canvas.height)
    drawAvatar(ctx,current.id,270,605,20,{time:time-current.id*.317,direction:turns[turn],
      resting:mode==='rest',walking:mode==='walk',expression:mood})
  }
  function show(next){
    slot=(next+people.length)%people.length
    const current=people[slot]
    mood=expressionFor(w,current)
    $('avatarName').textContent=current.name
    $('avatarIndex').textContent=(slot+1)+' / '+people.length
    canvas.setAttribute('aria-label',current.name)
    compare(current.id)
    start=performance.now()
    paint(start)
  }
  $('avatarPrev').onclick=()=>show(slot-1)
  $('avatarNext').onclick=()=>show(slot+1)
  $('avatarTurn').onclick=()=>{turn=(turn+1)%turns.length;paint()}
  for(const btn of document.querySelectorAll('#avatarStudio [data-pose]'))btn.onclick=()=>{
    mode=btn.dataset.pose
    for(const b of btn.parentElement.children)b.setAttribute('aria-pressed',String(b===btn))
    paint()
  }
  if(back)$('avatarBack').onclick=back
  controls(options,save,()=>paint())
  show(slot)
  function animate(now){
    if(!canvas.isConnected || !$('modal').open){studio?.dispose();return}
    if(now-last>32 && (!reduced || mode==='walk')){last=now;paint(now)}
    requestAnimationFrame(animate)
  }
  requestAnimationFrame(animate)
}
