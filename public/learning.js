import {roster} from './roster.js'
import {feelings,packSize} from './experience.js'
import {vehicle} from './transport.js'
import {sheltered} from './map.js'
import {decisionWait} from './waiting.js'
import {parameter} from './parameters.js'

// One record spans an actual action, including walking, resting and working.
// Deltas are simultaneous changes. They do not prove which event caused them.
const round=n=>Math.round(n*100)/100
export function prepareLearning(a){
  return a.learning??={trials:0,decisions:0,recent:[],results:[],places:[],observations:[],witnessed:[],
    calls:[],reason:'First observation',since:0}
}
const vitals=(w,a)=>{
  const {pleasure,suffering}=feelings(w,a)
  return {energy:a.energy,health:a.health,pleasure,suffering}
}
function wake(w,a,reason){
  const m=prepareLearning(a)
  m.reason=reason
  m.since=w.time
}
export function attend(w,a,reason){
  if(!w.discovery)return
  wake(w,a,reason)
  delete a.learning.cue
}

const weight=(score,trait,range)=>score+range*(trait-50)/100
// A simulation preference for checking one's own results. It changes
// the timing of reflection, never what the villager must decide.
export const reflectionBias=t=>(t.conscientiousness-t.extraversion)/100

// A stimulus can interrupt a commitment. The traits affect attention, not
// the content of the next decision. Urgent physical events are unconditional.
export function salience(t,kind,controlled=false){
  const {neuroticism:n,agreeableness:g,openness:o,conscientiousness:c,extraversion:e}=t
  const base={
    threat:weight(79,n,32),injury:weight(65,n,46),loss:weight(66,n,40),
    offer:weight(45,e,38)+.16*(g-50)-.16*(n-50),
    message:weight(36,e,52)+.12*(g-50)-.2*(n-50),
    vote:weight(41,g,26)+.24*(o-50),novelty:weight(41,o,50),
    discrepancy:weight(51,o,22)+.38*(c-50)+(controlled?10*reflectionBias(t):0),
    shock:85,law:90,crisis:100
  }[kind]||0
  return Math.round(Math.max(0,Math.min(100,base-(kind==='crisis'?0:.22*(c-50)))))
}
export function signal(w,a,kind,reason){
  if(!w.discovery || !a?.alive)return
  const m=prepareLearning(a)
  const requested=a.sequence?.watch===kind
  const score=requested?99:salience(a.traits,kind,a.controlled)
  if(score<parameter(w,'attention') || m.cue?.score>=score)return
  m.cue={kind,reason:requested?'My stop condition · '+reason:reason,score,time:w.time}
}

export function startDecision(w,a,source,command,context){
  const m=prepareLearning(a)
  m.decisions++
  // Match a submitted prediction to this decision only. A sequence carries
  // the same prediction through its steps, including after a saved reload.
  delete m.forecast
  const forecast=a.forecastHistory?.[0]
  if(command && forecast?.time===w.time && forecast.life===a.lives && !forecast.measured)
    m.forecast={time:w.time,life:a.lives,action:command.action}
  const reason=context?.reason || m.cue?.reason || m.reason
  const entry={time:w.time,life:a.lives,source,reason,action:command?.action||'invalid'}
  if(['plan','use'].includes(command?.action)){
    m.block={time:w.time,action:command.action,steps:0,...vitals(w,a)}
  }else delete m.block
  if(context?.score || !context && m.cue)entry.score=context?.score||m.cue.score
  m.calls.unshift(entry)
  if(m.calls.length>16)m.calls.pop()
  if(!context || m.cue===context.cue)delete m.cue
  m.reason=command?'Action completed':'Decision rejected · Unknown action or tool format.'
  m.since=w.time
}

export function openTrial(w,a,c,night){
  if(!w.discovery)return
  const m=prepareLearning(a)
  const {action,item,target,want,name}=c
  const trial={action,item,target,want,name,x:c.x,y:c.y}
  for(const key of Object.keys(trial))if(trial[key]==null)delete trial[key]
  m.open={trial,start:w.time,life:a.lives,x:a.x,y:a.y,inside:sheltered(w,a),night,travel:a.stats.distance,
    extension:a.exploration?.extension||0,
    hydrated:a.hydratedUntil>w.time,ride:vehicle(a),load:packSize(a),
    inventory:{...a.inventory},...vitals(w,a)}
}

function added(before,after){
  const changes=Object.entries(after).filter(([k,n])=>n>(before[k]||0)).map(([k,n])=>[k,n-(before[k]||0)])
  return changes.length?Object.fromEntries(changes):undefined
}

