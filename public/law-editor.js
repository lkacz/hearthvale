import {roster} from './roster.js'
import {$,esc,icon,cap} from './ui.js'
import {observerLaw,revokeDivine,setConsequences} from './sim.js'
import {lawChoices,ruleText,VOTING_SECONDS} from './constitution.js'
import {clauseLabel} from './law-label.js'
import {DUTY_SECONDS} from './duties.js'
import {effectEditor} from './effect-editor.js'
import {gatherResources,maxGatherCount} from './gather-rule.js'
import {principleText} from './law-consequences.js'

const {verbs,where,items,duties,supplies}=lawChoices
const options=choices=>Object.entries(choices).map(([v,label])=>
  `<option value="${esc(v)}">${esc(cap(label||v))}</option>`).join('')
const condition={always:'Always',day:'During the day',night:'At night',sheltered:'In shelter',
  outside:'Outside shelter',healthy:'At full health',last:'Last unit at a source'}

const actionsForPrinciples='<option value="">Observer review</option>'+options(verbs)
const principleScope='Selected actions count automatically when completed. You can also review other conduct once per villager per day and give a reason.'
const footer=`<div id="principleCriteria" class="law-controls" hidden>
    <div><label for="principleObey">Counts as obeying</label>
      <select id="principleObey">${actionsForPrinciples}</select></div>
    <div><label for="principleBreak">Counts as breaking</label>
      <select id="principleBreak">${actionsForPrinciples}</select></div>
  </div>
  <fieldset id="gatherFields" hidden disabled>
    <legend>Gathering rule</legend>
    <div class="gather-controls">
      <div><label for="gatherItem">Resource</label>
        <select id="gatherItem"><option value="">Any resource</option>${options(Object.fromEntries(gatherResources.map(k=>[k,k])))}</select></div>
      <div><label for="gatherPeriod">How often</label>
        <select id="gatherPeriod"><option value="day">Daily target</option><option value="each">Every collection</option></select></div>
      <div id="gatherAmount"><label for="gatherCount">Min. units</label>
        <input id="gatherCount" type="number" inputmode="numeric" min="1" max="${maxGatherCount}" step="1" value="1" required></div>
    </div>
    <div id="gatherOptions">
      <label><input id="gatherStore" type="checkbox">Deposit the gathered units in a chest</label>
      <label><input id="gatherRequired" type="checkbox">Count a missed target as a breach at midnight</label>
    </div>
    <p id="gatherHint"></p>
  </fieldset>
  <div id="lawEffect"></div>
  <div id="lawError" class="error" role="alert" hidden></div>
  <div class="law-buttons"><button id="lawCancel" type="button" class="outline">Cancel</button>
    <button class="gold" type="submit" id="lawSubmit">Save changes</button></div>`

function principleFields(rule){
  const obey=$('principleObey'),breach=$('principleBreak')
  const fields=$('gatherFields'),item=$('gatherItem'),period=$('gatherPeriod'),count=$('gatherCount')
  const store=$('gatherStore'),required=$('gatherRequired'),prior=rule?.criteria?.gather
  obey.value=rule?.criteria?.obey||''
  breach.value=rule?.criteria?.break||''
  item.value=prior?.item||''
  count.value=prior?.count||1
  store.checked=!!prior?.store
  required.checked=!!prior?.required
  let side=obey.value==='gather'?'obey':breach.value==='gather'?'break':''
  period.value=prior?.period||'each'
  function refresh(){
    const next=obey.value==='gather'?'obey':breach.value==='gather'?'break':''
    if(next && next!==side)period.value=next==='obey'?'day':'each'
    if(next)side=next
    fields.hidden=fields.disabled=!next || $('principleCriteria').hidden
    const daily=period.value==='day',delivery=daily && next==='obey'
    $('gatherAmount').hidden=count.disabled=!daily
    $('gatherOptions').hidden=required.disabled=!delivery
    store.disabled=!delivery || breach.value==='store'
    if(delivery && store.disabled)store.checked=false
    const hint=!daily?'Every successful collection counts, including picking up loose items.':
      next==='break'?'One breach per villager when the daily total reaches this amount. Loose items do not count.':
      'Each villager can meet the target once a day. Only fresh harvests count. Progress resets at midnight.'
    if($('gatherHint').textContent!==hint)$('gatherHint').textContent=hint
    // Both sides may use observer review. A required chest delivery
    // cannot also be a breach of the same principle.
    for(const [field,other] of [[obey,breach],[breach,obey]]){
      for(const option of field.options)option.disabled=!!option.value && (option.value===other.value ||
        field===breach && option.value==='store' && !store.disabled && store.checked)
    }
  }
  $('principleCriteria').onchange=e=>{
    refresh()
    if(e.target.value==='gather')fields.scrollIntoView({block:'nearest'})
  }
  return function criteria(){
    refresh()
    const checks={...(obey.value?{obey:obey.value}:{}),...(breach.value?{break:breach.value}:{})}
    if(!fields.hidden)checks.gather={period:period.value,...(item.value?{item:item.value}:{}),
      ...(!count.disabled?{count:count.valueAsNumber}:{}),...(!store.disabled && store.checked?{store:true}:{}),
      ...(!required.disabled && required.checked?{required:true}:{})}
    return checks
  }
}

