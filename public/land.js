import {roster} from './roster.js'
import {parameter} from './parameters.js'
import {walkable,houseAt,crossesHouse,atDoor,crossesDoor,fullCottages} from './map.js'
import {chunk,wildernessWalkable} from './frontier.js'
import {spawnBeast} from './wildlife.js'
import {activePumps,irrigationFor,recordService} from './industry.js'

const cell=x=>Math.floor(x/512)
export const home=(x,y)=>x>=0 && y>=0 && x<1536 && y<1024
const terrain=(w,x,y)=>home(x,y)?walkable(x,y):wildernessWalkable(w.seed,x,y)
export const passable=(w,x,y)=>!houseAt(w,x,y) && terrain(w,x,y)
const address=(i,j)=>i+','+j
const ground=(w,key)=>chunk(w.seed,...key.split(',').map(Number),!w.legacyRegions?.[key])
const materials=new Set(['crystal','fiber','stone','wood','ore','amber','pearl'])
export const regrowth=type=>type==='water'?11:materials.has(type)?53:34
export const strainStep=(w,type)=>(materials.has(type)?.32:.09)*(parameter(w,'strain')/100)

// Only residents activate terrain. Sleeping chunks need a small delta until
// their stock has grown back. Neither panning nor atlas previews change it.
function contents(w,key,activate=false) {
  const tile=ground(w,key),saved=w.sleeping[key]
  const pumps=saved?activePumps(w):[]
  const nodes=tile.resources.map((r,i)=>{
    const prior=saved?.stocks[i]
    const site=prior && irrigationFor(pumps,r)
    const age=prior?prior.growth+(w.growthTime-saved.at)*(site?.growth||1)/regrowth(r.type):0
    const amount=prior?Math.min(r.max,prior.amount+Math.floor(age)):r.max
    if(activate && site && amount>prior.amount)recordService(site.pump,'irrigated',amount-prior.amount)
    return {...r,zone:key,id:'r'+key+':'+i,amount,growth:amount===r.max?0:age%1}
  })
  const beasts=tile.lairs.map((l,i)=>{
    const b=saved?.beasts[i]
    if(b && (b.health>0 || w.time<b.returnAt))return b
    return {...spawnBeast('b'+key+':'+i,l.type,l.x,l.y),zone:key}
  })
  return {nodes,beasts,camps:tile.camps.map(c=>({...c,zone:key}))}
}
export function grow(n,delta,pumps=[],w) {
  if(n.dropped)return
  if(n.amount>=n.max){
    if(n.strain){
      n.strain=Math.max(0,n.strain-delta/55)
      if(!n.strain)delete n.strain
    }
    return
  }
  const site=irrigationFor(pumps,n)
  const interval=regrowth(n.type)
  n.growth+=delta*(site?.growth||1)/(interval*(1+(n.strain||0)))
  if(n.growth>=1) {
    n.amount++
    n.growth=n.amount===n.max?0:n.growth-1
    if(site)recordService(site.pump,'irrigated')
    if(!n.zone && n.type!=='water'){
      const material=materials.has(n.type)
      const added=strainStep(w,n.type)
      if(added)n.strain=Math.min(material ? 1.6 : .45,(n.strain||0)+added)
    }
  }
}
export function stream(w) {
  if(!w.live) {
    w.live=[]
    w.camps=[]
    w.sleeping={}
    w.growthTime=0
    w.beasts=[spawnBeast('bWest','spider',117,720),spawnBeast('bEast','wolf',1446,532)]
  }
  const signature=roster(w).map(a=>address(cell(a.x),cell(a.y))).join('|')
  if(w.footprint===signature)return
  w.footprint=signature
  const needed=new Set()
  for(const a of roster(w)) {
    for(let i=cell(a.x)-1;i<=cell(a.x)+1;i++)for(let j=cell(a.y)-1;j<=cell(a.y)+1;j++) {
      if(!home(i*512,j*512))needed.add(address(i,j))
    }
  }
  for(const key of w.live)if(!needed.has(key)) {
    const stocks={}
    for(const n of w.nodes) if(n.zone===key && n.amount<n.max)
      stocks[n.id.split(':')[1]]={amount:n.amount,growth:n.growth}
    const beasts=w.beasts.filter(b=>b.zone===key)
    if(beasts.length || Object.keys(stocks).length)w.sleeping[key]={at:w.growthTime,since:w.time,stocks,beasts}
  }
  const keep=obj=>!obj.zone || needed.has(obj.zone)
  w.nodes=w.nodes.filter(keep)
  w.beasts=w.beasts.filter(keep)
  w.camps=w.camps.filter(keep)
  // Regrowth can stop or advance much faster than the village clock. Age
  // wildlife separately so a replenished field cannot end a retreat early.
  for(const [key,value] of Object.entries(w.sleeping)){
    value.since??=w.time // Earlier saves recorded only the growth clock.
    if(value.beasts.length && w.time-value.since>500 && !value.beasts.some(b=>b.returnAt>w.time))value.beasts=[]
    if(!value.beasts.length && (w.growthTime-value.at>500 || !Object.keys(value.stocks).length))
      delete w.sleeping[key]
  }
  for(const key of needed)if(!w.live.includes(key)){
    const {nodes,beasts,camps}=contents(w,key,true)
    w.nodes.push(...nodes)
    w.beasts.push(...beasts)
    w.camps.push(...camps)
    delete w.sleeping[key]
  }
  w.live=[...needed]
}