const memoryLookup=r=>r.ok && r.action==='observe' && r.target==='memory'
// Keep a representative older trial for each condition. This preserves
// counterexamples to a summary, such as different results in and out of
// shelter. Looking up memories should not displace the results being read.
function keepExample(m,row){
  if(memoryLookup(row))return
  const same=r=>r.action===row.action && r.item===row.item && r.want===row.want &&
    r.name===row.name && r.target===row.target && r.ok===row.ok &&
    r.reason===row.reason && Math.floor((r.startEnergy||0)/25)===Math.floor((row.startEnergy||0)/25) &&
    r.sheltered===row.sheltered && r.hydrated===row.hydrated && r.sled===row.sled && r.ride===row.ride &&
    r.load===row.load && r.carried?.join('|')===row.carried?.join('|') &&
    Math.sign(r.energy)===Math.sign(row.energy) && Math.sign(r.health)===Math.sign(row.health)
  m.examples=[row,...(m.examples||[]).filter(r=>!same(r))].slice(0,24)
}

// Separate unambiguous findings from a transient refusal (missing supplies,
// interrupted travel, etc.). No lookup against a list of possible recipes.
// The pair is unordered. Lessons have a specific listener, not a global flag.
function retainFinding(m,p,row){
  const {item,want,target}=row
  const kind=p.finding
  if(!kind)return
  const value=kind==='pair'?[item,want].sort().join('|'):kind==='listener'?target+'|'+item:item
  const facts=m.findings??={}
  const limit=kind==='taste'?128:kind==='listener'?512:768
  facts[kind]=[value,...(facts[kind]||[]).filter(s=>s!==value)].slice(0,limit)
}

export function closeTrial(w,a,reason){
  const m=a.learning,p=m?.open
  if(!w.discovery || !p)return
  delete m.open
  const now=vitals(w,a)
  const row={...p.trial,time:w.time,life:p.life,ok:!reason,seconds:round(w.time-p.start)}
  if(reason)row.reason=String(reason).slice(0,160)
  for(const key of ['energy','health','pleasure','suffering'])row[key]=round(now[key]-p[key])
  const gained=added(p.inventory,a.inventory),lost=added(a.inventory,p.inventory)
  if(gained)row.gained=gained
  if(lost)row.lost=lost
  // 'gained' is the net inventory change over the entire interval, which
  // can include gifts or trades. Only the gathering event identifies a crop.
  const moved=Math.round(Math.hypot(a.x-p.x,a.y-p.y))
  if(moved>1)row.displacement=moved
  const travel=Math.round(a.stats.distance-p.travel)
  if(travel>0){
    row.travel=travel
    // Record the extension of a personal record alongside the actual
    // mood change. The agent gets no map coordinates or reward formula.
    const newGround=Math.round((a.exploration?.extension||0)-(p.extension??0))
    if(newGround>0)row.newGround=newGround
    if(p.hydrated)row.hydrated=true
    if(p.ride)row.ride=p.ride
    if(p.sled || p.ride==='sled')row.sled=true
    if(p.cart || p.ride==='cart')row.cart=true
  }
  if(p.inside)row.sheltered=true
  // Only record what was actually carried. The villager can compare trials
  // with and without equipment without seeing the effect table.
  if(['move','rest','gather','build','work','fight'].includes(row.action)){
    const carried=Object.keys(p.inventory).sort()
    if(carried.length)row.carried=carried
  }
  if(row.action==='eat'){
    row.carried=Object.keys(p.inventory).filter(k=>k!==row.item).sort()
    row.startEnergy=round(p.energy)
  }
  if(row.action==='move' || row.action==='gather')row.load=p.load??Object.values(p.inventory).reduce((n,x)=>n+x,0)
  m.trials++
  if(m.block){
    m.block.steps++
    const change={}
    for(const k of ['energy','health','pleasure','suffering'])change[k]=round(now[k]-m.block[k])
    m.block.outcome={steps:m.block.steps,seconds:round(w.time-m.block.time),...change}
  }
  const forecast=a.forecastHistory?.[0]
  if(m.forecast && forecast?.time===m.forecast.time && forecast.life===m.forecast.life){
    const {steps=1,seconds,energy,health}=m.block?.outcome||row
    // Never score a free-text prediction as true or false. Effects can
    // coincide with unrelated events and goals can span several decisions.
    forecast.measured={action:m.forecast.action,steps,seconds,energy,health,
      ...(row.reason?{stopped:row.reason}:{})}
  }
  m.recent.unshift(row)
  if(m.recent.length>12)keepExample(m,m.recent.pop())
  const matching=r=>r.action===row.action && r.item===row.item &&
    (r.action==='observe'||r.action==='drop'?r.target===row.target:r.want===row.want) &&
    (r.action!=='use'||r.name===row.name)
  const prior=m.results.find(matching)
  const count=1+(prior?.count||0)
  const record={...row,count,successes:(prior?.successes||0)+Number(row.ok)}
  // Old saves only contain the last mood change, not the entire history.
  // Start with at most that one observation rather than multiplying it by n.
  const moodCount=prior?.moodCount??Number(Number.isFinite(prior?.pleasure))
  record.moodCount=moodCount+1
  for(const k of ['Energy','Health','Pleasure','Suffering']){
    // Rounding the mean again on every step can make it stop changing.
    // Add measured hundredths and round only the displayed mean. A legacy
    // record can recover a starting total from its last available mean.
    const field='mean'+k,total='total'+k
    const mood=k==='Pleasure' || k==='Suffering'
    const n=mood?record.moodCount:count
    const key=k.toLowerCase()
    const before=prior?.[total]??(prior?.[field]??(mood?prior?.[key]:0)??0)*(n-1)
    record[total]=round(before+row[key])
    record[field]=round(record[total]/n)
  }
  m.results=[record,...m.results.filter(r=>r!==prior)].slice(0,48)
  // A bounded, chronological trail is private to the local decision maker.
  // Keep the actual circumstances before each attempt. Don't reconstruct
  // them from today's map, from another person's pack or from a new life.
  if(!a.controlled && w.decisionMode!=='codex'){
    retainFinding(m,p,row)
    if(row.action==='teach' && row.name && row.target!=null){
      // Rejection does not reveal the other kit. A listener may be able
      // to accept the lesson later, so remember just this conversation.
      const {name,target,time,ok}=row
      m.lessons=[{name,target,time,ok},...(m.lessons||[])
        .filter(l=>l.name!==name || l.target!==target)].slice(0,96)
    }
    const entry={...row,startEnergy:round(p.energy),startHealth:round(p.health),night:p.night,
      from:[Math.round(p.x),Math.round(p.y)],to:[Math.round(a.x),Math.round(a.y)]}
    if(!m.episodes)m.episodes=[]
    m.episodes.unshift(entry)
    if(m.episodes.length>28)m.episodes.pop()
  }
  if(reason)attend(w,a,'Action stopped · '+row.reason)
  else if(prior?.successes && Math.abs(row.energy-prior.meanEnergy)>=10)
    signal(w,a,'discrepancy','Energy change differed from earlier attempts')
}

