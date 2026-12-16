import {shelters,resources,solids,spawns,walkable,crossesHouse,atDoor,occupants,roomFor,ALTAR,
  COTTAGE_CAPACITY,SHELTER_RADIUS} from './map.js'
import {home,passable} from './land.js'
import {chunk} from './frontier.js'
import {take} from './experience.js'
import {withinNotice} from './wildlife.js'
import {workRate} from './benefits.js'
import {groupSaving} from './bonds.js'
import {parameter} from './parameters.js'
import {visible,knownPlace} from './visibility.js'
import {vacancies} from './residence.js'

export const HOUSING=Object.freeze({
  wood:2,stone:1,seconds:18,shift:6,cost:1,reach:68,width:120,height:100
})
const {wood,stone,seconds,shift,reach,width,height}=HOUSING
const half=width/2,survey=450
// The shared building plan gives no coordinates. A survey is a private
// observation of visible ground, and a builder must still reach a free site.
export const cottagePlan=Object.freeze({
  needs:Object.freeze({wood,stone}),workerSeconds:seconds,shiftSeconds:shift,
  clearGround:width+'×'+height+' north of entrance'
})
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const materials=a=>a.inventory.wood>=wood && a.inventory.stone>=stone
const precision=n=>Math.round(n*1e9)/1e9

export function prepareHousing(w){
  return w.houses??=[]
}

// Static road centerlines include the bridges, the loop around the well and
// the five exits. Reserve space for the full width of the trail at bends.
const roads=[]
function road(...points){
  for(let i=2;i<points.length;i+=2){
    const x=points[i-2],y=points[i-1],dx=points[i]-x,dy=points[i+1]-y
    const n=Math.ceil(Math.hypot(dx,dy)/8)
    for(let k=0;k<=n;k++)roads.push({x:x+dx*k/n,y:y+dy*k/n})
  }
}
road(0,230,218,230,375,213,424,161,500,130)
road(617,0,617,185)
road(781,235,758,330,744,352)
road(744,352,655,365,605,401,580,481,634,558,735,592,846,571,911,492,898,420,857,374,744,352)
road(756,507,752,585,773,656,765,736,729,804,850,844,920,894,993,1024)
road(440,425,443,471,494,495,579,481)
road(0,716,209,716,254,589,298,545,447,492,498,495)
road(0,716,215,716,316,756,361,807,475,821,637,821,729,804)
road(531,745,555,801,580,820)
road(910,486,1039,467,1077,445,1077,418)
road(1106,428,1227,429,1272,442,1376,521,1536,535)
road(1376,521,1394,601,1343,710,1281,778,1129,809,1055,783,1084,735)
road(1055,783,991,825,850,844)

const overlaps=(x,y,p,r)=>Math.abs(p.x-x)<=half+r && p.y>=y-height-r && p.y<=y+8+r
const blocked=(x,y,points,r)=>points.some(p=>overlaps(x,y,p,r))
// These points must stay accessible even when all places are occupied.
const obstructs=(x,y,points,r)=>points.some(p=>overlaps(x,y,p,r) || atDoor({x,y},p))

function openLand(w,x,y) {
  const l=x-half,r=x+half,t=y-height,b=y+8
  if(r>=0 && l<1536 && b>=0 && t<1024){
    // Avoid straddling a seam between the painted and generated maps.
    if(!home(l,t) || !home(r,b))return false
    if(solids.some(([x1,y1,x2,y2])=>x1<=r && x2>=l && y1<=b && y2>=t))return false
    if(blocked(x,y,roads,25)||obstructs(x,y,resources,23)||blocked(x,y,shelters,72)||
       obstructs(x,y,spawns,8)||obstructs(x,y,[ALTAR],38))return false
    for(let row=t;row<=b;row+=4)if(!walkable(l,row)||!walkable(r,row))return false
  }else{
    // An entrance can sit in another chunk than its roof. Check both even
    // when the observer has yet to visit or render the relevant terrain.
    for(let i=Math.floor((l-24)/512);i<=Math.floor((r+24)/512);i++)
      for(let j=Math.floor((t-24)/512);j<=Math.floor((b+24)/512);j++){
        const tile=chunk(w.seed,i,j)
        if(tile.features.some(f=>overlaps(x,y,f,f.r+4)) ||
            blocked(x,y,tile.roads,24)||obstructs(x,y,tile.resources,23)||
            blocked(x,y,tile.lairs,40)||blocked(x,y,tile.camps,64))return false
      }
  }
  return passable(w,x,y)
}

