import {roster} from './roster.js'
import {$,esc,face,icon,cap,stamp} from './ui.js'
import {clock,promptFor} from './sim.js'
import {stateOf} from './learning.js'
import {searchMemory} from './discovery.js'
import {language} from './language.js'
import {t} from './i18n.js'

const when=time=>'Day '+clock({time}).day+' · '+stamp(time)
const delta=n=>(n>0?'+':'')+n
const goods=bag=>Object.entries(bag||{}).map(([k,n])=>n+' '+k).join(', ')
const what=r=>esc([cap(r.action),r.item,r.want,r.name,r.target].filter(Boolean).join(' · '))
const note=text=>'<small>'+esc(text)+'</small>'
const tile=(n,label)=>'<div><b>'+esc(n)+'</b>'+note(label)+'</div>'

export function learningPreview(a){
  const m=a?.learning
  if(!m)return ''
  return `<button id="inspectLearning" class="outline">${icon('focus',17)}<span>Learning &amp; attention
    <small>${stateOf(a)} · ${m.trials} trials</small></span>${icon('right',15)}</button>`
}

const callRows=m=>m.calls.map(c=>`<article>
  <div class="row split"><b>${esc(c.reason)}</b>${note(when(c.time))}</div>
  ${note('Life '+c.life+' · '+c.source+' → '+c.action+(c.score?' · attention '+c.score+'/100':''))}
</article>`).join('') || note('Waiting for a first decision.')

function trialRows(m){
  if(!m.recent.length)return note('No completed trials. Each action leaves a record, including failed attempts.')
  return m.recent.map(r=>{
    const change=[r.units?'Gathered '+r.units+' '+r.item:'',r.gained?'Gained '+goods(r.gained):'',r.lost?'Lost '+goods(r.lost):'',
      r.secondConsumed===false?'Kept '+r.want:'',
      r.displacement?r.displacement+' px from start':'',r.newGround?'Distance record extended by '+r.newGround+' px':'',
      r.ride?'Transport · '+cap(r.ride):'',r.sheltered?'Started in shelter':''].filter(Boolean).join(' · ')
    return `<article><div class="row split"><b>${what(r)}</b>${note(when(r.time)+' · '+r.seconds+'s')}</div>
      ${r.ok?'':'<div class="error">'+esc(r.reason)+'</div>'}
      ${change?note(change):''}
      <div class="measures">${['energy','health','pleasure','suffering'].map(k=>`<span>${cap(k)} <b class="${!r[k]?'':(k==='suffering'?r[k]<0:r[k]>0)?'up':'down'}">${delta(r[k])}</b></span>`).join('')}</div>
    </article>`
  }).join('')
}

const sight=r=>note(when(r.time)+' · '+r.name+' · '+r.action+(r.item?' '+r.item:''))
const place=p=>note(when(p.seen)+' · '+p.type+' · '+p.id+' · '+p.x+', '+p.y)
const inspection=o=>`<details><summary>${esc(cap(o.kind))} ${esc(o.id)} · ${when(o.seen)}</summary><pre>${esc(JSON.stringify(o,null,2))}</pre></details>`
const average=r=>`<article><b>${what(r)}</b>${note(r.successes+' of '+r.count+' completed · mean energy '+delta(r.meanEnergy)+' · health '+delta(r.meanHealth))}
  ${r.moodCount?note('mean pleasure '+delta(r.meanPleasure)+' · mean suffering '+delta(r.meanSuffering)+' · '+r.moodCount+' trials'):''}</article>`

