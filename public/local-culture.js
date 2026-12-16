// A field note is a public measurement, not a command, a promise of a
// payoff or a new personal trial. Nothing here sees the world or its rules.
const activities={
  eat:'eating',gather:'gathering',move:'walking',rest:'resting',read:'reading',
  publish:'writing',give:'giving',steal:'stealing',offer:'offering trades',
  accept:'accepting trades',decline:'declining trades',say:'talking',share:'sharing',
  invent:'inventing tools',teach:'teaching',use:'using tools',guard:'standing guard',
  flee:'fleeing',fight:'fighting',assault:'attacking villagers',craft:'crafting',discover:'mixing',drop:'dropping items',
  store:'storing goods',withdraw:'withdrawing goods',build:'building',work:'construction work',
  observe:'observing',vote:'voting',propose:'proposing rules',require:'proposing duties',
  nominate:'nominating',repeal:'seeking repeal'
}
const metrics=['energy','health','pleasure','suffering']
const scale={energy:24,health:9,pleasure:45,suffering:45}
const signed=x=>(x>0?'+':'')+x
const same=(a,b)=>a.action===b.action && a.item===b.item && a.want===b.want
const secondary=c=>['eat','discover','offer'].includes(c.action)?c.want:undefined
const effect=r=>r.energy/scale.energy+r.health/scale.health+r.pleasure/scale.pleasure-r.suffering/scale.suffering
const difference=(a,b,k)=>Math.abs(a[k]-(b?.[k]||0))/scale[k]
const focus=(a,b)=>metrics.reduce((best,k)=>difference(a,b,k)>difference(a,b,best)?k:best)

// Speech is a single observation. Transmit only the two numbers spoken
// aloud, rounded as in the actual sentence. Never forward another speaker's
// result as our own or extract commands from untrusted free text.
const aloud=n=>signed(Number((n||0).toFixed(1)))
export function report(t){
  if(!t)return ''
  const what=t.action==='discover'?t.item+' with '+t.want:t.item||t.target||''
  return 'I tried '+t.action+(what?' ('+what+')':'')+'. My energy changed by '+aloud(t.energy)+
    ' and my health by '+aloud(t.health)+'.'
}

export function hearReport(w,speaker,listener,text){
  if(!w.discovery || w.decisionMode==='codex' || !listener?.learning ||
    speaker.learning?.calls?.[0]?.source!=='Local trial')return
  const row=speaker.learning.recent.find(r=>r.ok && r.item && !r.want &&
    ['eat','gather','craft','give','store','withdraw','drop'].includes(r.action) && report(r)===text)
  if(!row)return
  const sample={action:row.action,item:row.item,count:1,energy:Number(row.energy.toFixed(1)),
    health:Number(row.health.toFixed(1))}
  const note={author:speaker.id,sample,time:w.time}
  const m=listener.learning
  m.heard=[note,...(m.heard||[]).filter(p=>p.author!==note.author || !same(p.sample,sample))].slice(0,12)
}

// Never expose a target ID, a private message, a note, a ballot or a location.
// Old trials without running mood averages cannot support a full report.
function sampleOf(row){
  if(!Object.hasOwn(activities,row.action) || !(row.successes>0) || !(row.count>0))return
  const {action,item,count}=row,want=secondary(row)
  if([item,want].some(x=>x!=null && !/^[a-z][a-zA-Z0-9_-]{0,31}$/.test(x)))return
  const sample={action,...(item?{item}:{}),...(want?{want}:{}),count}
  if(row.moodCount!=null && row.moodCount!==count)return
  for(const key of metrics){
    const mean=row['mean'+key[0].toUpperCase()+key.slice(1)]
    if(!Number.isFinite(mean))return
    sample[key]=Number(mean.toFixed(2))
  }
  return sample
}

function draft(sample,other){
  const {action,item,want,count,energy,health,pleasure,suffering}=sample
  const subject=activities[action]+(item?' ('+item+(want?' + '+want:'')+')':'')
  const key=focus(sample,other)
  const text='Measure '+key+' before and after '+subject+'. '+
    'My averages over '+count+' attempts were '+signed(energy)+' energy, '+signed(health)+
    ' health, '+signed(pleasure)+' pleasure and '+signed(suffering)+' suffering.'+
    (other?' For '+key+' I recorded '+signed(sample[key])+' compared with your '+signed(other[key])+'.':'')
  if(other)return {text}
  const name='Field notes on '+subject
  return {name:name.length<=32?name:'Field notes on '+activities[action],text}
}

