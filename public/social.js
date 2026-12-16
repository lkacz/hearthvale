// Observer data only. No decisions, perceptions or random draws depend on it.
// The village clock starts at 09:00 and advances 3 minutes per simulated second.
import {roster} from './roster.js'

export const HOUR=20,DAY=24*HOUR
export const socialGroups={
  pro:['gift','feast','publicStore','guard','teach','lesson','tip'],
  coop:['trade','house'],
  anti:['theft','assault'],
  other:['say','broadcast','offer','decline','withdrawOffer','book','post','reply','read','proposal','vote']
}
const groupFor=Object.fromEntries(Object.entries(socialGroups).flatMap(([group,keys])=>keys.map(k=>[k,group])))
export const EXAMPLES=8
const round=n=>Math.round(n*1e9)/1e9
const bucket=from=>({from,to:from,life:0,counts:{},effects:{}})
const hour=t=>Math.floor(t/HOUR)
const day=t=>Math.floor((t+9*HOUR)/DAY)
const add=(counts,key,n=1)=>counts[key]=(counts[key]||0)+n

// The older event log can lose its first entries in minutes. A legacy save
// therefore starts a new, dated observation period even when the log is full.
export function prepareSocial(w){
  return w.social??={total:bucket(w.time),hours:[bucket(w.time)],days:[bucket(w.time)],people:{},examples:{}}
}
function bin(rows,t,index,limit){
  if(index(rows.at(-1).from)!==index(t)){
    rows.at(-1).closed=true
    rows.push(bucket(t))
    if(rows.length>limit)rows.shift()
  }
  return rows.at(-1)
}
function person(s,id){
  return s.people[id]??={life:0,pro:0,coop:0,anti:0,other:0,robbed:0}
}

// Integrate over [from,to) using the living population before this tick.
// Residents awaiting a model decision are still alive in the village.
export function socialTime(w,to){
  const s=prepareSocial(w)
  let t=w.time,living=0
  if(to<=t)return
  for(const a of roster(w))if(a.alive){
    living++
    const row=person(s,a.id)
    row.life=round(row.life+(to-t))
  }
  while(t<to){
    const end=Math.min(to,(hour(t)+1)*HOUR)
    const exposure=(end-t)*living
    for(const row of [s.total,bin(s.hours,t,hour,48),bin(s.days,t,day,31)]){
      row.life=round(row.life+exposure)
      row.to=end
    }
    t=end
  }
  // An instantaneous action at 10:00 belongs to the new hour.
  bin(s.hours,to,hour,48)
  bin(s.days,to,day,31)
}

// Direct, group and civic actions count once each. Outcomes are recorded in
// separate counters, never as an extra interaction. No free text is scored.
function classify(type,b,d){
  switch(type){
    case 'gift':case 'theft':case 'assault':case 'trade':case 'guard':case 'teach':case 'withdrawOffer':
      return b?type:null
    case 'proposal':case 'vote':return type
    case 'say':return b?'say':d?.listeners?'broadcast':null
    case 'offer':return d?.declined?'decline':'offer'
    case 'eat':return d?.recipients?.length?'feast':null
    case 'store':return d?.shared?'publicStore':null
    case 'share':return d?.recipients?.length?(d.knowledge==='recipe'?'lesson':'tip'):null
    case 'house':return d?.participants?.length>1?'house':null
    case 'publish':return ['book','post','reply'].includes(d?.entry)?d.entry:null
    case 'read':return d?.firstRead && Number.isInteger(d.author)?'read':null
    default:return null
  }
}
export function socialEvent(w,a,type,b,d){
  if(type==='read' && a.id===d?.author)return
  const key=classify(type,b,d)
  const shield=type==='danger' && b && d?.prevented>0
  if(!key && !shield)return
  const s=prepareSocial(w),t=w.time
  const rows=[s.total,bin(s.hours,t,hour,48),bin(s.days,t,day,31)]
  for(const row of rows){
    row.to=t
    if(shield){
      add(row.effects,'blocks')
      add(row.effects,'savedHP',d.prevented)
      continue
    }
    add(row.counts,key)
    if(key==='assault'){
      add(row.effects,'lostHP',d?.damage||0)
      add(row.effects,'witnesses',d?.witnesses||0)
    }
    if(key==='theft' && d?.lastFood)add(row.effects,'lastFood')
    if(key==='gift' && d?.emergency)add(row.effects,'emergency')
    if(key==='feast')add(row.effects,'fed',d.recipients.length)
    if(key==='lesson')add(row.effects,'learned',d.recipients.length)
    if(key==='house')add(row.effects,'builders',d.participants.length)
  }
  if(!key)return
  // Participation in a mutual exchange or a build is credited to every
  // contributor, independently of who happened to emit the completion event.
  const others=key==='house'?d.participants.filter(id=>id!==a.id):
    d?.recipients??(b?[b.id]:key==='read'?[d.author]:[])
  const group=groupFor[key]
  person(s,a.id)[group]++
  if(group==='coop')for(const id of others)person(s,id).coop++
  if(key==='theft')person(s,b.id).robbed++
  if(key==='assault'){
    add(person(s,a.id),'assaults')
    add(person(s,b.id),'attacked')
  }
  const examples=s.examples[key]??=[]
  s.sequence=(s.sequence||0)+1
  const example={at:t,id:a.id,order:s.sequence}
  if(others.length)example.others=others.slice(0,5)
  if(others.length>5)example.more=others.length-5
  if(d?.item)example.item=d.item
  if(d?.want)example.want=d.want
  if(d?.houseId)example.site=d.houseId
  if(d?.listeners)example.listeners=d.listeners
  if(key==='assault'){
    example.damage=d?.damage||0
    example.witnesses=d?.witnesses||0
  }
  examples.unshift(example)
  if(examples.length>EXAMPLES)examples.pop()
}

