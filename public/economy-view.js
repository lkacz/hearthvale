import {cap,esc,pixel} from './ui.js'
import {home} from './land.js'
import {cottages} from './map.js'
import {homeLabel} from './residence.js'
import {gatherResources} from './gather-rule.js'
import {fittings,workshopEffects} from './industry.js'
import {catalogButton,local,vehicles} from './tech-view.js'
import {t} from './i18n.js'

// Use only the regions loaded for villagers. Panning the observer's camera
// must never count unexplored terrain as an available source.
export function regionalStocks(w){
  const natural=new Map(gatherResources.map(item=>[item,[[0,0],[0,0]]]))
  const loose=new Map()
  let strained=0
  for(const n of w.nodes){
    const side=home(n.x,n.y)?0:1
    if(n.dropped){
      if(!n.amount)continue
      if(!loose.has(n.type))loose.set(n.type,[0,0])
      loose.get(n.type)[side]+=n.amount
    }else{
      if(side===0 && n.strain>0)strained++
      const amounts=natural.get(n.type)?.[side]
      if(amounts){
        amounts[0]+=n.amount
        amounts[1]+=n.max
      }
    }
  }
  const cell=([n,max])=>max?
    `<td><b>${n}</b> / ${max}<div class="meter"><span style="width:${100*n/max}%"></span></div></td>`:
    '<td class="no-source">—</td>'
  const heading='<th scope="col">Village</th><th scope="col">Frontier</th>'
  const label=item=>`<th scope="row"><span class="row">${pixel(item,19)}${esc(cap(item))}</span></th>`
  const sources=[...natural].map(([item,areas])=>
    `<tr data-resource="${item}">${label(item)}${areas.map(cell).join('')}</tr>`).join('')
  const items=[...loose].map(([item,[v,f]])=>
    `<tr>${label(item)}<td>${v}</td><td>${f}</td></tr>`).join('')
  return `<div id="regionalStocks">
    <p class="small">Available / capacity. Outside the village, only regions active around villagers are counted.</p>
    <table><thead><tr><th scope="col">Natural sources</th>${heading}</tr></thead><tbody>${sources}</tbody></table>
    ${strained?`<div class="row split data" data-strain><span>Village sources under strain</span><b>${strained}</b></div>`:''}
    ${items?`<details data-key="loose-items"><summary>Loose items</summary>
      <table><thead><tr><th scope="col">Item</th>${heading}</tr></thead><tbody>${items}</tbody></table>
    </details>`:''}
  </div>`
}

export function workshops(w){
  const counts=Object.fromEntries(fittings.map(k=>[k,0]))
  const sites=[]
  for(const house of cottages(w)){
    const id=house.id||'s1'
    for(const kind of fittings){
      const device=w.workshops?.[id]?.[kind]
      if(!device)continue
      counts[kind]++
      const maker=w.agents[device.builder]
      const makerLabel=maker?.departed?`<span>${esc(maker.name)}</span>`:maker?`<button data-person="${maker.id}">${esc(maker.name)}</button>`:''
      const {growth,tray}=workshopEffects[kind]
      const services=growth>1 && tray?`<div class="row split small" translate="no">
          <span>${local('Food regrown','Odnowiona żywność')} <b>${device.irrigated||0}</b></span>
          <span>${local('Loaves baked','Wypieczone chleby')} <b>${device.breadMade||0}</b></span>
        </div>`:''
      sites.push(`<div class="workshop" data-site="${esc(id)}">
        <div class="row">${pixel(kind,21)}<b>${cap(kind)}</b><span>${esc(homeLabel(id))}</span></div>
        <div class="row split small"><span>${Math.round(house.x)}, ${Math.round(house.y)}</span>
          ${makerLabel}
          <span>Uses <b>${device.uses||0}</b></span></div>
        ${services}
      </div>`)
    }
  }
  const active=w.agents.filter(a=>!a.departed)
  const carried=item=>active.reduce((n,a)=>n+(item==='sled'?Number(a.sledRemaining>0):a.inventory[item]||0),0)
  const cards=items=>items.map(([item,n])=>
    `<button data-equipment="${item}" data-blueprint="${item}"><b class="row">${pixel(item,22)}${n}</b><small>${cap(t(item))}</small></button>`).join('')
  return `<div id="workshops">
    ${catalogButton(w)}
    <h4>Installed devices</h4>
    <div class="equipment-counts">${cards(Object.entries(counts))}</div>
    <p class="small">${local('Each completed cottage has room for one device.','W każdej gotowej chacie mieści się jedno urządzenie.')}</p>
    ${sites.join('')}
    <h4>${local('Transport in use','Transport w użyciu')}</h4>
    <div class="equipment-counts vehicles">${cards(vehicles.map(k=>[k,carried(k)]))}</div>
    <div class="row split data">Accepted offerings <b>${w.altar?.count||0}</b></div>
  </div>`
}
