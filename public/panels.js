import {roster} from './roster.js'
import {$,esc,icon,pixel,face,tint,stamp,cap} from './ui.js'
import {t,displayName} from './i18n.js'
import {language} from './language.js'
import {clock,sheltered,FOOD} from './sim.js'
import {lifetime,interactionCount} from './research.js'
import {socialPreview} from './social-view.js'
import {bondPreview,bondStatus} from './bond-view.js'
import {bondView} from './bonds.js'
import {recentAttack} from './conflict.js'
import {villagerCost,tokenCount} from './usage-view.js'
import {thoughtPreview} from './thoughts.js'
import {learningPreview} from './learning-view.js'
import {mindControls} from './plans-view.js'
import {meaningPreview} from './meaning-view.js'
import {nightPreview} from './night-view.js'
import {RECIPES,MEALS,FORMULAS,knownFormulas,MINERALS,recipeTier,foodEnergy} from './exchange.js'
import {readyToCraft,local} from './tech-view.js'
import {transportSlot} from './transport-view.js'
import {regionAt} from './frontier.js'
import {opinion} from './affinity.js'
import {titleOf,benefitsText,grantStatus} from './titles.js'
import {HOUSING} from './housing.js'
import {homeOf,homeLabel} from './residence.js'
import {home} from './land.js'
import {regionalStocks,workshops} from './economy-view.js'
import {survivalState} from './survival.js'
import {parameter} from './parameters.js'
import {decisionWait} from './waiting.js'
import {CAPACITY,feelings,packPossessions,expressionFor,recentTheft} from './experience.js'

