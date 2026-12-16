import {landscape,avatarStyle,worldStyle,is3DStyle as is3d} from './appearance.js'
import {orbitControls} from './orbit3d.js'
import {glint,lightWorld} from './illustrated-light.js'
import {drawIcon} from './sprites.js'
import {drawAvatar} from './avatars.js'
import {seatHeight} from './rides.js'
import {mountedVehicle} from './transport.js'
import {t as translate,displayName} from './i18n.js'
import {drawBeast} from './beasts.js'
import {preview} from './land.js'
import {regionAt,drawFrontier,drawGateways} from './frontier.js'
import {riverEdge,shelters,ALTAR} from './map.js'
import {drawHouses,drawOccupancy,drawWorkshops,cottageLabel} from './housing-view.js'
import {drawAltar,altarLights} from './altar-view.js'
import {drawChests,chestLabel} from './storage-view.js'
import {titleOf} from './titles.js'
import {foodEnergy} from './exchange.js'
import {clock,FOOD} from './sim.js'
import {SHOCK_SECONDS} from './distress.js'
import {parameter} from './parameters.js'
import {expressionFor,recentTheft} from './experience.js'
import {recentAttack} from './conflict.js'
import {$,cap} from './ui.js'
import {createBubbles} from './bubbles.js'

const W=1536,H=1024
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h))
const lights=[[752,196],[804,123],[848,190],[758,442]]
function ellipse(ctx,x,y,r,s,color) {
  ctx.fillStyle=color
  ctx.beginPath()
  ctx.ellipse(x,y,r,s,0,0,Math.PI*2)
  ctx.fill()
}
function rect(ctx,x,y,w,h,r,color) {
  ctx.beginPath()
  ctx.roundRect(Math.round(x),Math.round(y),w,h,r)
  ctx.fillStyle=color
  ctx.fill()
}
// The ripple stays at the avatar's feet even while a witness recoils.
function distressRing(ctx,x,y,unit,phase,color) {
  const radius=(11+phase*6)*unit
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(x,y-2,radius,radius*.34,0,0,Math.PI*2)
  ctx.globalAlpha=(1-phase)*.96
  ctx.strokeStyle='#421c2e'
  ctx.lineWidth=4
  ctx.stroke()
  ctx.strokeStyle=color
  ctx.lineWidth=2
  ctx.stroke()
  ctx.restore()
}
function glow(ctx,x,y,r,a) {
  const g=ctx.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'rgba(255,230,127,'+a+')')
  g.addColorStop(.24,'rgba(255,170,59,'+a*.48+')')
  g.addColorStop(1,'rgba(255,151,36,0)')
  ctx.fillStyle=g
  ctx.fillRect(x-r,y-r,2*r,2*r)
}