function localChoice(choice){
  if(!choice?.ranked?.length)return ''
  const keys={base:'Starting score',memory:'Own experience',future:'Later effects',social:'Examples and reports',
    terms:'Constraints',draw:'Exploration draw'}
  const name=c=>esc(cap(t(c.action)))
  const terms=s=>s.split(/( → | · )/).map(part=>{
    const translated=t(part)
    if(translated!==part)return esc(translated)
    return part.split(/(\s+)/).map(k=>esc(k.startsWith('recipe:')?
      t('Recipe')+' '+t(k.slice(7)):t(k))).join('')
  }).join('')
  const score=n=>n.toLocaleString(language(),{maximumFractionDigits:2,signDisplay:'exceptZero'})
  const label=c=>`<span translate="no">${name(c)}${c.label?' · '+terms(c.label):''}</span>`
  const comparisons=Object.entries(choice.without||{})
  return `<section class="choiceReview">
    <div class="row split"><h3>Local choice</h3>${note(when(choice.time))}</div>
    <div class="row split"><span>Options considered</span><b>${choice.count}</b></div>
    ${choice.ranked.map((c,i)=>`<details ${i?'':'open'}>
      <summary>${label(c)}
        <b translate="no">${score(c.score)}</b></summary>
      <div class="choiceValues">
        ${Object.entries(c.bias?{...keys,bias:'Observer adjustment'}:keys).map(([k,label])=>`<div><span>${label}</span>
          <strong class="${c[k]>0?'positive':c[k]<0?'negative':''}" translate="no">${score(c[k])}</strong></div>`).join('')}
      </div>
      <small><span>Similar trials</span> · ${c.n}</small>
    </details>`).join('')}
    ${comparisons.length?`<aside>${comparisons.map(([key,c])=>
      `<small><span>${key==='social'?'Without points for examples and reports':'Without points for own experience and later effects'}</span> → <strong>${label(c)}</strong></small>`).join('')}
      ${note('Same options and draw. Only the indicated points are removed.')}</aside>`:''}
    ${note('Scores compare options for this decision only. Higher scores win.')}
    <details class="choiceHelp"><summary>Compare alternatives</summary>
      ${note('Starting scores include needs, traits and the situation. Similar trials and later outcomes adjust them. Reports and examples can influence a choice without becoming personal evidence.')}
      ${note('Constraints include recent repeats, danger and laws. The draw varies choices and balances groups of similar actions. Values are rounded.')}
    </details></section>`
}

function memorySearch(w,a){
  const field=$('recallText'),panel=$('recallResults'),regular=$('recallOverview')
  const entry=r=>{
    const m=r.measured
    const source=[r.life?'Life '+r.life:'',r.day?'Day '+r.day:r.time!=null?when(r.time):'',r.status,
      r.author!=null?(r.author==='observer'?'Observer':w.agents[r.author]?.name)+' · '+r.id:'',
      r.title,r.pages>1?'Page '+(r.page+1)+' of '+r.pages:''].filter(Boolean).join(' · ')
    return '<article>'+note(source)+'<span translate="no">'+esc(r.text)+'</span>'+
      (m?note(cap(m.action)+' · '+m.steps+(m.steps===1?' step':' steps')+' · '+m.seconds+'s · energy '+delta(m.energy)+' · health '+delta(m.health)):'')+
      (m?.stopped?note(m.stopped):'')+(r.evidence?note(r.evidence):'')+'</article>'
  }
  const sections=[
    ['pastForecasts','Forecasts and measured changes',entry],['pastBeliefs','Beliefs',entry],
    ['pastNotes','Private notes',entry],['pastGoals','Earlier goals',entry],['pastMeanings','Daily meaning',entry],
    ['pastTrials','Individual trials',r=>trialRows({recent:[r]})],['results','Results across lives',average],
    ['readPosts','Posts read',entry],['events','Events',note],['sightings','Seen nearby',sight],
    ['opinions','Relationships',r=>'<article>'+esc(r.name)+' · '+esc(delta(r.score))+note(r.reasons.join(' '))+'</article>'],
    ['inspections','Inspections',inspection],['places','Locations',place],
    ['stored','Private deposits',r=>note(r.id+' · '+r.x+', '+r.y+' · '+goods(r.mine))]
  ]
  function show(page){
    const result=searchMemory(w,a,field.value,page,language()==='pl'?t:undefined)
    const rows=sections.map(([key,title,render])=>result[key]?.length?
      '<h3>'+title+'</h3>'+result[key].map(render).join(''):'').join('')
    regular.hidden=true
    panel.innerHTML=`<div class="row split"><button class="mini" id="recallPrev" ${page?'':'disabled'}>Previous</button>
      ${note('Page '+(page+1))}<button class="mini" id="recallNext" ${result.nextPage?'':'disabled'}>Next</button>
      <button class="mini on" id="recallClose">Overview</button></div>${rows||note('No matching memories.')}`
    $('recallPrev').onclick=()=>show(page-1)
    $('recallNext').onclick=()=>show(page+1)
    $('recallClose').onclick=()=>{field.value='';panel.replaceChildren();regular.hidden=false}
  }
  $('recallSubmit').onclick=()=>show(0)
  field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();show(0)}}
}

