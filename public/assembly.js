import {roster} from './roster.js'
import {$,esc,face,icon,pixel,stamp} from './ui.js'
import {clock} from './sim.js'
import {PENALTY,VOTING_SECONDS,ruleText,tally} from './constitution.js'
import {benefitsText,grantStatus} from './titles.js'
import {DUTY_SECONDS,GRACE,dutyStatus} from './duties.js'
import {editLaw,confirmRevocation,editConsequences} from './law-editor.js'
import {reviewConduct} from './principle-view.js'
import {termsText,termsFor,principleText,nightlyOutcome} from './law-consequences.js'
import {dailyGather,gatherProgress} from './gather-rule.js'
import {hasEffect} from './law-effects.js'

const sections={active:'Laws',titles:'Titles',pending:'Votes',history:'History',violations:'Outcomes'}
const empty={
  active:['No laws in force','You and the villagers can propose principles, bans and duties.'],
  titles:['No titles held','Villagers can nominate themselves or a neighbor for a title and propose its benefits. A majority must agree.'],
  pending:['No open votes','Proposals appear here while villagers are deciding.'],
  history:['No decisions yet','Closed votes and changes to divine rights will appear here.'],
  violations:['No outcomes yet','Violations, penalties and rewards will appear here.']
}
const date=time=>'Day '+clock({time}).day+' · '+stamp(time)
const person=(w,id)=>`<button data-person="${esc(id)}">${face(id,24)}${esc(w.agents[id].name)}</button>`
const lawId=id=>`<span class="law-id">${esc(id)}</span>`

function rollCall(w,p) {
  const groups={yes:[],no:[],silent:[]}
  for(const id of p.electors||Array.from({length:p.electorate},(_,i)=>i)){
    const vote=p.votes[id]
    if(!vote){groups.silent.push(person(w,id));continue}
    const name=w.agents[id].name
    const reason=p.reasons?.[id] || (p.author===id && p.reason) || 'No explanation was recorded for this earlier vote.'
    groups[vote].push(`<span class="ballot-pair">
      <button data-voter="${id}" data-ballot="${esc(vote)}" data-explanation="${esc(reason)}"
        aria-label="${esc(name)} voted ${esc(vote)}. ${esc(reason)}">${face(id,27)}</button>
      <button data-person="${id}">${esc(name)}</button>
    </span>`)
  }
  const names={yes:'Yes',no:'No',silent:p.status==='open'?'Yet to vote':'Did not vote'}
  const rows=Object.entries(groups).filter(([,people])=>people.length).map(([key,people])=>
    `<div class="law-group"><b class="law-${key}">${names[key]} · ${people.length}</b><div>${people.join('')}</div></div>`).join('')
  return `<small class="ballot-help">Hover, focus or tap a portrait for the reason. Select a name to open a profile.</small>
    ${rows}<div class="ballot-reason" role="tooltip" hidden></div>`
}

function ballotReasons(w,details) {
  const tip=details.querySelector('.ballot-reason')
  let current
  function hide(){
    current?.removeAttribute('data-open')
    current=null
    tip.hidden=true
  }
  function show(button){
    if(current===button)return
    hide()
    current=button
    button.setAttribute('data-open','')
    const {voter,ballot,explanation}=button.dataset
    tip.innerHTML=`<b class="law-${esc(ballot)}">${esc(w.agents[voter].name)} · ${ballot==='yes'?'Yes':'No'}</b>
      <span>${esc(explanation)}</span>`
    tip.hidden=false
    const bounds=details.getBoundingClientRect(),at=button.getBoundingClientRect()
    const center=at.x-bounds.x+(at.width-tip.offsetWidth)/2
    const header=$('dialog').firstElementChild.getBoundingClientRect()
    const above=at.top-tip.offsetHeight-6
    tip.style.setProperty('--tip-x',center+'px')
    tip.style.top=((above<header.bottom?at.bottom+6:above)-bounds.y)+'px'
  }
  for(const button of details.querySelectorAll('[data-voter]')){
    button.onpointerenter=e=>{if(e.pointerType!=='touch')show(button)}
    button.onpointerleave=e=>{if(e.pointerType!=='touch' && current===button && document.activeElement!==button)hide()}
    button.onfocus=()=>show(button)
    button.onclick=()=>show(button)
    button.onblur=()=>{if(current===button)hide()}
  }
  details.addEventListener('toggle',hide)
  details.onkeydown=e=>{
    if(e.key==='Escape' && current){e.preventDefault();hide()}
  }
}

