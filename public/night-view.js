import {roster} from './roster.js'
import {$,esc,face,icon,stamp,cap} from './ui.js'
import {clock} from './sim.js'

const begins='At 20:00 every villager is due to review the constitution and the library.'
const waiting=a=>a.nights?.pending||[]
const history=a=>a.nights?.entries||[]

export function nightPreview(a) {
  const latest=history(a)[0],pending=waiting(a)
  return `<div id="nightPreview" class="section">
    <button id="inspectNights" class="row split">Nightly review ${icon('right',16)}</button>
    ${pending.length?`<p class="fine review-pending">${pending.length===1?'Night '+esc(pending[0])+' pending':pending.length+' nights pending'} · Awaiting a decision</p>`:''}
    ${latest?`<div class="excerpt">
      <small>Night ${esc(latest.night)} · ${esc(latest.source)}</small>
      <p><b>Constitution</b> <span${latest.source==='Codex'?' translate="no"':''}>${esc(latest.constitution)}</span></p>
      <p><b>Library</b> <span${latest.source==='Codex'?' translate="no"':''}>${esc(latest.library)}</span></p>
    </div>`:pending.length?'':`<p class="fine">${begins}</p>`}
  </div>`
}

function record(a,entry) {
  return `<article data-review="${esc(a.id)}">
    <div class="row split">
      <h3 class="row">${face(a.id,34)}${esc(a.name)}</h3>
      ${entry?`<small>${esc(entry.source)} · Day ${clock({time:entry.at}).day} · ${stamp(entry.at)}</small>`:
        '<small class="review-pending">Pending · Awaiting a decision</small>'}
    </div>
    ${entry?`<h4 class="row">${icon('scales',16)}Constitution</h4>
      <p class="review-constitution"${entry.source==='Codex'?' translate="no"':''}>${esc(entry.constitution)}</p>
      <h4 class="row">${icon('book',16)}Library</h4>
      <p class="review-library"${entry.source==='Codex'?' translate="no"':''}>${esc(entry.library)}</p>
      ${entry.action?`<small class="review-choice">First action chosen · ${esc(cap(entry.action))}</small>`:''}`:''}
  </article>`
}

export function nightView(w,personId,showDialog) {
  const nights=[...new Set(roster(w).flatMap(a=>[...waiting(a),...history(a).map(r=>r.night)]))].sort((a,b)=>b-a)
  showDialog('Nightly review',`<div class="body numeric" id="nightView">
    <p>${begins} They can act on either, both or neither.</p>
    ${nights.length?`<div class="review-controls">
      <select id="reviewPerson" aria-label="Villager">
        <option value="all">All villagers</option>
        ${roster(w).map(a=>`<option value="${esc(a.id)}" ${a.id===personId?'selected':''}>${esc(a.name)}</option>`).join('')}
      </select>
      <select id="reviewNight" aria-label="Review night">
        ${nights.map(n=>`<option value="${esc(n)}">Night ${esc(n)}</option>`).join('')}
      </select>
      <small id="reviewCount"></small>
    </div>
    <div id="nightRecords" aria-live="polite"></div>`:'<small>No reviews yet.</small>'}
  </div>`)
  if(!nights.length)return
  const person=$('reviewPerson'),picker=$('reviewNight')
  function show() {
    const night=Number(picker.value)
    const rows=roster(w).map(a=>({a,entry:history(a).find(r=>r.night===night)}))
      .filter(({a,entry})=>entry||waiting(a).includes(night))
    $('reviewCount').textContent=rows.filter(r=>r.entry).length+' of '+rows.length+' reviewed'
    $('nightRecords').innerHTML=rows.filter(({a})=>person.value==='all'||a.id===Number(person.value))
      .map(({a,entry})=>record(a,entry)).join('')||'<small>No record for this villager that night.</small>'
  }
  picker.onchange=person.onchange=show
  show()
}
