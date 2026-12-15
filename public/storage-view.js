import {avatarStyle} from './appearance.js'
import {paintChest} from './illustrated-buildings.js'
import {$,esc,icon,pixel,cap,face} from './ui.js'
import {chests,counts} from './storage.js'

const palette={x:'#33212a',a:'#7d3e2e',b:'#b05933',c:'#dc8040',d:'#ffc96c',e:'#fff2a1',g:'#ba762b',h:'#704328',m:'#612e24'}
const wood=[
  '   xxxxxxxxxxxx   ',
  ' xxggddddddddggxx ',
  ' xdedccccccccdedx ',
  'xdedbbccccccbbdedx',
  'xdgcccbbbbbbbbgddx',
  'xgdaaaaaaaaaaadggx',
  'xxxxxxxggggxxxxxxx',
  'xdgggdgeeedgdgggdx',
  'xgaaaaxdgddxaaaagx',
  'xgbbbbxgxxgxbbbbgx',
  'xdccccxgxhgxccccdx',
  'xgmmmmmxxxxmmmmmgx',
  'xdabbbbbbbbbbbbadx',
  'xggggggggggggggggx',
  ' xxxxxxxxxxxxxxxx '
]
const chest=document.createElement('canvas')
chest.width=18
chest.height=15
const brush=chest.getContext('2d')
wood.forEach((row,j)=>[...row].forEach((p,i)=>{
  if(palette[p]){brush.fillStyle=palette[p];brush.fillRect(i,j,1,1)}
}))

export function drawChests(ctx,w,camps,targets,screenX,screenY,scale,width,height){
  const size=Math.round(Math.max(24,Math.min(72,scale*53)))
  const h=Math.round(size*15/18)
  ctx.save()
  const detailed=avatarStyle()==='detailed'
  ctx.imageSmoothingEnabled=detailed
  for(const s of chests(w,camps)){
    const x=Math.round(screenX(s.x)),y=Math.round(screenY(s.y))
    if(x<-size || x>width+size || y<-10 || y>height+h)continue
    targets.push({x,y,w:size+8,h:h+6,chest:s})
    ctx.beginPath()
    ctx.ellipse(x,y-1,size*.59,h*.17,0,0,Math.PI*2)
    ctx.fillStyle='#291e2d66'
    ctx.fill()
    if(detailed)paintChest(ctx,x,y,size,h,s.capacity===12)
    else ctx.drawImage(chest,Math.round(x-size/2),y-h,size,h)
    if(s.slots.length){
      ctx.fillStyle='#181f2c'
      ctx.fillRect(x-size/2,y+2,size,5)
      ctx.fillStyle=s.slots.length===s.capacity?'#ff9b80':'#f9d174'
      ctx.fillRect(x-size/2+1,y+3,(size-2)*s.slots.length/s.capacity,3)
    }
  }
  ctx.restore()
}

export const chestLabel=s=>s.name+' · '+s.slots.length+' / '+s.capacity
export function storageView(w,scene,showDialog,selected){
  const all=chests(w)
  if(selected && !all.some(s=>s.id===selected.id))all.push(selected)
  all.sort((a,b)=>Number(b.id===selected?.id)-Number(a.id===selected?.id) || b.slots.length-a.slots.length)
  const cards=all.map((s,i)=>{
    const groups=new Map()
    for(const slot of s.slots){
      if(!groups.has(slot.owner))groups.set(slot.owner,[])
      groups.get(slot.owner).push(slot)
    }
    const contents=[...groups].map(([owner,units])=>{
      const who=owner==null?'<b>Shared</b>':'<button data-person="'+owner+'">'+face(owner,24)+esc(w.agents[owner].name)+'</button>'
      const summary=Object.entries(counts(units)).map(([item,n])=>
        '<span>'+pixel(item,18)+esc(cap(item))+' ×'+n+'</span>').join('')
      return '<div class="store-row">'+who+'<div>'+summary+'</div></div>'
    }).join('')
    return `<article class="home-card" data-chest="${s.id}" aria-current="${s.id===selected?.id}">
      <div class="row split"><strong>${s.name}</strong><button class="mini locate" data-locate="${i}">${icon('focus',15)}${s.x}, ${s.y}</button></div>
      <progress value="${s.slots.length}" max="${s.capacity}"></progress>
      <b>${s.slots.length} / ${s.capacity} stored · ${s.id}</b>
      ${contents||'<p>Empty</p>'}
    </article>`
  }).join('')
  showDialog('Storage',`<div id="storage" class="body">
    <p>Villagers walk to a chest to put away or retrieve one item. Private deposits stay with their owner across lives. Anyone can take items marked shared.</p>
    <p>Village chests hold 24 items. Camp chests hold 12. Select coordinates to visit a chest.</p>
    ${cards}</div>`)
  $('storage').onclick=e=>{
    const button=e.target.closest('[data-locate]')
    if(!button)return
    const s=all[Number(button.dataset.locate)]
    scene.jump(s.x,s.y,1.65)
    $('modal').close()
    $('panel').classList.remove('open')
  }
}