function titleDetails(w,p,held) {
  const {name,holder,holderName,item}=p.rule
  const status=held && item?grantStatus(w,p):''
  const last=status && p.lastGrant
  const recall=held && w.constitution.pending.find(q=>q.repeal===p.id)
  const benefits=held?'Benefits':
    p.status==='passed'?(p.repeal?'Benefits removed':'Benefits awarded'):
    p.repeal?(p.status==='open'?'Benefits at stake':'Benefits retained'):'Proposed benefits'
  return `<div class="title-heading">
      <button class="title-holder" data-person="${esc(holder)}">
        ${face(holder,42)}${esc(holderName||w.agents[holder].name)}
      </button>
      <h3 class="title-name">${esc(name)}</h3>
    </div>
    <div class="title-provision">
      <small>${benefits}</small>
      <div class="title-benefits">${item?pixel(item,20):icon('plus',16)}${esc(benefitsText(p.rule))}</div>
      ${status?`<p class="title-delivery">${esc(status)}</p>`:''}
      ${last?`<small>Last delivery · ${date(last.time)} · Source&nbsp;${esc(last.source)}</small>`:''}
    </div>
    ${recall?`<button class="mini title-link" data-ballot-link="${esc(recall.id)}">Recall vote ${lawId(recall.id)} ${icon('right',14)}</button>`:''}`
}

const dutyLabels={due:'Due',met:'Completed',waiting:'Awaiting opportunity',exempt:'Exempt'}
function dutyProgress(w,p){
  const counts={met:0,due:0}
  for(const a of roster(w)){
    const state=dutyStatus(w,p,a)
    if(state in counts)counts[state]++
  }
  return `<div class="duty-progress">
    <div><b>${Math.ceil(p.round.until-w.time)}s left</b><time>Due ${date(p.round.until)}</time></div>
    <details class="duty-roll">
      <summary>${counts.met} completed · ${counts.due} due</summary>
    </details>
  </div>`
}
function dutyRoll(w,p){
  const groups={due:[],met:[],waiting:[],exempt:[]}
  for(const a of roster(w))groups[dutyStatus(w,p,a)].push(person(w,a.id))
  return Object.entries(groups).filter(([,people])=>people.length).map(([key,people])=>
    `<div class="law-group" data-duty="${key}"><b>${dutyLabels[key]} · ${people.length}</b><div>${people.join('')}</div></div>`).join('')
}

function gatheringRoll(w,p){
  const {count,store}=p.rule.criteria.gather
  // Pausing a Codex run puts the entire roster on standby. Keep the
  // progress from that run visible while the observer inspects the law.
  const people=w.agents.filter(a=>a.alive)
  let reached=0
  const rows=people.map(a=>{
    const {gathered,stored,complete}=gatherProgress(p,a)
    if(complete)reached++
    const progress=(a.standby?'On standby · ':'')+'Gathered '+gathered+' / '+count+(store?' · Stored '+stored+' / '+count:'')
    return `<div class="row split">${person(w,a.id)}<b class="${complete?(p.rule.criteria.obey==='gather'?'law-yes':'law-no'):''}">${progress}</b></div>`
  })
  return `<details class="law-forecast gather-progress">
    <summary>Daily gathering · ${reached} / ${people.length} reached the target</summary>
    ${rows.join('')}</details>`
}

function effects(w,p,active){
  if(p.rule.action==='title')return ''
  const principle=p.rule.action==='charter'
  const [loss,gain]=termsText(p.rule)
  const {penalty,reward}=termsFor(p)
  const due=e=>e.timing==='daily' && hasEffect(e)
  const nightly=active && (due(penalty) || due(reward) || p.rule.criteria?.gather?.required && hasEffect(penalty))
  const forecast=nightly?roster(w).map(a=>{
    const row=nightlyOutcome(p,a)
    if(!row || !row.positive && !hasEffect(penalty))return ''
    const punishment=!row.positive
    return `<div class="row split">${person(w,a.id)}<b class="${punishment?'law-no':'law-yes'}">${punishment?'Penalty':'Reward'}</b></div>
      ${principle && row.reason?`<small translate="no">${esc(row.reason)}</small>`:''}`
  }).filter(Boolean):[]
  return `<section class="law-terms">
    <div><b class="law-no">Punishment</b><span>${esc(loss)}</span></div>
    ${principle || hasEffect(reward)?`<div><b class="law-yes">Reward</b><span>${esc(gain)}</span></div>`:''}
    ${active && dailyGather(p)?gatheringRoll(w,p):''}
    ${nightly?`<details class="law-forecast"><summary>Midnight forecast · ${forecast.length}</summary>
      <small>Based on today’s actions so far. Only the same living villager can receive the effect.</small>
      ${forecast.join('')}</details>`:''}
    ${active?`<div class="law-actions">
      ${principle?`<button class="mini" data-review="${esc(p.id)}">${icon('scales',15)}Review conduct</button>`:''}
      <button class="mini" data-consequences="${esc(p.id)}">${icon('settings',15)}Punishments and rewards</button>
    </div>`:''}
  </section>`
}

