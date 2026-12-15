import {$,esc,icon,pixel} from './ui.js'
import {language} from './language.js'
import {parameter,parameters,overrides,normalizeValue,setParameters} from './parameters.js'

const local=(en,pl)=>language()==='pl'?pl:en
const number=value=>String(Number(value.toFixed(2))).replace('.',local('.',','))
const title=()=>local('World parameters','Parametry świata')
const sections=[
  ['energy','Energy','Energia',['travel','drain','speed','load','night','rest','shelter','work']],
  ['heart','Health','Zdrowie',['exhaustion','healing','restHealing','threshold','shock','shockSeconds','respawn','rebirth']],
  ['apple','World','Świat',['nutrition','growth','nightGrowth','wildlife','web']]
]
const labels={
  travel:['Walking cost','Koszt marszu','/ 100 px'],
  drain:['Passive energy loss','Stałe zużycie energii','/ s'],
  speed:['Walking speed','Prędkość marszu','px/s'],
  load:['Extra cost per item','Koszt za każdy przedmiot','%'],
  night:['Night drain multiplier','Mnożnik zużycia w nocy','×'],
  rest:['Drain while resting','Zużycie w spoczynku','%'],
  shelter:['Drain in shelter','Zużycie w schronieniu','%'],
  work:['Extra cost of building','Dodatkowy koszt budowy','/ s'],
  exhaustion:['HP loss at zero energy','Utrata PZ przy braku energii','HP/s','PZ/s'],
  healing:['Health recovery','Regeneracja zdrowia','HP/s','PZ/s'],
  restHealing:['Recovery while resting','Regeneracja w spoczynku','HP/s','PZ/s'],
  threshold:['Heal above this energy','Próg energii do regeneracji','/ 100'],
  shock:['Witness shock damage','Utrata zdrowia po szoku','HP','PZ'],
  shockSeconds:['Healing blocked by shock','Przerwa w leczeniu po szoku','s'],
  respawn:['Time to return','Czas do odrodzenia','s'],
  rebirth:['Energy upon return','Energia po odrodzeniu','/ 100'],
  nutrition:['Energy from food and water','Energia z jedzenia i wody','%'],
  growth:['Resource regrowth','Odnawianie zasobów','%'],
  nightGrowth:['Night regrowth vs. day','Odnawianie w nocy względem dnia','%'],
  wildlife:['Damage from animals','Obrażenia od zwierząt','%'],
  web:['Energy lost to a web','Utrata energii w sieci','/ 100']
}
const help=()=>[
  local('Walking costs extra on top of passive loss. Rest and shelter percentages multiply the passive rate. All times use the simulation clock.',
    'Koszt marszu dolicza się do stałego zużycia energii. W spoczynku i w schronieniu zostaje podany procent tego zużycia. Czas mierzy zegar gry.'),
  local('At zero energy villagers collapse even if HP loss is off. Natural healing starts above the threshold. New durations apply to the next shock or death.',
    'Przy braku energii mieszkaniec pada nawet bez utraty PZ. Zdrowie wraca powyżej progu energii. Nowe czasy dotyczą kolejnego szoku lub zgonu.'),
  local('100% keeps the base value. Night regrowth is a fraction of the adjusted daytime rate. At 0% damage animals can still give chase.',
    '100% oznacza wartość bazową. Nocne odnawianie zależy od ustawionego tempa dziennego. Przy 0% obrażeń zwierzęta nadal mogą ścigać mieszkańców.')
]
function row(key){
  const [en,pl,u,up=u]=labels[key]
  const label=local(en,pl),unit=local(u,up)
  const {min,max,step,base}=parameters[key]
  const reset=esc(local('Reset','Przywróć')+' · '+label+' · '+number(base)+' '+unit)
  return `<div class="parameter-row" data-control="${key}">
    <label for="slider-${key}">${label}</label>
    <div class="parameter-value">
      <input id="value-${key}" aria-label="${label} (${unit})" inputmode="${step<1?'decimal':'numeric'}"
        type="text" autocomplete="off" maxlength="9" spellcheck="false"><span>${unit}</span>
    </div>
    <button class="parameter-revert" title="${reset}" aria-label="${reset}">${icon('rotate',15)}</button>
    <input id="slider-${key}" type="range" min="${min}" max="${max}" step="${step}">
  </div>`
}
export function parameterButton(){
  return `<button id="openParameters" class="outline" translate="no">${icon('tune',18)}${title()}${icon('right',16)}</button>`
}

