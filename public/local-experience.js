import {setting} from './decision-parameters.js'

// Experience-based preferences for the browser simulation. The inputs are a
// single observation and that person's own measured episodes. No predictions
// here call the simulator or access its rules, registry of items, or RNG.
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
const trait=(v,k)=>(v.traits?.[k]??50)/100
const itemOf=t=>t.item??(t.action==='gather'?Object.keys(t.gained||{})[0]:undefined)
const compass=(x,y)=>Math.round(Math.atan2(y,x)*4/Math.PI+8)%8
const social=new Set(['say','share','give','teach','steal','assault','accept','decline','offer','guard'])
const same=(a,b)=>String(a??'')===String(b??'')
const polarity=(n,plus,minus)=>n>0?n*plus:n*minus

// Evaluate old consequences against current needs. Full energy or health
// leaves little room for a gain. A past injury is still relevant at full HP.
function outcome(v,t,fear){
  const fuel=clamp((setting(v,'demoHunger')-v.energy)/65),hurt=clamp(1-v.health/100)
  const e=polarity(Math.min(t.energy||0,100-v.energy),.04+.052*fuel,.031+.036*fuel)
  const h=polarity(Math.min(t.health||0,100-v.health),.09+.085*hurt,.10+.08*fear)
  const mood=polarity(t.pleasure||0,.027,.02)-polarity(t.suffering||0,.025+.018*fear,.025)
  const loss=t.ok===false?.65+.5*fear:0
  return clamp((e+h+mood)/(1+.024*(t.seconds||0))-loss,-4,3)
}

// A subsequent outcome is weaker evidence than a direct effect. A known
// product changing hands or being consumed is stronger than mere proximity.
// Never attribute a different life's recovery, or a gap in history, to it.
export function consequences(v){
  const past=v.learning?.episodes||[]
  const fear=trait(v,'neuroticism'),open=trait(v,'openness'),care=trait(v,'conscientiousness')
  const near=trait(v,'extraversion'),warm=trait(v,'agreeableness')
  const score=past.map(t=>outcome(v,t,fear))
  const buckets=new Map(),prices=new Map()
  // Generalise cautiously across attempts of the same kind. A bad run
  // reduces the appeal of an untested variant. Successful trials and time
  // can undo this preference. One failed experiment alone changes nothing
  // about *other* variants.
  const reliability=new Map()
  for(const t of v.learning?.results||[]){
    const r=reliability.get(t.action)||{completed:0,attempted:0}
    r.completed+=t.successes??Number(t.ok!==false)
    r.attempted+=t.count||1
    reliability.set(t.action,r)
  }
  const xy=v.xy||[0,0]
  const addValue=(item,value,weight)=>{
    const row=prices.get(item)||{weight:0,sum:0}
    row.weight+=weight
    row.sum+=weight*value
    prices.set(item,row)
  }
  for(let i=0;i<past.length;i++){
    const t=past[i]
    const age=1/(1+i/14)
    // Kernel regression: use the most similar known circumstances but
    // retain some evidence from other conditions when history is sparse.
    const distance=Math.abs(v.energy-(t.startEnergy??v.energy))/36+
      Math.abs(v.health-(t.startHealth??v.health))/42+
      (v.inside!=null && !!t.sheltered!==v.inside ? .6 : 0)+
      (v.night!=null && t.night!=null && t.night!==v.night ? .5 : 0)
    const relevance=age*(.13+.87*Math.exp(-distance))
    let later=0,weight=0
    if(t.ok!==false)for(let j=i-1;j>=0 && j>=i-setting(v,'demoHorizon');j--){
      const next=past[j]
      if(t.life!==next.life || next.time-t.time>48 ||
          next.time-(next.seconds||0)-past[j+1].time>1)break
      const linked=Object.keys(t.gained||{}).some(k=>next.lost?.[k])
      const discount=(linked?1:.27)*Math.pow(.53+.22*care,i-j-1)
      later+=discount*score[j]
      weight+=discount
    }
    later=clamp(later/Math.max(1,weight),-2,2)
    if(t.ok!==false){
      for(const k of Object.keys(t.lost||{}))addValue(k,score[i]+later*.6,age)
    }
    const group=buckets.get(t.action)||[]
    const direction=t.action==='move' && t.from && t.to?compass(t.to[0]-t.from[0],t.to[1]-t.from[1]):null
    group.push({t,relevance,direct:score[i],later,direction})
    buckets.set(t.action,group)
  }

  // Observation can prompt an experiment, never confer its outcome. Count
  // distinct demonstrators, so a single active neighbor can't create a crowd.
  const seen=new Map()
  for(const w of v.witnessed||[]){
    // Violent incidents have a separate, adjustable witness response.
    if(w.action==='assault' || w.who===v.id || !(w.time<=v.seconds) || v.seconds-w.time>50)continue
    const action=({gift:'give',theft:'steal'})[w.action]||w.action
    const others=seen.get(action)||new Map()
    const affinity=(v.opinions||[]).find(p=>p.id===w.who)?.score/100||0
    if(!others.has(w.who))others.set(w.who,{item:w.item,weight:(1-(v.seconds-w.time)/50)*(.5+affinity)})
    seen.set(action,others)
  }

  const itemValue=k=>{
    const row=prices.get(k)
    return row?clamp(row.sum/(.8+row.weight),-1.6,1.6):0
  }
  function evaluate(c,item){
    const {action,target,want}=c
    const heading=action==='move' && !target?compass(c.x-xy[0],c.y-xy[1]):null
    let n=0,total=0,direct=0,later=0
    for(const row of buckets.get(action)||[]){
      const {t,direction}=row
      if(!same(itemOf(t),item) || !same(t.want,want))continue
      if((social.has(action) || action==='drop' || action==='rest') && !same(target,t.target))continue
      if(action==='use' && t.name!==c.name)continue
      if(action==='move' && (heading!=null?heading!==direction:!same(target,t.target)))continue
      if(action==='observe' && !same(target,t.target))continue
      const factor=row.relevance
      total+=factor
      direct+=factor*row.direct
      later+=factor*row.later
      n++
    }
    const confidence=total/(.9+total)
    direct/=total||1
    later/=total||1
    let example=0
    const others=seen.get(action)
    if(others)for(const w of others.values()){
      if(!w.item || item===w.item)example+=w.weight
    }
    example=clamp(example,-1,1.35)*(.23+.52*near+.44*warm)*(1-confidence)
    let future=confidence*(.3+.65*care)*later
    // Work back from the observed use of a scarce input. This also covers
    // unfamiliar items, gifts, and items whose names weren't in the world
    // when the policy was written.
    if(['gather','withdraw','craft','steal'].includes(action))future+=itemValue(item)*.83
    if(['give','store','drop'].includes(action))future-=itemValue(item)*.45
    if(action==='offer')future+=.65*(itemValue(want)-itemValue(item))
    if(action==='move' && heading!=null && past.length){
      const visits=past.filter(t=>t.to && Math.hypot(t.to[0]-c.x,t.to[1]-c.y)<80).length
      future-=open*Math.min(2,visits*.5)
    }
    const r=reliability.get(action)
    const caution=r?Math.max(0,r.attempted-2*r.completed-1)/(4+r.attempted)*
      (1-confidence)*(1.55+fear-.85*open):0
    return {n,direct,confidence,future,example,caution}
  }
  return {evaluate,itemValue}
}