// Paint particles in terrain space so they stay attached to the landscape during pan.
function atmosphere(ctx,t,world,bounds,camps,houses,home,illustrated) {
  const {hour,minute}=clock(world)
  const h=hour+minute/60
  const night=clamp((Math.abs(h-13)-5.6)/2.8,0,1)
  const sunset=Math.sin(Math.PI*night)
  if(illustrated)return lightWorld(ctx,t,night,sunset,bounds,houses,camps,home)
  const chimneys=[[857,25],...world.houses.filter(h=>h.complete).map(h=>[h.x+26,h.y-94])]
  for(const [x,y] of chimneys) {
    for(let i=0;i<6;i++) {
      const age=((t*.31+x+i/6)%1), s=Math.round(5+age*18)
      const px=x-s*.5+Math.sin(age*7+x)*5+age*age*31
      const py=y-age*106
      ctx.fillStyle='rgba(248,246,228,'+(.54*(1-age))+')'
      ctx.fillRect(Math.round(px),Math.round(py),s,s*.73)
    }
  }
  for(let i=0;i<54;i++) {
    const y=(i*67+t*18)%1000
    if (y<138 || y>802 || (y>185&&y<275) || (y>658&&y<760)) continue
    const x=riverEdge(y)-33-((i*37)%57)
    const s=6+Math.sin(i+t*2)*5
    ctx.fillStyle='rgba(202,255,255,.82)'
    ctx.fillRect(x,y,s,2)
    if(s>9) ctx.fillRect(x+4,y-4,2,10)
  }
  if(sunset>0) {
    ctx.fillStyle='rgba(246,111,40,'+sunset*.20+')'
    ctx.fillRect(...bounds)
  }
  if(night>0) {
    ctx.fillStyle='rgba(17,26,81,'+night*.63+')'
    ctx.fillRect(...bounds)
    ctx.globalCompositeOperation='screen'
    for(const camp of camps)glow(ctx,camp.x,camp.y-25,100,night*.78)
    for(const house of world.houses)if(house.complete)glow(ctx,house.x,house.y-29,66,night*.83)
    for(const [x,y] of lights) glow(ctx,x,y,82,night*(.78+Math.sin(x+4*t)*.07))
    ctx.globalCompositeOperation='source-over'
  }
  // Fade daytime pollen to zero at dusk. Only fixed lights remain at night.
  if(night>=.5)return
  for(let i=0;i<85;i++) {
    const x=(i*509+28*Math.cos(t*.32+i)+50)%W, y=(i*331+Math.sin(t*.7+i)*16+40)%H
    const brightness=Math.sin(i*37+t*1.6)*(1-2*night)
    if(brightness<0) continue
    ctx.fillStyle='rgba(255,255,177,'+brightness*.88+')'
    ctx.fillRect(x-2,y-2,4,4)
  }
  for(let i=0;i<6;i++) {
    const x=(146+214*i)+Math.sin(i+t*.42)*39
    const y=(260+385*i)%740+90+Math.sin(t*1.58+i)*13
    const w=2+Math.abs(Math.cos(i+t*11))*5
    ctx.fillStyle='#504135'
    ctx.fillRect(x-1,y,3,7)
    ctx.fillStyle=i%2?'#fffbd9':'#ffe095'
    ctx.fillRect(x-w,y-2,w,6)
    ctx.fillRect(x+2,y-2,w,6)
  }
}