// A visible entrance is not a view of its entire footprint. A survey
// cannot detect a hidden resident, a dropped item behind a wall or a
// distant animal. At the doorstep the physical check includes them all.
function checkPlot(w,a,x,y,preview){
  if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||Math.abs(x)>1e9||Math.abs(y)>1e9)return false
  const seen=p=>!preview || visible(w,a,p)
  if((w.houses||[]).some(h=>Math.abs(x-h.x)<width+24 && Math.abs(y-h.y)<height+32 &&
      (!preview || knownPlace(w,a,h,'cottage'))))return false
  if(w.agents.some(b=>b!==a && b.alive && overlaps(x,y,b,18) && seen(b)))return false
  if(w.beasts.some(b=>(overlaps(x,y,b.home||b,32) && seen(b.home||b)) ||
     (b.health>0 && overlaps(x,y,b,24) && seen(b))))return false
  if(obstructs(x,y,w.stores||[],34))return false
  if(blocked(x,y,w.camps,64)||w.nodes.some(n=>(overlaps(x,y,n,22) || atDoor({x,y},n)) &&
      (!n.dropped || seen(n))))return false
  return openLand(w,x,y)
}
export function freePlot(w,a,x,y){
  return checkPlot(w,a,x,y,false)
}

// Suggested locations are examples. A villager may choose any clear entrance
// within surveying distance, including one between these samples.
const samples=[]
for(let dx=-survey;dx<=survey;dx+=30)for(let dy=-survey;dy<=survey;dy+=30)
  if(Math.hypot(dx,dy)<=survey)samples.push({dx,dy})
samples.sort((a,b)=>Math.hypot(a.dx,a.dy)-Math.hypot(b.dx,b.dy))

export function availablePlots(w,a,limit=4,visibleOnly=w.discovery){
  const found=[]
  for(const p of samples){
    const x=Math.round(a.x)+p.dx,y=Math.round(a.y)+p.dy
    if(found.some(q=>Math.abs(x-q.x)<width+24 && Math.abs(y-q.y)<height+32))continue
    if(distance(a,{x,y})>survey || (visibleOnly && !visible(w,a,{x,y})) ||
        !checkPlot(w,a,x,y,visibleOnly&&w.discovery))continue
    found.push({x,y})
    if(found.length>=limit)break
  }
  return found
}

// Planning a journey never spends materials. The same check runs again on
// arrival, when a different villager may have claimed this piece of land.
export function housingDestination(w,a,c){
  if(!a.alive || a.energy<=0)return {error:'I need energy to build.'}
  if(c.action==='build'){
    if(!materials(a))return {error:w.discovery?'I lack building materials.':'I need '+wood+' wood and '+stone+' stone in my pack.'}
    const {x,y}=c
    if(!Number.isSafeInteger(x) || !Number.isSafeInteger(y) || distance(a,c)>survey)
      return {error:'Choose an entrance on nearby ground with whole x and y coordinates.'}
    if(w.discovery && !visible(w,a,{x,y})){
      // Revisit a surveyed entrance without learning whether it is still
      // usable until we can see the site again.
      const surveyed=a.learning?.observations?.some(o=>(o.kind==='cottage'||o.kind==='survey') &&
        o.plots?.some(([px,py])=>px===x && py===y))
      return surveyed?{x,y}:{error:'I have not seen that plot.'}
    }
    if(!checkPlot(w,a,x,y,w.discovery && distance(a,c)>9))return {error:'That plot is occupied or unsuitable.'}
    return {x,y}
  }
  const h=w.houses?.find(p=>p.id===c.target)
  if(!knownPlace(w,a,h,'cottage') || (h.complete && (!w.discovery || visible(w,a,h))))
    return {error:'Choose an unfinished house.'}
  return {x:h.x,y:h.y}
}

export function inReach(w,a,p){
  const d=distance(a,p)
  if(d>reach || crossesHouse(w,a,p))return false
  for(let i=1;i<d;i+=3)if(!passable(w,a.x+(p.x-a.x)*i/d,a.y+(p.y-a.y)*i/d))return false
  return true
}

