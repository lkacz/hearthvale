// Observer-only presentation. The catalogue reads the recipe graph but
// never adds anything to a villager's knowledge, library or observations.
import {$,esc,icon,cap,pixel,face} from './ui.js'
import {language} from './language.js'
import {t} from './i18n.js'
import {FORMULAS,FOOD,recipeTier,canCraft} from './exchange.js'
import {workshopEffects,pumpRadius,installedPart} from './industry.js'
import {cottageAt} from './map.js'
import {transport} from './benefits.js'

export const local=(en,pl)=>language()==='pl'?pl:en
const name=k=>cap(t(k))
const knownBy=(w,k)=>w.agents.filter(a=>a.recipes?.includes(k) ||
  (!w.discovery && (k==='bread' || k==='sled')))
const products=Object.keys(FORMULAS)
export const vehicles=['sled',...products.filter(k=>Object.hasOwn(transport,k))]
const level=n=>local('Level ','Poziom ')+n
const title=()=>local('Recipe catalogue','Katalog receptur')
const percent=(n,total)=>Math.round(n*100/Math.max(1,total))

export function readyToCraft(w,a,item){
  if(canCraft(a,item))return true
  if(!w.workshops || !workshopEffects[item])return false
  const h=cottageAt(w,a)
  return !!h && canCraft(a,item,installedPart(w,a,h.id||'s1'))
}

export function catalogButton(w){
  const known=products.filter(k=>knownBy(w,k).length).length
  return `<button id="inspectRecipes" class="outline" translate="no">${icon('book',18)}
    <span>${title()}<small>${local('Known in this village','Znane w wiosce')} · ${known} / ${products.length}</small></span>
    ${icon('right',17)}</button>`
}

function workshopEffect(item){
  const {growth,interval,tray}=workshopEffects[item]
  const text=[]
  if(growth>1)text.push(local(`Food grows ${growth}× as fast.`,`Żywność odnawia się ${growth}× szybciej.`))
  if(interval)text.push(local(`Bakes one loaf from surplus wheat every ${interval}s until ${tray===1?'a loaf is':tray+' loaves are'} ready at the door. Eating wheat here also gives a loaf.`,
    `Co ${interval} s powstaje chleb z nadwyżki pszenicy. Przy drzwiach ${tray===1?'czeka 1 bochenek':'czekają maksymalnie '+tray+' bochenki'}. Zjedzenie tu pszenicy daje też bochenek.`))
  if(item==='clinic')text.push(local('Occupants with energy regain 1 extra health per second outside shock.','Mieszkańcy z zapasem energii odzyskują w środku dodatkowo 1 pkt zdrowia na sekundę, o ile nie są w szoku.'))
  text.push(local(`Farm radius · ${pumpRadius} px. One device per completed cottage.`,`Zasięg upraw · ${pumpRadius} px. Jedno urządzenie na gotową chatę.`))
  if(recipeTier(item)>1)text.push(local('To upgrade in place, bring the other ingredient to a cottage with one part already installed.',
    'Jeśli jeden składnik jest już zamontowany w chacie, wystarczy przynieść drugi i ulepszyć urządzenie na miejscu.'))
  return text.join(' ')
}

function effect(item){
  if(workshopEffects[item])return workshopEffect(item)
  const meal=FOOD[item]?local('Base energy','Energia podstawowa')+' +'+FOOD[item]+'. ':''
  const benefit={
    balsam:['Restores 35 health.','Przywraca 35 pkt zdrowia.'],
    tonic:['Restores 70 health.','Przywraca 70 pkt zdrowia.'],
    feast:['Others in sight within 85 px also gain 25 energy.','Widoczni sąsiedzi w promieniu 85 px otrzymują po 25 pkt energii.'],
    basket:['Gather 1 extra food per harvest, except water.','Pozwala zebrać o 1 porcję żywności więcej. Nie dotyczy wody.'],
    drill:['Gather 1 extra unit of stone or minerals.','Pozwala zebrać o 1 sztukę kamienia lub minerałów więcej.'],
    axe:['Gather 1 extra wood per harvest. Helps in wildlife encounters.','Daje 1 dodatkową sztukę drewna przy zbiorze. Pomaga w starciach ze zwierzętami.'],
    sword:['Helps in wildlife encounters.','Pomaga w starciach ze zwierzętami.'],
    shield:['Halves damage from wild animals.','Zmniejsza o połowę obrażenia od zwierząt.'],
    cloak:['Reduces passive energy loss at night by 40%.','Zmniejsza bierną utratę energii w nocy o 40%.'],
    tent:['Reduces passive drain by 40% at night and 60% when resting.','Zmniejsza bierną utratę energii o 40% w nocy i o 60% w trakcie odpoczynku.'],
    pavilion:['For the carrier and visible villagers within 85 px, passive energy loss falls by 40% at night and 60% while resting. Similar gear gives no extra protection.',
      'Obóz chroni osobę, która go przewozi, i widocznych sąsiadów w promieniu 85 px. Zmniejsza bierną utratę energii o 40% w nocy i o 60% podczas odpoczynku. Podobny sprzęt nie zwiększa tej ochrony.'],
    sled:['Lasts 3,000 px. An active sled can be used as an ingredient.','Wystarcza na 3000 px. Używane sanie można wykorzystać jako składnik.'],
    chariot:['Helps in wildlife encounters.','Pomaga w starciach ze zwierzętami.'],
    wagon:['Gather 1 extra food, except water.','Daje 1 dodatkową porcję żywności przy zbiorze. Nie dotyczy wody.'],
    hoist:['Gather 2 extra units of stone or minerals.','Pozwala zebrać o 2 sztuki kamienia lub minerałów więcej.'],
    caravan:['Helps in wildlife encounters and gathers 1 extra food, except water. Others in sight within 85 px spend 25% less energy walking.',
      'Pomaga w starciach ze zwierzętami i daje 1 dodatkową porcję żywności, z wyjątkiem wody. Widoczni sąsiedzi w promieniu 85 px oszczędzają 25% energii w podróży.'],
    crane:['Build twice as fast and gather 2 extra units of wood, stone or minerals.',
      'Dwukrotnie przyspiesza budowę i daje 2 dodatkowe sztuki drewna, kamienia lub minerałów przy zbiorze.']
  }[item]
  const saving=item==='sled'?25:Math.round((1-(transport[item]??1))*100)
  const travel=saving?local(`Walking costs ${saving}% less energy with no load surcharge. `,`Marsz kosztuje o ${saving}% mniej energii, niezależnie od obciążenia. `):''
  return meal+travel+(benefit?local(...benefit):'')
}