// Describe a result that actually entered the comparison. Focus on the
// largest relative change. A measurement is an association, not a cause.
const scales={energy:24,health:9,pleasure:45,suffering:45}
const signed=x=>{const n=Number(x.toFixed(1));return (n>0?'+':'')+n}
export function measuredReflection(choice,trial){
  const {action,item}=choice.command
  if(!['eat','gather','rest','read','craft','store','withdraw','work'].includes(action) ||
      choice.command.want || !trial || !(trial.count>=2) || trial.ok===false)return
  const subject=item||choice.item
  let largest=.1,focus
  for(const [key,scale] of Object.entries(scales)){
    if((key==='pleasure'||key==='suffering') && trial.moodCount!==trial.count)continue
    const mean=trial['mean'+key[0].toUpperCase()+key.slice(1)]
    const last=trial[key]
    if(!Number.isFinite(mean) || !Number.isFinite(last))continue
    const strength=Math.max(Math.abs(mean),Math.abs(last-mean))/scale
    if(strength<=largest)continue
    largest=strength
    focus='My '+key+' change for '+action+(subject?' ('+subject+')':'')+' averaged '+signed(mean)+
      ' over '+trial.count+' attempts. Last time I recorded '+signed(last)+'.'
  }
  return focus
}

// A compact record for the observer. Keep the actual contenders and their
// signed contributions, not fabricated dialogue or model reasoning.
export function choiceLabel(c,view){
  const {action,target,item,name,want,steps,x,y}=c.command
  const person=target!=null && (social.has(action) || action==='move' || action==='nominate') &&
    view.peers?.find(p=>String(p.id)===String(target))
  const label=steps?steps.map(s=>[s.action,s.item||s.target].filter(Boolean).join(' ')).join(' → '):
    [name||item||c.item,person?.name||target,want,x!=null?x+', '+y:null].filter(x=>x!=null).join(' · ')
  return {action,label:label.slice(0,86)}
}

export function summarizeChoice(choices,view){
  const rounded=x=>Math.round(x*100)/100
  return choices.slice().sort((a,b)=>b.final-a.final).slice(0,3).map(c=>{
    const {base,memory,future,social,terms,final,score,n}=c
    return {...choiceLabel(c,view),n,base:rounded(base),memory:rounded(memory),future:rounded(future),
      social:rounded(social),terms:rounded(terms),...(c.bias?{bias:rounded(c.bias)}:{}),
      draw:rounded(final-score),score:rounded(final)}
  })
}

// Hold opportunities and the exploration draw fixed, removing only the
// displayed adjustments. Other parts of the policy also use memory.
export function comparison(choices,choice,view){
  const result={}
  for(const key of ['social','experience']){
    const adjusted=c=>c.final-(key==='social'?c.social:c.memory+c.future)
    const other=choices.reduce((a,b)=>adjusted(b)>adjusted(a)?b:a)
    if(other===choice)continue
    const alt=choiceLabel(other,view),selected=choiceLabel(choice,view)
    if(alt.action!==selected.action || alt.label!==selected.label)result[key]=alt
  }
  return result
}
