import {roster} from './roster.js'
import {$,esc,face,icon} from './ui.js'
import {clock} from './sim.js'
import {MEANING_DAYS} from './meaning.js'

const waiting='The villager can write this reflection on their next authorized Codex turn. No extra turn is requested.'
const pendingLabel=days=>days.length===1?'Day '+days[0].day+' pending':days.length+' days pending'

export function meaningPreview(w,a) {
  const latest=a.meaning?.entries?.[0]
  const pending=a.meaning?.pending||[]
  return `<div id="meaningPreview" class="section">
    <button id="inspectMeaning" class="row split">Meaning in life ${icon('right',16)}</button>
    ${latest?`<div class="excerpt meaning">
      <small>Day ${esc(latest.day)} · Life ${esc(latest.life)} · ${esc(latest.source)}</small>
      <p${latest.source==='Codex'?' translate="no"':''}>${esc(latest.text)}</p></div>`:''}
    ${pending.length?`<p class="fine">${esc(pendingLabel(pending))} · Waiting for Codex</p>`:
      latest?'':`<p class="fine">Day ${clock(w).day} is in progress. Reflections begin at midnight.</p>`}
  </div>`
}

function statement(entry) {
  const {day,life,source,model,text,evidence}=entry
  return `<div class="row split">
      <h3>Day ${esc(day)} · Life ${esc(life)}</h3>
      <small id="meaningSource">${esc(source)}${model?' · '+esc(model):''}</small>
    </div>
    <blockquote id="meaningText"${source==='Codex'?' translate="no"':''}>${esc(text)}</blockquote>
    <div class="meaning-experience">
      <h4 class="row">${icon('scroll',16)}Cited experience</h4>
      <p id="meaningEvidence">${esc(evidence)}</p>
    </div>`
}

export function meaningView(w,personId,showDialog) {
  showDialog('Meaning in life',`<div id="meaningView" class="body numeric">
    <div class="meaning-controls">
      <div class="row">
        <span id="meaningFace"></span>
        <select id="meaningPerson" aria-label="Villager">
          ${roster(w).map(b=>`<option value="${esc(b.id)}" ${b.id===personId?'selected':''}>${esc(b.name)}</option>`).join('')}
        </select>
      </div>
      <div class="meaning-days">
        <button id="meaningEarlier" class="icon" aria-label="Previous day">${icon('back',17)}</button>
        <select id="meaningDay" aria-label="Reflection day"></select>
        <button id="meaningLater" class="icon" aria-label="Next day">${icon('right',17)}</button>
      </div>
    </div>
    <article id="meaningPage" aria-live="polite"></article>
    <small>Each villager keeps the last ${MEANING_DAYS} days of reflections across lives. Other villagers cannot read them.</small>
  </div>`)
  const person=$('meaningPerson'),picker=$('meaningDay')

  function chooseVillager() {
    const a=w.agents[Number(person.value)]
    const entries=a.meaning?.entries||[],pending=a.meaning?.pending||[]
    const today={day:clock(w).day}
    const days=[today,...entries,...pending].sort((a,b)=>b.day-a.day)
    // Keep the day selected when comparing villagers who share that day.
    const preferred=days.find(d=>d.day===Number(picker.value))||entries[0]||pending[0]||days[0]
    $('meaningFace').innerHTML=face(a.id,42)
    picker.innerHTML=days.map(d=>`<option value="${esc(d.day)}">Day ${esc(d.day)}${pending.includes(d)?' · Pending':d===today?' · Today':''}</option>`).join('')
    picker.disabled=days.length===1
    function show(index) {
      const current=days[index]
      picker.selectedIndex=index
      $('meaningEarlier').disabled=index===days.length-1
      $('meaningLater').disabled=index===0
      $('meaningPage').innerHTML=entries.includes(current)?statement(current):
        `<div class="meaning-wait">
          ${icon('quill',26)}
          ${pending.includes(current)?
            `<h3>Day ${esc(current.day)} pending</h3><p id="meaningPending">${waiting}</p>`:
            `<h3>Day ${esc(current.day)} in progress</h3><p id="meaningEmpty">Today’s experiences are still unfolding. The day closes at midnight.</p>`}
        </div>`
    }
    picker.onchange=()=>show(picker.selectedIndex)
    $('meaningEarlier').onclick=()=>show(picker.selectedIndex+1)
    $('meaningLater').onclick=()=>show(picker.selectedIndex-1)
    show(days.indexOf(preferred))
  }
  person.onchange=chooseVillager
  chooseVillager()
}
