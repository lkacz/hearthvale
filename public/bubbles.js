import {$,esc,face,icon,stamp} from './ui.js'

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))
const lifetime=text=>clamp(2100+Array.from(text).length*53,4100,12500)
const caption={speech:'says',thought:'thinks'}
const overlap=(left,top,w,h,b)=>left<b.x+b.w/2+5 && left+w>b.x-b.w/2-5 && top<b.y+b.h+5 && top+h>b.y-5

// Scene rectangles use center x and top y. Try the space immediately
// above the name first. Keep the pointer close to its villager at edges.
export function bubbleSlot(label,w,h,width,height,boxes){
  const {tag,x,y,feet}=label
  const head=tag && tag.top<y && Math.abs(tag.center-x)<50?Math.min(y,tag.top):y
  const bottom=tag && tag.top>=feet-3?tag.top+tag.h:feet
  const above=Math.floor(head-h-21),below=Math.ceil(bottom+21)
  const center=clamp(x,w/2+7,width-w/2-7)
  const offsets=[0,-.2,.2,-.37,.37]
  for(const [top,flip] of [[above,false],[below,true]]){
    if(top<7 || top+h>height-7)continue
    for(const step of offsets){
      const left=Math.round(center-w/2+step*w)
      if(left<6 || left+w>width-6 || boxes.some(b=>overlap(left,top,w,h,b)))continue
      return {left,top,flip,tip:Math.round(clamp(x-left,20,w-20))}
    }
  }
}

function reader(showDialog,a,current,other){
  const entries=[current,other].filter(Boolean).map(m=>{
    const title=m.kind==='speech'?'Speech':'Private thought'
    return '<article class="'+m.kind+'"><div class="row">'+icon(m.kind,17)+
      '<b>'+title+'</b><time>'+stamp(m.time)+'</time></div><p dir="auto"'+(m.source==='Codex'?' translate="no"':'')+'>'+esc(m.text)+'</p></article>'
  })
  showDialog('Thoughts & speech','<div class="body bubble-reader"><div class="row">'+face(a.id,42)+
    '<div><b>'+esc(a.name)+'</b><div class="fine">Life '+a.lives+'</div></div></div>'+entries.join('')+'</div>')
}

// These records belong to the observer. Nothing goes into the world, the
// decision prompts or the simulation's own four-second speech timer.
function update(s,a,worldTime,now,options,focused){
  const thought=options.thoughtBubbles && a.journal?.find(e=>e.kind==='thought' && e.life===a.lives && e.text)
  if(thought!==s.entry){
    s.entry=thought
    s.thought=thought && {...thought,expires:now+lifetime(thought.text)}
    if(!thought || worldTime-thought.time>12)s.thought=null
  }
  if(!options.speech)s.speech=null
  else if(a.speech && a.speechUntil>worldTime && (a.speechUntil!==s.speech?.until || a.speech!==s.speech?.text)){
    s.speech={kind:'speech',source:a.controlled && a.decisions?.[0]?.action?.text===a.speech?'Codex':null,
      text:a.speech,time:a.speechUntil-4,until:a.speechUntil,expires:now+lifetime(a.speech)}
  }
  // Focus can bring back the latest private reflection of this life.
  if(focused && thought && !s.thought)s.thought={...thought,expires:0}
  const spoken=s.speech?.expires>now?s.speech:null
  const thinking=s.thought && (focused || s.thought.expires>now)?s.thought:null
  const next=spoken||thinking
  const enabled=s.current?.kind==='speech'?options.speech:options.thoughtBubbles
  const hold=s.current && enabled && (s.hovered || s.el.matches(':focus-visible') ||
    (s.until>now && !(s.current.kind==='thought' && spoken)))
  if(!hold && next!==s.current){
    s.current=next
    s.until=0
    s.visible=false
    if(next){
      const {kind,text}=next
      s.el.className='map-bubble '+kind
      s.el.innerHTML='<span class="bubble-by">'+icon(kind,15)+'<strong>'+esc(a.name)+'</strong> '+
        caption[kind]+icon('expand',12)+'</span><span class="bubble-text" dir="auto"'+(next.source==='Codex'?' translate="no"':'')+'>'+esc(text)+'</span>'
      s.el.setAttribute('aria-label',a.name+' '+caption[kind]+' · '+text+' · Read in full')
    }
  }
  s.other=s.current?.kind==='speech'?thinking:spoken
  return s.current
}

