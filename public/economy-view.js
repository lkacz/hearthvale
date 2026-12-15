import {cap,esc,pixel} from './ui.js'
import {home} from './land.js'
import {cottages} from './map.js'
import {homeLabel} from './residence.js'
import {gatherResources} from './gather-rule.js'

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
  const counts={pump:0,mill:0,cart:w.agents.reduce((n,a)=>n+(a.inventory.cart||0),0)}
  const sites=[]
  for(const house of cottages(w)){
    const id=house.id||'s1'
    for(const kind of ['pump','mill']){
      const device=w.workshops?.[id]?.[kind]
      if(!device)continue
      counts[kind]++
      const maker=w.agents[device.builder]
      sites.push(`<div class="workshop" data-site="${esc(id)}">
        <div class="row">${pixel(kind,21)}<b>${cap(kind)}</b><span>${esc(homeLabel(id))}</span></div>
        <div class="row split small"><span>${Math.round(house.x)}, ${Math.round(house.y)}</span>
          ${maker?`<button data-person="${maker.id}">${esc(maker.name)}</button>`:''}
          <span>Uses <b>${device.uses||0}</b></span></div>
      </div>`)
    }
  }
  const labels={pump:'Pumps',mill:'Mills',cart:'Carts in packs'}
  const cards=Object.entries(counts).map(([item,n])=>
    `<div data-equipment="${item}"><b class="row">${pixel(item,22)}${n}</b><small>${labels[item]}</small></div>`).join('')
  return `<div id="workshops">
    <div class="equipment-counts">${cards}</div>
    <p class="small">A finished cottage can house one pump or one mill.</p>
    ${sites.join('')}
    <div class="row split data">Accepted offerings <b>${w.altar?.count||0}</b></div>
  </div>`
}