export function housingAction(w,a,c,api){
  if(!['build','work'].includes(c.action))return null
  const destination=housingDestination(w,a,c)
  const starting=c.action==='build'
  if(destination.error)return api.reject(w,a,destination.error)
  if(!inReach(w,a,destination) || (starting && distance(a,destination)>9) ||
      (w.discovery && !visible(w,a,destination)))
    return api.reject(w,a,'I need to reach the building site.')
  const houses=prepareHousing(w)
  let h
  if(starting){
    for(let i=0;i<wood;i++)take(a,'wood')
    for(let i=0;i<stone;i++)take(a,'stone')
    h={id:'h'+(houses.length+1),...destination,builder:a.id,began:w.time,
      complete:false,progress:0,contributors:{}}
    houses.push(h)
    api.event(w,a,'build',a.name+' started '+h.id+' at ('+h.x+', '+h.y+') with '+wood+' wood and '+stone+' stone.')
  }else{
    h=houses.find(p=>p.id===c.target)
    api.event(w,a,'work',a.name+' began a shift at '+h.id+'.')
  }
  const remaining=Math.min(shift,(seconds-h.progress)/workRate(a))
  a.construction={id:h.id,remaining}
  return api.activity(w,a,'Building '+h.id,remaining)
}

function stopWork(w,a){
  if(a.alive && a.action==='Building '+a.construction.id)a.until=w.time
  delete a.construction
}

// Use the same energy limit for both a real shift and a projected one.
// A free shift still takes time and is capped by the remaining work.
export function shiftTime(dt,remaining,progress,rate,energy,cost){
  return Math.min(dt,remaining,(seconds-progress)/rate,cost>0?energy/cost:dt)
}

// This only advances a shift that the villager has explicitly started.
// A partial shift leaves measured progress on site, even across a death.
export function housingTick(w,a,dt,api,saving=groupSaving(w,a)){
  const job=a.construction
  if(!job)return
  const h=w.houses.find(p=>p.id===job.id)
  if(!h || h.complete || !a.alive || a.health<=0 || a.energy<=0 ||
      a.action!=='Building '+job.id || !inReach(w,a,h))return stopWork(w,a)
  if(!w.discovery && !a.controlled && w.decisionMode!=='codex' && (a.energy<=25 || a.health<=25 ||
      w.beasts.some(b=>b.health>0 && b.targetId===a.id))){
    a.queue=[]
    return stopWork(w,a)
  }
  const rate=workRate(a),cost=parameter(w,'work')*(1-saving/100)
  const amount=shiftTime(dt,job.remaining,h.progress,rate,a.energy,cost)
  if(rate>1)h.assisted=true
  h.progress=precision(h.progress+amount*rate)
  h.contributors??={}
  h.contributors[a.id]=precision((h.contributors[a.id]||0)+amount)
  job.remaining=precision(job.remaining-amount)
  a.energy=Math.max(0,precision(a.energy-cost*amount))
  if(h.progress===seconds){
    h.complete=true
    h.completed=w.time
    const labor=precision(Object.values(h.contributors).reduce((sum,n)=>sum+n,0))
    const message=a.name+' finished '+h.id+' after '+labor+' seconds of collective work.'
    // The founder spent materials even if their first shift was interrupted.
    // Use the site's persisted ledger, including people who have since left.
    const participants=new Set([h.builder])
    for(const [id,time] of Object.entries(h.contributors)){
      if(time>0)participants.add(Number(id))
    }
    api.event(w,a,'house',message,undefined,undefined,{
      houseId:h.id,participants:[...participants].filter(id=>Number.isSafeInteger(id) && w.agents[id]?.id===id)
    })
    api.observation(w,a,w.discovery?'I saw the house at ('+h.x+', '+h.y+') completed.':
      'The house at ('+h.x+', '+h.y+') now shelters up to '+COTTAGE_CAPACITY+' people at once.')
    for(const person of w.agents){
      if(person.departed)continue
      if(person.construction?.id===h.id)stopWork(w,person)
      if(person!==a && (person.id===h.builder || h.contributors[person.id]) &&
          (!w.discovery || visible(w,person,h)))api.record(w,person,message)
    }
  }else if(job.remaining<=0 || a.energy===0){
    api.observation(w,a,h.assisted?'House '+h.id+' is '+Math.floor(h.progress/seconds*100)+'% complete.':
      'House '+h.id+' has '+h.progress+(w.discovery?'':' of '+seconds)+' seconds of work so far.')
    stopWork(w,a)
  }
}