function records(m,a){
  return `<h3>My hypotheses</h3>${a.hypotheses?.map(text=>'<p translate="no">'+esc(text)+'</p>').join('')||note('No hypotheses reported.')}
    <div class="row" id="recallBar"><input id="recallText" type="search" aria-label="Search personal memory" placeholder="Search across lives" maxlength="160">
      <button class="mini on" id="recallSubmit">Search</button></div>
    ${note('Search retained evidence or leave blank to browse. This preview uses no turns or tokens.')}
    <div id="recallResults" aria-live="polite"></div><div id="recallOverview">
    <h3>Results across lives</h3>${note('Means include failed attempts and events that happened during the action.')}
    ${m.results.map(average).join('')||note('No measurements yet.')}
    <h3>Inspections</h3>${m.observations.map(inspection).join('')||note('Nothing examined yet.')}
    <h3>Seen nearby</h3>${m.witnessed.map(sight).join('')||note('No witnessed actions yet.')}
    <h3>Remembered locations</h3>${m.places.map(place).join('')||note('No places remembered yet.')}</div>`
}

export function learningView(w,id,showDialog){
  showDialog('Learning & attention',`<div class="body numeric" id="learning">
    <div class="row split"><div class="row"><span id="learningFace"></span>
      <select id="learningPerson" aria-label="Villager">${roster(w).map(b=>`<option value="${b.id}" ${b.id===id?'selected':''}>${esc(b.name)}</option>`).join('')}</select>
    </div><span id="learningState"></span></div>
    <div class="learningTotals"></div>
    <div id="learningTabs">${['Activity','Memory','Model view'].map((name,i)=>`<button data-learn="${i}">${name}</button>`).join('')}</div>
    <div id="learningDetail"></div></div>`)
  let tab=0
  function update(){
    const a=w.agents[Number($('learningPerson').value)],m=a.learning
    $('learningFace').innerHTML=face(a.id,42)
    $('learningState').textContent=stateOf(a)
    $('learning').querySelector('.learningTotals').innerHTML=tile(m.decisions,'Decisions')+tile(m.trials,'Trials')+tile(a.recipes.length,'Recipes')
    for(const b of $('learningTabs').children)b.setAttribute('aria-pressed',String(tab===Number(b.dataset.learn)))
    const s=a.sequence,focus=m.cue?.reason || (m.open?a.action:m.reason)
    const doing=s?((s.habit?'Habit · ':'')+'Step '+Math.max(1,s.index+1)+' of '+s.steps.length+' · Pass '+(s.round||1)+' of '+(s.cycles||1)):focus
    let content
    if(tab===1)content=records(m,a)
    else if(tab===2){
      const [rules,data]=promptFor(w,a.id).split('\nWorld data\n')
      content=`<h3>Current observation</h3><p>This preview uses the same information as a new decision. Opening it spends no tokens. A running plan continues without a new request.</p>
        <details><summary>Action instructions</summary><pre>${esc(rules)}</pre></details>
        <pre id="learningInput">${esc(JSON.stringify(JSON.parse(data),null,2))}</pre>`
    }else content=`<div class="attentionNote"><b>${esc(doing)}</b>
        ${note(a.controlled?'Codex chooses the actions. Execution follows those orders until completion, failure or interruption.':'Local simulation · Choices are scored in your browser. The comments use sentence patterns and measured results. No AI tokens are used.')}
        ${note('Traits affect which changes interrupt a plan. Urgent danger can stop movement immediately.')}</div>
      ${!a.controlled && w.discovery?localChoice(m.localChoice):''}
      <h3>What prompted a decision</h3>${callRows({...m,calls:m.calls.slice(0,3)})}
      ${m.calls.length>3?'<details><summary>Earlier decisions</summary>'+callRows({...m,calls:m.calls.slice(3)})+'</details>':''}
      <h3>Recent trials</h3>${note('Net changes include travel, time and other events. They do not establish cause.')}${trialRows(m)}`
    $('learningDetail').innerHTML=content
    if(tab===1)memorySearch(w,a)
  }
  $('learningPerson').onchange=update
  for(const b of $('learningTabs').children)b.onclick=()=>{tab=Number(b.dataset.learn);update()}
  update()
}
