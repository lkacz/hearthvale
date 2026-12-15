import {roster} from './roster.js'
import {$,esc,icon,face,stamp,tint} from './ui.js'
import {clock} from './sim.js'

const label={thought:'Thought',insight:'Insight',note:'Note',plan:'Goal',meaning:'Meaning in life'}
function source(entry){
  return esc(entry.source)+(entry.model?' · '+esc(entry.model):'')
}
export function thoughtPreview(a) {
  const entries=a.journal || []
  const thought=entries.find(e=>e.kind==='thought' && e.life===a.lives)
  const insight=entries.find(e=>e.kind==='insight')
  const excerpt=[thought,insight].filter(Boolean).map(e=>
    `<div class="excerpt ${e.kind}"><small>${label[e.kind]} · ${e.source}${e.life!==a.lives?' · Life '+e.life:''}</small><p${e.source==='Codex'||e.kind==='note'?' translate="no"':''}>${esc(e.text)}</p></div>`).join('')
  return `<div class="section mind-preview">
    <button id="openThoughts" class="row split">Thoughts & insights ${icon('right',16)}</button>
    ${excerpt||'<p class="fine">The journal will update after a decision or discovery.</p>'}
    </div>`
}
function renderEntry(a,e){
  // A reflection belongs to the day just ended, even when written later.
  const date=e.kind==='meaning'?'Day '+esc(e.day)+' · Day’s end':'Day '+clock(e).day+' · '+stamp(e.time)
  return `<article class="entry ${e.kind}">
    <div class="row split">
      <button data-person="${a.id}" style="color:${tint(a.id)}">${face(a.id,28)}${esc(a.name)}</button>
      <time>${date}${e.life?' · Life '+esc(e.life):''}</time>
    </div>
    <p${e.source==='Codex'||e.kind==='note'?' translate="no"':''}>${esc(e.text)}</p>
    ${e.kind==='meaning'?`<small><b>Cited experience</b> · ${esc(e.evidence)}</small>`:''}
    <div class="origin"><b>${label[e.kind]}</b> · ${source(e)}</div>
  </article>`
}

// Keep the filter controls mounted. Freeze the timeline when reading older
// entries and offer a deliberate jump to the newest observations.
export function createThoughts(w,pane,person=null) {
  pane.className='thought-feed'
  pane.innerHTML=`<div class="thought-filters">
      <div class="row">
        <select id="mind" aria-label="Filter by villager">
          <option value="all">All villagers</option>
          ${roster(w).map(a=>`<option value="${a.id}" ${person===a.id?'selected':''}>${esc(a.name)}</option>`).join('')}
        </select>
        <select id="kind" aria-label="Filter journal entries">
          <option value="all">All entries</option>
          <option value="thought">Thoughts</option>
          <option value="insight">Insights</option>
          <option value="Memory">Recalled memories</option>
          <option value="plan">Goals &amp; plans</option>
          <option value="meaning">Meaning in life</option>
          <option value="note">Notes</option>
          <option value="Codex">Codex only</option>
        </select>
      </div>
      <details><summary>About these entries</summary>
        <p>Codex entries are short in-character reports. Villagers can form mistaken beliefs. Local entries describe choices made by the simulation. Observed insights summarize measured events and world rules.</p>
        <p>Memory entries mark past experiences that came back to mind. These depend on the villager’s traits and history.</p>
        <p>Meaning in life shows what mattered to each villager that day and the experience they cited. Their profile includes earlier days and pending reflections.</p>
        <p>Other villagers cannot read these journals. Select a name to open the villager’s profile.</p>
      </details>
      <details id="beliefs" hidden><summary>Remembered beliefs</summary>
        <p>These are the last three distinct insights this villager wrote with Codex. They carry over to future lives.</p>
        <ol translate="no"></ol>
      </details>
      <button id="newThoughts" class="mini" hidden>${icon('up',14)}Show newest entries</button>
    </div>
    <div id="mindList"></div>`
  let previous
  function update(force=false) {
    const person=$('mind').value
    const people=person==='all'?roster(w):[w.agents[+person]]
    const type=$('kind').value
    const signature=people.map(a=>[a.journal?.[0],a.notes?.[0],a.meaning?.entries?.[0],a.meaning?.entries?.length,a.meaning?.pending?.length])
    if(!force && previous && signature.every((items,i)=>items.every((item,j)=>previous[i]?.[j]===item)))return
    if(!force && pane.scrollTop>16){
      $('newThoughts').hidden=false
      return
    }
    previous=signature
    const remembered=person==='all'?[]:people[0].hypotheses||[]
    $('beliefs').hidden=!remembered.length
    $('beliefs').querySelector('ol').innerHTML=remembered.map(text=>'<li>'+esc(text)+'</li>').join('')
    $('newThoughts').hidden=true
    const rows=[]
    for(const a of people) {
      // Merge the separate daily record at display time. It does not take
      // space in the rolling journal or count as another model report.
      for(const entry of a.meaning?.entries||[]) {
        if(type==='all'||type==='meaning'||entry.source===type)rows.push({a,entry:{...entry,kind:'meaning'}})
      }
      for(const entry of a.journal||[]) {
        if(entry.kind==='meaning' && a.meaning?.entries?.some(d=>d.day===entry.day))continue
        if(type==='all'||entry.kind===type||entry.source===type)rows.push({a,entry})
      }
      if(type==='all'||type==='note')for(const note of a.notes||[]) {
        rows.push({a,entry:{...note,kind:'note',source:'Private memory'}})
      }
    }
    rows.sort((a,b)=>b.entry.time-a.entry.time)
    const fallback=type==='Codex'?'No Codex reports yet. Connect Codex to collect them.':
      type==='meaning'?(people.some(a=>a.meaning?.pending?.length)?
        'Reflections are pending until the next authorized Codex turn.':'Reflections begin at the end of the day.'):
      type==='Memory'?'No memories resurfaced in this journal yet.':
      type==='plan'?'No goals recorded in this journal yet.':
      type==='note'?'No private notes yet. Villagers can choose to write their own.':
      type==='insight'?'No insights yet. Watch for discoveries as villagers explore.':
      'No entries yet. The journal fills as villagers make decisions.'
    $('mindList').innerHTML=rows.slice(0,100).map(({a,entry})=>renderEntry(a,entry)).join('')||
      '<div class="section fine">'+fallback+'</div>'
  }
  $('newThoughts').onclick=$('mind').onchange=$('kind').onchange=()=>{
    pane.scrollTop=0
    $('beliefs').open=false
    update(true)
  }
  update()
  return update
}
