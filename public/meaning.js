import {roster} from './roster.js'
import {feelings} from './experience.js'
import {visible} from './visibility.js'
import {localMeaning} from './meaning-local.js'

export const MEANING_DAYS=30
const dayAt=t=>1+Math.floor((540+Math.floor(t*3+1e-8))/1440)
const begin=(day,a)=>({day,startLife:a.lives,experiences:{}})
const clean=(value,n)=>typeof value==='string'?Array.from(value.replace(/[\s\p{Cc}\p{Bidi_Control}]+/gu,' ').trim())
  .slice(0,n).join('').replace(/\p{Cs}/gu,'').trimEnd():''
const receiving={
  assault:'attacked',sawAssault:'witnessedAttack',theft:'robbed',gift:'received',trade:'trade',say:'heard',share:'learned',
  teach:'learned',guard:'protected',danger:'guard',offer:'offer',publish:'reply'
}

// Keep one first-hand example and a count for each kind of experience.
// Neither the shared diary nor the observer's journal is an input.
function keep(current,kind,text,peer,time){
  const records=current.experiences
  records[kind]={kind,time,text:clean(text,200),count:(records[kind]?.count||0)+1,
    ...(peer?{peer:peer.name}:{})}
}

export function prepareMeaning(w,a){
  if(a.meaning)return a.meaning
  const day=dayAt(w.time),current=begin(day,a)
  // Older saves can recover today's surviving direct interactions. Never
  // infer a whole earlier day, or let a patient learn who saw them collapse.
  for(const e of (w.events||[]).slice().reverse()){
    if(dayAt(e.time)!==day || e.type==='join')continue
    if(e.agentId===a.id)keep(current,e.type,e.text,w.agents[e.otherId],e.time)
    else if(e.otherId===a.id && receiving[e.type])keep(current,receiving[e.type],e.text,w.agents[e.agentId],e.time)
  }
  return a.meaning={current,entries:[],pending:[]}
}

export function personalEvent(w,a,kind,text,b){
  const {current}=prepareMeaning(w,a)
  if(kind==='join')return
  keep(current,kind,text,b,w.time)
  if(b)heardEvent(w,b,kind,text,a)
  if(kind==='house'){
    const site=w.houses.find(h=>h.id===a.construction?.id)
    if(site)for(const id of Object.keys(site.contributors)){
      const worker=w.agents[id]
      if(worker!==a && !worker.departed && (!w.discovery || visible(w,worker,site)))keep(prepareMeaning(w,worker).current,kind,
        worker.name+' helped finish house '+site.id+' with '+a.name+'.',a,w.time)
    }
  }
}

// Broadcasts have many listeners but only one public event. Each person
// who actually heard it may recall the words and who spoke them.
export function heardEvent(w,listener,kind,text,speaker){
  if(listener!==speaker && receiving[kind])
    keep(prepareMeaning(w,listener).current,receiving[kind],text,speaker,w.time)
}

// A long day of harvesting shouldn't crowd a single encounter or decision
// off the page. Balance domains and show the actual events in time order.
const domains=[
  ['death','shock','distress','relief','respawn','danger','flee','fight','attacked','witnessedAttack','assault'],
  ['robbed','received','theft','protected','trade','gift','guard','offer'],
  ['house','build','work','invent','craft'],
  ['learned','discover','teach','share','read','insight'],
  ['ruling','sanction','violation','reward','proposal','vote'],
  ['reply','publish','heard','say'],
  ['goal','explore'],
  ['eat','gather','drop','ration']
]

function summarize(w,a,day,current){
  const {pleasure,suffering}=feelings(w,a)
  const health=Math.ceil(a.health),energy=Math.ceil(a.energy)
  const byKind=current.experiences
  const chosen=new Set()
  for(const group of domains){
    const first=group.find(kind=>byKind[kind])
    if(first)chosen.add(byKind[first])
  }
  const recent=Object.values(byKind).sort((x,y)=>y.time-x.time)
  for(const e of recent)if(chosen.size<8)chosen.add(e)
  if(!chosen.size){
    const status=a.alive?'with '+energy+' energy and '+health+' health':'between lives'
    chosen.add({kind:'quiet',text:a.name+' ended the day '+status+'.',time:w.time,count:1})
  }
  return {day,time:w.time,startLife:current.startLife,life:a.lives,health,energy,pleasure,suffering,
    experiences:[...chosen].sort((x,y)=>x.time-y.time)}
}

function enter(book,day,answer,source,model){
  const text=clean(answer?.text,240)
  const ref=answer?.experience
  if(!text || typeof ref!=='string' || !/^[1-8]$/.test(ref))return false
  const event=day.experiences[Number(ref)-1]
  if(!event || book.entries.some(e=>e.day===day.day))return false
  book.entries.push({day:day.day,time:day.time,life:day.life,text,source,
    kind:event.kind,evidence:event.text,...(source==='Codex'?{model}:{} )})
  book.entries.sort((x,y)=>y.day-x.day)
  return true
}

export function closeMeaningDay(w,day){
  for(const a of roster(w)){
    const book=prepareMeaning(w,a)
    if(book.current.day>day)continue
    const current=book.current.day===day?book.current:begin(day,a)
    const closed=summarize(w,a,day,current)
    book.current=begin(day+1,a)
    book.entries=book.entries.filter(e=>day-e.day<MEANING_DAYS)
    book.pending=book.pending.filter(e=>day-e.day<MEANING_DAYS)
    if(w.decisionMode==='codex' || a.controlled){
      book.pending.push(closed)
    }else{
      enter(book,closed,localMeaning(a,closed,book.entries[0]),'Local')
    }
  }
}

// A response is tied to the day that was in the request. An in-flight
// decision that crosses midnight cannot accidentally sign the next page.
export function acceptMeaning(a,day,answer,model){
  const book=a.meaning,first=book?.pending[0]
  if(!first || first.day!==day || !enter(book,first,answer,'Codex',model))return false
  book.pending.shift()
  return true
}

export function meaningSnapshot(a){
  const book=a.meaning,due=book?.pending[0]
  // Offline prose is a demo. Keep it out of the model's personal beliefs.
  const prior=book?.entries.find(e=>e.source==='Codex' && (!due || e.day<due.day))
  if(!due && !prior)return
  const result={}
  if(prior)result.previous={day:prior.day,text:prior.text,evidence:prior.evidence}
  if(due){
    const {day,startLife,life,health,energy,pleasure,suffering,experiences}=due
    result.due={day,startLife,life,health,energy,pleasure,suffering,
      experiences:experiences.map(({text,kind,count,peer},i)=>({id:String(i+1),kind,text,count,peer}))}
  }
  return result
}

export const meaningRules='Alongside your action, complete lifeMeaning for the finished day in meaning.due. In text, briefly express in the first person what gave your life meaning that day and why, in your own words (up to 240 characters). You may be uncertain or change your mind. Ground it in an experience from that day and set experience to its exact string id. Your words are personal, separate from speech, goals and commands. You are free to choose your next action.'
