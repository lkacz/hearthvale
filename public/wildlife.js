import {decisionWait} from './waiting.js'
import {parameter} from './parameters.js'

// All timers use simulated seconds. Wild creatures have their own deterministic
// patrol phase, so the camera never consumes a villager's random stream.
export const kinds={
  wolf:{notice:155,pace:27,power:12,interval:3.5,loot:'crystal'},
  spider:{notice:120,pace:21,power:8,interval:4,loot:'fiber'},
}
export const reach=86, contact=51, range=118, escapeRange=230
const turns=[0,.68,-.68,1.3,-1.3]
const escapeTurns=[...turns,1.65,-1.65,2.1,-2.1]
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const owns=(a,item)=>a.inventory[item]>0
const nearby=(a,b,r)=>(a.x-b.x)**2+(a.y-b.y)**2<=r*r
export const withinNotice=(b,point)=>b.health>0 && nearby(b,point,kinds[b.type].notice)
const nearest=(list,p)=>list.reduce((best,next)=>!best || distance(p,next)<distance(p,best)?next:best,null)
const equipped=a=>owns(a,'caravan') || owns(a,'chariot')?58:owns(a,'sword')?46:owns(a,'axe')?36:20
const energy=(a,n)=>a.energy=Math.max(0,a.energy-n)

export function spawnBeast(id,type,x,y) {
  let phase=17
  for(const char of String(id))phase=(phase*31+char.charCodeAt(0))%65521
  return {id,type,x,y,home:{x,y},health:100,phase:phase/10428,
    moving:false,left:phase%2===1,alert:false,targetId:null,nextHit:0,
    returnAt:0,hitUntil:0,flashUntil:0,calmUntil:0}
}

function open(w,a,b,api) {
  const steps=Math.ceil(distance(a,b)/5)
  for(let i=1;i<=steps;i++){
    const t=i/steps
    if(!api.walkable(w,a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t))return false
  }
  return true
}
function walk(w,b,goal,dt,speed,api) {
  const d=distance(b,goal),step=Math.min(speed*dt,d)
  b.moving=false
  if(d<3 || step<=0)return
  const angle=Math.atan2(goal.y-b.y,goal.x-b.x)
  for(const turn of b.retreat?escapeTurns:turns) {
    const next={x:b.x+step*Math.cos(angle+turn),y:b.y+step*Math.sin(angle+turn)}
    if(!open(w,b,next,api))continue
    if(Math.abs(next.x-b.x)>step*.15)b.left=next.x<b.x
    b.x=next.x
    b.y=next.y
    b.moving=true
    break
  }
}
function encounter(w,b,a,api) {
  const peer=w.agents.find(p=>p!==a && p.alive && !decisionWait(p) && p.guardUntil>w.time &&
    p.guardTarget===a.id && nearby(p,a,range) && open(w,p,a,api)) || null
  const self=a.guardUntil>w.time && a.guardTarget===a.id
  const guard=peer || (self?a:null)
  // Scale the ordinary protected loss, preserving fractional hits so small
  // percentage changes and low damage remain meaningful.
  const damage=protection=>Math.ceil(kinds[b.type].power*protection*(owns(a,'shield') ? .5 : 1))*parameter(w,'wildlife')/100
  const remaining=loss=>Math.max(0,Math.round((a.health-loss)*1e9)/1e9)
  // Compare this hit with the same villager relying on their own defences.
  // Overkill and disabled damage cannot inflate the observed health saved.
  const alone=self ? .46 : 1
  const hit=damage(peer ? .3 : alone)
  const withoutPeer=peer?remaining(damage(alone)):null
  a.health=remaining(hit)
  const duration=parameter(w,'webSeconds')
  const firstWeb=duration>0 && b.type==='spider' && !(a.webbedUntil>w.time)
  const drain=parameter(w,'web')
  if(b.type==='spider'){
    if(duration)a.webbedUntil=Math.max(a.webbedUntil||0,w.time+duration)
    energy(a,drain)
  }
  if(guard && guard!==a)energy(guard,1)
  b.flashUntil=w.time+.45
  b.nextHit=w.time+kinds[b.type].interval
  const help=guard?guard===a?' while guarding':' with '+guard.name+' guarding':''
  api.event(w,a,'danger',a.name+' lost '+hit+' health to a '+b.type+help+'.',peer,undefined,
    peer?{prevented:Math.round((a.health-withoutPeer)*1e9)/1e9}:undefined)
  if(guard || firstWeb) {
    const cover=guard===a?' while I had my guard up':guard?' while '+guard.name+' protected me':''
    const web=!firstWeb?'':drain?' The web drained energy and slowed me down.':' The web slowed me down.'
    api.observation(w,a,'I lost '+hit+' health to the '+b.type+cover+'.'+web)
  }
  if(a.health<=0)api.die(w,a,b.type)
}