export const groups=Object.keys(socialGroups)
const sum=values=>values.reduce((n,v)=>n+v,0)
export function socialStats(row){
  const hours=(row.to-row.from)/HOUR,personHours=row.life/HOUR
  const counts=groups.map(g=>sum(socialGroups[g].map(k=>row.counts[k]||0)))
  const total=sum(counts)
  const rates=count=>({count,share:total?100*count/total:null,perHour:hours?count/hours:null,
    perPerson:personHours?count/personHours:null})
  const all=rates(total)
  const metrics=Object.fromEntries(groups.map((g,i)=>[g,rates(counts[i])]))
  return {...row,hours,personHours,mean:hours?personHours/hours:null,all,...metrics}
}
export function socialPeriod(s,period){
  if(period==='hour')return s.hours.at(-1)
  if(period==='today')return s.days.at(-1)
  if(period==='yesterday')return s.days.at(-2)
  if(period==='week'){
    const rows=s.days.slice(-7),result=bucket(rows[0].from)
    for(const row of rows){
      result.to=row.to
      result.life+=row.life
      for(const field of ['counts','effects'])for(const [k,v] of Object.entries(row[field]))add(result[field],k,v)
    }
    return result
  }
  return s.total
}

export function socialExamples(s,row,group){
  return Object.entries(s.examples).flatMap(([key,events])=>{
    if(group && groupFor[key]!==group)return []
    return events.filter(e=>e.at>=row.from && (e.at<row.to || (!row.closed && e.at===row.to)))
      .map(e=>({...e,key,group:groupFor[key]}))
  }).sort((a,b)=>b.at-a.at || b.order-a.order)
}

// Locale-independent columns and decimal points for reproducible comparisons.
export function socialCSV(s){
  const metrics=['count','perHour','perPerson','share']
  const reasons=Object.keys(groupFor)
  const fields=['all',...groups]
  const effects=['emergency','fed','learned','builders','blocks','savedHP','lastFood','lostHP','witnesses']
  const lines=[['period','start_seconds','end_seconds','village_hours','person_hours','mean_alive',
    ...fields.flatMap(g=>metrics.map(m=>g+'_'+m)),...reasons,...effects]]
  for(const [name,rows] of [['total',[s.total]],['day',s.days],['hour',s.hours]])for(const row of rows){
    const r=socialStats(row)
    lines.push([name,r.from,r.to,r.hours,r.personHours,r.mean,...fields.flatMap(g=>metrics.map(m=>r[g][m])),
      ...reasons.map(k=>r.counts[k]||0),...effects.map(k=>r.effects[k]||0)])
  }
  return lines.map(line=>line.map(v=>typeof v==='number'?round(v):v).join(',')).join('\r\n')+'\r\n'
}