export function preview(w,left,top,right,bottom) {
  const nodes=w.nodes.slice(),beasts=w.beasts.slice(),camps=w.camps.slice()
  for(let i=cell(left);i<=cell(right);i++)for(let j=cell(top);j<=cell(bottom);j++) {
    const key=address(i,j)
    if(home(i*512,j*512) || w.live.includes(key))continue
    const tile=contents(w,key)
    nodes.push(...tile.nodes)
    beasts.push(...tile.beasts)
    camps.push(...tile.camps)
  }
  return {nodes,beasts,camps}
}

// Coordinates offered by the world are navigable waypoints in adjacent
// regions. Agents can also request arbitrary walkable positions.
export function waypoints(w,a) {
  const i=cell(a.x),j=cell(a.y),list=[]
  for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){
    const x=i+dx,y=j+dy
    if(home(x*512,y*512)){
      if(i===-1)list.push({x:280,y:j?716:230})
      else if(i===3 && j===1)list.push({x:1325,y:535})
      else if(j===-1 && i===1)list.push({x:617,y:162})
      else if(j===2 && i===1)list.push({x:993,y:864})
      continue
    }
    list.push(chunk(w.seed,x,y).center)
  }
  return list
}

// Cross-country routes use a sparse A* search. Bound the work of one request,
// even when a model asks for coordinates on the other side of the planet.
const stride=16
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function clear(w,p,q,full) {
  if(crossesHouse(w,p,q) || full.some(h=>crossesDoor(h,p,q)))return false
  const n=Math.ceil(d(p,q)/3)
  for(let i=1;i<n;i++) {
    const x=p.x+(q.x-p.x)*i/n,y=p.y+(q.y-p.y)*i/n
    if(!terrain(w,x-1.6,y-1.6)||!terrain(w,x+1.6,y-1.6)||
      !terrain(w,x-1.6,y+1.6)||!terrain(w,x+1.6,y+1.6))return false
  }
  return true
}
function push(heap,v) {
  let i=heap.length
  while(i>0) {
    const j=(i-1)>>1
    if(heap[j].f<=v.f)break
    heap[i]=heap[j]
    i=j
  }
  heap[i]=v
}
function pop(heap) {
  const result=heap[0],last=heap.pop()
  if(heap.length){
    let i=0
    while(2*i+1<heap.length) {
      let j=2*i+1
      if(j+1<heap.length && heap[j+1].f<heap[j].f)j++
      if(heap[j].f>=last.f)break
      heap[i]=heap[j]
      i=j
    }
    heap[i]=last
  }
  return result
}
export function trail(w,a,b,full=fullCottages(w,a)) {
  if(!b || d(a,b)>2400 || !passable(w,b.x,b.y) || full.some(h=>atDoor(h,b)))return null
  const end={x:b.x,y:b.y}
  if(clear(w,a,b,full))return [end]
  const best=new Map(),heap=[]
  const visit=(prev,x,y)=>{
    const key=address(x,y),g=prev.g+Math.hypot(x-prev.x,y-prev.y)
    if((best.get(key)??Infinity)<=g || !passable(w,x,y) || !clear(w,prev,{x,y},full))return
    const h=Math.hypot(end.x-x,end.y-y)
    best.set(key,g)
    push(heap,{x,y,g,h,f:g+h*1.12,prev,key})
  }
  const start={x:a.x,y:a.y,g:0}
  const expand=p=>{
    const x=Math.round(p.x/stride)*stride,y=Math.round(p.y/stride)*stride
    for(let dx=-stride;dx<=stride;dx+=stride)for(let dy=-stride;dy<=stride;dy+=stride) {
      if(dx || dy || p===start)visit(p,x+dx,y+dy)
    }
  }
  expand(start)
  while(heap.length && best.size<15000) {
    const p=pop(heap)
    if(best.get(p.key)!==p.g)continue
    if(p.h<30 && clear(w,p,end,full)) {
      const path=[end]
      for(let q=p;q.prev;q=q.prev)if(!clear(w,q.prev,path.at(-1),full))path.push({x:q.x,y:q.y})
      return path.reverse()
    }
    expand(p)
  }
  return null
}
