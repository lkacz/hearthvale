import {avatarStyle,pixelCottages} from './appearance.js'
import {paintHouse,paintWorkshop} from './illustrated-buildings.js'
import {roster} from './roster.js'
import {$,esc,face,icon,pixel,stamp,cap} from './ui.js'
import {bitmap,drawIcon} from './sprites.js'
import {shelters,COTTAGE_CAPACITY,SHELTER_RADIUS,occupants} from './map.js'
import {HOUSING} from './housing.js'
import {parameter} from './parameters.js'
import {deviceAt} from './industry.js'
import {homeLabel,residents,observerHome} from './residence.js'
import {clock} from './sim.js'

const {seconds,shift,wood,stone,width,height}=HOUSING
const homeName=h=>h.id?(h.complete?'House ':'Building site ')+h.id:'First cottage'
// The progress bar measures work units. A crane can add more than one
// unit per second, so time is the sum of the actual shifts contributed.
const workTime=h=>Number((h.assisted?
  Object.values(h.contributors).reduce((total,part)=>total+part,0):h.progress).toFixed(2))
const workStatus=h=>h.assisted?Math.floor(h.progress/seconds*100)+'% · '+workTime(h)+'s worked':
  workTime(h)+' / '+seconds+'s worked'
export function cottageLabel(w,h){
  if(h.complete===false)return homeName(h)+' · '+(h.assisted?workStatus(h):Math.floor(h.progress)+'s worked')
  const n=occupants(w,h).length
  return homeName(h)+' · '+n+'/'+COTTAGE_CAPACITY+(n===COTTAGE_CAPACITY?' full':' inside')+
    ' · '+residents(w,h.id||'s1').length+'/'+COTTAGE_CAPACITY+' residents'
}