function betterTarget(b,a,current){
  if(!current)return true
  if(b.type==='wolf'){
    if(a.health!==current.health)return a.health<current.health
    if(a.energy!==current.energy)return a.energy<current.energy
  }else if(a.id===b.targetId || current.id===b.targetId)return a.id===b.targetId
  return distance(b,a)<distance(b,current)
}

// Steer away from the group, with more weight on close encounters. Keep
// running briefly after losing sight of the third person at the edge.
function retreat(w,b,group,dt,api){
  if(group.length>=parameter(w,'retreatCount')){
    let dx=0,dy=0
    for(const a of group){
      const x=b.x-a.x,y=b.y-a.y,d2=Math.max(1,x*x+y*y)
      dx+=x/d2
      dy+=y/d2
    }
    const angle=Math.hypot(dx,dy)>1e-8?Math.atan2(dy,dx):b.phase
    b.retreat={x:b.x+120*Math.cos(angle),y:b.y+120*Math.sin(angle),until:w.time+2.2}
    b.alert=false
    b.targetId=null
    b.flashUntil=0
  }
  if(!b.retreat)return false
  if(w.time>=b.retreat.until){
    delete b.retreat
    return false
  }
  walk(w,b,b.retreat,dt,1.35*kinds[b.type].pace,api)
  return true
}

// Each active creature patrols a small territory. Bystanders are safe at
// shelters and distant creatures never pursue villagers indefinitely.
export function wildlifeTick(w,dt,api) {
  for(const b of w.beasts||[]) {
    if(b.health<=0) {
      if(w.time<b.returnAt)continue
      Object.assign(b,spawnBeast(b.id,b.type,b.home.x,b.home.y),{calmUntil:w.time+6})
    }
    const info=kinds[b.type]
    const group=[]
    let previous,target
    for(const a of w.agents){
      if(!a.alive || a.awaitingFirstRun || a.health<=0)continue
      const close=nearby(a,b,info.notice)
      if(!close && (a.id!==b.targetId || !nearby(a,b,info.notice+48)))continue
      if(api.sheltered(w,a) || (api.visible && !api.visible(w,a,b)))continue
      // Stationary villagers remain visible while waiting for a model.
      if(close)group.push(a)
      if(b.calmUntil>w.time || !nearby(a,b.home,240))continue
      if(a.id===b.targetId)previous=a
      if(!decisionWait(a) && betterTarget(b,a,target))target=a
    }
    if(retreat(w,b,group,dt,api))continue
    // A real-time model wait neither resets a pursuit nor banks damage.
    // An available nearby villager can still draw the creature away.
    if(!target && previous){
      b.nextHit=Math.round((b.nextHit+dt)*1e9)/1e9
      b.moving=false
      continue
    }
    if(!target) {
      b.alert=false
      b.targetId=null
      b.health=Math.min(100,b.health+dt*1.6)
      const theta=w.time*.14+b.phase
      const goal={x:b.home.x+Math.sin(theta)*45,y:b.home.y+Math.cos(theta*1.7)*31}
      walk(w,b,goal,dt,nearby(b,b.home,78)?7:20,api)
      continue
    }
    if(!b.alert || b.targetId!==target.id) {
      b.nextHit=Math.max(b.nextHit,w.time+2.6)
      b.alert=true
      b.targetId=target.id
      if(!(target.warnedUntil>w.time)){
        target.warnedUntil=w.time+12
        api.event(w,target,'danger',target.name+' spotted a '+b.type+' nearby.')
      }
    }
    if(nearby(b,target,contact) && open(w,b,target,api)){
      b.moving=false
      b.left=target.x<b.x
      if(w.time>=b.nextHit)encounter(w,b,target,api)
    }else walk(w,b,target,dt,info.pace,api)
  }
}

function flee(w,a,b,api) {
  const angle=Math.atan2(a.y-b.y,a.x-b.x)
  // Favor open escape routes. The main movement system handles terrain,
  // travel costs and collisions exactly as it does for an ordinary journey.
  // A river bend can block the entire outward half of the circle. Look for
  // an exit along the bank before giving up and retrying from the same spot.
  for(const radius of [194,119,63])for(const offset of [0,.62,-.62,1.18,-1.18,1.55,-1.55,1.9,-1.9,2.4,-2.4,Math.PI]){
    const next={x:Math.round(a.x+radius*Math.cos(angle+offset)),y:Math.round(a.y+radius*Math.sin(angle+offset))}
    if(distance(b,next)<=distance(a,b) || !open(w,a,next,api))continue
    if(api.route && !api.route(w,a,next))continue
    if(!api.execute(w,a,{action:'move',...next}))return false
    a.action='Fleeing a '+b.type
    api.event(w,a,'flee',a.name+' fled from a '+b.type+'.')
    return true
  }
  return api.reject(w,a,'No clear escape route here.')
}

