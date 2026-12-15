import {$,esc,icon,cap} from './ui.js'
import {normalizeConsequences,hasEffect,effectText,rewardItems} from './law-effects.js'
import {principleDefaults} from './law-consequences.js'
import {CAPACITY,LAW_MOOD_SECONDS} from './experience.js'

const measures=['health','energy','pleasure','suffering']
const sides=['penalty','reward']
const magnitude=(side,key)=>$(side+cap(key))
const items=side=>$(side==='penalty'?'penaltyItems':'rewardItem')

function panel(side){
  const reward=side==='reward'
  const title=reward?'Reward':'Punishment'
  const choices=reward?rewardItems.map(item=>`<option value="${esc(item)}">${esc(cap(item))}</option>`).join(''):
    Array.from({length:CAPACITY},(_,i)=>`<option value="${i+1}">${i+1} ${i?'items':'item'}</option>`).join('')+
    '<option value="all">All carried items</option>'
  const pack=reward?'rewardItem':'penaltyItems'
  return `<details id="law${cap(side)}">
    <summary><b>${title}</b><span id="${side}Summary" aria-live="polite"></span>${icon('down',16)}</summary>
    <div class="effect-fields">
      <div class="effect-options">
        <div id="${side}Schedule">
          <label for="${side}Timing">Apply</label>
          <select id="${side}Timing" aria-label="${title} timing">
            <option value="each">${reward?'Each duty fulfilled':'Each violation'}</option>
            <option value="daily">Once at midnight</option>
          </select>
        </div>
        <div>
          <label for="${pack}">${reward?'Give if there’s space':'Take from pack'}</label>
          <select id="${pack}"><option value="">No items</option>${choices}</select>
        </div>
      </div>
      <div class="effect-amounts">${measures.map(key=>{
        const gain=reward!==(key==='suffering')
        return `<div><label for="${side+cap(key)}"><span>${gain?'+':'−'}</span>${cap(key)}</label>
          <input type="number" id="${side+cap(key)}" min="0" max="100" step="1" inputmode="numeric"
            aria-label="${title} · ${gain?'Increase':'Decrease'} ${key}" placeholder="0"></div>`
      }).join('')}</div>
      <div class="row split"><small>Use 0–100 per effect. Mood changes fade over ${LAW_MOOD_SECONDS} simulated seconds.</small>
        <button type="button" class="mini" id="clear${cap(side)}" aria-label="Clear ${title.toLowerCase()}">Clear</button></div>
      <p class="effect-hint" id="${side}Hint"></p>
    </div>
  </details>`
}

function readSide(side,allowEach){
  const effect={timing:side==='reward' && !allowEach?'daily':$(side+'Timing').value}
  for(const key of measures){
    const input=magnitude(side,key)
    if(!input.validity.valid)return null
    if(input.valueAsNumber>0)effect[key]=input.valueAsNumber
  }
  const item=items(side).value
  if(item && side==='reward')effect.item=item
  else if(item)effect.items=item==='all'?item:Number(item)
  return effect
}

function update(id,text){
  if($(id).textContent!==text)$(id).textContent=text
}

function describe(side,effect,kind){
  const reward=side==='reward',principle=kind==='charter',duty=kind==='duty'
  const daily=effect?.timing==='daily'
  const timing=daily?'At midnight':!reward?'Per violation':principle?'When obeyed':'Per duty'
  update(side+'Summary',!effect?'Check amounts':hasEffect(effect)?
    effectText(effect,reward)+' · '+timing:'None')
  if(principle){
    update(side+'Hint',reward?
      daily?'At midnight, reward each villager who followed this principle at least once and never broke it that day.':
        'Reward each recorded instance of following this principle.':
      daily?'At midnight, apply once to each villager who broke this principle that day.':
        'Apply each time a violation of this principle is recorded.')
    return
  }
  update(side+'Hint',reward?
    daily?'At midnight, reward villagers with no violations of this law who '+(duty?
      'fulfilled at least one duty that day.':'completed at least one action that day.'):
      'Reward each completed duty once per round.':
    daily?'At midnight, apply once to each villager who violated this law that day.':
      duty?'Apply at each missed deadline when the villager had a chance to act.':
        'Apply as soon as a villager completes the forbidden action.')
}

function fillSide(side,effect){
  $(side+'Timing').value=effect.timing
  items(side).value=effect.items||effect.item||''
  for(const key of measures)magnitude(side,key).value=effect[key]||''
}

// Keep the draft in the form. Changing the procedure, action or kind should
// never commit a half-written policy or erase a custom amount.
export function effectEditor(rule,settingsOnly=false){
  $('lawEffect').innerHTML=`<div id="lawScope" aria-live="polite"></div><div id="effectEditor">${sides.map(panel).join('')}</div>`
  const initial=rule?.consequences && normalizeConsequences(rule.consequences,!!rule.required || rule.action==='charter')
  const edited=new Set()
  for(const side of sides){
    // Both disclosures can sit just above the sticky Save bar. Bring newly
    // revealed controls into view after the native summary toggle.
    const section=$('law'+cap(side))
    section.querySelector('summary').onclick=()=>requestAnimationFrame(()=>{
      if(section.open && section.isConnected)section.scrollIntoView({block:'nearest'})
    })
    if(initial)fillSide(side,initial[side])
    section.oninput=()=>edited.add(side)
    for(const key of measures){
      const input=magnitude(side,key)
      input.oninvalid=()=>input.closest('details').open=true
    }
    $('clear'+cap(side)).onclick=()=>{
      items(side).value=''
      for(const key of measures)magnitude(side,key).value=''
      items(side).dispatchEvent(new Event('input',{bubbles:true}))
    }
  }
  if(settingsOnly)$('lawPenalty').open=true
  let previousKind
  return function preview(kind,scope){
    const principle=kind==='charter',allowEach=kind!=='ban'
    update('lawScope',scope)
    if(previousKind!==kind){
      const defaults=principle?principleDefaults:normalizeConsequences()
      if(!initial)for(const side of sides)if(!edited.has(side))fillSide(side,defaults[side])
      $('rewardTiming').options[0].textContent=principle?'Each time obeyed':'Each duty fulfilled'
      $('rewardSchedule').hidden=!allowEach
      previousKind=kind
    }
    const draft={}
    for(const side of sides){
      draft[side]=readSide(side,allowEach)
      describe(side,draft[side],kind)
    }
    return normalizeConsequences(draft,allowEach)
  }
}