function proposal(w,p,section) {
  const {yes,no,needed}=tally(p)
  const open=p.status==='open'
  const title=p.rule.action==='title',held=section==='titles'
  const duty=p.rule.required,principle=p.rule.action==='charter'
  const kind=principle?'Principle':duty?'Duty':'Ban'
  const label=held?'In office':section==='active'?'In force':p.amends?'Terms changed':p.divine?esc(p.status[0].toUpperCase()+p.status.slice(1)):
    ({passed:'Passed',open:'Voting',rejected:'Rejected',expired:'Expired'})[p.status]
  const time=open?Math.ceil(p.until-w.time)+'s left':date(p.closed)
  const motion=p.repeal?'Recall '+lawId(p.repeal):'Election'
  const link=p.amends?'Consequences for '+lawId(p.amends):p.replaces?'Replaces '+lawId(p.replaces):p.repeal?(p.divine?'Revoked ':'Repeal ')+lawId(p.repeal):''
  const heading=title?titleDetails(w,p,held):
    `<h3>${link?link+' · ':''}${p.rule.text?`<span translate="no">${esc(p.rule.text)}</span>`:esc(ruleText(p.rule))}</h3>
      ${p.rule.text?`<p class="law-effect">${esc(principle?principleText(p.rule):
        ruleText({...p.rule,text:undefined}))}</p>`:''}`
  const byline=p.amends?'Changed by you · Observer':p.author==='observer'?(p.divine?'Observer · Only you can change this right':'Proposed by you · Observer'):
    'Proposed by '+person(w,p.author)
  return `<article class="law-card${title?' title-card':''}" data-id="${esc(p.id)}"
      ${title?`data-motion="${p.repeal?'recall':'election'}" data-holder="${esc(p.rule.holder)}" tabindex="-1"`:
        `data-motion="${kind.toLowerCase()}"`} ${p.divine?'data-divine="true"':''}>
    <div class="law-meta">${lawId(p.id)}<b data-status="${esc(p.status)}">${label}</b>
      ${p.divine?`<b class="divine-badge">${icon('crown',14)}Divine right</b>`:''}
      ${title?`<b class="title-motion">${motion}</b>`:`<b class="law-kind">${kind}</b>`}
      <time>${held?'Since ':''}${time}</time></div>
    ${heading}
    <div class="law-author">${byline}</div>
    ${!p.reason && (p.divine || p.amends)?'':`<p class="law-reason"${p.author==='observer' && p.reason?' translate="no"':''}>${p.reason?'“'+esc(p.reason)+'”':'No reason was recorded for this earlier proposal.'}</p>`}
    ${effects(w,p,section==='active')}
    ${duty && section==='active'?dutyProgress(w,p):''}
    ${p.divine || p.amends?(section==='active'?`<div class="row divine-controls">
      <button class="mini" data-edit-law="${esc(p.id)}">${icon('quill',15)}Edit</button>
      <button class="mini" data-revoke-law="${esc(p.id)}">Revoke</button>
    </div>`:''):`<div class="law-tally">
      <div class="law-bar" aria-hidden="true"><span style="width:${yes*100/p.electorate}%"></span><span style="width:${no*100/p.electorate}%"></span></div>
      <div class="law-counts"><b class="law-yes">${yes} yes</b><b class="law-no">${no} no</b>
        <span>${needed} of ${p.electorate} ${open?'needed':'required'}</span></div>
    </div>
    <details class="law-voters"><summary>Voting record</summary></details>`}
  </article>`
}