// A separate panel leaves the clock and the user's speed controls untouched.
// Only the affected coefficient changes, so opening the controls never restarts
// a journey, rewinds a consequence or requests a model turn.
export function parameterPanel(getWorld,save,changed){
  const box=$('parameters'),toggle=$('tune')
  let tab=0,previous=null,pending=false
  const get=key=>parameter(getWorld(),key)
  function badge(){
    toggle.classList.toggle('adjusted',!!getWorld().parameters)
  }
  function updateRow(key){
    const value=get(key),{min,max,base}=parameters[key]
    const root=box.querySelector('[data-control="'+key+'"]')
    const slider=$('slider-'+key)
    const field=$('value-'+key)
    const unit=root.querySelector('.parameter-value span').textContent
    slider.value=value
    slider.style.setProperty('--level',100*(value-min)/(max-min)+'%')
    slider.setAttribute('aria-valuetext',number(value)+' '+unit)
    field.value=number(value)
    root.classList.toggle('adjusted',value!==base)
    root.querySelector('button').disabled=value===base
  }
  function summary(){
    const loadless=get('travel')+get('drain')*100/get('speed')
    $('travelExample').textContent=number(loadless)
    $('healthExample').textContent=get('exhaustion')?number(100/get('exhaustion'))+' s':'∞'
    const count=Object.keys(getWorld().parameters||{}).length
    $('parameterReset').disabled=!count && !previous
    $('parameterReset').textContent=previous?local('Undo reset','Cofnij reset'):local('Restore defaults','Przywróć domyślne')
    $('parameterStatus').textContent=count?local('Changed','Zmieniono')+' · '+count:local('Default values','Domyślne')
    for(const [i,section] of sections.entries()){
      box.querySelector('[data-section="'+i+'"]').classList.toggle('adjusted',
        section[3].some(key=>get(key)!==parameters[key].base))
    }
    badge()
  }
  // Apply on every slider input, serialize the world once on release.
  function flush(){
    if(!pending)return
    pending=false
    const saved=save()!==false
    $('parameterError').hidden=saved
    changed()
  }
  function edit(key,input,finish=true){
    const value=normalizeValue(key,input)
    if(value!=null && value!==get(key)){
      const world=getWorld()
      setParameters(world,{...world.parameters,[key]:value})
      previous=null
      pending=true
      summary()
    }
    updateRow(key)
    if(finish)flush()
  }
  function list(){
    for(const button of box.querySelectorAll('[data-section]'))
      button.setAttribute('aria-pressed',String(+button.dataset.section===tab))
    const keys=sections[tab][3]
    const body=$('parameterList')
    body.innerHTML=keys.map(row).join('')+'<p class="fine">'+help()[tab]+'</p>'
    for(const key of keys){
      updateRow(key)
      const slider=$('slider-'+key),field=$('value-'+key)
      slider.oninput=()=>edit(key,slider.valueAsNumber,false)
      slider.onchange=flush
      slider.onblur=flush
      field.onfocus=()=>field.select()
      field.onchange=()=>{
        const text=field.value.trim().replace(',','.')
        edit(key,/^-?(?:\d+\.?\d*|\.\d+)$/.test(text)?Number(text):NaN)
      }
      field.onkeydown=e=>{
        if(e.key==='Enter'){e.preventDefault();field.blur()}
        if(e.key==='Escape'){e.stopPropagation();updateRow(key);field.blur()}
        if(e.key==='ArrowDown'||e.key==='ArrowUp'){
          e.preventDefault()
          edit(key,get(key)+parameters[key].step*(e.key==='ArrowUp'?1:-1))
          field.select()
        }
      }
      field.closest('.parameter-row').querySelector('button').onclick=()=>edit(key,parameters[key].base)
    }
    body.scrollTop=0
    summary()
  }
  function close(focus=false){
    if(box.hidden)return
    if(box.contains(document.activeElement))document.activeElement.blur()
    flush()
    box.hidden=true
    box.replaceChildren()
    toggle.setAttribute('aria-expanded','false')
    if(focus)toggle.focus({preventScroll:true})
  }
  function open(){
    if(!box.hidden)return close(true)
    if($('modal').open)$('modal').close()
    if(matchMedia('(max-width:800px)').matches)$('panel').classList.remove('open')
    previous=null
    box.innerHTML=`<div class="tune-title row split">
      <h2 id="parameterTitle" class="row">${icon('tune',19)}${title()}</h2>
      <button id="closeParameters" class="icon" aria-label="${local('Close','Zamknij')}">${icon('close')}</button></div>
      <div class="parameter-preview">
        <div>${pixel('energy',18)}<div><span>${local('100 px by day, empty pack','100 px w dzień, bez bagażu')}</span><b id="travelExample"></b> ${local('energy','energii')}</div></div>
        <div>${pixel('heart',18)}<div><span>${local('100 HP at zero energy','100 PZ przy braku energii')}</span><b id="healthExample"></b></div></div>
      </div>
      <div class="tune-tabs" role="group" aria-label="${title()}">
        ${sections.map(([key,en,pl],i)=>`<button data-section="${i}">${local(en,pl)}</button>`).join('')}
      </div>
      <div id="parameterList"></div>
      <div class="tune-bottom">
        <span id="parameterStatus" class="fine" role="status"></span>
        <button id="parameterReset" class="mini"></button>
        <p id="parameterError" role="alert" hidden>${local('Save failed. Changes apply to this session only.', 'Zapis nie powiódł się. Zmiany działają tylko w tej sesji.')}</p>
      </div>`
    box.hidden=false
    toggle.setAttribute('aria-expanded','true')
    $('closeParameters').onclick=()=>close(true)
    for(const button of box.querySelectorAll('[data-section]'))button.onclick=()=>{
      flush()
      tab=+button.dataset.section
      list()
    }
    $('parameterReset').onclick=()=>{
      const world=getWorld()
      const reset=!previous
      const old=overrides(world.parameters)
      setParameters(world,previous||{})
      previous=reset?old:null
      pending=true
      for(const key of sections[tab][3])updateRow(key)
      summary()
      flush()
    }
    list()
    $('closeParameters').focus({preventScroll:true})
  }
  toggle.onclick=open
  badge()
  return {open,close,badge,localize(){
    if(!box.hidden){close();open()}
  }}
}
