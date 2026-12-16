import {roster} from './roster.js'
import {$,cap,esc,face,icon,stamp} from './ui.js'
import {clock} from './sim.js'
import {expressionFor,feelings} from './experience.js'
import {applyTraits,profileFor,TRAITS} from './personality.js'
import {bookBenefits,travelBenefits,farthestDistance,BOOK_SECONDS,EXPLORATION_SECONDS} from './comfort.js'

const tendencies={
  recollection:'Revisiting the past',
  caution:'Caution',
  sociability:'Social contact',
  resourceSeeking:'Seeking resources',
  curiosity:'Curiosity',
  planning:'Planning',
  cooperation:'Cooperation'
}
const when=time=>'Day '+clock({time}).day+' · '+stamp(time)
const score=(actual,preview)=>`<span class="trait-score">
  <b class="actual">${esc(actual)}</b>${icon('right',13)}<b class="preview">${esc(preview)}</b>
</span>`

function priorityRows(actual,preview) {
  return Object.entries(tendencies).map(([key,title])=>{
    const from=actual[key],to=preview[key]
    return `<div data-priority="${key}">
      <span>${title}</span>
      <span class="trait-bars" aria-hidden="true">
        <span style="--value:${from}%"></span><span style="--value:${to}%"></span>
      </span>
      ${score(from,to)}
    </div>`
  }).join('')
}

const exampleDistance=1000
const pixels=n=>Math.round(n).toLocaleString('en-US')+' px'

// Compare the same two experiences for both profiles. No page is read,
// record set or reward applied by moving a slider.
function showBenefits(w,traits,draft){
  const book=bookBenefits(traits,w),draftBook=bookBenefits(draft,w)
  const travel=travelBenefits(traits,exampleDistance,w),draftTravel=travelBenefits(draft,exampleDistance,w)
  $('traitBooks').innerHTML=`
    <div data-benefit="book-energy">Energy gained ${score(book.energy,draftBook.energy)}</div>
    <div data-benefit="book-pleasure">Pleasure gained ${score(book.pleasure,draftBook.pleasure)}</div>`
  $('traitTravel').innerHTML=`
    <div data-benefit="travel-pleasure">Pleasure gained ${score(travel.pleasure,draftTravel.pleasure)}</div>
    <div data-benefit="travel-relief">Suffering eased ${score(travel.relief,draftTravel.relief)}</div>`
}

function eventDetails(event) {
  return `<small>Life ${esc(event.life)} · ${when(event.time)}</small><div>${esc(event.text)}</div>`
}

function reactionRows(actual,preview) {
  // A fading reaction can round to zero for only one of the two profiles.
  const rows=new Map()
  for(const [side,events] of Object.entries({actual,preview})){
    for(const event of events){
      const {life,time,trait,text}=event
      const key=JSON.stringify([life,time,trait,text])
      const row=rows.get(key) || {event,actual:0,preview:0}
      row[side]=event.pleasure || event.suffering
      rows.set(key,row)
    }
  }
  if(!rows.size)return '<small>No other recent reactions.</small>'
  return [...rows.values()].map(({event,actual,preview})=>`<div class="trait-reaction">
    <div>${eventDetails(event)}</div>
    <div><small>${esc(cap(event.trait))}</small>
      <div>${event.pleasure?'Pleasure':'Suffering'} ${score('+'+actual,'+'+preview)}</div>
    </div>
  </div>`).join('')
}