export function housingSnapshot(w,a) {
  if(w.discovery){
    const starter={id:'s1',...shelters[0]}
    return {...(visible(w,a,starter)?{starter}:{}),
      nearby:w.houses.filter(h=>visible(w,a,h)).map(({id,x,y,complete})=>({id,x,y,complete}))}
  }
  const places=h=>{
    const ids=occupants(w,h).map(p=>p.id)
    return {occupants:ids,available:COTTAGE_CAPACITY-ids.length}
  }
  const starter={id:'s1',...shelters[0],...places(shelters[0])}
  const nearby=(w.houses||[]).filter(h=>distance(a,h)<=1200)
    .sort((p,q)=>distance(a,p)-distance(a,q)).slice(0,10)
    .map(h=>({id:h.id,x:h.x,y:h.y,builder:h.builder,progress:h.progress,complete:h.complete,
      ...(h.complete?places(h):{})}))
  return {recipe:{wood,stone,seconds,shift,cost:parameter(w,'work')},capacity:COTTAGE_CAPACITY,starter,nearby,
    residentSlotsFree:Object.fromEntries([starter,...nearby.filter(h=>h.complete)].map(h=>[h.id,vacancies(w,h.id)])),
    plots:availablePlots(w,a).map(p=>[p.x,p.y])}
}

export const housingRules=w=>'Each finished cottage, including s1, shelters up to '+COTTAGE_CAPACITY+' living villagers within '+SHELTER_RADIUS+'px of its door. Places go to arrivals, never reserved. Leaving or dying frees a place. A full cottage blocks new entry and gives outsiders no protection. housing shows occupant IDs and free places. Camps are uncapped. Separately, each completed cottage has '+COTTAGE_CAPACITY+' resident slots. Use standalone rest target=cottage ID want=home to settle or move in on arrival if there is a vacancy. Standalone rest want=leave without a target releases your home. A home gives +'+parameter(w,'homePleasure')+' pleasure and '+parameter(w,'homeSaving')+'% less passive energy loss at night even away. Your residence persists through rebirth. build: integer x,y for the entrance within '+survey+'px. Use a spare '+width+'×'+height+' plot extending north, clear of people, roads, supplies, stores and obstacles. housing.plots suggests open [x,y]. Walk there automatically. On arrival spend '+wood+' wood and '+stone+' stone, then work for up to '+shift+'s. work: target=unfinished house ID, walk there for another shift. Each worker spends '+parameter(w,'work')+' extra energy/s. Progress persists. Shelter begins at '+seconds+' worker-seconds.'

// Offline choices remain optional. A villager weighs the value of additional
// shelter against travel, current needs, and how much work is already nearby.
export function housingOptions(w,a,option,api){
  if(w.discovery || a.controlled || w.decisionMode==='codex' || !a.alive || a.energy<46 || a.health<60)return
  const cost=parameter(w,'work')
  const {conscientiousness:c,agreeableness:g,openness:o}=a.traits
  const nearby=w.houses.filter(h=>distance(a,h)<480)
  const site=nearby.filter(h=>!h.complete)
    .sort((p,q)=>distance(a,p)-distance(a,q))[0]
  if(site){
    const own=site.builder===a.id
    const d=distance(a,site)
    if(d*.05+shift*cost<a.energy-28 && !w.beasts.some(b=>withinNotice(b,site)))
      option((own?12+c*.1:3+g*.1)*Math.exp(-d/230),{action:'work',target:site.id},site)
    return
  }
  if(nearby.some(h=>distance(a,h)<275 && roomFor(w,h,a)) || api.sheltered(w,a))return
  const interest=.55+c*.008+o*.004
  if(materials(a)){
    const plot=availablePlots(w,a,3).find(p=>distance(a,p)*.05+shift*cost<a.energy-28 &&
      !w.beasts.some(b=>withinNotice(b,p)) && api.route(w,a,p))
    if(plot)option(interest*10,{action:'build',...plot},plot)
  }else if(api.load(a)<api.capacity && (a.inventory.wood || a.inventory.stone)){
    const choices=w.nodes.filter(n=>n.amount>0 && distance(a,n)<360 &&
      ((n.type==='wood' && (a.inventory.wood||0)<wood) || (n.type==='stone' && (a.inventory.stone||0)<stone)))
    const nearest=choices.sort((p,q)=>distance(a,p)-distance(a,q))[0]
    if(nearest)option(interest*2.7*Math.exp(-distance(a,nearest)/240),{action:'gather',target:nearest.id},nearest)
  }
}