function recipeDetail(w,item,students){
  const upgrade=products.filter(k=>FORMULAS[k].includes(item))
  const link=(k,key)=>`<button data-${key}="${k}">${pixel(k,22)}${name(k)}${icon('right',13)}</button>`
  const ingredient=k=>FORMULAS[k]?link(k,'component'):`<span>${pixel(k,22)}${name(k)}</span>`
  const pupils=students.map(a=>{
    const ready=readyToCraft(w,a,item)
    return `<button data-person="${a.id}">${face(a.id,23)}${esc(a.name)}${ready?
      '<strong>'+local('Ready','Gotowe')+'</strong>':''}</button>`
  }).join('')
  return `<div class="tech-hero">${pixel(item,54)}
      <div><small>${level(recipeTier(item))}</small><h3>${name(item)}</h3></div>
    </div>
    <h4>${local('Ingredients','Składniki')}</h4>
    <div class="tech-links">${FORMULAS[item].map(ingredient).join('<b>+</b>')}</div>
    <p>${esc(effect(item))}</p>
    ${upgrade.length?`<h4>${local('Craft with this','Dalsze zastosowania')}</h4>
      <div class="tech-links">${upgrade.map(k=>link(k,'upgrade')).join('')}</div>`:''}
    <h4 id="techKnows">${local('Villagers who know this recipe','Znają recepturę')} · ${students.length} / ${w.agents.length}</h4>
    <div class="meter"><span style="width:${percent(students.length,w.agents.length)}%"></span></div>
    ${pupils?`<div class="tech-learners">${pupils}</div>`:''}`
}

export function techCatalog(w,showDialog,requested){
  const students=new Map(products.map(k=>[k,knownBy(w,k)]))
  const groups=new Map()
  for(const item of products){
    const n=recipeTier(item)
    if(!groups.has(n))groups.set(n,[])
    groups.get(n).push(item)
  }
  const levels=[...groups.keys()].sort((a,b)=>a-b)
  const tabs=levels.map(n=>`<button data-tier="${n}">${level(n)} <small>${groups.get(n).length}</small></button>`).join('')
  showDialog(title(),`<div id="techCatalog" class="body" translate="no">
    <div class="tech-note">${icon('focus',16)}${local('Only you can see this catalogue. The number beside each recipe shows how many villagers know it.',
      'Tylko Ty widzisz ten katalog. Liczba przy recepturze pokazuje, ile osób ją zna.')}</div>
    <div id="techLevels">${tabs}</div>
    <div class="tech-panes"><div id="techList"></div>
      <article id="techDetail" tabindex="-1" aria-live="polite"></article>
    </div>
    <small>${local('Only the strongest bonus of each kind applies. Extra harvests require stock and pack space.',
      'Liczy się największa premia danego rodzaju. Dodatkowe zbiory wymagają zapasu i miejsca w plecaku.')}</small></div>`)
  let activeTier
  function show(item){
    const tier=recipeTier(item)
    if(activeTier!==tier){
      activeTier=tier
      for(const b of $('techLevels').children)b.setAttribute('aria-pressed',+b.dataset.tier===tier)
      $('techList').innerHTML=groups.get(tier).map(k=>{
        const n=students.get(k).length
        const label=name(k)+' · '+local('Known by ','Znają ')+n+' / '+w.agents.length
        return `<button data-tech="${k}" title="${label}" aria-label="${label}">${pixel(k,24)}
          <span>${name(k)}</span><small class="${n?'learned':''}">${n}</small></button>`
      }).join('')
    }
    for(const b of $('techList').children)b.setAttribute('aria-pressed',b.dataset.tech===item)
    $('techDetail').innerHTML=recipeDetail(w,item,students.get(item))
  }
  show(students.has(requested)?requested:groups.get(levels[0])[0])
  $('techCatalog').onclick=e=>{
    const b=e.target.closest('button')
    if(!b || b.hasAttribute('data-person'))return
    const {tier,tech,component,upgrade}=b.dataset
    show(tier?groups.get(+tier)[0]:tech||component||upgrade)
    if(component || upgrade)$('techDetail').focus({preventScroll:true})
    if(!tier)$('modal').scrollTop=0
  }
}
