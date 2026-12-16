import {parameter} from './parameters.js'
import {roster} from './roster.js'
import {visible} from './visibility.js'
import {regionAt,chunk,villageTrails} from './frontier.js'
import {passable,home} from './land.js'
import {blockedDoor,shelters,occupants,ALTAR} from './map.js'
import {deviceAt,fittings,installedPart} from './industry.js'
import {cottagePlan,availablePlots} from './housing.js'
import {homeAddress,vacancies} from './residence.js'
import {CAPACITY,packSize} from './experience.js'
import {vehicle,mountedVehicle} from './transport.js'
import {chests,counts,storageReceipts} from './storage.js'
import {opinion} from './affinity.js'
import {librarySnapshot} from './archive.js'
import {canVote,tally,ruleText,consequenceView} from './constitution.js'
import {dutyStatus,dutyText} from './duties.js'

export {visible,knownPlace} from './visibility.js'

const point=p=>({x:Math.round(p.x),y:Math.round(p.y)})
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const cottages=w=>[...shelters.map((p,i)=>({...p,id:'s'+(i+1),complete:true})),...w.houses]

// Water is transparent but does not support a walking route. Check the
// intervening ground as well as the endpoint of every short, visible path.
function terrain(w,a){
  const openXY=[]
  for(let i=0;i<8;i++){
    const dx=Math.cos(i*Math.PI/4),dy=Math.sin(i*Math.PI/4)
    let end
    for(let d=3;d<=180;d+=3){
      const x=Math.round(a.x+dx*d),y=Math.round(a.y+dy*d)
      if(!passable(w,x,y))break
      if(d%30!==0)continue
      const p={x,y}
      if(!visible(w,a,p) || blockedDoor(w,a,p))break
      end=[x,y]
    }
    if(end)openXY.push(end)
  }
  const paths=visiblePaths(w,a)
  return {region:regionAt(w.seed,a.x,a.y),openXY,...(paths.length?{paths}: {})}
}

// An agent can follow a stretch of road it sees, without learning which
// biome, settlement or resources might be at the other end.
function visiblePaths(w,a){
  const options=[]
  const consider=p=>{
    const d=distance(a,p)
    if(d>=65 && d<=215)options.push({...point(p),d})
  }
  for(const p of villageTrails)consider(p)
  for(let i=Math.floor((a.x-215)/512);i<=Math.floor((a.x+215)/512);i++){
    for(let j=Math.floor((a.y-215)/512);j<=Math.floor((a.y+215)/512);j++){
      if(home(i*512,j*512))continue
      const {roads}=chunk(w.seed,i,j)
      for(let k=0;k<roads.length;k+=8)consider(roads[k])
    }
  }
  const seen=[]
  for(const p of options.sort((a,b)=>b.d-a.d)){
    if(seen.some(q=>distance(p,q)<155) || !visible(w,a,p) ||
      !passable(w,p.x,p.y) || blockedDoor(w,a,p))continue
    seen.push(point(p))
    if(seen.length>=3)break
  }
  return seen
}

const personalOpinion=(w,a,b)=>{
  const {score,reasons}=opinion(w,a,b)
  return {score,reasons:reasons.slice(0,2)}
}
const office=({name,holder,holderName,item,want})=>({name,holder,holderName,item,want})
const proposal=({id,author,reason,divine,revision})=>({id,author,reason,...(revision?{revision}:{}),
  ...(divine?{divine:true,repealable:false}:{})})

// Retrieve one relevant first-hand result even if the action has fallen
// out of recent memory. A measured change does not prescribe a vote.
function ballotExperience(a,p){
  const {action,item}=p.rule
  if(p.repeal){
    const history=[]
    for(const entries of [a.learning?.penalties,a.learning?.rewards]){
      const e=entries?.find(e=>e.rules.includes(p.repeal))
      if(e)history.push(e.summary?p.repeal+' · '+e.summary:'Lost '+e.loss+' health under '+p.repeal)
    }
    if(history.length)return history
  }
  if(action==='charter'){
    const facts=[]
    const {obey,break:breach,gather}=p.rule.criteria||{}
    for(const act of [obey,breach,gather?.store?'store':null]){
      if(!act)continue
      const item=act==='gather' || act==='store' && gather?.store?gather?.item:undefined
      const observed=ballotExperience(a,{rule:{action:act,item}})
      if(observed)facts.push(...observed)
    }
    return facts.length?facts:undefined
  }
  if(action==='assault' && a.conflict?.recent?.some(e=>e.role==='victim'))return ['Someone attacked me.']
  if(action==='steal'){
    const loss=a.losses?.find(e=>!item || item===e.item)
    if(loss)return ['Lost '+loss.item+' to theft']
  }
  const trial=a.learning?.results?.find(e=>action==='title'?item && e.item===item:
    e.action===action && (!item || e.item===item))
  if(trial)return [trial.action+(trial.item?' '+trial.item:'')+' ×'+trial.count+
    ' · mean energy change '+trial.meanEnergy+' · mean health change '+trial.meanHealth]
}

