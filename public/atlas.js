import {roster} from './roster.js'
import {$,face,pixel,cap,tint} from './ui.js'
import {regionAt,drawFrontier,drawGateways} from './frontier.js'
import {preview} from './land.js'
import {cottages,ALTAR} from './map.js'
import {landscape,avatarStyle,pixelCottages} from './appearance.js'
import {drawIcon} from './sprites.js'
import {drawHouses} from './housing-view.js'

// The atlas is a camera control. Even a remote preview has no simulation cost
// in the saved world and is never part of a villager's observation.
export function atlas(w,scene,showDialog) {
  let {x,y}=scene.position
  const portrait=landscape()
  showDialog('World atlas',`<div class="body atlas">
    <div class="row split" style="flex-wrap:wrap"><strong id="place"></strong><div class="chips">
      <button class="mini" id="home">Hearthvale</button>
      <button class="mini" id="altarPin">${pixel('altar',18)}Altar</button>
    </div></div>
    <canvas id="survey" width="900" height="540" aria-label="Select a location on the map"></canvas>
    <div id="landmarks"></div>
    <div class="fine">Choose a point or enter world coordinates. Moving the camera leaves villagers where they are.</div>
    <form id="coordinates"><label>X<input required type="number" id="coordX" step="1"></label>
      <label>Y<input required type="number" id="coordY" step="1"></label><button class="gold">View</button></form>
    <div class="grid" id="destinations"></div>
    <div><h3>Locate a villager</h3><div class="chips">${roster(w).map(a=>`<button class="mini" data-pin="${a.id}">${face(a.id,25)}${a.name}</button>`).join('')}</div></div>
  </div>`)
  const canvas=$('survey'),ctx=canvas.getContext('2d')
  const limit=1e9
  for(const key of ['coordX','coordY']){
    $(key).min=-limit
    $(key).max=limit
  }
  const span=4608,height=span*.6,scale=canvas.width/span
  let cx=x,cy=y
  function select(X,Y) {
    x=Math.round(Math.max(-limit,Math.min(limit,X)))
    y=Math.round(Math.max(-limit,Math.min(limit,Y)))
    $('coordX').value=x
    $('coordY').value=y
    $('place').textContent=regionAt(w.seed,x,y)
    const around=preview(w,x-330,y-330,x+330,y+330)
    const near=p=>Math.hypot(x-p.x,y-p.y)<330
    const sources={}
    for(const n of around.nodes.filter(near)) if(n.amount)sources[n.type]=(sources[n.type]||0)+n.amount
    const items=Object.entries(sources).map(([k,n])=>`<span title="${cap(k)}">${pixel(k,19)}${n}</span>`)
    const danger=around.beasts.filter(b=>near(b)&&b.health>0)
    for(const k of ['wolf','spider']){
      const n=danger.filter(b=>b.type===k).length
      if(n)items.push(`<span title="${cap(k)}">${pixel(k,22)}${n}</span>`)
    }
    const camps=around.camps.concat(cottages(w)).filter(near).length
    if(camps)items.push(`<span title="Shelter">${pixel('fire',18)}${camps}</span>`)
    $('landmarks').innerHTML=items.join('')||'<span>No supplies in sight</span>'
    paint()
  }
  function paint() {
    if(!canvas.isConnected)return
    if(Math.abs(x-cx)>span*.47||Math.abs(y-cy)>height*.45){cx=x;cy=y}
    const left=cx-span/2,top=cy-height/2
    ctx.setTransform(scale,0,0,scale,-left*scale,-top*scale)
    if(avatarStyle()==='detailed'){
      ctx.imageSmoothingEnabled=true
      ctx.imageSmoothingQuality='high'
    }
    drawFrontier(ctx,w.seed,left,top,left+span,top+height)
    if(portrait.naturalWidth)ctx.drawImage(portrait,0,0,1536,1024)
    drawGateways(ctx)
    drawHouses(ctx,w.houses)
    ctx.resetTransform()
    ctx.fillStyle='#0a1f2c26'
    ctx.fillRect(0,0,900,540)
    for(const a of w.agents)if(a.alive){
      ctx.beginPath()
      ctx.arc((a.x-left)*scale,(a.y-top)*scale,8,0,Math.PI*2)
      ctx.fillStyle=tint(a.id)
      ctx.fill()
      ctx.lineWidth=4
      ctx.strokeStyle='#161d2a'
      ctx.stroke()
    }
    const u=(x-left)*scale,v=(y-top)*scale
    ctx.beginPath()
    ctx.arc(u,v,23,0,Math.PI*2)
    for(let i=0;i<4;i++){
      const dx=Math.cos(i*Math.PI/2),dy=Math.sin(i*Math.PI/2)
      ctx.moveTo(u+14*dx,v+14*dy)
      ctx.lineTo(u+34*dx,v+34*dy)
    }
    ctx.lineWidth=10
    ctx.strokeStyle='#242333'
    ctx.stroke()
    ctx.lineWidth=5
    ctx.strokeStyle='#ffeb99'
    ctx.stroke()
    const ax=(ALTAR.x-left)*scale,ay=(ALTAR.y-top)*scale
    ctx.beginPath()
    ctx.arc(ax,ay-14,16,0,Math.PI*2)
    ctx.fillStyle='#242333'
    ctx.fill()
    ctx.lineWidth=2
    ctx.strokeStyle='#ffcf70'
    ctx.stroke()
    drawIcon(ctx,'altar',ax-12,ay-26,24)
  }
  function view(X,Y,z=.91){
    scene.jump(X,Y,z)
    $('modal').close()
    $('panel').classList.remove('open')
  }
  const layers=avatarStyle()==='pixel'?[portrait,pixelCottages()]:[portrait]
  for(const image of layers)if(!image.naturalWidth)image.addEventListener('load',paint,{once:true})
  select(x,y)
  const directions=[['North',745,-615],['East',2170,534],['South',903,1630],['West',-621,526]]
  $('destinations').innerHTML=directions.map(([name,u,v],i)=>
    `<button class="outline" data-dir="${i}"><small>${name}</small>${regionAt(w.seed,u,v)}</button>`).join('')
  for(const b of document.querySelectorAll('[data-dir]')){
    const [,u,v]=directions[+b.dataset.dir]
    b.onclick=()=>view(u,v)
  }
  for(const b of document.querySelectorAll('[data-pin]')){
    const a=w.agents[b.dataset.pin]
    b.onclick=()=>view(a.x,a.y,1.4)
  }
  $('home').onclick=()=>view(768,512,.88)
  $('altarPin').onclick=()=>view(ALTAR.x,ALTAR.y-35,1.9)
  canvas.onclick=e=>select(cx+(e.offsetX/canvas.clientWidth-.5)*span,cy+(e.offsetY/canvas.clientHeight-.5)*height)
  const update=()=>{
    if($('coordinates').checkValidity())select(+$('coordX').value,+$('coordY').value)
  }
  $('coordX').onchange=$('coordY').onchange=update
  // Changing the selected region can wrap the resource list. Keep the
  // field focused until submit so the button can't shift mid-click.
  $('coordinates').querySelector('button').onmousedown=e=>e.preventDefault()
  $('coordinates').onsubmit=e=>{
    e.preventDefault()
    view(+$('coordX').value,+$('coordY').value)
  }
}
