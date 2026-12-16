import {roster} from './roster.js'
import {$,esc,face,stamp} from './ui.js'
import {clock,reviewPrinciple} from './sim.js'
import {clauseLabel} from './law-label.js'
import {canReview,principleText,termsFor,termsText} from './law-consequences.js'
import {decisionWait} from './waiting.js'

// Show the observer a few facts from the public village log. No private
// plans, notes or journal entries are used to suggest a verdict.
const actions=new Set(['gift','theft','trade','offer','withdrawOffer','gather','eat','drop',
  'craft','discover','build','work','house','home','publish','read','invent','teach','share',
  'store','withdraw','guard','fight','assault','flee','say','vote','proposal','explore'])
function recentActivity(w,p,a,day){
  const since=Math.max(p.closed||0,a.stats?.born||0)
  const rows=w.events.filter(e=>e.agentId===a.id && e.time>=since && clock(e).day===day &&
    actions.has(e.type) && !(e.type==='say' && e.otherId!=null)).slice(0,5)
  return `<div class="row">${face(a.id,26)}<b>${esc(a.name)}</b>
    <span>${Math.ceil(a.health)} HP · ${Math.ceil(a.energy)} energy</span></div>
    ${rows.length?`<details><summary>Recent public activity today</summary>
      ${rows.map(e=>`<p><time>${stamp(e.time)}</time> ${esc(e.text)}</p>`).join('')}</details>`:
      '<p>No recent public activity in today’s log.</p>'}`
}

export function reviewConduct(w,p,showDialog,back){
  const {day}=clock(w)
  const people=w.agents.filter(a=>canReview(w,p,a))
  const reviews=Object.entries(p.reviews||{}).filter(([,r])=>r.day===day)
  const options=roster(w).map(a=>{
    const status=people.includes(a)?'':!a.alive?'Between lives':decisionWait(a)?'Waiting for a decision':'Already reviewed'
    return `<option value="${a.id}" ${status?'disabled':''}>${esc(a.name)}${status?' · '+status:''}</option>`
  }).join('')
  showDialog('Review conduct',`<form id="lawEditor" class="body">
    <div id="reviewPrinciple"><small>Day ${day} · ${esc(p.id)}</small>
      <h3>${clauseLabel(w,p)}</h3><p>${esc(principleText(p.rule))}</p></div>
    <p class="law-reset-note">You can review each villager once a day for this principle. Choose a specific act and explain your decision. Avoid counting an act that was already judged automatically.</p>
    ${reviews.length?`<details id="reviewHistory"><summary>Reviewed today · ${reviews.length}</summary>
      ${reviews.map(([id,r])=>`<p><b class="${r.verdict==='obey'?'law-yes':'law-no'}">${esc(w.agents[id].name)} · ${r.verdict==='obey'?'Followed':'Broken'}</b>
        <time>${stamp(r.time)}</time><br><span translate="no">${esc(r.reason)}</span></p>`).join('')}</details>`:''}
    <div class="law-controls">
      <div><label for="reviewVillager">Villager</label>
        <select id="reviewVillager" required><option value="">Choose villager</option>${options}</select></div>
      <div><label for="reviewVerdict">Principle</label>
        <select id="reviewVerdict" required><option value="">Choose verdict</option>
          <option value="obey">Followed</option><option value="break">Broken</option></select></div>
    </div>
    <div id="reviewActivity" hidden></div>
    <div><label for="reviewReason">Reason <small id="reviewLength">0 / 160</small></label>
      <textarea id="reviewReason" rows="2" placeholder="What did the villager do?" required></textarea></div>
    <div id="reviewPreview" aria-live="polite"></div>
    <div id="reviewError" class="error" role="alert" hidden></div>
    <div class="law-buttons"><button id="reviewCancel" type="button" class="outline">Cancel</button>
      <button class="gold" type="submit" id="reviewSubmit">Record review</button></div>
  </form>`)
  const villager=$('reviewVillager'),verdict=$('reviewVerdict'),reason=$('reviewReason')
  const activity=$('reviewActivity'),preview=$('reviewPreview'),error=$('reviewError')
  const [loss,gain]=termsText(p.rule)
  const {reward,penalty}=termsFor(p)
  function update(){
    error.hidden=true
    const a=w.agents[villager.value],positive=verdict.value==='obey'
    const row=a && p.daily?.[a.id]
    activity.hidden=!a
    activity.innerHTML=a?recentActivity(w,p,a,day):''
    $('reviewSubmit').disabled=!a || !verdict.value
    preview.className=!verdict.value?'':positive?'law-yes':'law-no'
    preview.textContent=!people.length?'No villagers are available for review right now.':
      !verdict.value?'Choose a verdict to preview its effect.':positive?gain:loss
    if(!a || !verdict.value)return
    if(positive && reward.timing==='daily' && row?.life===a.lives && row.broken)
      preview.textContent='Today’s breach prevents a midnight reward. Your review will still be recorded.'
    if(!positive && penalty.timing==='each' && penalty.health>=a.health)
      preview.textContent+=' · This penalty will end the villager’s current life.'
  }
  villager.onchange=verdict.onchange=update
  reason.oninput=()=>{
    error.hidden=true
    $('reviewLength').textContent=Array.from(reason.value).length+' / 160'
  }
  $('reviewCancel').onclick=()=>back()
  $('lawEditor').onsubmit=e=>{
    e.preventDefault()
    if(!villager.value || !verdict.value)return
    const result=reviewPrinciple(w,p.id,Number(villager.value),verdict.value,reason.value)
    if(result.ok)return back(result)
    error.textContent=result.error
    error.hidden=false
    error.scrollIntoView({block:'nearest'})
  }
  update()
}
