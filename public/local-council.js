// All inputs are one resident's view. The proposal language is learned by
// looking at the council. A public account is testimony, never a new trial.
export const activityNames={
  gather:'gathering',eat:'eating',steal:'stealing',give:'giving',drop:'dropping items',
  craft:'crafting',store:'storing goods',withdraw:'withdrawing goods',share:'sharing knowledge',
  offer:'offering trades',accept:'accepting trades',say:'speaking',teach:'teaching',invent:'inventing',
  discover:'testing recipes',fight:'fighting',assault:'attacking villagers',guard:'standing guard',build:'building',work:'construction work',
  publish:'writing',read:'reading',move:'travelling',rest:'resting'
}
export const rewardClause=action=>'Reward '+activityNames[action]
const signed=x=>{const n=Number(x.toFixed(1));return (n>=0?'+':'')+n}
const limit=x=>Math.max(-1,Math.min(1,x))
const size=t=>t.count||1
const successes=t=>t.successes??Number(t.ok!==false)
const good=t=>t.item||(t.action==='gather'?Object.keys(t.gained||{})[0]:undefined)
const metrics=['energy','health','pleasure','suffering']
const relevant=(r,action,item)=>r.action===action && (!item || good(r)===item)

// The last mood in an older save isn't an average. Don't extrapolate it
// across a whole career. Keep the whole interval's energy and health costs.
function average(trials){
  const result={count:0,successes:0,moods:0,energy:0,health:0,pleasure:0,suffering:0}
  for(const t of trials){
    result.count+=size(t)
    result.successes+=successes(t)
    const moods=t.moodCount??(t.meanPleasure!=null?size(t):Number(t.pleasure!=null))
    result.moods+=moods
    for(const k of metrics){
      const mean=t['mean'+k[0].toUpperCase()+k.slice(1)]
      const n=k==='pleasure'||k==='suffering'?moods:size(t)
      result[k]+=mean!=null?mean*n:(t[k]||0)
    }
  }
  if(result.count)for(const k of metrics)result[k]/=result.count
  return result
}

function account(action,item,stats){
  const measured=stats.moods===stats.count?metrics:['energy','health']
  const changes=measured.filter(k=>Math.abs(stats[k])>=.05 || k==='energy').map(k=>signed(stats[k])+' '+k)
  return 'My averages ('+stats.count+' × '+activityNames[action]+(item?' / '+item:'')+') were '+changes.join(', ')+'.'
}

// Read only a matching, bounded numeric claim. Free-form prose cannot issue
// commands, alter a proposal's subject or supply a recipe through a ballot.
function claim(text,action,item){
  const m=text?.match(/^My averages \((\d{1,8}) × ([a-z ]+)(?: \/ ([a-z]+))?\) were ((?:[+-]\d{1,3}(?:\.\d)? (?:energy|health|pleasure|suffering)(?:, )?){1,4})\./)
  if(!m || !Number(m[1]) || m[2]!==activityNames[action] || m[3]!==item)return
  const result={count:Number(m[1]),energy:0,health:0,pleasure:0,suffering:0}
  for(const [,value,key] of m[4].matchAll(/([+-][\d.]+) (\w+)/g))result[key]=Number(value)
  return result
}

const brief=(a,b)=>a.length+b.length<160?a+' '+b:a
const trust=(role,score)=>'My trust in the '+role+' is '+signed(score*100)+'/100.'
const standings=view=>'I have '+view.energy+' energy and '+view.health+' health.'
const canScope=new Set(['eat','gather','give','steal','drop','store','withdraw','craft'])
const services={travel:'move',meals:'eat',rest:'rest'}
const events={assaulted:'assault',witness:'assault',robbed:'steal',received:'give',guarded:'guard',protected:'guard',talk:'say',
  shared:'share',replied:'publish',recipe:'publish',taught:'teach',trade:'accept',built:'work'}
const contains=(text,action)=>text?.split('.')[0].split(/\W+/).includes(action)