export function observePlace(w,a,place){
  const m=prepareLearning(a)
  const entry={id:place.id,type:place.type,x:Math.round(place.x),y:Math.round(place.y),seen:Math.floor(w.time)}
  if(place.type==='cottage' && place.device)entry.device=place.device
  if(place.type==='cottage' && place.complete===false)entry.complete=false
  const previous=m.places.findIndex(p=>p.id===entry.id)
  if(previous>=0)m.places.splice(previous,1)
  m.places.unshift(entry)
  if(m.places.length>48)m.places.pop()
}

export function keepObservation(w,a,details){
  const m=prepareLearning(a)
  const prior=m.observations.filter(o=>o.id!==details.id || o.kind!==details.kind)
  m.observations=[{...details,seen:Math.floor(w.time)},...prior].slice(0,8)
}

// Keep the familiar ten-note window for ordinary prompts. Older notes are
// available on request without inflating the initial or routine observation.
export function saveNote(w,a,text){
  const notes=a.notes??=[]
  notes.unshift({time:w.time,life:a.lives,text})
  if(notes.length>10)
    a.earlierNotes=[...notes.splice(10),...(a.earlierNotes||[])].slice(0,14)
}

export function recallEvidence(a,matches,page=0){
  const result={}
  const select=(key,rows,size)=>{
    const found=rows.filter(matches)
    const start=page*size
    if(found.length>start)result[key]=found.slice(start,start+size)
    if(found.length>start+size)result.moreEvidence=true
  }
  const m=a.learning
  select('sightings',m?.witnessed||[],4)
  select('pastTrials',[...(m?.recent||[]),...(m?.examples||[])].filter(r=>!memoryLookup(r)),4)
  select('pastNotes',[...(a.notes||[]),...(a.earlierNotes||[])],3)
  // Legacy saves may have only a short belief list and old Codex goals.
  // Never query the observer journal or borrow a local policy's prediction.
  const beliefs=a.beliefHistory||[]
  const known=new Set(beliefs.map(entry=>entry.text))
  select('pastBeliefs',[...beliefs,...(a.hypotheses||[]).filter(text=>!known.has(text)).map(text=>({text}))],3)
  const forecasts=a.forecastHistory||[]
  const predicted=new Set(forecasts.map(entry=>entry.text))
  const goals=(a.planning?.history||[]).filter(g=>g.source==='Codex')
  select('pastGoals',goals.map(({life,text,status})=>({life,text,status})),3)
  const earlier=goals.filter(g=>g.prediction && !predicted.has(g.prediction))
    .map(g=>({life:g.life,text:g.prediction}))
  select('pastForecasts',[...forecasts,...earlier],3)
  const meanings=(a.meaning?.entries||[]).filter(e=>e.source==='Codex')
    .map(({day,life,text,kind,evidence})=>({day,life,text,kind,evidence}))
  select('pastMeanings',meanings,2)
  // Words from another villager are still attributed claims, even once
  // their author has left the area or the public post has expired.
  const readings=[a.reading,...(a.earlierReadings||[])].filter(Boolean)
    .map(({id,author,readAt,readLife,text,item,replyTo,title,page,pages})=>({id,author,readAt,life:readLife,text,
      ...(title?{title,page,pages}:{}),
      ...(item?{item}:{}),...(replyTo?{replyTo}:{})}))
  select('readPosts',readings,2)
  return result
}