export function createScene({getWorld,select,getSelected,options,onPan,onHousing,onStorage,showDialog,save}) {
  const canvas=$('scene'),ctx=canvas.getContext('2d')
  const bubbles=createBubbles(options,showDialog)
  let bg=landscape()
  let width=0,height=0,ratio=1,cx=W/2,cy=H/2,zoom=.88,scale=1
  let drag=null,hover=null,tracking=false,targets=[],lastMove=0
  const touch=new Map()
  const orbit=orbitControls(options,save,z=>{zoom=z;bound()},reset)
  const screenX=x=>(x-cx)*scale+width/2
  const screenY=y=>(y-cy)*scale+height/2
  function bound() {
    const base=Math.max(width/W,height/H)
    zoom=clamp(zoom,worldStyle()==='3d'?.48:.34,is3d()?10:3.8)
    scale=zoom*base
  }
  function resize(){
    width=canvas.clientWidth
    height=canvas.clientHeight
    ratio=Math.min(2,window.devicePixelRatio || 1)
    canvas.width=Math.round(width*ratio)
    canvas.height=Math.round(height*ratio)
    bound()
  }
  new ResizeObserver(resize).observe(canvas)
  resize()

  function magnify(step,x=width/2,y=height/2) {
    const old=scale,point=is3d() && orbit.offset(x,y)
    zoom*=step
    bound()
    if(point){
      cx+=point.x*(1-old/scale)
      cy+=point.y*(1-old/scale)
    }else{
      cx+=(x-width/2)*(1/old-1/scale)
      cy+=(y-height/2)*(1/old-1/scale)
    }
    bound()
    $('hint').hidden=true
  }
  function follow(active=true) {
    tracking=active
    if(active) {
      zoom=Math.max(zoom,worldStyle()==='3d'?3.4:1.55)
      if(worldStyle()==='3d')orbit.view.pitch=24
      const a=getSelected()
      if(a) {cx=a.x;cy=a.y-34}
      bound()
    }
  }
  function jump(x,y,z=zoom) {
    cx=x;cy=y;zoom=z;tracking=false
    $('hint').hidden=true
    bound()
    onPan()
  }
  function reset(){orbit.reset();jump(W/2,H/2,.88)}
  function hit(x,y) {
    return targets.findLast(o=>Math.abs(x-o.x)<o.w/2 && y<=o.y+6 && y>=o.y-o.h)
  }
  function pinch(){
    const [a,b]=touch.values()
    return {angle:Math.atan2(b.y-a.y,b.x-a.x),distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),y:(a.y+b.y)*.5}
  }
  canvas.addEventListener('contextmenu',e=>{if(is3d())e.preventDefault()})
  canvas.addEventListener('pointerdown',e=>{
    const x=e.offsetX,y=e.offsetY
    if(is3d())touch.set(e.pointerId,{x,y})
    drag={x,y,cx,cy,moved:false,point:orbit.offset(x,y),orbit:is3d() && (e.button===2||e.shiftKey||e.button===1)}
    if(touch.size>1)drag={moved:true,pinch:pinch()}
    canvas.setPointerCapture(e.pointerId)
    $('hint').hidden=true
  })
  canvas.addEventListener('pointerup',e=>{
    touch.delete(e.pointerId)
    if(drag?.orbit)orbit.snap()
    if(drag && !drag.moved && !drag.orbit) {
      const obj=hit(e.offsetX,e.offsetY)
      if(obj?.a) select(obj.a.id)
      else if(obj?.chest)onStorage(obj.chest)
      else if(obj?.house)onHousing(obj.house)
      else if(obj?.node || obj?.beast || obj?.altar) showNode(obj)
      else if(getSelected()) select(null)
    }
    drag=null
  })
  canvas.addEventListener('pointercancel',e=>{
    if(drag?.orbit)orbit.snap()
    touch.delete(e.pointerId);drag=null
  })
  function showNode({node,beast,house,chest,altar,x,y}) {
    const hint=$('hint')
    hint.textContent=altar?'Altar':house?cottageLabel(getWorld(),house):chest?chestLabel(chest):
      beast?cap(beast.type)+' · '+Math.ceil(beast.health)+' HP · '+(beast.retreat?'Fleeing':beast.alert?'Alert':'Patrolling'):
      node.millId?'Bread from the '+(node.millKind||'mill')+' · +'+foodEnergy(getWorld(),'bread')+' energy':
      cap(node.type)+' · '+node.amount+(node.dropped?' dropped':' / '+node.max)+(FOOD[node.type]?' · +'+foodEnergy(getWorld(),node.type)+' energy':'')
    hint.hidden=false
    hint.style.left=clamp(x,108,width-108)+'px'
    hint.style.top=Math.max(10,y-(altar?scale*76+48:72))+'px'
    lastMove=performance.now()
  }
  canvas.addEventListener('pointermove',e=>{
    const x=e.offsetX,y=e.offsetY
    if(touch.has(e.pointerId))touch.set(e.pointerId,{x,y})
    if(drag?.pinch && touch.size>1){
      const next=pinch()
      if(worldStyle()==='3d')orbit.turn((next.angle-drag.pinch.angle)*180/Math.PI,(next.y-drag.pinch.y)*.25)
      magnify(next.distance/drag.pinch.distance)
      drag.pinch=next
      return
    }
    if(drag && (drag.moved || Math.hypot(x-drag.x,y-drag.y)>4)){
      if(!drag.moved && !drag.orbit){tracking=false;onPan()}
      drag.moved=true
      const point=orbit.offset(x,y)
      if(drag.orbit){
        orbit.turn((drag.x-x)*.31,(y-drag.y)*.24)
        drag.x=x;drag.y=y
      }else if(point && drag.point){
        cx=drag.cx+drag.point.x-point.x
        cy=drag.cy+drag.point.y-point.y
      }else{
        cx=drag.cx-(x-drag.x)/scale
        cy=drag.cy-(y-drag.y)/scale
      }
      bound()
      canvas.style.cursor='grabbing'
      return
    }
    hover=hit(x,y)
    canvas.style.cursor=hover?'pointer':'grab'
    if(hover?.node || hover?.beast || hover?.house || hover?.chest || hover?.altar) showNode(hover)
    else $('hint').hidden=true
  })
  canvas.addEventListener('pointerleave',()=>{hover=null;$('hint').hidden=true})
  $('map').addEventListener('wheel',e=>{
    if(e.target!==canvas && !e.target.closest('#bubbles'))return
    e.preventDefault()
    const r=canvas.getBoundingClientRect()
    magnify(Math.exp(-clamp(e.deltaY,-160,160)*.0016),e.clientX-r.left,e.clientY-r.top)
  },{passive:false})

  function render(t,playing,subframe,revision) {
    if(!width||!height)return
    bound()
    const world=getWorld(),focus=getSelected()
    if(tracking && focus) {cx=focus.x;cy=focus.y-(is3d()?0:34)}
    if(performance.now()-lastMove>2500) $('hint').hidden=true
    ctx.setTransform(ratio,0,0,ratio,0,0)
    const spatial=orbit.render({world,t,playing,subframe,revision,width,height,cx,cy,zoom,mapScale:scale,tracking,focus,hover,options})
    if(spatial){
      const region=translate(regionAt(world.seed,cx,cy))
      if($('region').textContent!==region)$('region').textContent=region
      ctx.clearRect(0,0,width,height)
      targets=spatial.targets.slice()
      drawOccupancy(ctx,world,targets,width,height)
      names(world,spatial.labels.slice(),spatial.unit,playing)
      return
    }
    const candidate=landscape()
    if(candidate.naturalWidth)bg=candidate
    if(!bg.naturalWidth)return
    const illustrated=avatarStyle()==='detailed'
    ctx.imageSmoothingEnabled=illustrated || scale<1
    ctx.imageSmoothingQuality=illustrated?'medium':'low'
    if(W*scale<width-.5 || H*scale<height-.5) {
      ctx.fillStyle='#121821'
      ctx.fillRect(0,0,width,height)
    }
    ctx.save()
    ctx.translate(screenX(0),screenY(0))
    ctx.scale(scale,scale)
    const left=cx-width/(2*scale),right=2*cx-left,top=cy-height/(2*scale),bottom=2*cy-top
    const view=preview(world,left-70,top-70,right+70,bottom+70)
    const region=translate(regionAt(world.seed,cx,cy))
    if($('region').textContent!==region)$('region').textContent=region
    if(left<0 || top<0 || right>W || bottom>H)drawFrontier(ctx,world.seed,left,top,right,bottom)
    const home=right>=0 && left<=W && top<=H && bottom>=0
    if(home){
      ctx.drawImage(bg,0,0,W,H)
      drawGateways(ctx)
    }
    const houses=world.houses.filter(h=>h.x>left-90 && h.x<right+90 && h.y>top-16 && h.y<bottom+100)
    drawHouses(ctx,houses)
    drawWorkshops(ctx,world,houses,t)
    const altarVisible=left<ALTAR.x+105 && right>ALTAR.x-105 && top<ALTAR.y+66 && bottom>ALTAR.y-160
    if(altarVisible)drawAltar(ctx)
    atmosphere(ctx,t,world,[left-2,top-2,right-left+4,bottom-top+4],view.camps,houses,home,illustrated)
    if(altarVisible)altarLights(ctx,t,world.altar?.lastAt)
    if(focus?.path.length){
      ctx.beginPath()
      ctx.moveTo(focus.x,focus.y)
      for(const p of focus.path) ctx.lineTo(p.x,p.y)
      ctx.lineWidth=4/scale
      ctx.setLineDash([2/scale,8/scale])
      ctx.strokeStyle='#fffbda'
      ctx.lineCap='round'
      ctx.stroke()
    }
    ctx.restore()
    targets=[...shelters,...world.houses].map(h=>({
      x:screenX(h.x),y:screenY(h.y),w:(h.id?120:230)*scale,h:(h.id?100:218)*scale,house:h
    }))
    drawOccupancy(ctx,world,targets,width,height)
    if(altarVisible)targets.push({altar:true,x:screenX(ALTAR.x),y:screenY(ALTAR.y),w:86*scale,h:75*scale})
    drawChests(ctx,world,view.camps,targets,screenX,screenY,scale,width,height)
    const size=clamp(Math.round(scale*38),20,60)
    if(options.resources) for(const [i,n] of view.nodes.entries()){
      const x=screenX(n.x),y=screenY(n.y)
      if(x<-size || x>width+size || y<-size || y>height+size) continue
      targets.push({x,y,w:size+8,h:size+6,node:n})
      ellipse(ctx,x,y,size*.48,size*.14,'rgba(48,38,19,.28)')
      ctx.globalAlpha=n.amount ? 1 : .24
      const dy=Math.sin(t*1.9+i)*1.5
      drawIcon(ctx,n.type,x-size/2,y-size+dy,size)
      ctx.globalAlpha=1
      if(illustrated && n.amount){
        const s=Math.sin(t*2+i)
        if(s>.88)glint(ctx,x+size*.33,y-size*.89+dy,(s-.88)*55)
      }else if(n.amount && Math.sin(t*2+i)>.92){
        ctx.fillStyle='#fffddd'
        ctx.fillRect(x+size*.35,y-size-3,2,10)
        ctx.fillRect(x+size*.35-4,y-size+1,10,2)
      }
    }
    const inView=a=>{
      const x=screenX(a.x),y=screenY(a.y)
      return x>=-96 && x<=width+96 && y>=-24 && y<=height+220
    }
    const villagers=world.agents.filter(a=>a.alive && inView(a))
    const actors=villagers.concat(view.beasts.filter(b=>b.health>0 && inView(b))).sort((a,b)=>a.y-b.y)
    const unit=clamp(scale*2.68,.82,5.5)
    const labels=[]
    for(const a of actors) {
      const x=Math.round(screenX(a.x)),y=Math.round(screenY(a.y))
      if(a.type) {
        drawBeast(ctx,a,x,y,unit,t)
        targets.push({beast:a,x,y,w:28*unit,h:22*unit})
        continue
      }
      const chosen=a===focus,hot=hover?.a===a
      const dying=a.energy<=0,shocked=a.shockUntil>t
      const duration=a.shockDuration||SHOCK_SECONDS
      const age=shocked?clamp(duration+t-a.shockUntil,0,duration):SHOCK_SECONDS
      if(dying)distressRing(ctx,x,y,unit,(t*.72+a.id*.37)%1,'#ff746f')
      if(shocked)distressRing(ctx,x,y,unit,age/duration,'#ffe493')
      if(a.guardUntil>t || a.webbedUntil>t){
        ctx.strokeStyle=a.webbedUntil>t?'#fff5ce':'#6fe8ff'
        ctx.lineWidth=2
        ctx.beginPath()
        ctx.ellipse(x,y-11*unit,14*unit,16*unit,0,0,Math.PI*2)
        ctx.stroke()
      }
      const resting=a.action.startsWith('Rest')
      const ride=mountedVehicle(a)
      const lift=seatHeight(ride)
      const span=ride?(a.facing==='up'||a.facing==='down'?12:16):10
      ellipse(ctx,x,y-2,span*unit,2.9*unit,'rgba(45,34,19,.35)')
      if(chosen || hot) {
        ctx.strokeStyle=chosen?'#ffe293':'#fff'
        ctx.lineWidth=2.5
        ctx.stroke()
      }
      const carrying=Object.keys(a.inventory).find(k=>a.inventory[k]>0 && k!==ride)
      const expression=expressionFor(world,a)
      const robbed=!dying && !shocked && recentTheft(world,a)?.item
      const recoil=age<.55?3*Math.sin(Math.PI*age/.55):0
      const tremble=dying?Math.round(Math.sin(6*t+a.id)*unit*.48):0
      drawAvatar(ctx,a.id,x+tremble,y-Math.round(unit*recoil),unit,{
        direction:a.facing,walking:a.moving,time:t,resting,carrying,expression,vehicle:ride,distance:a.stats?.distance,
        visible:villagers.length
      })
      targets.push({a,x,y,w:(2*span+2)*unit,h:(27+lift)*unit})
      labels.push({a,x,y:y-(28+lift)*unit-2,feet:y,chosen,hot,dying,shocked,robbed})
    }
    names(world,labels,unit,playing)
  }
  function names(world,labels,unit,playing){
    for(const l of labels)l.attack=!l.dying && !l.shocked && recentAttack(world,l.a)
    labels.sort((a,b)=>(b.chosen-a.chosen)||(b.hot-a.hot)||(b.dying-a.dying)||(b.shocked-a.shocked)||
      Number(!!b.attack)-Number(!!a.attack)||Number(!!b.robbed)-Number(!!a.robbed)||a.y-b.y)
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    const boxes=targets.filter(t=>t.a||t.beast||t.chest||t.altar).map(t=>({x:t.x,y:t.y-t.h,w:t.w*.85,h:t.h}))
    const blocked=(x,y,w,h)=>boxes.some(b=>Math.abs(x-b.x)<(w+b.w)/2+2 && y+h+2>b.y && y<b.y+b.h+2)
    for(const label of labels) {
      const {a,x,y,chosen,hot,dying,shocked,attack}=label
      const robbed=!attack && label.robbed
      if(!(options.labels || chosen || hot || dying || shocked || robbed || attack))continue
      ctx.font='bold 12px "DM", sans-serif'
      const active=hot||chosen
      const alert=dying||shocked||robbed||attack
      const rank=!alert && displayName(titleOf(world,a)?.rule.name)
      const suffix=rank?' · '+(Array.from(rank).length>14?Array.from(rank).slice(0,13).join('')+'…':rank):''
      const name=options.labels||active?a.name+suffix:''
      const status=dying?(parameter(world,'exhaustion')?'Dying':'Collapsed'):shocked?'Shocked':attack?'Attacked':'Robbed'
      const title=alert?[name,translate(status)].filter(Boolean).join(' · '):name
      const loss=shocked && a.shockLoss?'  '+(dying?translate('Shock')+' ':'')+'−'+Math.ceil(a.shockLoss):
        attack?.damage?'  −'+translate(String(+attack.damage.toFixed(2))):''
      const detail=robbed?'−1 '+translate(robbed):alert?Math.ceil(a.health)+' '+translate('HP')+loss:''
      const h=alert?39:22
      const w=Math.ceil(Math.max(ctx.measureText(title).width,alert?ctx.measureText(detail).width+18:0))+19
      const origin=clamp(x,w/2+2,width-w/2-2)
      const above=Math.round(y)-h-(shocked?Math.ceil(3*unit):0)
      const side=w/2+unit*10+4
      const placements=[[origin,above],[origin,label.feet+(alert?9:4)],
        [origin-side,above+15],[origin+side,above+15],
        [origin-side,y+unit*8],[origin+side,y+unit*8],[origin,above-h-3]]
      const slot=placements.find(([cx,ty])=>cx>w/2 && cx<width-w/2 && ty>=3 && ty<height-h-4 && !blocked(cx,ty,w,h))
      if(!slot && !active) continue
      const [center,top]=slot || [origin,clamp(above,3,height-h-4)]
      boxes.push({x:center,y:top,w,h})
      label.tag={center,top,h}
      const accent=dying||robbed||attack?'#ff948a':'#ffe094'
      if(active)rect(ctx,center-w/2-2,top-2,w+4,h+4,8,'#ffe294')
      else if(alert)rect(ctx,center-w/2-1,top-1,w+2,h+2,7,accent)
      rect(ctx,center-w/2,top,w,h,6,dying||robbed||attack?'#411d2c':shocked?'#372a24':'rgba(22,25,32,.92)')
      ctx.fillStyle=alert?accent:active||rank?'#ffde86':'#fffbed'
      ctx.fillText(title,center,top+9.5)
      if(alert) {
        drawIcon(ctx,robbed||'heart',center-ctx.measureText(detail).width/2-9,top+17,15)
        ctx.fillStyle='#fffbec'
        ctx.fillText(detail,center+9,top+25)
      }
      const track=w-12
      const value=dying||shocked?a.health:a.energy
      rect(ctx,center-track/2,top+h-5,track,3,1.5,'#51534e')
      rect(ctx,center-track/2,top+h-5,track*value/100,3,1.5,dying||shocked?'#ff746f':value>50?'#8ae5a1':value>20?'#ffcc6d':'#ff8469')
      targets.push({a,x:center,y:top+h,w,h})
    }
    bubbles(world,labels,boxes,width,height,playing)
  }
  return {render,reset,follow,magnify,jump,get position(){return {x:Math.round(cx),y:Math.round(cy)}},
    pan(dx,dy){
      const p=orbit.offset(width/2+dx*120,height/2+dy*120)
      if(p)jump(cx+p.x,cy+p.y)
      else jump(cx+dx*120/scale,cy+dy*120/scale)
    },get tracking(){return tracking}}
}
