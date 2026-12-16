import {$,icon,cap,pixel} from './ui.js'
import {t} from './i18n.js'
import {availableVehicles,bicycleSpeed,transport,vehicle} from './transport.js'
import {FORMULAS} from './exchange.js'
import {local,techCatalog} from './tech-view.js'

const name=id=>cap(t(id))
const wheel='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="2"/><path d="M12 2.5V10m0 4v7.5M3.8 7.25l6.5 3.75m3.4 2 6.5 3.75M3.8 16.75 10.3 13m3.4-2 6.5-3.75"/></svg>'

function benefit(id,a){
  const saving=id==='sled'?25:Math.round((1-transport[id])*100)
  let info='−'+saving+'% '+local('travel energy','energii')
  if(id==='bicycle')info+=' · +'+Math.round((bicycleSpeed-1)*100)+'% '+local('speed','prędkości')
  if(id==='sled'){
    const distance=Math.ceil(a.sledRemaining)
    info+=' · '+local(distance+' px left','zasięg '+distance+' px')
  }
  return info
}

export function transportSlot(a){
  const id=vehicle(a)
  return `<button id="transportSlot" translate="no" aria-haspopup="dialog"${id?' data-vehicle="'+id+'"':''}>
    <i>${id?pixel(id,30):wheel}</i>
    <span>Transport · <b>${id?name(id):local('On foot','Pieszo')}</b>
      <small>${id?benefit(id,a):local('Empty slot · View recipes','Wolne miejsce · Zobacz przepisy')}</small></span>
    ${icon('right',16)}</button>`
}

// The formula preview belongs to the observer. Opening the catalogue does
// not teach a recipe, hand over ingredients or spend a villager's turn.
export function transportView(w,a,showDialog,onSelect){
  const options=availableVehicles(a)
  const selected=options.includes(a.preferredVehicle)?a.preferredVehicle:'auto'
  const choice=(id,label,info)=>`<button data-vehicle-choice="${id}" aria-pressed="${selected===id}">
    <i>${id==='auto'?icon('rotate',20):pixel(id,36)}</i>
    <span>${label}<small>${info}</small></span>
    <i>${selected===id?icon('tick',15):''}</i></button>`
  const recipe=id=>`<button data-vehicle-recipe="${id}">
    ${pixel(id,38)}<span>${name(id)}
    <small>${FORMULAS[id].map(name).join(' + ')}</small></span>${icon('right',16)}</button>`
  showDialog('Transport · '+a.name,`<div id="transportPicker" class="body" translate="no">
    <p>${options.length?local('Automatic picks the most energy-efficient vehicle. If your chosen vehicle is lost or wears out, selection returns to automatic.',
      'Tryb automatyczny wybiera najoszczędniejszy pojazd. Włącza się ponownie, gdy mieszkaniec straci lub zużyje wybrany pojazd.'):
      local('On foot for now. The first vehicle this villager builds or receives will be equipped automatically.',
        'Na razie pieszo. Mieszkaniec zacznie korzystać z pojazdu, gdy tylko go zbuduje lub zdobędzie.')}</p>
    ${options.length?`<div role="group" aria-label="${local('Vehicle choice','Wybór pojazdu')}">
      ${choice('auto',local('Automatic','Automatycznie'),name(options[0]))}
      ${options.map(id=>choice(id,name(id),benefit(id,a))).join('')}
    </div>`:''}
    <section><h3>${local('Vehicle recipes','Przepisy na pojazdy')}</h3>
      <div class="grid">${recipe('bicycle')}${recipe('sled')}</div>
    </section>
    <small>${local('One vehicle has its own slot. Spare vehicles take up pack space. Only the active vehicle reduces travel costs.',
      'Jeden pojazd ma osobne miejsce. Zapasowe pojazdy zajmują miejsce w plecaku. Tylko używany pojazd obniża koszt podróży.')}</small>
  </div>`)
  $('transportPicker').onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    const {vehicleChoice:id,vehicleRecipe}=button.dataset
    if(vehicleRecipe)return techCatalog(w,showDialog,vehicleRecipe)
    if(id!=='auto' && !availableVehicles(a).includes(id))return
    // Let the dialog return keyboard focus before the slot is re-rendered.
    $('modal').close()
    if(id!==selected)onSelect(id==='auto'?undefined:id)
  }
}
