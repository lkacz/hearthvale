import {noteMeeting,opinion,latestHarm,latestGood} from './affinity.js'
import {parameter} from './parameters.js'
import {roster} from './roster.js'
import {visible} from './visibility.js'
import {decisionWait} from './waiting.js'

// Each pair contributes one meeting per uninterrupted encounter. Sampling
// the same instant for both sides keeps roster order and render FPS irrelevant.
const reach=68
const close=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2<=reach**2
const active=a=>a?.alive && !a.departed && !a.awaitingFirstRun &&
  a.health>0 && a.energy>0 && !decisionWait(a)

function encounters(w,people){
  const here=people.filter(active).sort((a,b)=>a.x-b.x || a.id-b.id)
  const previous=new Map()
  for(const a of here){
    const state=a.bonds
    // Keep an inactive partner's last contact until their clock resumes.
    // A long wait for a decision must not turn a single visit into two.
    previous.set(a.id,new Set(state.nearby))
    state.nearby=[]
  }
  for(let i=0;i<here.length;i++){
    const a=here[i]
    for(let j=i+1;j<here.length;j++){
      const b=here[j]
      if(b.x-a.x>reach)break
      if(!close(a,b) || !visible(w,a,b) || !visible(w,b,a))continue
      if(!previous.get(a.id).has(b.id) && !previous.get(b.id).has(a.id))noteMeeting(a,b)
      a.bonds.nearby.push(b.id)
      b.bonds.nearby.push(a.id)
    }
  }
  for(const a of here)a.bonds.alone=a.bonds.nearby.length?0:a.bonds.alone+1
}

// Contact alone or a stream of messages cannot confer friendship.
// Rebuilding a broken bond needs a positive exchange after the harm.
function friendships(w,people){
  const threshold=parameter(w,'friendship'),exchanges=parameter(w,'exchangeGain')>0
  const ranks=new Map(),edges=[]
  for(const a of people)ranks.set(a.id,new Map())
  for(const a of people)for(const id in a.meetings){
    const b=w.agents[id]
    if(!b || b.departed)continue
    const ab=a.affinities?.[id],ba=b.affinities?.[a.id]
    const xGood=latestGood(ab,exchanges),yGood=latestGood(ba,exchanges)
    if(Math.max(xGood,yGood)<0 || xGood<=latestHarm(ab) && latestHarm(ab)>=0 ||
      yGood<=latestHarm(ba) && latestHarm(ba)>=0)continue
    const x=opinion(w,a,b).score
    if(x<threshold)continue
    const y=opinion(w,b,a).score
    if(y<threshold)continue
    ranks.get(a.id).set(b.id,x)
    ranks.get(b.id).set(a.id,y)
    edges.push({a:a.id,b:b.id,min:Math.min(x,y),sum:x+y})
  }
  // Merge the strongest pairs first. Require every cross-group link,
  // checking at most six pairs for a candidate group of up to five.
  const membership=new Map()
  edges.sort((x,y)=>y.min-x.min || y.sum-x.sum || x.a-y.a || x.b-y.b)
  for(const {a,b} of edges){
    const left=membership.get(a)||[a],right=membership.get(b)||[b]
    if(left===right || left.length+right.length>5)continue
    if(!left.every(i=>right.every(j=>ranks.get(i).has(j))))continue
    const joined=left.concat(right)
    for(const id of joined)membership.set(id,joined)
  }
  for(const {id,bonds} of people){
    const scores=ranks.get(id)
    bonds.friends=[...scores.keys()].sort((x,y)=>scores.get(y)-scores.get(x) ||
      ranks.get(y).get(id)-ranks.get(x).get(id) || x-y)
    const group=membership.get(id)
    bonds.circle=group?.length>=3?group.filter(i=>i!==id):[]
    bonds.company=bonds.nearby.filter(i=>scores.has(i))
  }
  for(const {id,bonds} of people){
    const first=bonds.friends[0]
    bonds.best=w.agents[first]?.bonds?.friends[0]===id?first:null
  }
}

export function bondsTick(w,dt){
  const now=Math.floor(w.time)
  if(!(dt>0) || now<1 || w.bondsAt===now)return
  w.bondsAt=now
  const people=roster(w)
  for(const a of people)if(!a.bonds || a.bonds.life!==a.lives)
    a.bonds={life:a.lives,nearby:[],alone:0}
  encounters(w,people)
  friendships(w,people)
}

// Two travelers must move in the same general direction (within 45°).
// Two workers must actually be on a shift at the very same site.
function joint(a,b){
  if(a.construction)return b.construction?.id===a.construction.id
  const p=a.path?.[0],q=b.path?.[0]
  if(!b.moving || !p || !q)return false
  const x=p.x-a.x,y=p.y-a.y,u=q.x-b.x,v=q.y-b.y,dot=x*u+y*v
  return dot>0 && 2*dot*dot>=(x*x+y*y)*(u*u+v*v)
}
export function groupSaving(w,a){
  if(!(a?.moving || a?.construction) || !active(a))return 0
  const ids=a.bonds?.nearby
  if(!ids?.length)return 0
  for(const id of ids){
    const b=w.agents[id]
    if(active(b) && close(a,b) && joint(a,b) && visible(w,a,b))return parameter(w,'groupSaving')
  }
  return 0
}

const visiting=(w,a)=>a.bonds?.company?.some(id=>{
  const b=w.agents[id]
  return active(b) && close(a,b)
})
const lonely=(w,a)=>a.bonds?.alone>0 && a.bonds.alone>=parameter(w,'lonelinessDelay')
export const solitudeRate=(w,a)=>parameter(w,'solitudeCost')*(.5+(a.traits?.extraversion??50)/100)

export function socialEnergy(w,a){
  if(!a?.bonds || a.bonds.life!==a.lives || !active(a))return 0
  if(visiting(w,a))return parameter(w,'friendEnergy')
  return lonely(w,a)?-solitudeRate(w,a)||0:0
}
export function friendPleasure(w,a){
  return a?.bonds && a.bonds.life===a.lives && active(a) && visiting(w,a)?parameter(w,'friendJoy'):0
}

// Observer inspection and planning are read-only, including on old saves.
export function bondView(w,a){
  const s=a?.bonds
  const retained=id=>w.agents[id] && !w.agents[id].departed
  const current=s && s.life===a.lives
  const circle=s?.circle?.filter(retained)||[]
  return {
    best:s?.best!=null && retained(s.best)?s.best:null,
    friends:s?.friends?.filter(retained)||[],circle:circle.length>=2?circle:[],
    nearby:current && active(a)?s.nearby.filter(id=>active(w.agents[id]) && close(a,w.agents[id])):[],
    alone:current?s.alone:0,lonely:!!(current && active(a) && lonely(w,a)),
    energy:socialEnergy(w,a),pleasure:friendPleasure(w,a),saving:groupSaving(w,a)
  }
}
