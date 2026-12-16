import {$,esc,icon} from './ui.js'
import {language} from './language.js'
import {localized} from './parameter-observer.js'
import {parameter,parameters} from './parameters.js'
import {activePreset,presetById,presetChanges,standardPreset,worldPresets,presetMatrix} from './world-presets.js'

const local=(en,pl)=>language()==='pl'?pl:en
const number=value=>value.toLocaleString(language(),{maximumFractionDigits:2})
const symbols={
  heaven:['#ffda88','M3 17h18M6 17a6 6 0 0 1 12 0M12 3v4M3 8l3 3m15-3-3 3M7 21h10'],
  gilded:['#f5b571','M4 20v-7a8 8 0 0 1 16 0v7M2 20h20M12 5c-5 4-4 9-4 15m4-15c5 4 4 9 4 15M4 14h16M12 5V2m-2 0h4'],
  stoics:['#97c3df','M3 8h18L12 3 3 8Zm2 3h14M6 11v7m4-7v7m4-7v7m4-7v7M4 18h16M2 21h20'],
  commons:['#93e4bd','M2 12h20a10 10 0 0 1-20 0ZM6 9c-3-3 3-3 0-6m6 6c-3-3 3-3 0-6m6 6c-3-3 3-3 0-6'],
  library:['#c9b2ff','M12 9C10 6 5 6 2 6v13q7-1 10 2 3-3 10-2V6c-3 0-8 0-10 3v12M12 2v3M6 11l2 1m10-1-2 1'],
  horizon:['#73dceb','M2 18l6-9 4 5 4-7 6 11M3 21h18M3 9a4 4 0 0 1 8-4'],
  valley:['#b8cdb5','M2 12 12 4l10 8M6 10v10h12V10M10 20v-6h4v6M3 20h18'],
  silence:['#a4bbdb','M2 20h20M6 20v-5m-4 0 4-7 4 7H2ZM13 16l3-6 3 6M16 16v4M13 3a5 5 0 0 0 7 5 6 6 0 0 1-7-5Z'],
  winter:['#92ceff','M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4M20 13l-4 1 1 4M4 13l4 1-1 4M20 11l-4-1 1-4'],
  glass:['#ffabc9','M12 21 4 13C-2 6 6 0 12 6c6-6 14 0 8 7ZM12 6l-2 5 4 1-2 5'],
  hell:['#ff9078','M13 2q2 6-4 10Q7 11 7 7C-1 15 7 22 12 22c8 0 11-9 6-14q0 3-2 4 2-6-3-10ZM12 22q-5-3 0-7 5 4 0 7Z']
}
export const presetTitle=()=>local('World presets','Warianty świata')
const nameOf=p=>p?localized(p.name):local('Custom','Własne')
const environments=()=>[local('Abundance','Dostatek'),local('Scarcity','Niedobór')]
const sensitivities=()=>[local('Low sensitivity','Niska wrażliwość'),local('High sensitivity','Wysoka wrażliwość')]
const paired=presetMatrix.flat()
const themes=worldPresets.filter(p=>p!==standardPreset && !paired.includes(p))
function axes(p){
  const row=presetMatrix.findIndex(pair=>pair.includes(p))
  if(row<0)return ''
  return environments()[row]+' · '+sensitivities()[presetMatrix[row].indexOf(p)].toLowerCase()
}
const preview=p=>[axes(p),localized(p.description)].filter(Boolean).join(' — ')
export function newVillagePreset(){
  const option=p=>`<option value="${p.id}" ${p===standardPreset?'selected':''}>${esc(nameOf(p))}</option>`
  return `<div translate="no" class="new-preset">
    <label class="split">${presetTitle()}<select id="newVillagePreset">
      ${option(standardPreset)}
      <optgroup label="${local('Conditions × sensitivity','Warunki × wrażliwość')}">${paired.map(option).join('')}</optgroup>
      <optgroup label="${local('Other worlds','Pozostałe światy')}">${themes.map(option).join('')}</optgroup>
    </select></label><div class="fine" id="newPresetInfo">${esc(localized(standardPreset.description))}</div>
  </div>`
}
export function bindVillagePreset(){
  $('newVillagePreset').onchange=e=>{
    $('newPresetInfo').textContent=preview(presetById(e.target.value))
  }
}

function tile(p,active,headers=''){
  const [color,path]=symbols[p.id]
  return `<button data-preset="${p.id}" style="--accent:${color}" aria-controls="presetInfo"
    ${headers?'aria-describedby="'+headers+'"':''} ${p===active?'aria-current="true"':''}>
    <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>
    <span>${esc(nameOf(p))}</span>${p===active?icon('tick',15):''}
  </button>`
}