export function wildlifeAction(w,a,c,api) {
  if(c.action==='guard'){
    const id=String(c.target??'')
    const peer=id && id!==String(a.id) && id!=='self'?api.other(w,a,id):a
    if(!peer || !nearby(a,peer,range) || !open(w,a,peer,api))return api.reject(w,a,'Guard someone in sight within '+range+' px.')
    if(a.energy<2)return api.reject(w,a,'Guarding requires 2 energy.')
    a.guardTarget=peer.id
    a.guardUntil=w.time+11
    energy(a,2)
    api.event(w,a,'guard',a.name+(peer===a?' raised a guard.':' is protecting '+peer.name+'.'),peer===a?null:peer)
    return api.activity(w,a,peer===a?'On guard':'Guarding '+peer.name,2.4)
  }
  if(!['fight','flee'].includes(c.action))return null
  const b=nearest((w.beasts||[]).filter(p=>p.health>0 &&
    (!w.discovery || api.visible(w,a,p)) &&
    (!c.target || c.target===p.id || c.target===p.type)),a)
  if(!b || !nearby(a,b,escapeRange))return api.reject(w,a,'No such creature nearby.')
  if(c.action==='flee')return flee(w,a,b,api)
  if(!nearby(a,b,reach) || !open(w,a,b,api))return api.reject(w,a,'No clear encounter within '+reach+' px.')
  if(a.energy<3)return api.reject(w,a,'Fighting requires 3 energy.')
  energy(a,3)
  b.hitUntil=w.time+.38
  b.health=Math.max(0,b.health-equipped(a))
  if(b.health===0){
    b.returnAt=w.time+125
    delete b.retreat
    b.alert=false
    b.moving=false
    b.targetId=null
    const item=kinds[b.type].loot
    api.leaveLoot(w,b.x,b.y,item)
    api.event(w,a,'fight',a.name+' drove off a '+b.type+'. It left '+item+' behind.')
    api.observation(w,a,'The '+b.type+' retreated. There’s '+item+' where it stood.')
  }else api.event(w,a,'fight',a.name+' challenged a '+b.type+' ('+b.health+' health left).')
  return api.activity(w,a,'Facing a '+b.type,1.6)
}

// These are alternatives in the offline lottery, not forced actions. Codex
// villagers continue to choose their own response.
export function wildlifeOptions(w,a,option,api) {
  const beasts=w.beasts||[]
  const b=beasts.find(b=>b.health>0 && b.targetId===a.id && nearby(a,b,escapeRange)) ||
    nearest(beasts.filter(b=>b.health>0 && nearby(a,b,165)),a)
  if(!b || api.sheltered(w,a))return
  const risk=a.traits.neuroticism/100
  const peer=w.agents[b.targetId]
  const close=nearby(a,b,reach)
  if(a.energy>=2 && !(a.guardUntil>w.time) && b.alert){
    if(peer && peer!==a && peer.alive && nearby(a,peer,range) && open(w,a,peer,api))
      option(2+a.traits.agreeableness*.085,{action:'guard',target:String(peer.id)})
    else option(close?2:1,{action:'guard'})
  }
  if(close && a.energy>=3 && open(w,a,b,api)){
    const power=equipped(a)/20
    option((4+(1-risk)*5)*power*(a.health<30 ? .35 : 1),{action:'fight',target:b.id})
  }
  option((b.targetId===a.id?5:1.2)*(1+risk)*(a.health<40?4:1),{action:'flee',target:b.id})
}

export function wildlifePrompt(w,a) {
  const seen=(w.beasts||[]).filter(b=>b.health>0 && nearby(a,b,350))
    .sort((p,q)=>distance(a,p)-distance(a,q)).slice(0,6)
  const list=seen.map(b=>[b.id,b.type,Math.round(b.x),Math.round(b.y),Math.round(b.health),b.targetId])
  const fleeing=seen.filter(b=>b.retreat).map(b=>b.id)
  const guards=w.agents.filter(p=>p.alive && p.guardUntil>w.time && nearby(a,p,260)).slice(0,6)
    .map(p=>[p.id,p.guardTarget,Math.ceil(p.guardUntil-w.time)])
  return 'Wildlife [id,type,x,y,hp,pursuing] '+JSON.stringify(list)+
    (fleeing.length?'. Fleeing '+JSON.stringify(fleeing):'')+
    '. Guards [id,protecting,seconds] '+JSON.stringify(guards)+
    (a.webbedUntil>w.time?'. Webbed for '+Math.ceil(a.webbedUntil-w.time)+'s (25% slower)':'')+
    (parameter(w,'wildlife')?'. Wildlife can cost health.':'. Wildlife costs no health.')+
    (parameter(w,'webSeconds')?(parameter(w,'web')?' Spiders also drain energy and slow travel.':' Spiders slow travel.'):
      parameter(w,'web')?' Spiders also drain energy.':'')+
    ' Shelters are safe.'+
    ' fight: target creature ID within '+reach+' px, costs 3 energy. flee: creature ID within '+escapeRange+' px.'+
    ' guard: optional villager ID within '+range+' px, lasts 11s, costs 2 energy.'+
    ' Carried sword or axe raises encounter score, shield halves health losses.'
}