export function learningEvent(w,a,type,b){
  if(!w.discovery)return
  if(type==='offer' && b && w.offers.some(o=>o.to===b.id && o.from===a.id))signal(w,b,'offer','New offer from '+a.name)
  if(type==='share' || type==='teach')signal(w,b,'message',a.name+' shared knowledge with me')
  if(type==='say' && b)signal(w,b,'message','A message from '+a.name)
  if(type==='theft')signal(w,b,'loss','A possession was taken')
  if(type==='danger')signal(w,a,'threat','A creature threatened me')
  if(type==='shock')signal(w,a,'shock','I witnessed a collapse')
  if(type==='violation' || type==='sanction' || type==='reward'){
    const m=prepareLearning(a)
    const outcome=type==='violation'?a.lastViolation:a.lastConsequence
    const {rules,loss,missed,action,summary,deltas}=outcome
    // The violation already records the warning. Count a daily penalty
    // only when it takes effect, so repeated breaches cannot displace
    // memories of actual outcomes with predictions of the same penalty.
    const key=type==='reward'?'rewards':'penalties'
    if(loss || deltas)m[key]=[{time:w.time,life:a.lives,rules:[...rules],action,loss,missed:!!(missed || outcome.missedGather),
      ...(outcome.missedGather?{missedGather:true,item:outcome.item}:{}),
      ...(outcome.reason?{reviewReason:outcome.reason}:{}),
      ...(summary?{summary}:{}),...(deltas?{deltas}:{}),...(outcome.daily?{daily:true}:{})},
      ...(m[key]||[])].slice(0,12)
    if(type!=='reward'){
      const why=loss?'I lost health under ':type==='sanction'?'I received a daily penalty under ':'I broke '
      signal(w,a,loss?'injury':'law',why+rules.join(', '))
    }
  }
  if(type==='distress')signal(w,a,'crisis','My energy reached zero')
  if(type==='discover')signal(w,a,'novelty','I found a new combination')
  if(type==='respawn')attend(w,a,'Returned after death')
  if(type==='proposal')for(const peer of roster(w))if(a!==peer)signal(w,peer,'vote','A public ballot opened')
}

// A single model call should not have to reread the entire record. Preserve
// the detailed record locally and offer retrieval for older experiments.
export function evidence(a,compact=false){
  const m=a.learning
  if(!compact)return {trials:m.trials,recent:m.recent,results:m.results,places:m.places,episodes:m.episodes||[],
    ...(m.findings?{findings:m.findings}:{}),...(m.lessons?{lessons:m.lessons}:{})}
  const recent=m.recent.slice(0,4)
  const results=m.results.filter(r=>r.count>1 || !recent.some(e=>e.time===r.time)).slice(0,4)
    .map(({action,item,want,target,name,count,successes,meanEnergy,meanHealth})=>({action,item,want,
        ...(action==='observe'||action==='drop'?{target}:{}),...(action==='use'?{name}:{}),count,successes,meanEnergy,meanHealth}))
  return {trials:m.trials,recent,results,places:m.places.slice(0,5),sequenceChange:m.block?.outcome}
}

export function stateOf(a){
  if(!a.alive)return 'Between lives'
  if(a.standby)return a.awaitingFirstRun?'Awaiting first run':'Standby'
  const wait=decisionWait(a)
  if(wait)return wait==='budget'?'At limit':wait==='queued'?'Queued':'Thinking'
  if(a.ready && !a.sequence && !a.queue.length)return 'Reflection'
  return 'Execution'
}