function scopeFor(checks){
  if(!checks.gather)return principleScope
  if(checks.gather.period==='day' && !$('gatherCount').validity.valid)return 'Enter a whole number from 1 to '+maxGatherCount+'.'
  return principleText({criteria:checks})
}

function showError(message){
  const error=$('lawError')
  error.textContent=message
  error.hidden=false
  error.scrollIntoView({block:'nearest'})
}

export function editConsequences(w,showDialog,back,prior){
  const rule=prior.rule
  showDialog('Punishments and rewards',`<form id="lawEditor" class="body">
    <strong>${esc(prior.id)} · ${rule.text?clauseLabel(w,prior):esc(ruleText(rule))}</strong>
    <p class="law-reset-note">Your changes take effect immediately without a vote. Saving
      clears today’s pending consequences for this law${rule.required?' and starts a fresh duty round':''}.</p>
    ${footer}
  </form>`)
  const kind=rule.action==='charter'?'charter':rule.required?'duty':'ban'
  const criteria=principleFields(rule)
  $('principleCriteria').hidden=kind!=='charter'
  const effects=effectEditor(rule,true)
  function preview(){
    $('lawError').hidden=true
    const scope=kind==='charter'?scopeFor(criteria()):rule.text?ruleText({...rule,text:undefined}):'Applies to all villagers.'
    return effects(kind,scope)
  }
  preview()
  $('lawCancel').onclick=()=>back()
  $('lawEditor').oninput=preview
  $('lawEditor').onsubmit=e=>{
    e.preventDefault()
    const {entry,error}=setConsequences(w,prior.id,preview(),kind==='charter'?criteria():undefined)
    if(error)return showError(error)
    back(entry,'active')
  }
}