// Law texts, proposals and election results are public. Keep personal
// standing on a duty, without exposing somebody else's eligibility, pack,
// recipe collection or any world-wide calculation of available surplus.
function constitution(w,a){
  const book=w.constitution
  const active=book.active.map(p=>({
    ...proposal(p),...p.rule,...consequenceView(p,a),
    ...(p.rule.required?{duty:{rule:dutyText(p.rule),status:dutyStatus(w,p,a),secondsLeft:Math.ceil(p.round.until-w.time)}}:{})
  }))
  const pending=book.pending.map(p=>{
    const election=p.rule.action==='title'
    const myVote=p.votes[a.id]??(canVote(p,a)?'open':'ineligible')
    const subject=election?p.rule.holderName+' as '+p.rule.name:ruleText(p.rule)
    const prefix=p.repeal?(election?'Recall ':'Repeal ')+p.repeal+' · ':election?'Elect ':''
    return {...proposal(p),rule:prefix+subject,repeal:p.repeal||undefined,...tally(p),...consequenceView(p,a),
      ...(!election?{action:p.rule.action,item:p.rule.item,required:!!p.rule.required}:{}),
      secondsLeft:Math.ceil(p.until-w.time),myVote,
      myExperience:myVote==='open'?ballotExperience(a,p):undefined,
      myReason:p.reasons?.[a.id],
      opinionOfAuthor:a.id===p.author || !w.agents[p.author]?undefined:personalOpinion(w,a,w.agents[p.author]),
      ...(election?{nomination:office(p.rule),opinionOfNominee:p.rule.holder===a.id?
        undefined:personalOpinion(w,a,w.agents[p.rule.holder])}:{})}
  })
  const titles=book.titles.map(p=>({...proposal(p),...office(p.rule)}))
  const result={active,pending,titles}
  if(a.lastViolation){
    const {time,action,rules,loss,missed,summary,deferred}=a.lastViolation
    result.lastViolation={time,action,rules:[...rules],loss,missed,...(summary?{summary}:{}),...(deferred?{deferred}:{})}
  }
  return result
}

const resource=n=>({id:n.id,type:n.type,...point(n),...(n.dropped?{loose:true}:{})})
function peer(w,b){
  const riding=mountedVehicle(b)
  return {id:b.id,name:b.name,...point(b),...(riding?{riding}:{}),
    ...(b.energy<=0?{[parameter(w,'exhaustion')?'dying':'collapsed']:true}:{})}
}
const threat=(b,a)=>({id:b.id,type:b.type,...point(b),...(b.targetId===a.id?{pursuingMe:true}:{}),...(b.retreat?{fleeing:true}:{})})
const cottage=(w,h,a)=>({id:h.id,complete:h.complete,...point(h),
  ...(deviceAt(w,h.id)?{device:deviceAt(w,h.id),inReach:!!installedPart(w,a,h.id)}:{})})
const storage=s=>({id:s.id,name:s.name,...point(s)})

export function perceive(w,a){
  const nearby=(list,n)=>list.filter(p=>visible(w,a,p))
    .sort((p,q)=>distance(a,p)-distance(a,q)).slice(0,n)
  const offers=w.offers.filter(o=>o.to===a.id && o.until>w.time)
    .map(o=>({from:o.from,item:o.item,want:o.want,secondsLeft:Math.ceil(o.until-w.time)}))
  const opinions=roster(w).filter(b=>b!==a && (a.affinities?.[b.id] || a.ties[b.id]))
    .map(b=>({id:b.id,name:b.name,...personalOpinion(w,a,b)}))
  const mountable=fittings.filter(k=>a.inventory[k]>0)
  const ride=vehicle(a)
  return {
    pack:{slots:CAPACITY,free:Math.max(0,CAPACITY-packSize(a))},cottagePlan,
    ...(ride?{transport:{equipped:ride,...(a.sledRemaining>0?{sledRemaining:Math.ceil(a.sledRemaining)}:{})}}:{}),
    terrain:terrain(w,a),
    resources:nearby(w.nodes.filter(n=>n.amount>0),16).map(resource),
    peers:nearby(w.agents,12).map(b=>peer(w,b)),
    threats:nearby(w.beasts,6).map(b=>threat(b,a)),
    cottages:nearby(cottages(w),6).map(h=>cottage(w,h,a)),
    ...(mountable.length?{mountable}:{}),
    ...(visible(w,a,ALTAR)?{landmarks:[{...ALTAR}]}:{}),
    ...(a.homeId?{home:homeAddress(w,a)}:{}),
    camps:nearby(w.camps,4).map(point),
    storage:nearby(chests(w),6).map(storage),
    ...(a.receipts?.length?{stored:storageReceipts(a,4)}:{}),
    constitution:constitution(w,a),library:librarySnapshot(w,a),opinions,offers
  }
}

export function inspect(w,a,target){
  const id=String(target)
  const find=list=>list.find(p=>String(p.id)===id && visible(w,a,p))
  const survey=()=>({materials:{...cottagePlan.needs},plots:availablePlots(w,a,3,true).map(p=>[p.x,p.y])})
  if(id==='here')return {kind:'ground',...point(a),...terrain(w,a)}
  if(id==='plot')return {kind:'survey',...point(a),...survey()}
  if(id===ALTAR.id && visible(w,a,ALTAR))
    return {kind:'landmark',...ALTAR,surface:'A flat stone top with a shallow hollow.'}
  const node=find(w.nodes)
  if(node)return {kind:'resource',...resource(node),amount:node.amount}
  const b=find(w.agents)
  if(b)return {kind:'peer',...peer(w,b),moving:b.moving,resting:b.action==='Resting'}
  const beast=find(w.beasts)
  if(beast)return {kind:'threat',...threat(beast,a),moving:beast.moving}
  const h=find(cottages(w))
  if(h){
    const result={kind:'cottage',...cottage(w,h,a)}
    if(h.complete){
      Object.assign(result,survey())
      result.residentSlotsFree=vacancies(w,h.id)
      result.occupants=occupants(w,h).filter(p=>p===a || visible(w,a,p)).map(p=>p.id)
    }
    return result
  }
  const s=find(chests(w))
  if(s)return {kind:'storage',...storage(s),mine:counts(s.slots.filter(u=>u.owner===a.id)),
    public:counts(s.slots.filter(u=>u.owner===null))}
  return {error:'I cannot see that here.'}
}