function presetGrid(active){
  return `<div id="presetGrid" role="group" aria-label="${presetTitle()}">
    <div id="presetMatrix" role="group" aria-label="${local('Conditions × sensitivity','Warunki × wrażliwość')}">
      <span class="preset-corner">${local('Conditions','Warunki')}</span>
      ${sensitivities().map((name,col)=>`<span id="sensitivity${col}">${name}</span>`).join('')}
      ${presetMatrix.map((pair,row)=>`<span class="preset-row" id="environment${row}">${environments()[row]}</span>
        ${pair.map((p,col)=>tile(p,active,'environment'+row+' sensitivity'+col)).join('')}`).join('')}
    </div>
    <div class="preset-themes">${tile(standardPreset,active)}${themes.map(p=>tile(p,active)).join('')}</div>
  </div>`
}

function compareRow(labels,key,from,to){
  const [en,pl,unit,plUnit=unit]=labels[key]
  return `<div class="preset-value"><span>${esc(local(en,pl))}</span>
    <span>${from===to?'':number(from)+' → '}<strong>${number(to)} ${esc(local(unit,plUnit))}</strong></span></div>`
}
function compare(w,p,sections,labels,changes){
  const highlights=p.highlights.map(k=>compareRow(labels,k,parameter(w,k),p.values[k]??parameters[k].base)).join('')
  const groups=sections.map(([,en,pl,keys])=>{
    const rows=changes.filter(c=>keys.includes(c.key))
    return rows.length?`<h4>${local(en,pl)}</h4>${rows.map(c=>compareRow(labels,c.key,c.from,c.to)).join('')}`:''
  }).join('')
  const localChanges=changes.some(c=>c.key.startsWith('demo')||c.key.startsWith('bias_'))
  return `<article style="--accent:${symbols[p.id][0]}">
    <h3>${esc(nameOf(p))}</h3>
    <div class="preset-description">${esc(preview(p))}</div>
    <div class="preset-question">${esc(localized(p.question))}</div>
    <div class="preset-highlights">${highlights}</div>
    ${changes.length?`<details id="presetDiff"><summary>${local('All changes','Wszystkie zmiany')} · ${changes.length}</summary>
      <div class="tune-hint">${local('Current → proposed. Includes sliders going back to their defaults.',
        'Teraz → po zmianie. Lista obejmuje również suwaki wracające do wartości domyślnych.')}</div>${groups}</details>
      <div class="tune-hint">${local('The village continues with its memories, relationships and laws.',
        'Wioska zachowuje wspomnienia, relacje i prawa.')}${
        localChanges?' '+local('Demo weights only affect local discovery.','Wagi dema działają tylko w lokalnym trybie odkrywania.'):''}</div>`:''}
    ${w.beforePreset?`<div class="tune-hint">${local('Restore mine brings back your settings before the first switch. Events are kept.',
      '„Przywróć moje” odtwarza ustawienia sprzed pierwszej zmiany wariantu. Nie cofa wydarzeń.')}</div>`:''}
  </article>`
}

// Preview is read-only. Only the two explicit footer buttons write a save.
export function showPresets(w,sections,labels,selected,onSelect,onApply,onRestore){
  const active=activePreset(w)
  const list=$('parameterList')
  list.innerHTML=presetGrid(active)+'<div id="presetInfo" aria-live="polite"></div>'
  $('presetCurrent').innerHTML=`<span>${local('Active','Teraz')} · ${esc(nameOf(active))}</span>
    <span>${local('Replaces all sliders','Zmiana całego zestawu')}</span>`
  const apply=$('presetApply')
  const restore=$('presetRestore')
  restore.hidden=!w.beforePreset
  restore.onclick=onRestore
  function select(p){
    onSelect(p.id)
    for(const btn of list.querySelectorAll('[data-preset]'))btn.setAttribute('aria-pressed',String(btn.dataset.preset===p.id))
    const changes=presetChanges(w,p)
    $('presetInfo').innerHTML=compare(w,p,sections,labels,changes)
    // On a short screen the grid stays visible beside the scrollable
    // description. Always start the next preview at its heading.
    if(getComputedStyle($('presetGrid')).position==='sticky')list.scrollTop=0
    apply.disabled=!changes.length
    apply.textContent=changes.length?local('Apply','Zastosuj')+' · '+nameOf(p):local('Already active','Aktywny wariant')
    apply.onclick=()=>onApply(p.id)
  }
  $('presetGrid').onclick=e=>{
    const button=e.target.closest('[data-preset]')
    if(button)select(presetById(button.dataset.preset))
  }
  select(presetById(selected)||active||standardPreset)
  list.scrollTop=0
}