// The simulation pauses for the dialog. Preview scores stay in the controls
// until applied. Both profiles see the same surroundings and history.
export function personalityView(w,a,showDialog,onApply) {
  showDialog('Personality',`<div class="body numeric" id="personality">
    <div class="row trait-person">
      <span id="traitFace"></span>
      <div>
        <select id="traitPerson" aria-label="Villager">
          ${roster(w).map(b=>`<option value="${esc(b.id)}" ${a.id===b.id?'selected':''}>${esc(b.name)}</option>`).join('')}
        </select>
        <small id="traitMoment"></small>
      </div>
      <button id="traitReset" class="mini" disabled>Reset preview</button>
    </div>
    <div class="trait-guide" id="traitGuide">
      <span>Preview changes with the sliders. Apply them to keep the new scores across lives.</span>
      <b><span class="actual">Current</span>${icon('right',14)}<span class="preview">Preview</span></b>
    </div>
    <div class="trait-columns">
      <section>
        <h3>Big Five traits</h3>
        ${TRAITS.map(key=>`<label>
          ${esc(cap(key))}<span id="score-${key}"></span>
          <input type="range" min="0" max="100" step="1" data-trait="${key}"
            aria-label="${esc(cap(key))}" aria-describedby="traitGuide">
        </label>`).join('')}
        <div class="trait-actions">
          <button id="traitOriginal" class="outline" disabled>Preview original</button>
          <button id="traitApply" class="gold" disabled>Apply changes</button>
        </div>
        <small id="traitStatus" role="status"></small>
      </section>
      <section>
        <h3>Behavioral tendencies</h3>
        <div id="traitPriorities"></div>
        <small>Traits shape feelings, memory and local choices. Codex receives the updated scores on its next turn and chooses its own response. These scores cannot predict human behavior.</small>
      </section>
    </div>
    <section class="trait-mood">
      <div id="traitFeelings" aria-live="polite"></div>
      <div id="traitReasons" class="fine"></div>
    </section>
    <div id="traitComfort">
      <section>
        <h3 class="row">${icon('book',17)}Reading a book</h3>
        <small>Maximum on the first read of each page</small>
        <div class="trait-gains" id="traitBooks"></div>
        <small>Extraversion below 50 and openness above 50 each help. Pleasure fades over ${BOOK_SECONDS}s.</small>
      </section>
      <section>
        <h3 class="row">${icon('map',17)}Exploring farther</h3>
        <small>Example peak at <b id="traitExample">${pixels(exampleDistance)}</b> · Best <b id="traitRecord"></b></small>
        <div class="trait-gains" id="traitTravel"></div>
        <small>With openness above 50, each new distance record from the well adds to the boost. It builds over 40 new pixels and fades over ${EXPLORATION_SECONDS}s.</small>
      </section>
    </div>
    <section class="trait-events">
      <h3 class="row">${icon('thought',19)}Memories &amp; reactions</h3>
      <div id="traitRecall" hidden></div>
      <div id="traitReactions"></div>
      <small id="traitLimits">Each effect is shown before physical limits apply.</small>
    </section>
  </div>`)
  const panel=$('personality')
  const sliders=panel.querySelectorAll('input[data-trait]')
  let current,baseline,mood,draft

  function compare() {
    draft={}
    for(const input of sliders){
      const key=input.dataset.trait
      draft[key]=input.valueAsNumber
      $('score-'+key).innerHTML=score(current.traits[key],draft[key])
    }
    const changed=TRAITS.some(key=>draft[key]!==current.traits[key])
    const original=current.originalTraits
    const restoring=original && TRAITS.every(key=>draft[key]===original[key])
    panel.dataset.preview=String(changed)
    $('traitReset').disabled=$('traitApply').disabled=!changed
    $('traitOriginal').disabled=!original || restoring
    $('traitStatus').textContent=restoring?'Apply to restore the original scores.':
      changed?'Closing or switching villagers discards this preview.':
      original?'Using edited scores.':'Using original scores.'
    const copy={...current,traits:draft}
    const profile=changed?profileFor(w,copy):baseline
    const state=changed?feelings(w,copy):mood
    $('traitPriorities').innerHTML=priorityRows(baseline.priorities,profile.priorities)
    showBenefits(w,current.traits,draft)
    $('traitFeelings').innerHTML=['pleasure','suffering'].map(key=>
      `<div data-feeling="${key}">${cap(key)}${score(mood[key],state[key])}</div>`).join('')
    $('traitReasons').textContent=state.reasons.join(' · ')
    const {recall,reactions}=profile
    $('traitRecall').hidden=!recall
    $('traitRecall').innerHTML=recall?`<b>On my mind</b> ${eventDetails(recall)}`:''
    $('traitReactions').innerHTML=reactionRows(baseline.reactions,reactions)
    $('traitLimits').hidden=!baseline.reactions.length && !reactions.length
  }

  function preview(traits) {
    for(const input of sliders)input.value=traits[input.dataset.trait]
    compare()
  }
  function reset() {
    current=w.agents.find(b=>b.id===Number($('traitPerson').value))
    baseline=profileFor(w,current)
    mood=feelings(w,current)
    $('traitFace').innerHTML=face(current.id,48,expressionFor(w,current,mood))
    $('traitMoment').textContent='Life '+current.lives+' · '+when(w.time)
    $('traitRecord').textContent=pixels(farthestDistance(current))
    preview(current.traits)
  }
  $('traitPerson').onchange=reset
  $('traitReset').onclick=reset
  $('traitOriginal').onclick=()=>preview(current.originalTraits)
  $('traitApply').onclick=()=>{
    if(!applyTraits(w,current,draft))return
    const saved=onApply()
    reset()
    $('traitStatus').textContent=saved===false?'Applied for this session. Export the world to keep your changes.':
      current.name+(current.originalTraits?'’s changes saved.':'’s original scores restored.')
  }
  for(const input of sliders)input.oninput=compare
  reset()
}