export function editLaw(w,showDialog,back,prior){
  const rule=prior?.rule
  const editing=!!prior
  const majority=Math.floor(roster(w).length/2)+1
  let mode=editing?'divine':'vote'
  showDialog(editing?'Edit divine right':'New constitution entry',`<form id="lawEditor" class="body">
    ${editing?'':`<div class="law-path" role="group" aria-label="How this entry becomes law">
      <button type="button" data-mode="vote">${icon('scales',17)}Village vote</button>
      <button type="button" data-mode="divine">${icon('crown',17)}Divine right</button>
    </div>`}
    <p id="lawPath"></p>
    <div><label for="lawText">Entry <small id="lawLength"></small></label>
      <textarea id="lawText" rows="3" placeholder="Write the entry as villagers will see it." required></textarea></div>
    <div><label for="lawReason">Reason <small id="reasonStatus"></small></label>
      <textarea id="lawReason" rows="2" placeholder="Why does this matter to the village?"></textarea></div>
    <div class="law-controls">
      <div><label for="lawKind">Enforcement</label>
        <select id="lawKind"><option value="charter">Written principle</option>
          <option value="ban">Ban an action</option><option value="duty">Require an action</option></select></div>
      <div id="actionField" hidden><label for="lawAction">Action</label><select id="lawAction"></select></div>
      <div id="itemField" hidden><label for="lawItem">Item</label><select id="lawItem"></select></div>
      <div id="whenField" hidden><label for="lawWhen">Condition</label><select id="lawWhen"></select></div>
    </div>
    ${footer}
  </form>`)
  const kind=$('lawKind'),action=$('lawAction'),item=$('lawItem'),when=$('lawWhen')
  const text=$('lawText'),reason=$('lawReason'),form=$('lawEditor')
  const criteria=principleFields(rule)
  const effects=effectEditor(rule)
  text.value=rule?.text||''
  reason.value=prior?.reason||''
  kind.value=!rule || rule.action==='charter'?'charter':rule.required?'duty':'ban'
  function setMode(value){
    mode=value
    const vote=mode==='vote'
    for(const b of form.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
    $('lawPath').textContent=vote?
      'Villagers decide. '+majority+' of '+roster(w).length+' must vote yes within '+VOTING_SECONDS+' simulated seconds. You have no vote. They may later repeal it.':
      editing?
        'Saving replaces this right immediately and clears its pending consequences. Previous versions stay in History.':
        'Takes effect immediately without a vote. Only you can change or revoke it. Previous versions stay in History.'
    reason.required=vote
    $('lawSubmit').textContent=editing?'Save changes':vote?'Open vote':'Enact divine right'
    preview()
  }
  function fields(){
    const ban=kind.value==='ban'
    const choices=ban?items[action.value]:action.value==='give'?supplies:null
    $('itemField').hidden=!choices
    item.innerHTML='<option value="">Any item</option>'+options(Object.fromEntries((choices||[]).map(k=>[k,k])))
    $('whenField').hidden=!ban
    when.innerHTML=options(Object.fromEntries(Object.keys(where).filter(k=>k!=='last'||action.value==='gather')
      .map(k=>[k,condition[k]])))
  }
  function actions(){
    $('principleCriteria').hidden=kind.value!=='charter'
    $('actionField').hidden=kind.value==='charter'
    action.innerHTML=kind.value==='charter'?'':options(kind.value==='duty'?duties:verbs)
    fields()
  }
  function preview(){
    $('lawError').hidden=true
    $('lawLength').textContent=Array.from(text.value).length+' / 480'
    $('reasonStatus').textContent=(reason.required?'Required':'Optional')+' · '+Array.from(reason.value).length+' / 160'
    const principle=kind.value==='charter',duty=kind.value==='duty'
    const checks=criteria()
    const scope=principle?scopeFor(checks):
      ruleText({action:action.value,required:duty,interval:DUTY_SECONDS,when:when.value,item:item.value})
    return effects(kind.value,scope)
  }
  for(const button of form.querySelectorAll('[data-mode]'))button.onclick=()=>setMode(button.dataset.mode)
  actions()
  if(rule && rule.action!=='charter'){
    action.value=rule.action
    fields()
    item.value=rule.item||''
    when.value=rule.when||'always'
  }
  setMode(mode)
  kind.onchange=()=>{actions();preview()}
  action.onchange=()=>{fields();preview()}
  form.oninput=e=>{if(e.target!==kind && e.target!==action)preview()}
  $('lawCancel').onclick=()=>back()
  form.onsubmit=e=>{
    e.preventDefault()
    const {entry,error:message}=observerLaw(w,{mode,kind:kind.value,text:text.value,reason:reason.value,
      target:action.value||undefined,item:item.value||undefined,want:kind.value==='ban'?when.value:undefined,
      replace:prior?.id,consequences:preview(),...(kind.value==='charter'?{criteria:criteria()}:{})})
    if(message)return showError(message)
    back(entry,mode==='vote'?'pending':'active')
  }
}

export function confirmRevocation(w,p,showDialog,back){
  showDialog('Revoke divine right?',`<div class="body" id="lawEditor">
    <strong>${p.rule.text?`<span translate="no">${esc(p.rule.text)}</span>${p.rule.action==='charter'?'':' · '+esc(ruleText({...p.rule,text:undefined}))}`:esc(ruleText(p.rule))}</strong>
    <p>This entry will stop applying immediately. Its record will remain in History.</p>
    <div class="error" id="lawError" role="alert" hidden></div>
    <div class="law-buttons"><button id="lawCancel" class="outline">Cancel</button>
      <button class="gold" id="lawRevoke">Revoke right</button></div>
  </div>`)
  $('lawCancel').onclick=()=>back()
  $('lawRevoke').onclick=()=>{
    const result=revokeDivine(w,p.id)
    if(result.entry)return back(result.entry,'history')
    $('lawError').hidden=false
    $('lawError').textContent=result.error
  }
}
