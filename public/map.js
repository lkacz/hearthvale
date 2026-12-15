// World coordinates match the 1536 by 1024 village illustration.
export const names = ['Rowan', 'Pip', 'Fern', 'Luna', 'Cleo', 'Finn', 'Milo', 'Iris', 'Kit', 'Sage']
const points = pairs => pairs.map(([x, y]) => ({x, y}))
export const shelters = points([[781,251]])
export const cottages=w=>shelters.concat((w.houses||[]).filter(h=>h.complete))
export const COTTAGE_CAPACITY=3
export const SHELTER_RADIUS=64
const radius2=SHELTER_RADIUS**2
export const atDoor=(h,p)=>(p.x-h.x)**2+(p.y-h.y)**2<=radius2
export const cottageAt=(w,p)=>shelters.find(h=>atDoor(h,p)) ||
  w.houses?.find(h=>h.complete && atDoor(h,p))

// Arrivals are checked before moving. Derive places from living villagers
// so departing, dying and loading a save never leave a stale reservation.
// Simultaneous occupants of a newly finished house or an older crowded save
// take the first three places in roster order. Others may still walk out.
export function occupants(w,h){
  if(h.complete===false)return []
  const people=[]
  for(const a of w.agents||[]){
    if(a.alive && a.health>0 && atDoor(h,a))people.push(a)
    if(people.length===COTTAGE_CAPACITY)break
  }
  return people
}
export function roomFor(w,h,a){
  if(h.complete===false)return false
  const people=occupants(w,h)
  return people.length<COTTAGE_CAPACITY || people.some(p=>p.id===a?.id)
}
export function deniedEntry(w,a,p){
  const h=cottageAt(w,p)
  return !!h && !roomFor(w,h,a)
}
export function fullCottages(w,a){
  if((w.agents?.length||0)<COTTAGE_CAPACITY)return []
  return cottages(w).filter(h=>!roomFor(w,h,a))
}
// Test a whole segment so even a diagonal shortcut cannot cross an occupied
// doorway. A villager caught inside as a site opens can leave unhindered.
export function crossesDoor(h,p,q){
  const dx=q.x-p.x,dy=q.y-p.y,x=h.x-p.x,y=h.y-p.y
  if(x*x+y*y<=radius2)return false
  const u=Math.min(1,Math.max(0,(x*dx+y*dy)/(dx*dx+dy*dy || 1)))
  return (x-u*dx)**2+(y-u*dy)**2<=radius2
}
export function blockedDoor(w,a,q){
  if(w.agents.length<=COTTAGE_CAPACITY)return false
  const blocks=h=>crossesDoor(h,a,q) && !roomFor(w,h,a)
  return shelters.some(blocks) || !!w.houses?.some(h=>h.complete && blocks(h))
}
export function sheltered(w,a) {
  if(a.alive===false)return false
  const h=cottageAt(w,a)
  return h ? roomFor(w,h,a) : !!w.camps?.some(c=>atDoor(c,a))
}
export const spawns = points([[633,405],[889,544],[317,542],[1116,487],[689,726],
  [915,240],[1280,657],[560,305],[856,800],[475,514]])
export const resources = [
  [287,205,'apple',5], [574,243,'wood',6], [646,330,'berries',4],
  [988,180,'stone',5], [1203,195,'wheat',6], [1344,482,'wheat',6],
  [253,409,'fish',5], [186,633,'fish',4], [354,632,'mushroom',4],
  [746,537,'water',8], [698,675,'wood',6], [820,879,'apple',5],
  [1210,525,'berries',5], [1320,737,'mushroom',4], [867,655,'stone',4],
  [521,815,'berries',4], [1207,811,'wood',5], [59,702,'mushroom',3],
].map(([x,y,type,max]) => ({x,y,type,max}))

// The water pickup is south of the well. Use the center of the actual
// structure as the landmark even when the water supply is depleted.
const wellBounds=[705,394,810,511]
export const WELL={x:(wellBounds[0]+wellBounds[2])/2,y:(wellBounds[1]+wellBounds[3])/2}
export const ALTAR={id:'altar',x:859,y:506}

// Rooflines, woodpiles, well, garden fences and tree trunks.
export const solids = [
  [660,40,923,233],wellBounds,
  [1226,237,1419,349],[1260,328,1454,461],[454,113,558,218],
  [1015,80,1167,165],[1308,120,1450,236],[911,267,989,400],
  [1147,72,1287,164],[248,0,410,143],[270,842,596,954],
  [1130,875,1470,972],[1364,787,1450,917],[830,0,1081,93]
]
// The entrance is the bottom center of a built house. Leave the same 18px
// doorstep as the starter cottage and a little space around the eaves.
const wall=50,roof=90,door=18
export const houseBounds=h=>[h.x-wall,h.y-roof,h.x+wall,h.y-door]
export function houseAt(w,x,y){
  if(!w.houses?.length)return
  for(const h of w.houses)
    if(Math.abs(x-h.x)<=wall && y>=h.y-roof && y<=h.y-door)return h
}

// Clip a segment to an axis-aligned footprint for both navigation and sight.
export function intersects(a,dx,dy,[left,top,right,bottom]) {
  let enter=0,exit=1
  if(dx===0){
    if(a.x<left || a.x>right)return false
  }else{
    const x0=(left-a.x)/dx,x1=(right-a.x)/dx
    enter=Math.max(enter,Math.min(x0,x1))
    exit=Math.min(exit,Math.max(x0,x1))
  }
  if(dy===0){
    if(a.y<top || a.y>bottom)return false
  }else{
    const y0=(top-a.y)/dy,y1=(bottom-a.y)/dy
    enter=Math.max(enter,Math.min(y0,y1))
    exit=Math.min(exit,Math.max(y0,y1))
  }
  return enter<=exit
}
export function crossesHouse(w,a,b){
  if(!w.houses?.length)return false
  const left=Math.min(a.x,b.x)-wall,right=Math.max(a.x,b.x)+wall
  const top=Math.min(a.y,b.y)+door,bottom=Math.max(a.y,b.y)+roof
  for(const h of w.houses)
    if(h.x>=left && h.x<=right && h.y>=top && h.y<=bottom &&
       intersects(a,b.x-a.x,b.y-a.y,houseBounds(h)))return true
  return false
}
// Right bank of the brook, linearly interpolated between bends.
export const bank = [[0,260],[170,213],[262,225],[345,259],[457,227],
  [536,232],[613,171],[663,192],[728,206],[800,265],[990,372]]
export function riverEdge(y) {
  for (let i=1; i<bank.length; i++) {
    const [y0,x0] = bank[i-1], [y1,x1] = bank[i]
    if (y <= y1) return x0 + (x1-x0)*(y-y0)/(y1-y0)
  }
  return 372
}
export function walkable(x,y) {
  if(x>=0 && x<1536 && y>=0 && y<1024 && (
    (x>=594 && x<=640 && y<=128) || (x>=971 && x<=1015 && y>=875) ||
    (x>=1350 && y>=515 && y<=556) || (x<110 && ((y>213 && y<247) || (y>696 && y<736)))
  )) return true
  if (x<37 || x>1450 || y<97 || y>934) return false
  if (x<300 && ((y>213 && y<247) || (y>696 && y<736))) return true
  if (x<riverEdge(y)) return false
  if (y>879 && x>997 || y<193 && x>1207 || x>1402 && y>568) return false
  return !solids.some(([l,t,r,b]) => x>=l && x<=r && y>=t && y<=b)
}