function violation(w,v) {
  const outcome=v.positive?'Reward':v.daily?'Daily penalty':v.missed?'Missed duty':'Violation'
  const principle=v.principle || v.action==='charter'
  const cause=v.missedGather?'Missed gathering target':principle?(v.positive?'Followed principle':'Broke principle'):
    v.positive?(v.required?'Fulfilled duty':'Observed ban'):v.missed || v.required?'Missed duty':v.daily?'Broke ban':'Action'
  return `<article class="law-card law-violation" data-outcome="${v.positive?'reward':v.daily?'penalty':'violation'}">
    <div class="law-meta"><b class="${v.positive?'law-yes':'law-no'}">${outcome}</b>Life ${v.life}<time>${date(v.time)}</time></div>
    <div class="row split">${person(w,v.agentId)}
      <b class="${v.positive?'law-yes':'law-loss'}">${v.summary?esc(v.summary):pixel('heart',17)+'−'+esc(v.loss)+' HP'}</b></div>
    <div class="law-offense">${v.daily?'For day '+esc(v.day)+' · ':''}${cause}${v.action==='charter'?'':' · '+esc(v.action)}${v.item?' · '+esc(v.item):''}</div>
    ${v.missed?`<small>Opportunity ${date(v.offered)} · Deadline ${date(v.deadline)}</small>`:''}
    <p>${v.rules.map(lawId).join(', ')} · <span${v.principle && v.rules.length===1?' translate="no"':''}>${esc(v.description)}</span></p>
    ${v.reason?`<p class="law-reason" translate="no">“${esc(v.reason)}”</p>`:''}
  </article>`
}