export function civicChoices(view,records,opinion,book,option,draw,{kindness,care,alarm,incentive,costOf,rumors=[]}){
  const {pending=[],active=[],titles:offices=[]}=book
  const recent=view.learning?.recent||[]
  const council=view.observations?.find(o=>o.kind==='council')
  const procedures=council?.procedures
  const worry=(view.traits?.neuroticism??50)/100
  const publicWeight=.15+.55*kindness
  const value=t=>limit((t.energy*(1+alarm)+t.health*(2.5+2*worry)+t.pleasure*.7-t.suffering*(.55+worry))/22)
  // Record only interactions I took part in. A relationship may be good or
  // bad for many reasons, so its score is not a measured effect of the act.
  const contacts=new Map()
  for(const [id,history] of Object.entries(view.exchanges||{})){
    const who=Number(id)
    for(const [kind,event] of Object.entries(history)){
      const action=events[kind]
      if(!action || !event.count || !opinion(who))continue
      if(!contacts.has(action))contacts.set(action,new Map())
      contacts.get(action).set(who,{...event,who,opinion:opinion(who)})
    }
  }

  function study(action,item,p){
    const trials=records.filter(t=>relevant(t,action,item))
    const stats=average(trials)
    // Include a known use of the harvest, not just its carrying cost.
    let returnOnTrip=0
    if(action==='gather')for(const trip of trials){
      const meal=records.find(t=>t.action==='eat' && t.item===good(trip) && !t.want && successes(t))
      if(meal)returnOnTrip+=successes(trip)*Math.max(0,meal.meanEnergy??meal.energy??0)/stats.count
    }
    const own=value({...stats,energy:stats.energy+returnOnTrip})*stats.count/(stats.count+1)
    // One speaker, one voice, however often their claim was repeated.
    const voices=new Map()
    const testimony=(author,t,confidence)=>{
      if(author==null || author===view.id || voices.has(author) || !(confidence>0))return
      voices.set(author,value(t)*Math.min(1,confidence)*size(t)/(size(t)+1))
    }
    const statement=claim(p?.reason,action,item)
    if(statement)testimony(p.author,statement,.5+.45*opinion(p.author))
    for(const row of rumors)if(relevant(row,action,item))testimony(row.author,row,row.trust)
    let gains=0,losses=0,total=0
    for(const x of voices.values()){
      if(x>.04)gains++
      if(x<-.04)losses++
      total+=x
    }
    const shared=total/Math.max(1,voices.size)
    const report=voices.size?'Other reports show gains ×'+gains+' and losses ×'+losses+'.':''
    const peers=[...(contacts.get(action)?.values()||[])].filter(r=>!item || r.item===item)
    const affinity=peers.reduce((sum,r)=>sum+r.opinion,0)/Math.max(1,peers.length)
    const ties=affinity*Math.min(1,.65+.13*peers.length)
    const history=peers.length?'My contacts ('+peers.length+' × '+activityNames[action]+') average '+signed(100*affinity)+'/100 in trust.':''
    const fact=stats.count && activityNames[action]?account(action,item,stats):standings(view)
    return {stats,own,shared,gains,losses,report,fact,returnOnTrip,ties,history,peers}
  }

  // Evaluate the same law in either direction. A repeal swaps the value of
  // keeping it, not the resident's opinion of the person requesting repeal.
  function assess(p){
    const prior=p.repeal
    const gain=costOf(book,prior,true),loss=costOf(book,prior)
    const interest=opinion(p.author)
    const seat=p.nomination
    const {gain:offer,cost:risk}=incentive(view,p)
    const facts=[]
    const add=(weight,text)=>{if(text)facts.push({weight,text})}
    let keep=0
    if(seat){
      const standing=opinion(seat.holder)
      keep=seat.holder===view.id?.6:standing*(.35+kindness)
      add(keep,seat.holder===view.id?'I would receive the benefit.':trust('nominee',standing))
    }
    const {obey,break:breach,gather}=p.criteria||{}
    const subjects=seat?[]:p.action==='charter'?[[obey,1],[breach,-1]]:[[p.action,p.required?1:-1]]
    for(const [action,sign] of subjects){
      if(!action)continue
      const data=study(action,action==='gather' && gather?gather.item:p.item,p)
      keep+=sign*(data.own+publicWeight*data.shared+data.ties)
      add(data.own,data.stats.count?data.fact:'')
      add(data.ties,data.history)
      add(data.shared*publicWeight,data.report)
      if(data.returnOnTrip)add(data.returnOnTrip/22,'I also gain energy from eating what I gather.')
    }
    if(gather?.store)keep+=study('store',gather.item).own
    const price=.35*(offer-risk*(.5+worry+alarm))
    keep+=price+.65*(gain-loss)
    add(price,price>0?'The reward matters to me.':'I risk a penalty.')
    if(gain!==loss)add((gain-loss)*.65,(gain>loss?'I received a reward under ':'I was penalized under ')+prior+'.')
    const bias=prior?-keep:keep
    const loyalty=interest*(.22+.62*kindness)
    add(loyalty,trust('proposer',interest))
    const score=bias+loyalty
    // Describe the most influential facts. Avoid citing an author whose
    // view played no part or declaring the effects of an untried activity.
    const ranked=facts.filter(f=>f.weight).sort((a,b)=>Math.abs(b.weight)-Math.abs(a.weight))
    const primary=ranked.find(f=>f.text.startsWith('My averages'))||ranked[0]
    const extra=ranked.find(f=>f!==primary)
    const text=primary?brief(primary.text,extra?.text||standings(view)):
      brief(standings(view),'I have little evidence either way.')
    return {score,keep:keep+loyalty,text,evidence:!!ranked.length}
  }

  for(const p of pending)if(p.myVote==='open'){
    const {score,text,evidence}=assess(p)
    const yes=score+(draw()-.5)*(.5-.24*care)>=0
    const urgency=1-Math.min(1,(p.secondsLeft??120)/120)
    option((evidence?1.95:.15)+care+Math.min(.95,Math.abs(score))+urgency-2*alarm,
      {action:'vote',target:p.id,want:yes?'yes':'no',text},text)
  }
  if(pending.some(p=>p.author===view.id))return
  if(!procedures && records.length>2)
    option(-.5+care-alarm,{action:'observe',target:'council'},'I’d like to know how rules are made here.')

  const motions=recent.filter(t=>['require','propose','nominate','repeal'].includes(t.action))
  function draft(stake,c,text){
    if(motions.some(t=>t.action===c.action && String(t.target)===String(c.target)))return
    if(council?.recent?.some(p=>p.author===view.id && p.status!=='passed' &&
      (p.reason===text || c.action==='repeal' && p.repeal===c.target)))return
    option(stake-1.6*alarm-.7*motions.length,{...c,text},text)
  }
  for(const law of [...active,...offices]){
    if(law.divine || law.repealable===false || pending.some(p=>p.repeal===law.id))continue
    const {keep,text}=assess({...law,nomination:law.holder!=null?law:undefined,repeal:law.id})
    if(keep<-.25)draft(-1-keep,{action:'repeal',target:law.id},text)
  }
  if(!procedures)return

  const reserved=[...offices,...pending.map(p=>p.nomination).filter(Boolean)]
  const advertised=Object.keys(services).filter(k=>procedures.nominate?.split(/\W+/).includes(k))
  const hold=(holder,name)=>reserved.some(t=>t.holder===holder || t.name?.toLowerCase()===name.toLowerCase())
  function nominate(holder,action,weight,why,need){
    if(!advertised.length)return
    const name='Delegate for '+activityNames[action]
    if(hold(holder,name))return
    // Choose among services the council actually listed. Familiar actions
    // and measured trips are clues to use, not advance knowledge of benefits.
    const uses=holder===view.id?records:(view.witnessed||[]).filter(t=>t.who===holder)
    const choices=advertised.flatMap(k=>uses.some(t=>t.action===services[k] || k==='travel' && t.travel>0)?[k,k,k]:[k])
    const want=choices[Math.floor(draw()*choices.length)]
    const item=need && procedures.nominate.includes('supply') && draw()<.5?need:undefined
    draft(weight,{action:'nominate',target:String(holder),name,...(item?{item}:{want})},why)
  }
  // Nominate a person one actually saw at this work, or oneself based on
  // a repeated activity. No village-wide rankings or hidden job classes.
  const seen=new Set()
  for(const event of view.witnessed||[]){
    const {who,action}=event
    const affinity=opinion(who)
    if(affinity<=0 || !activityNames[action] || seen.has(who))continue
    seen.add(who)
    nominate(who,action,-1.7+affinity*(.4+kindness),
      brief('I saw the nominee '+action+'.',trust('nominee',affinity)))
  }
  const policies=[...active,...pending]
  const explored=new Set()
  for(const t of [...records,...Array.from(contacts.keys(),action=>({action}))]){
    const action=t.action
    if(!activityNames[action] || !successes(t))continue
    const item=canScope.has(action)?good(t):undefined
    const topic=action+'|'+(item||'')
    if(explored.has(topic))continue
    explored.add(topic)
    const data=study(action,item)
    const {stats,own,shared,gains,losses,fact,report,ties,history,peers}=data
    if(stats.count<2 && !peers.length)continue
    if(!explored.has(action)){
      explored.add(action)
      const need=action==='eat' && item && own>0 &&
        records.some(r=>relevant(r,'gather',item) && successes(r))?item:undefined
      if((need || t.travel || Object.values(services).includes(action)) && stats.successes>=3)
        nominate(view.id,action,-2.25+Math.min(.85,stats.successes*.065)-kindness*.4,
          brief(fact,'I would receive the benefit.'),need)
      for(const peer of peers)if(peer.opinion>.12 && !seen.has(peer.who)){
        nominate(peer.who,action,-1.7+peer.opinion*(.4+kindness),brief(history,trust('nominee',peer.opinion)))
        seen.add(peer.who)
      }
    }
    const busy=policies.some(l=>l.action===action && (!l.item || !item || l.item===item) ||
      l.criteria?.obey===action || l.criteria?.break===action)
    if(busy)continue
    const stake=own+publicWeight*shared+ties
    const first=stats.count?fact:history
    const second=stats.count && history?history:report
    const text=second?brief(first,second):first
    // An energetic investment is not a loss by itself. A limit needs
    // evidence of actual injury, social harm or corroborating bad outcomes.
    const harm=stats.health< -1 || ties<-.3 || (losses>gains && shared<-.06)
    if(harm && stake<-.2 && contains(procedures.propose,action)){
      const motion={action:'propose',target:action}
      if(item)motion.item=item
      draft(-1.75-stake+care*.6,motion,text)
    }
    // Enjoying something oneself is evidence for doing it again. It cannot
    // by itself justify a collective duty. A voluntary alternative can still
    // compete with compulsion, or the resident can leave things alone.
    const supported=ties>.1 || gains && shared>0 && own>.05
    if(stake<=.09 || !supported || item)continue
    if(procedures.charter && contains(procedures.propose,action)){
      draft(-1.5+stake+.25*kindness,{action:'propose',target:'charter',item:action,
        name:rewardClause(action)},text)
    }
    if(!losses && (gains || peers.length>1) && contains(procedures.require,action))
      draft(-1.95+stake+.5*care+.15*kindness,{action:'require',target:action},text)
  }
}