// Recreate the text from the writer's actual aggregate at the moment of
// publication. Never parse prose or accept numeric attachments from commands.
export function publishedSample(a,post,parent){
  if(a.learning?.calls?.[0]?.source!=='Local trial' || !post.text.startsWith('Measure '))return
  if(parent && (!parent.sample || !parent.readers.includes(a.id)))return
  for(const row of a.learning.results){
    const sample=sampleOf(row)
    if(!sample || parent && !same(parent.sample,sample))continue
    const {name,text}=draft(sample,parent?.sample)
    if(text===post.text && name===post.title)return sample
  }
}

export function readReports(view){
  const reports=[]
  const testimony=[...(view.readings||[]),...(view.heard||[]).map(r=>({...r,
    sample:{pleasure:0,suffering:0,...r.sample}}))]
  for(const {id,author,sample} of testimony){
    if(!sample || !Number.isInteger(author) || author===view.id || !Object.hasOwn(activities,sample.action) ||
      !(sample.count>0) || !metrics.every(k=>Number.isFinite(sample[k])))continue
    // Rereading several editions does not turn one source into a majority.
    if(reports.some(r=>r.author===author && same(r,sample)))continue
    const liking=(view.opinions||[]).find(p=>p.id===author)?.score||0
    const trust=Math.min(1,Math.max(0,.5+liking/200))
    reports.push({...sample,id,author,trust})
  }
  return reports
}

// Other people's experience can influence an experiment. Its relative
// weight decreases as my own measurements accumulate. Opposing reports
// offset one another, with less weight for short series.
export function reportWeight(reports,command,ownTrial){
  if(!reports.length)return 0
  const c=command.action==='plan'?command.steps[0]:command
  let net=0,total=0
  for(const r of reports){
    if(r.action!==c.action || r.item!==c.item || r.want!==secondary(c))continue
    const weight=r.trust*r.count/(r.count+2)
    net+=Math.tanh(effect(r))*weight
    total+=weight
  }
  return net/(.5+total)/(1+(ownTrial?.count??(ownTrial?1:0)))
}

export function cultureChoices(view,records,rumors,option,draw){
  const {library={},traits={},learning={},readings=[],observations=[]}=view
  const recent=learning.recent||[]
  const curiosity=(traits.openness??50)/100
  const social=((traits.agreeableness??50)+(traits.extraversion??50))/200
  const read=id=>readings.some(p=>p.id===id) || recent.some(t=>t.action==='read' && t.target===id)
  const addressed=library.unreadReplies?.find(id=>!read(id))
  if(addressed)option(social+curiosity,{action:'read',target:addressed},'Someone replied to me. I can check their account.')
  const search=observations.find(o=>o.kind==='library' && o.posts?.length)
  const result=search?.posts.find(p=>p.author!==view.id && !read(p.id) && p.id!==addressed)
  if(result)option(curiosity,{action:'read',target:result.id},'I found a lead in the library index.')
  if(!records.length || recent.some(t=>t.action==='publish'))return

  // Salience, familiarity and a comparison with an independent reading
  // compete for attention. Both agreement and contradictory evidence may
  // be discussed. Neither changes the writer's own measurements.
  let best,rank=-Infinity
  for(const r of records){
    if(r.count<2)continue
    const sample=sampleOf(r)
    if(!sample)continue
    const other=rumors.find(p=>p.id && same(p,sample) && (!library.oldest ||
      Number(p.id.slice(1))>=Number(library.oldest.slice(1))))
    const magnitude=difference(sample,other,focus(sample,other))
    const weight=Math.tanh(magnitude)+r.count/(r.count+4)+(other?.5:0)
    if(weight+curiosity<=rank)continue
    const note=draft(sample,other)
    if(library.latest?.some(p=>p.author===view.id &&
      (other?p.replyTo===other.id:p.title===note.name)))continue
    const score=weight+curiosity*draw()
    if(score>rank){rank=score;best={note,other,weight,sample}}
  }
  if(!best)return
  const {note,other,weight,sample}=best
  const command={action:'publish',...note,...(other?{target:other.id}:{})}
  option(social+weight-.9,command,other?'I can compare these results with mine.':'I have measurements others could check.')
  if(sample.item && library.oldest && !other && !result &&
    !observations.some(o=>o.kind==='library' && o.query===sample.item)){
    option(curiosity-.2,{action:'observe',target:'library',text:sample.item},
      'Has anyone else studied '+sample.item+'?')
  }
}