// Draw in screen coordinates to keep the count readable while zooming.
export function drawOccupancy(ctx,w,targets,viewportWidth,viewportHeight){
  ctx.save()
  ctx.lineWidth=1.5
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  for(const {house,x,y,w:width,h:height} of targets){
    if(!house || house.complete===false || x<-30 || x>viewportWidth+30 || y<0 || y-height>viewportHeight)continue
    const n=occupants(w,house).length
    const color=n===COTTAGE_CAPACITY?'#ffce72':'#93e7b6'
    const small=width<48
    const cx=Math.round(x),cy=Math.round(Math.max(14,y-height*.83))
    const half=small?14:23
    ctx.beginPath()
    ctx.roundRect(cx-half,cy-10,half*2,20,7)
    ctx.fillStyle='#182231f5'
    ctx.fill()
    ctx.strokeStyle=color
    ctx.stroke()
    if(!small){
      ctx.fillStyle=color
      ctx.beginPath()
      ctx.arc(cx-12,cy-3,2.7,0,Math.PI*2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(cx-12,cy+5,4.7,Math.PI,Math.PI*2)
      ctx.fill()
    }
    ctx.font='bold 12px DM, sans-serif'
    ctx.fillStyle='#fff7e2'
    ctx.fillText(n+'/'+COTTAGE_CAPACITY,cx+(small?0:6),cy+1)
  }
  ctx.restore()
}

function occupancy(w,h){
  if(h.complete===false)return '<p>'+COTTAGE_CAPACITY+' places when finished</p>'
  const people=occupants(w,h)
  const free=COTTAGE_CAPACITY-people.length
  const names=people.map(a=>'<span>'+face(a.id,24)+esc(a.name)+'</span>').join('')
  return '<div class="occupancy" data-full="'+!free+'"><strong>'+icon('people',16)+'Shelter · '+
    people.length+'/'+COTTAGE_CAPACITY+' occupied · '+(free?free+(free===1?' place free':' places free'):'Full')+
    '</strong>'+names+'</div>'
}
const phase=h=>h.complete?3+(Number(h.id.slice(1))-1)%3:Math.min(2,Math.floor(h.progress/shift))
export function drawHouses(ctx,houses){
  const detailed=avatarStyle()==='detailed'
  const art=detailed?null:pixelCottages()
  if(art && !art.naturalWidth)return
  ctx.save()
  ctx.imageSmoothingEnabled=true
  ctx.imageSmoothingQuality='high'
  for(const h of houses){
    const i=phase(h),x=h.x-width/2,y=h.y-height
    if(detailed){
      paintHouse(ctx,h.x,h.y,i,h.complete?1:h.progress/seconds)
      continue
    }
    ctx.beginPath()
    ctx.ellipse(h.x+3,h.y-6,width/2,12,0,0,Math.PI*2)
    ctx.fillStyle='#21352265'
    ctx.fill()
    ctx.drawImage(art,(i%3)*512+48,i<3?86:566,416,410,x,y,width,height)
    if(!h.complete){
      ctx.fillStyle='#172231'
      ctx.fillRect(h.x-34,h.y+6,68,9)
      ctx.fillStyle='#ffce72'
      ctx.fillRect(h.x-32,h.y+8,64*h.progress/seconds,5)
    }
  }
  ctx.restore()
}

const masonry={X:'#342139',R:'#ad362a',r:'#6a2831',P:'#ef6b31',C:'#ffe7ac',W:'#fff5cc',
  G:'#b28562',g:'#89555a',T:'#e9a458',B:'#a5613a',b:'#673431',A:'#80e5ee'}
let windmill
function tower(){
  const tile=bitmap(18,24,masonry)
  tile.stamp(1,1,`
    .......PP.......
    ......PPPR......
    .....PPPPRR.....
    ....PPRPPRRR....
    ...PPRPPRRRRr...
    ..PPPRPPRRRRrr..
    .PPPRPPRRRRrrrr.
    PPRPPPRRRRRrrrrr
    rrrrrbbbbbbbbbbb
    ..GCCCCCGGGGgg..
    ..WCBBCCCGGGgg..
    ..WCAAACCCGGgg..
    ..WCbbCCCGGGgg..
    .TTTTTTBBBBBbbg.
    .BBBBBBBBbbbbbg.
    .WCCCCbbbbGGGgg.
    .WCCCbXXXXbGGgg.
    .WCCCbXXXXbGGgg.
    .WCCCbXXXXbGGgg.
    GggGGbXXXXbggggg
    gGgggbXXXXbGGggg
    bbbbbbbbbbbbbbbb
  `)
  return tile.flatten()
}

function sails(ctx,t){
  ctx.save()
  ctx.rotate(t*.65+.64)
  for(let i=0;i<4;i++){
    ctx.fillStyle=masonry.X
    ctx.fillRect(-2,-24,8,18)
    ctx.fillRect(-2,-7,4,8)
    ctx.fillStyle=masonry.B
    ctx.fillRect(-1,-23,2,23)
    ctx.fillStyle=masonry.W
    ctx.fillRect(1,-23,4,16)
    ctx.fillStyle=masonry.T
    for(let k=0;k<4;k++)ctx.fillRect(1,-23+4*k,4,1)
    ctx.rotate(Math.PI/2)
  }
  ctx.restore()
  ctx.fillStyle=masonry.b
  ctx.fillRect(-4,-4,8,8)
  ctx.fillStyle=masonry.T
  ctx.fillRect(-2,-2,4,4)
}

// Keep the door clear for residents and for the single, shared bread pile.
function drawAnnex(ctx,kind,t){
  ctx.fillStyle='#25203677'
  ctx.fillRect(-19,-6,42,9)
  ctx.fillStyle=masonry.b
  ctx.fillRect(-21,-7,42,5)
  ctx.fillStyle=masonry.G
  ctx.fillRect(-21,-8,42,2)
  drawIcon(ctx,kind,-24,-48,48)
  if(kind==='bakery'){
    for(let i=0;i<3;i++){
      const age=(t*.47+i/3)%1
      const x=Math.round(9+Math.sin(age*5+t)*3+age*7)
      const y=Math.round(-38-age*28)
      ctx.globalAlpha=.72*(1-age)
      ctx.fillStyle='#ffefd5'
      ctx.fillRect(x,y,5+Math.round(age*5),6)
      ctx.fillRect(x+2,y-2,4,2)
    }
  }else if(kind==='clinic'){
    const age=t*.58%1
    const y=Math.round(-36-age*22)
    ctx.globalAlpha=Math.sin(age*Math.PI)
    ctx.fillStyle='#b9ffdf'
    ctx.fillRect(-13,y,3,9)
    ctx.fillRect(-16,y+3,9,3)
  }else{
    // Sunlight on greenhouse panes and the golden granary roof.
    ctx.fillStyle=kind==='greenhouse'?'#d8ffff':'#fff4aa'
    for(let i=0;i<2;i++){
      ctx.globalAlpha=Math.max(0,Math.sin(t*2.7+i*Math.PI))
      const x=i?11:-12,y=i?-36:-26
      ctx.fillRect(x,y-4,2,10)
      ctx.fillRect(x-4,y,10,2)
    }
  }
}

export function drawWorkshops(ctx,w,houses,t){
  if(!w.workshops)return
  for(const h of [...shelters,...houses]){
    const kind=deviceAt(w,h.id||'s1')
    if(!kind || h.complete===false)continue
    const offset=h.id?44:86
    if(avatarStyle()==='detailed'){
      paintWorkshop(ctx,h.x+(kind==='mill'?-offset:offset),h.y,kind,t)
      continue
    }
    ctx.save()
    ctx.imageSmoothingEnabled=false
    ctx.translate(h.x,h.y)
    if(kind==='mill'){
      windmill??=tower()
      ctx.save()
      ctx.translate(-offset,0)
      ctx.fillStyle='#25203666'
      ctx.fillRect(-16,-5,37,8)
      ctx.drawImage(windmill,-18,-47,36,48)
      ctx.translate(0,-29)
      sails(ctx,t)
      ctx.restore()
    }else if(kind==='pump'){
      ctx.translate(offset,0)
      ctx.fillStyle='#3d344e'
      ctx.fillRect(-16,-4,37,7)
      ctx.fillStyle='#7edce4'
      ctx.fillRect(2,-3,17,3)
      drawIcon(ctx,'pump',-20,-41,40)
      ctx.fillStyle='#d5fff2'
      ctx.fillRect(11,Math.floor(-9+(t*12)%8),2,3)
    }else{
      ctx.translate(offset,0)
      drawAnnex(ctx,kind,t)
    }
    ctx.restore()
  }
}

function when(t){
  return 'Day '+clock({time:t}).day+' · '+stamp(t)
}

function household(w,h,person){
  const id=h.id||'s1',people=residents(w,id),full=people.length>=COTTAGE_CAPACITY
  const choices=roster(w).filter(a=>a.homeId!==id)
  const initial=!full && choices.includes(person)?person:null
  return `<div class="residents" data-full="${full}">
    <div class="row split"><strong class="row">${icon('home',16)}${people.length}/${COTTAGE_CAPACITY} residents</strong>
      <small>${full?'Full':(COTTAGE_CAPACITY-people.length)+' open'}</small></div>
    ${people.map(a=>`<div class="row split" data-resident="${a.id}">
      <button data-person="${a.id}">${face(a.id,26)}${esc(a.name)}</button>
      <button class="mini" data-release="${a.id}" aria-label="Remove ${esc(a.name)} from ${esc(homeName(h))}">Remove</button>
    </div>`).join('')}
    <div class="home-actions">
      <select data-villager aria-label="Choose a resident for ${esc(homeName(h))}" ${full || !choices.length?'disabled':''}>
        <option value="">${full?'All places assigned':choices.length?'Choose villager':'Everyone lives here'}</option>
        ${full?'':choices.map(a=>`<option value="${a.id}" ${a===initial?'selected':''}>${esc(a.name)}${a.homeId?' · from '+esc(homeLabel(a.homeId)):''}</option>`).join('')}
      </select>
      <button class="gold" data-assign ${initial?'':'disabled'}>${initial?.homeId?'Move here':'Assign'}</button>
    </div>
    <div class="home-notice" role="status"></div>
  </div>`
}

export function housingView(w,scene,showDialog,selected,person,save){
  const homes=[shelters[0],...w.houses.slice().reverse().sort((a,b)=>Number(b.complete)-Number(a.complete))]
  if(person)selected=homes.find(h=>(h.id||'s1')===person.homeId)||shelters[0]
  if(selected && homes.includes(selected))homes.unshift(...homes.splice(homes.indexOf(selected),1))
  const cards=homes.map((h,i)=>{
    const workers=Object.entries(h.contributors||{}).map(([id,t])=>esc(w.agents[id].name)+' '+Number(t.toFixed(2))+'s')
    const name=homeName(h)
    const installed=deviceAt(w,h.id||'s1')
    return `<article data-site="${h.id||'s1'}" aria-current="${h===selected}" class="home-card">
      <div class="row split"><strong>${name}</strong><button class="mini locate" data-home="${i}">${icon('focus',15)}${h.x}, ${h.y}</button></div>
      ${occupancy(w,h)}
      ${installed?`<div class="chips"><small>Installed devices</small>
        <span class="row">${pixel(installed,21)}${cap(installed)}</span></div>`:''}
      ${h.complete===false?'':household(w,h,person)}
      ${h.id?`<p>Started by ${esc(w.agents[h.builder].name)} · ${when(h.began)}</p>
      <progress value="${h.progress}" max="${seconds}"></progress>
      <b>${workStatus(h)}${h.complete?' · Finished '+when(h.completed):''}</b>
      <p>${workers.join(' · ')||'Materials delivered'}</p>`:'<p>Here since day one.</p>'}
    </article>`
  }).join('')
  showDialog('Village housing',`<div id="housing" class="body">
    <div class="home-benefits">
      <span>${pixel('heart',18)}+${parameter(w,'homePleasure')} pleasure</span>
      <span>${pixel('energy',18)}${parameter(w,'homeSaving')}% less night drain</span>
    </div>
    <p>Each villager can have one home. Residents keep these benefits while away and after rebirth. Visitors use temporary shelter. Moving to a new home frees the old resident slot.</p>
    <details><summary>Visiting and building cottages</summary>
      <p>Up to ${COTTAGE_CAPACITY} villagers can take shelter within ${SHELTER_RADIUS} pixels of a door, whoever lives there. Passive drain is ${parameter(w,'shelter')}% of normal and meals give ${parameter(w,'shelterMeal')}% more energy. Leaving or dying frees shelter. Camps have no limit.</p>
      <p>A new cottage needs clear ground, ${wood} wood, ${stone} stone and ${seconds}s of work. Anyone can help in shifts of up to ${shift}s. Each second of work costs ${parameter(w,'work')} extra energy.</p>
    </details>
    ${cards}</div>`)
  $('housing').onchange=e=>{
    if(!e.target.matches('[data-villager]'))return
    const button=e.target.closest('.home-actions').querySelector('[data-assign]')
    button.disabled=e.target.value===''
    button.textContent=w.agents[e.target.value]?.homeId?'Move here':'Assign'
  }
  $('housing').onclick=e=>{
    const edit=e.target.closest('[data-assign],[data-release]')
    if(edit){
      const card=edit.closest('[data-site]'),release=edit.hasAttribute('data-release')
      const id=release?edit.dataset.release:card.querySelector('[data-villager]').value
      if(id==='')return
      const result=observerHome(w,Number(id),release?null:card.dataset.site,save)
      if(result.ok){
        // Moving affects both households and the labels in every picker.
        for(const row of $('housing').querySelectorAll('[data-site]')){
          const section=row.querySelector('.residents')
          if(!section)continue
          const house=homes[Number(row.querySelector('[data-home]').dataset.home)]
          section.outerHTML=household(w,house,person)
        }
        const select=card.querySelector('[data-villager]')
        const focus=select.disabled?card.querySelector('[data-release]'):select
        focus?.focus({preventScroll:true})
      }
      const message=card.querySelector('.home-notice')
      message.classList.toggle('error',!!result.error)
      message.textContent=result.error||result.text
      return
    }
    const button=e.target.closest('[data-home]')
    if(!button)return
    const h=homes[Number(button.dataset.home)]
    scene.jump(h.x,h.y-38,1.7)
    $('modal').close()
    $('panel').classList.remove('open')
  }
}