// The clock is paused while this dialog is open. Reading a ballot never casts
// a vote, advances a deadline or changes a villager's decisions.
export function assembly(w,showDialog,save=()=>{},section,highlight,notice) {
  const ledger={...w.constitution,violations:[...(w.constitution.outcomes||[]),...w.constitution.violations].sort((a,b)=>b.time-a.time)}
  const nominations=ledger.pending.filter(p=>p.rule.action==='title' && !p.repeal)
  const population=roster(w).length
  const majority=Math.floor(population/2)+1
  showDialog('Constitution',`<div class="body" id="assembly">
    <div class="law-create"><span>Write a law for the village</span>
      <button class="gold" id="newLaw">${icon('plus',17)}New entry</button></div>
    ${notice?`<p role="status" id="lawNotice">${esc(notice)}</p>`:''}
    <div class="law-guide">
      <div class="row split">
        <b>${icon('people',18)}${majority} of ${population} to pass a proposal</b>
        <b class="law-loss">${pixel('heart',17)}Default for bans and duties · −${PENALTY} HP</b>
      </div>
      <details>
        <summary>How villagers govern themselves</summary>
        <p>Any villager can propose a written principle, ban, duty, repeal, election or recall. Their reason explains their automatic yes vote. Every voter gives a brief explanation. Each villager can open one proposal at a time.</p>
        <p>Your proposals start with no votes. A divine right takes effect without voting. Only you can edit or revoke it.</p>
        <p>The roster at the start of the vote includes villagers between lives. Each identity gets one vote. A proposal fails as soon as a majority becomes impossible.</p>
        <p>More than half must vote yes within ${VOTING_SECONDS} simulated seconds. A law takes effect immediately and binds everyone, including dissenters and newcomers, until a repeal passes.</p>
        <p>Choose Punishments and rewards on any active law. Overlapping breaches apply the strongest immediate penalty per effect. Each law settles its daily effects separately.</p>
        <p>For a written principle, choose which actions count as following or breaking it. You can also use Review conduct once per villager per principle each day. Give a reason for your decision. A daily reward requires evidence that the villager followed the principle.</p>
        <p>At midnight a breach cancels that law’s daily reward. A ban requires at least one completed action for a reward. A duty requires at least one fulfillment and no missed deadlines.</p>
      </details>
      <details id="dutyGuide">
        <summary>How duties work</summary>
        <p>Each duty repeats every ${DUTY_SECONDS} simulated seconds from adoption. A villager can be asked to send a direct message, write a book, post or reply, read another author’s work, share a recipe or sighting, give an item, or start a shift at an unfinished house.</p>
        <p>The clock counts a real opportunity only in the first ${DUTY_SECONDS-GRACE} seconds of a round. A villager must have a free choice, more than 25 health and energy, no pursuer and a way to act immediately. Each choice can make one new duty due.</p>
        <p>A gift needs two units of the item and a recipient with pack space within 85 pixels. Work needs an accessible site within 68 pixels. Anyone who joins, returns from death, waits in standby or has no opportunity is exempt for the round.</p>
        <p>Successful actions count, including steps in a tool. Each duty can earn one immediate reward per round. Missing a deadline triggers the selected penalty. A majority repeal ends a voted duty immediately. Only the observer can revoke a divine duty. Villagers cannot require an action covered by a conflicting ban.</p>
      </details>
      <details id="titleGuide">
        <summary>How titles and benefits work</summary>
        <p>The village starts without titles. Any villager can nominate themselves or a neighbor, choose a unique title and propose a daily ration, a service or both. Each villager can hold one title. It survives rebirth until a majority votes to recall the holder.</p>
        <p><strong>Daily ration</strong> · One item comes from village surplus, leaving at least one unit at each patch. Delivery starts on election and repeats 480 simulated seconds after each successful transfer. Re-election keeps the same timer.</p>
        <p>A delivery waits for surplus and space in the holder’s pack. If the holder is between lives, it waits for their return. Missed rations do not accumulate.</p>
        <p><strong>Service</strong> · A title can reduce travel energy by 20%, restore 1 extra HP per second while healing at rest, or increase food energy by 10%. Titles grant no other powers.</p>
      </details>
    </div>
    <div class="law-tabs" role="group" aria-label="Constitution records">
      ${Object.entries(sections).map(([key,label])=>`<button data-assembly="${key}" aria-controls="lawList"><b>${ledger[key]?.length||0}</b>${label}</button>`).join('')}
    </div>
    <div id="lawList" role="region"></div>
    <div class="fine law-note">${icon('pause',14)} Simulation paused while viewing</div>
  </div>`)
  const tabs=$('assembly').querySelectorAll('[data-assembly]')
  function view(key) {
    for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.assembly===key))
    const list=$('lawList'),entries=ledger[key]||[]
    list.setAttribute('aria-label',sections[key])
    const [title,description]=empty[key]
    const link=key==='titles' && nominations.length?
      `<button class="outline title-link" data-ballot-link="${esc(nominations[0].id)}">
        ${nominations.length} open nomination${nominations.length===1?'':'s'} ${icon('right',16)}</button>`:''
    list.innerHTML=link+(entries.length?
      entries.map(p=>key==='violations'?violation(w,p):proposal(w,p,key)).join(''):
      `<div class="law-empty">${icon('scroll',30)}<h3>${title}</h3><p>${description}</p></div>`)
    for(const button of list.querySelectorAll('[data-ballot-link]')){
      button.onclick=()=>{
        view('pending')
        const target=[...list.querySelectorAll('.title-card')].find(card=>card.dataset.id===button.dataset.ballotLink)
        target.focus({preventScroll:true})
        target.scrollIntoView({block:'center'})
      }
    }
    // Large villages can have thousands of past votes. Draw each set of
    // portraits only when the observer opens that particular record.
    list.querySelectorAll('.law-voters').forEach(details=>{
      details.addEventListener('toggle',()=>{
        const entry=entries.find(p=>p.id===details.closest('.law-card').dataset.id)
        details.insertAdjacentHTML('beforeend',rollCall(w,entry))
        ballotReasons(w,details)
      },{once:true})
    })
    if(key==='active')list.querySelectorAll('.law-card').forEach((card,index)=>{
      const p=entries[index]
      const terms=card.querySelector('[data-consequences]')
      if(terms)terms.onclick=()=>editConsequences(w,showDialog,back,p)
      const review=card.querySelector('[data-review]')
      if(review)review.onclick=()=>reviewConduct(w,p,showDialog,result=>result?back(p,'active',result.text):back())
      if(p.divine){
        card.querySelector('[data-edit-law]').onclick=()=>editLaw(w,showDialog,back,p)
        card.querySelector('[data-revoke-law]').onclick=()=>confirmRevocation(w,p,showDialog,back)
      }
      const details=card.querySelector('.duty-roll')
      details?.addEventListener('toggle',()=>{
        details.insertAdjacentHTML('beforeend',dutyRoll(w,entries[index]))
      },{once:true})
    })
  }
  function back(entry,key,message){
    if(!entry)return assembly(w,showDialog,save,current)
    const saved=save()
    const status={open:'Vote opened. Resume the village to let residents decide.',enacted:'Divine right enacted.',
      revised:'Divine right updated.',revoked:'Divine right revoked.',adjusted:'Punishments and rewards updated.'}
    assembly(w,showDialog,save,key,entry.amends||entry.id,(message||status[entry.status])+(saved===false?' Browser storage is full. Export to keep your changes.':''))
  }
  let current=section||(ledger.active.length?'active':ledger.pending.length?'pending':ledger.titles?.length?'titles':'active')
  $('newLaw').onclick=()=>editLaw(w,showDialog,back)
  for(const tab of tabs)tab.onclick=()=>{
    $('lawNotice')?.remove()
    current=tab.dataset.assembly
    view(current)
  }
  view(current)
  if(highlight){
    const card=[...$('lawList').querySelectorAll('[data-id]')].find(c=>c.dataset.id===highlight)
    card?.classList.add('new-entry')
    card?.scrollIntoView({block:'nearest'})
  }
}