export function createBubbles(options,showDialog){
  const layer=$('bubbles'),states=new Map()
  const controls=['stock','usage','mobilePanel','atlas','log','viewport'].map($)
  let previous,now=0,lastFrame=0
  function state(a){
    const old=states.get(a.id)
    if(old?.life===a.lives)return old
    old?.el.remove()
    const el=document.createElement('button')
    const s={el,life:a.lives,lastRead:-1}
    el.type='button'
    el.dataset.villager=a.id
    el.hidden=true
    el.onpointerenter=e=>{s.hovered=e.pointerType==='mouse'}
    el.onpointerleave=()=>s.hovered=false
    el.onclick=()=>{if(s.current)reader(showDialog,a,s.current,s.other)}
    states.set(a.id,s)
    layer.append(el)
    return s
  }
  return (world,labels,boxes,width,height,playing)=>{
    const frame=performance.now()
    if(world!==previous){
      layer.replaceChildren()
      states.clear()
      previous=world
      now=0
    }else if(playing)now+=Math.min(250,frame-lastFrame)
    lastFrame=frame
    const candidates=[],onScreen=new Set()
    if(options.speech || options.thoughtBubbles)for(const l of labels){
      if(l.x<0 || l.x>width || l.feet<0 || l.y>height)continue
      const s=state(l.a)
      onScreen.add(l.a.id)
      const m=update(s,l.a,world.time,now,options,l.chosen||l.hot)
      if(!m){
        if(!s.el.hidden)s.el.hidden=true
        continue
      }
      if(s.el.hidden)s.el.hidden=false
      const score=(s.hovered||s.el.matches(':focus-visible')?32:0)+(l.hot?16:l.chosen?8:0)+
        (m.kind==='speech'?4:0)+(s.visible?2:0)
      candidates.push({s,l,score})
    }
    for(const [id,s] of states)if(!onScreen.has(id)){
      s.el.remove()
      states.delete(id)
    }
    if(!candidates.length)return
    // Batch all layout reads before positioning the bubbles.
    const map=layer.getBoundingClientRect()
    for(const el of controls){
      const r=el.getBoundingClientRect()
      if(r.width && r.height)boxes.push({x:r.left-map.left+r.width/2,y:r.top-map.top,w:r.width,h:r.height})
    }
    for(const {s} of candidates){
      s.w=s.el.offsetWidth
      s.h=s.el.offsetHeight
    }
    candidates.sort((a,b)=>b.score-a.score || a.s.lastRead-b.s.lastRead || b.s.current.time-a.s.current.time || a.l.a.id-b.l.a.id)
    let room=width<530?2:width<910?3:4
    // At high speed many villagers can be talking at once. Try both kinds
    // before filling the final slot, while keeping the selected one first.
    const deferred=[]
    let first
    for(const candidate of candidates){
      const {s,l,score}=candidate
      if(room===1 && first===s.current.kind && score<8){
        deferred.push(candidate)
        continue
      }
      place(s,l)
    }
    for(const {s,l} of deferred)place(s,l)
    function place(s,l){
      const {el,w,h}=s
      const slot=room>0 && bubbleSlot(l,w,h,width,height,boxes)
      if(!slot){
        if(el.style.visibility!=='hidden')el.style.visibility='hidden'
        s.visible=s.hovered=false
        return
      }
      const {left,top,flip,tip}=slot
      if(!s.visible){
        el.style.visibility='visible'
        s.visible=true
        s.lastRead=now
        if(!s.until)s.until=now+lifetime(s.current.text)
      }
      if(left!==s.left || top!==s.top){
        el.style.transform='translate('+left+'px,'+top+'px)'
        s.left=left
        s.top=top
      }
      if(s.tip!==tip)el.style.setProperty('--tip',tip+'px')
      s.tip=tip
      el.classList.toggle('below',flip)
      boxes.push({x:left+w/2,y:top-(flip?16:0),w,h:h+16})
      first??=s.current.kind
      room--
    }
  }
}