export function totals(w) {
  const sums={apple:0,wood:0,stone:0,water:0}
  for(const n of w.nodes) {
    if(!home(n.x,n.y))continue
    const key=n.type==='water'||!FOOD[n.type]?n.type:'apple'
    if(Object.hasOwn(sums,key))sums[key]+=n.amount
  }
  return sums
}
function mean(w,key) {
  const people=roster(w)
  return Math.round(people.reduce((s,a)=>s+(a.alive?a[key]:0),0)/Math.max(1,people.length))
}
export function sample(w) {
  const data=w.history??=[]
  if(!data.length || w.time-data.at(-1).time>=5) {
    data.push({time:w.time,energy:mean(w,'energy'),health:mean(w,'health'),food:totals(w).apple})
    if(data.length>97) data.shift()
  }
}
function chart(data,field,color,max=100) {
  const points=data.map((p,i)=>(i*264/Math.max(1,data.length-1)).toFixed(2)+','+(58-54*Math.min(1,p[field]/max)).toFixed(2))
  if(data.length<2) points.push('264,'+points[0].split(',')[1])
  return `<svg class="chart" viewBox="0 0 264 60" aria-label="${field} history">
    <path d="M0 5H264M0 32H264M0 58H264" stroke="#394153" fill="none" stroke-dasharray="4 3"/>
    <polygon points="0,59 ${points.join(' ')} 264,59" fill="${color}" opacity=".09"/>
    <polyline stroke-linejoin="round" fill="none" points="${points.join(' ')}" stroke="${color}" stroke-width="2.5"/></svg>`
}
const meter=(value,color)=>`<div class="meter"><span style="width:${value}%;background:${color}"></span></div>`
const energyColor=v=>v<20?'#ff8b79':v<50?'#ffcb71':'var(--mint)'
const stat=(key,v,color,max=100)=>`<div class="stat"><div class="row split"><span class="row">${key}</span><b>${formatCount(v)}${max===100?'':' / '+max}</b></div>${meter(v*100/max,color)}</div>`
const section=(title,body)=>`<div class="section"><h3>${title}</h3>${body}</div>`
const empty=message=>`<p class="empty">${message}</p>`
const formatCount=v=>String(v>0 && v<1?1:Math.round(v))
const shockLabel=a=>a.shockLoss?'Shocked · −'+Number(a.shockLoss.toFixed(2))+' HP':'Shocked'
const attackLabel=e=>e.damage?'Attacked · −'+Number(e.damage.toFixed(2))+' HP':'Attacked'
function exhaustionPanel(w,a,wait){
  if(!a.alive || a.energy>0)return ''
  const rate=parameter(w,'exhaustion')
  if(!rate)return '<div class="crisis dying"><b>Collapsed</b><span>'+local(
    'No health loss from exhaustion. Food or water can restore energy.',
    'Wyczerpanie nie odbiera zdrowia. Jedzenie lub woda mogą przywrócić energię.')+'</span></div>'
  const seconds=Number((a.health/rate).toFixed(2))
  return `<div class="crisis dying"><b>Dying of exhaustion</b><span>${wait?'Exhaustion paused':'−'+rate+' HP/s'} · ${seconds}s${wait?' of active time':''} left without food or water</span></div>`
}
export function showRoster(w) {
  $('content').className='list'
  if(!roster(w).length){
    $('content').innerHTML=empty(local('The village is empty. Add a villager to begin a new chapter.','Wioska jest pusta. Dodaj mieszkańca, aby rozpocząć nowy rozdział.'))
    return
  }
  $('content').innerHTML=roster(w).map(a=>`<button data-person="${a.id}" class="person">
    ${face(a.id)}<span class="description"><strong>${a.name}${a.controlled?icon('terminal',14):''}<span class="office-badge" translate="no"></span></strong><small></small><span class="wait-extra"></span></span>
    <div class="power"><span>${pixel('energy',16)}<span class="numeric"></span></span>${meter(0,'var(--mint)')}</div>
  </button>`).join('')
  updateRoster(w)
}
const waitLabel={thinking:'Thinking · Codex',queued:'Queued · Codex',budget:'At limit · Codex',arrival:'Awaiting first run'}
function action(w,a,wait) {
  if(!a.alive) return 'Returning in '+Math.ceil(a.respawnAt-w.time)+'s'
  if(a.standby && a.ready)return waitLabel[wait] || 'On standby'
  if(a.sequence?.habit)return 'Habit '+a.sequence.round+' · '+a.action
  return waitLabel[wait] || a.action
}
export function updateRoster(w) {
  for(const el of $('content').children) {
    const a=w.agents[el.dataset.person]
    if(!a || a.departed)continue
    const wait=decisionWait(a)
    const loss=recentTheft(w,a)
    const attack=recentAttack(w,a)
    const condition=!a.alive?'':a.energy<=0?'dying':a.shockUntil>w.time?'shocked':attack?'attacked':loss?'robbed':''
    const label=condition==='dying'?(parameter(w,'exhaustion')?'Dying':'Collapsed')+' · '+formatCount(a.health)+' HP':
      condition==='shocked'?shockLabel(a):
      condition==='attacked'?attackLabel(attack):
      condition==='robbed'?'Robbed · −1 '+loss.item:action(w,a,wait)
    if(el.dataset.condition!==condition)el.dataset.condition=condition
    const expression=expressionFor(w,a)
    if(el.dataset.mood!==expression){
      el.dataset.mood=expression
      el.querySelector('.portrait').outerHTML=face(a.id,42,expression)
    }
    const description=el.querySelector('small')
    const badge=el.querySelector('.office-badge'),office=displayName(titleOf(w,a)?.rule.name)||''
    if(description.textContent!==t(label) || badge.textContent!==office || el.dataset.wait!==wait) {
      if(wait)el.dataset.wait=wait
      else delete el.dataset.wait
      // Keep urgent health and loss information visible during the wait.
      const extra=condition && wait?waitLabel[wait]:''
      description.textContent=label
      el.querySelector('.wait-extra').textContent=extra
      badge.textContent=office
      el.title=[a.name,office,label,extra].filter(Boolean).join(' · ')
    }
    const v=formatCount(a.energy)
    const number=el.querySelector('.numeric')
    if(number.textContent!==v) {
      number.textContent=v
      const bar=el.querySelector('.meter span')
      bar.style.width=v+'%'
      bar.style.background=energyColor(a.energy)
    }
    el.style.opacity=a.alive?'1':'.58'
  }
}
function records(items,verbatim=false) {
  return items.map(m=>`<div class="record"><time>D${clock(m).day} · ${stamp(m.time)}</time>${verbatim?'<span translate="no">'+esc(m.text)+'</span>':esc(m.text)}</div>`).join('')
}
function ties(w,a) {
  const bonds=bondView(w,a)
  const links=Object.keys({...a.ties,...a.affinities}).filter(id=>!w.agents[id]?.departed).map(id=>({
    id,...opinion(w,a,w.agents[id])
  })).sort((p,q)=>Math.abs(q.score)-Math.abs(p.score))
  return links.map(({id,score,reasons})=>{
    const e=a.ties[id]||{talks:0,gifts:0,trades:0}
    const disposition=score>0?'like':score<0?'dislike':'neutral'
    const harm=[e.lost && t('Stole from me ×'+e.lost),e.stole && t('I stole from them ×'+e.stole),
      e.attacked && local('Attacks on me','Ataki na mnie')+' ×'+e.attacked,e.attacks && local('My attacks','Moje ataki')+' ×'+e.attacks].filter(Boolean)
    return `<button data-person="${id}" class="relationship data">
      <span class="row">${face(+id,26)}${w.agents[id].name}</span>
      <span class="row small" title="Talks · Gifts · Trades">${pixel('chat',16)}${e.talks} ${pixel('heart',16)}${e.gifts} ${pixel('coin',16)}${e.trades}</span>
      <small translate="no" data-affinity="${disposition}"><b>${t(score>0?'Likes':score<0?'Dislikes':'Neutral')} · ${score>0?'+':''}${score}</b>
        ${bondStatus(bonds,+id)} ${reasons.map(r=>esc(t(r))).join(' ')}</small>
      ${harm.length?`<small translate="no">${harm.join(' · ')}</small>`:''}</button>`
  }).join('') || empty('No exchanges yet.')
}
function feelingMeters({pleasure,suffering,reasons},mean=false) {
  return `<div id="${mean?'means':'feelings'}" class="feeling-meters">
    ${stat(mean?'Mean pleasure':'Pleasure',pleasure,'var(--mint)')}
    ${stat(mean?'Mean suffering':'Suffering',suffering,'var(--red)')}
    ${reasons?.length?`<p class="small reasons">${esc(reasons.join(' · '))}</p>`:''}
  </div>`
}
function packSlots(bag) {
  const slots=Array.from({length:CAPACITY},(_,i)=>{
    const item=bag[i]?.item
    const label='Slot '+(i+1)+' · '+(item?esc(cap(item)):'Empty')
    return `<span role="listitem" aria-label="${label}" title="${label}"${item?' data-item="'+esc(item)+'"':''}>${item?pixel(item,20):''}</span>`
  })
  return `<div id="packSlots" class="row split data"><span>Pack <b>${bag.length} / ${CAPACITY}</b></span>
    <div role="list" aria-label="Inventory slots">${slots.join('')}</div></div>`
}
function pack(w,a,bag) {
  const storage=w.stores.flatMap(s=>s.slots.filter(u=>u.owner===a.id).map(u=>({...u,chest:s.name})))
  const groups=new Map()
  for(const {item,source,from} of bag) {
    const peer=w.agents[from]?.name
    const origin=({starting:'Starting pack',carried:'Carried',trade:'Traded',gift:'Gift',ration:'Title ration',shared:'Shared chest'})[source] || cap(source)
    const label=origin+(peer?(source==='trade'?' with ':' from ')+peer:'')
    const key=item+' '+label
    if(!groups.has(key))groups.set(key,{item,label,source,n:0})
    groups.get(key).n++
  }
  const rows=[...groups.values()].map(({item,label,source,n})=>
    `<div class="possession" data-source="${esc(source)}">${pixel(item,20)}<span>${esc(cap(item))} ×${n}</span><small>${esc(label)}</small></div>`).join('')
  const loss=a.losses?.[0]
  return section('Carrying · '+bag.length+' / '+CAPACITY,`<div id="possessions">${rows||empty('Empty pack.')}</div>
    <button class="outline" id="inspectStorage">${icon('chest',16)}In storage · ${storage.length}</button>
    ${storage.length?`<p class="small">${esc(storage.map(u=>u.item+' · '+u.chest).join(', '))}</p>`:''}
    ${loss?`<div class="last-loss"><small>Last theft · Life ${loss.life} · D${clock(loss).day} · ${stamp(loss.time)}</small>
      <button data-person="${loss.thief}">${face(loss.thief,23)}${esc(w.agents[loss.thief].name)} stole my ${esc(loss.item)}${icon('right',14)}</button></div>`:''}`)
}
function offerRows(w,id) {
  const label=k=>esc(k.replace(/^recipe:(.+)$/,'a $1 lesson'))
  return w.offers.filter(o=>id==null||o.to===id||o.from===id).map(o=>`<div class="record">${w.agents[o.from].name} offers ${label(o.item)} to ${w.agents[o.to].name} for ${label(o.want)} <span class="small">· ${Math.ceil(o.until-w.time)}s</span></div>`).join('')
}
function discoveryRecipes(w,a) {
  const known=a?knownFormulas(a):[...new Set(roster(w).flatMap(b=>b.recipes||[]))]
    .filter(item=>Object.hasOwn(FORMULAS,item)).map(item=>({item,ingredients:FORMULAS[item]}))
  if(!known.length)return empty(a?'No recipes learned yet.':'No villager has learned a recipe yet.')
  const rows=known.map(({item,ingredients,source,by,post,life})=>{
    const author=w.agents[by]?.name||'another villager'
    const origin=source==='discovered'?'Discovered':
      source==='shared'?'Taught by '+author:source==='trade'?'Traded with '+author:
      source==='library'?'Library · '+author+' · '+post:'Learned'
    const note=a?origin+(life?' · Life '+life:''):''
    const badge=a?(readyToCraft(w,a,item)?'Ready':''):
      roster(w).filter(b=>b.recipes?.includes(item)).length+' / '+roster(w).length
    return `<button class="recipe" data-blueprint="${item}" data-product="${esc(item)}" data-source="${esc(source)}">
      ${pixel(item,22)}<span>${esc(cap(item))}<small>${esc(ingredients.join(' + '))}</small>
      ${note?`<small>${esc(note)}</small>`:''}</span><b>${esc(badge)}${icon('right',13)}</b></button>`
  }).join('')
  return rows+(a?'':'<p class="small">Counts show how many villagers know each combination.</p>')
}
function recipes(w,a) {
  if(w.discovery===true)return discoveryRecipes(w,a)
  const known=a?(a.recipes||[]).filter(k=>Object.hasOwn(RECIPES,k)):Object.keys(RECIPES)
  const benefit={axe:'Gear · Wood',sword:'Gear',shield:'Protection',mill:'Milling',pump:'Irrigation',cart:'Travel'}
  const rows=known.map(k=>{
    const parts=RECIPES[k]
    const value=MEALS[k]?'+'+foodEnergy(w,k)+' energy':benefit[k] || (language()==='pl'?'Poziom ':'Level ')+recipeTier(k)
    const ready=a && readyToCraft(w,a,k)
    const students=roster(w).filter(b=>b.recipes.includes(k)).length
    return `<button class="recipe" data-blueprint="${k}">${pixel(k,22)}<span>${cap(k)}<small>${parts.join(' + ')}${a?'':' · '+value}</small></span><b>${a?(ready?'Ready · ':'')+value:students+' / '+roster(w).length}${icon('right',13)}</b></button>`
  }).join('')
  return rows+(a?'':'<p class="small">Counts show how many villagers know each combination. Every villager can also bake bread and make sleds.</p>')
}
export function detail(w,a,tracking) {
  const address=homeOf(w,a)
  const wait=decisionWait(a)
  const bag=packPossessions(a)
  const office=titleOf(w,a)
  const {fear,threat,low,vulnerable}=survivalState(w,a)
  const state=feelings(w,a)
  const concerns=[
    threat && 'Pursued by a '+threat.type,
    low && a.energy>0 && !state.reasons.includes('Low energy') && 'Low energy',
    vulnerable && !state.reasons.includes('Injured') && 'Wounded'
  ].filter(Boolean)
  const shock=a.alive && a.shockUntil>w.time
  const attack=recentAttack(w,a)
  const last=a.lastDeath
  const penalty=a.lastConsequence && (!a.lastViolation || a.lastConsequence.time>a.lastViolation.time ||
    (a.lastConsequence.daily && a.lastConsequence.time===a.lastViolation.time))?a.lastConsequence:a.lastViolation
  const tools=a.tools.map(tool=>`<details data-key="tool-${esc(tool.name)}"><summary><span translate="no">${esc(displayName(tool.name))}</span> · ${tool.uses} uses</summary>
    <pre>${tool.steps.map(c=>Object.values(c).map(esc).join(' ')).join('\n')}</pre></details>`).join('')
  const skills=Object.entries(a.learned).sort((a,b)=>b[1]-a[1]).map(([k,v])=>{
    const n=w.nodes.find(n=>n.id===k)
    return n?`<div class="row split data"><span>${cap(n.type)} · ${k} (${n.x}, ${n.y})</span><b>${v>0?'+':''}${v.toFixed(2)}</b></div>`:''
  }).join('')
  const offers=offerRows(w,a.id)
  return `<div class="detail-head row split"><button id="back">${icon('back',17)}All villagers</button>
    <div class="row"><button id="follow" class="mini ${tracking?'on':''}">${icon('focus',16)}${tracking?'Following':'Follow'}</button>
    <button id="removeVillager" class="icon" title="Remove villager" aria-label="Remove villager">${icon('remove',17)}</button></div></div>
    <div class="section"><div class="hero"${wait?' data-wait="'+esc(wait)+'"':''}>
      <button id="inspectAvatar" aria-label="Character preview" title="Character preview">${face(a.id,64,expressionFor(w,a,state))}<i>${icon('expand',12)}</i></button><div>
      <h2>${a.name}</h2><p class="small">Life ${a.lives} · ${a.controlled?'Codex':'Local demo'}</p><span>${esc(action(w,a,wait))}</span></div></div>
      ${wait==='arrival'?'<p class="small">Health and energy are paused. Select this villager for a Codex run or start the local demo.</p>':''}
      ${stat(pixel('energy',17)+'Energy',a.energy,energyColor(a.energy))}${stat(pixel('heart',17)+'Health',a.health,'#ff877d')}
      ${exhaustionPanel(w,a,wait)}
      ${attack?`<div class="crisis attacked"><b>${attackLabel(attack)}</b><span translate="no">${local('Initiator','Sprawca')} · ${esc(w.agents[attack.actor]?.name)}</span></div>`:''}
      ${shock?`<div class="crisis shocked"><b>${shockLabel(a)}</b><span>Saw ${(a.shockSources||[a.shockFrom]).map(id=>esc(w.agents[id].name)).join(', ')} in distress. Healing paused for ${Math.ceil(a.shockUntil-w.time)}s.</span></div>`:''}
      ${office?`<button id="inspectTitle">${icon('crown',19)}<span><b translate="no">${esc(displayName(office.rule.name))}</b>
        <span>${esc(benefitsText(office.rule))}</span>${office.rule.item?`<span>${esc(grantStatus(w,office))}</span>`:''}</span>${icon('right',15)}</button>`:''}
      ${packSlots(bag)}
      ${transportSlot(a)}
      ${feelingMeters(state)}
      ${mindControls(a)}
      ${bondPreview(w,a)}
      <button id="manageHome" class="outline" data-resident-home="${esc(address?.id)}">
        ${icon('home',17)}<span>${address?`<b>${esc(homeLabel(address.id))}</b>
          <small>+${parameter(w,'homePleasure')} pleasure · −${parameter(w,'homeSaving')}% night drain</small>`:'<b>No home</b>'}</span>
        ${address?'Manage':'Assign home'}${icon('right',14)}
      </button>
      ${penalty?`<button class="penalty${penalty.positive?' law-reward':''}">${pixel(penalty.positive?'coin':'heart',16)}${penalty.positive?'Last reward':penalty.deferred||penalty.summary==='No penalty'?'Last violation':'Last penalty'} · ${esc(penalty.summary||'−'+Number(penalty.loss.toFixed(2))+' HP')} · ${esc(penalty.rules.join(', '))}${icon('right',14)}</button>`:''}
      ${a.alive?`<div class="row split data" id="fear"><span>Fear of death</span><b data-fear="${fear}">${fear}</b></div>
        ${concerns.length?`<p class="small">${esc(concerns.join(' · '))}</p>`:''}`:''}
      <div class="row split data"><span>${regionAt(w.seed,a.x,a.y)}</span><span class="small">${Math.round(a.x)}, ${Math.round(a.y)}</span></div>
      <div class="chips">
        ${a.guardUntil>w.time?'<span class="chip good">Guarding · '+Math.ceil(a.guardUntil-w.time)+'s</span>':''}
        ${a.webbedUntil>w.time?'<span class="chip">Webbed · '+Math.ceil(a.webbedUntil-w.time)+'s</span>':''}
        ${sheltered(w,a)?'<span class="chip good">Sheltered</span>':''}
        ${a.hydratedUntil>w.time?'<span class="chip good">Hydrated · '+Math.ceil(a.hydratedUntil-w.time)+'s</span>':''}
        ${a.sledRemaining>0?'<span class="chip good">Sled · '+Math.ceil(a.sledRemaining)+' px</span>':''}
      </div>
    </div>
    ${w.discovery?learningPreview(a):''}
    ${meaningPreview(w,a)}
    ${nightPreview(a)}
    ${thoughtPreview(a)}
    ${pack(w,a,bag)}
    ${section('Known recipes',recipes(w,a)+`<button class="outline" id="inspectHomes">${icon('home',16)}Cottage · ${HOUSING.wood} wood + ${HOUSING.stone} stone · ${HOUSING.seconds}s</button>`)}
    ${a.tips.length?section('Shared sightings',records(a.tips.map(t=>({time:t.time,text:w.agents[t.from].name+' reported '+t.type+' at ('+t.x+', '+t.y+').'})))):''}
    ${section(a.originalTraits?'Current traits':'Inherited traits',Object.entries(a.traits).map(([k,v])=>stat(cap(k),v,tint(a.id))).join(''))}
    ${section('Lifetime record',lifetime(w,a)+(last?`<div class="record">Last death · Life ${last.life}<br>${esc(cap(last.cause))} in ${regionAt(w.seed,last.x,last.y)} (${last.x}, ${last.y})</div>`:'')+villagerCost(a))}
    ${a.decisions?.length?section('Recent Codex decisions',a.decisions.map((d,i)=>
      `<details data-key="turn-${d.time}-${i}"><summary>${stamp(d.time)} · ${esc(d.action.action)} · ${d.tokens?tokenCount(d.tokens):'Usage unavailable'}</summary>
       <div class="small">${esc(d.model)} · Life ${d.life} · ${d.applied?'Accepted':'Rejected'}</div><pre>${esc(JSON.stringify(d.action,null,2))}</pre></details>`).join('')):''}
    ${offers?section('Open offers',offers):''}
    ${section('Relationships',ties(w,a))}
    ${section('Invented & learned tools',tools||empty('No tools learned yet.'))}
    ${section('Gathering experience',skills?'<p class="small">Recent results by source, from −1 to +1.</p>'+skills:empty('No gathering history yet.'))}
    ${a.notes?.length?section('Private notes',records(a.notes,true)):''}
    ${section('Memory · '+a.memory.length,records(a.memory)||empty('No memories yet.'))}`
}
export function insights(w,browserDemo=false) {
  const tree='<button class="outline" id="sharedTech" data-blueprint="tree">'+icon('chart',17)+local('Technology tree','Drzewo technologii')+'</button>'
  if(!roster(w).length)return section('Population',empty(local('No villagers yet.','Brak mieszkańców.')))+
    socialPreview(w)+section('Shared knowledge',tree)+section('Workshops & transport',workshops(w))
  let talks=0,gifts=0,trades=0,returns=0,pleasure=0,suffering=0
  const pairs=[]
  for(const a of roster(w)) {
    returns+=a.lives-1
    const state=feelings(w,a)
    pleasure+=state.pleasure
    suffering+=state.suffering
    for(const [id,t] of Object.entries(a.ties)) {
      if(+id<=a.id || w.agents[id]?.departed) continue
      talks+=t.talks;gifts+=t.gifts;trades+=t.trades
      pairs.push({a,b:w.agents[id],count:interactionCount(t)})
    }
  }
  const graph=pairs.sort((p,q)=>q.count-p.count).slice(0,8).map(({a,b,count})=>
    `<div class="row split data"><button data-person="${a.id}">${face(a.id,23)}${a.name}</button><span class="small">↔</span><button data-person="${b.id}">${face(b.id,23)}${b.name}</button><b style="margin-left:auto">${count}</b></div>`).join('')
  const span=Math.round(w.time-w.history[0].time)
  const count=k=>w.agents.reduce((total,a)=>total+(a.stats?.counts[k]||0),0)
  const outside=w.agents.filter(a=>a.alive&&!home(a.x,a.y))
  const species=k=>w.beasts.filter(b=>b.health>0 && b.type===k).length
  const offers=offerRows(w)
  return section('Population',`<div class="row split"><h2>${w.agents.filter(a=>a.alive).length} / ${roster(w).length} <small>alive</small></h2><span class="small">${returns} returns</span></div>
    <div class="row split data"><span>Mean energy · ${mean(w,'energy')}</span><span class="small">Last ${span}s</span></div>${chart(w.history,'energy','#83dfac')}
    <div class="row split data"><span>Mean health</span><b>${mean(w,'health')} / 100</b></div>
    ${feelingMeters({pleasure:Math.round(pleasure/roster(w).length),suffering:Math.round(suffering/roster(w).length)},true)}
    ${mindControls()}
    <div class="row split data"><span>${parameter(w,'exhaustion')?'Dying now':local('Collapsed now','Bez energii')}</span><b>${w.agents.filter(a=>a.alive && a.energy<=0).length}</b></div>
    <div class="row split data"><span>Shocked now</span><b>${w.agents.filter(a=>a.alive && a.shockUntil>w.time).length}</b></div>
    <div class="row split data"><span>Witness shocks across all lives</span><b>${count('shock')}</b></div>`)+
    socialPreview(w)+section('Constitution',`<div class="row split small"><span>Laws · ${w.constitution.active.length}</span><span>Open votes · ${w.constitution.pending.length}</span><span>Violations · ${count('violation')}</span></div>
      <button class="outline" id="inspectLaws">${icon('scales',17)}View constitution</button>
      <button class="outline" id="inspectTitles">${icon('crown',17)}Elected titles · ${w.constitution.titles.length}</button>`)+
    section('Village life',`<div id="villageLife">
      <button class="outline" id="inspectStorage">${icon('chest',16)}Storage <b>${w.stores.reduce((n,s)=>n+s.slots.length,0)} stored</b></button>
      <button class="outline" id="inspectHomes">${icon('home',16)}Housing <b>${1+w.houses.filter(h=>h.complete).length} ready · ${w.houses.filter(h=>!h.complete).length} sites</b></button>
      <button class="outline" id="inspectLibrary">${icon('book',16)}Library <b>${w.library.posts.length} ${w.library.posts.length===1?'entry':'entries'}</b></button>
      <button class="outline" id="inspectNights">${icon('thought',16)}Nightly review <b>${w.agents.filter(a=>a.nights?.pending?.length).length} pending</b></button>
      <button class="outline" id="inspectDiary">${icon('quill',16)}Scribe’s diary <b>${w.diary.entries.length} days</b></button></div>`)+
    section('Social exchanges',`<p class="fine">${local('Pair counts cover current residents. A group lesson can reach several pairs.', 'Pary obejmują obecnych mieszkańców. Jedna lekcja może objąć kilka par.')}</p>
      <div class="row split small"><span>Talks · ${talks}</span><span>Gifts · ${gifts}</span><span>Trades · ${trades}</span></div>
      <div id="thefts" class="row split data"><span>Thefts</span><b>${count('theft')}</b></div>
      <div id="assaults" translate="no" class="row split data"><span>${local('Attacks on residents','Ataki na mieszkańców')}</span><b>${count('assault')}</b></div>
      <div class="analysis"><button id="network" class="outline">${icon('people',16)}Social network</button>
      ${w.discovery?'<button class="outline" id="inspectLearning">'+icon('focus',16)+'Learning &amp; attention</button>':''}
      <button id="compare" class="outline">${icon('chart',16)}Traits & behavior</button></div>
      <h4>Most frequent pairs</h4>${graph||empty('No exchanges yet.')}`)+
    (offers?section('Open offers',offers):'')+
    section('Beyond the village',`<div class="row split data">Villagers away <b>${outside.length}</b></div>
      <div class="row split data"><span class="row">${pixel('wolf',21)} Wolves · ${species('wolf')}</span><span class="row">${pixel('spider',21)} Spiders · ${species('spider')}</span></div>
      <div class="row split data"><span>Fights · ${count('fight')}</span><span>Guards · ${count('guard')}</span><span>Escapes · ${count('flee')}</span></div>
      <div class="analysis"><button id="inspectMap" class="outline">${icon('map',17)}World atlas</button></div>`)+
    section('Shared knowledge',`<div class="row split data"><span>Reports & lessons · ${count('share')}</span><span>Discoveries · ${count('discover')}</span></div>${tree}${recipes(w)}`)+
    section('Resources',`<div class="row split data"><span>Village food · ${totals(w).apple}</span><span class="small">Last ${span}s</span></div>${chart(w.history,'food','#ffce72',Math.max(60,...w.history.map(p=>p.food)))}${regionalStocks(w)}`)+
    section('Workshops & transport',workshops(w))+
    section('World',`<div class="row split data">Seed <b>${w.seed}</b></div>`+(browserDemo?
      `<div class="analysis"><button id="inspectUsage" class="outline">${icon('home',16)}About the browser demo</button></div>`:
      `<div class="row split data">Codex turns applied <b>${w.turns||0}</b></div>
      <div class="row split data">Reported tokens <b>${(w.tokens||0).toLocaleString(language())}</b></div>
      <div class="analysis"><button id="inspectUsage" class="outline">${icon('chart',16)}Usage & cost</button></div>`))
}
export function eventRow(w,event,long=false) {
  const {type,text,time,agentId}=event
  const a=w.agents[agentId]
  const graphic={assault:'heart',reward:'coin',sanction:'heart',ration:'coin',build:'wood',work:'tool',house:'fire',home:'fire',publish:'chat',read:'chat',violation:'heart',proposal:'chat',vote:'chat',ruling:'fire',distress:'skull',shock:'heart',relief:'energy',say:'chat',trade:'coin',offer:'coin',gift:'heart',death:'skull',join:'fire',day:'sun',teach:'tool',invent:'tool',respawn:'heart',share:'chat',guard:'shield',explore:'fire'}[type]||
    (type==='mill'?'mill':text.match(/\b(amber|ore|pearl|pump|mill|cart)\b/)?.[1])||
    ['wolf','spider',...Object.keys(RECIPES),...Object.keys(FOOD),'stone','wood','fiber','crystal',...MINERALS].find(item=>text.includes(item))||(type==='craft'?'tool':'energy')
  const message=a&&text.startsWith(a.name)?`<b style="color:${tint(a.id)}">${a.name}</b>${esc(text.slice(a.name.length))}`:esc(text)
  const tag=a?'button':'div'
  const row=`<${tag} class="event" ${a?'data-person="'+a.id+'"':''} title="${esc(text)}">
    <time>${long?'D'+clock(event).day+' · ':''}${stamp(time)}</time>${pixel(graphic,17)}<span>${message}</span></${tag}>`
  if(!long || !Number.isFinite(event.x) || !Number.isFinite(event.y))return row
  return `<div class="logged">${row}<button class="place-link" data-x="${event.x}" data-y="${event.y}" title="View this location on the map">${icon('map',14)}${regionAt(w.seed,event.x,event.y)} · ${event.x}, ${event.y}</button></div>`
}
