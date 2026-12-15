// The observer reads the village's actual history. A tool arriving as a
// gift, an assigned name or an intact workshop never proves a discovery.
import {$,esc,icon,pixel,cap,stamp} from './ui.js'
import {language} from './language.js'
import {t} from './i18n.js'
import {clock} from './sim.js'
import {FORMULAS,recipeTier} from './exchange.js'

export const local=(en,pl)=>language()==='pl'?pl:en
export const treeTitle=()=>local('Technology tree','Drzewo technologii')
export const catalogueTitle=()=>local('Recipe catalogue','Katalog receptur')
export const treeMark='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="7" height="7" rx="2"/><rect x="15" y="2" width="7" height="7" rx="2"/><path d="M5.5 9v3h13V9M12 12v4"/><rect x="8" y="16" width="8" height="6" rx="2"/></svg>'
const name=k=>cap(t(k))
const level=n=>local('Level ','Poziom ')+n
const status=key=>({
  known:local('Known','Znana'),
  past:local('Formerly known','Dawniej znana'),
  missing:local('Undiscovered','Nieodkryta')
})[key]
const badge=key=>`<i class="tree-badge" data-state="${key}" aria-hidden="true">${key==='known'?icon('tick',13):key==='past'?icon('scroll',12):'?'}</i>`
const normal=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l')
const levels=new Map(Object.keys(FORMULAS).map(item=>[item,recipeTier(item)]))
const order=[...new Set(levels.values())].sort((a,b)=>b-a)

export function discoveries(w){
  const former=new Set(w.departedIds||[])
  const active=a=>!a.departed && !former.has(a.id)
  const residents=w.agents.filter(active).length
  const rows=new Map()
  let total=0,past=0
  for(const [item,tier] of levels){
    const all=w.agents.filter(a=>a.recipes?.includes(item) ||
      (!w.discovery && (item==='bread' || item==='sled')))
    const people=all.filter(active)
    const state=people.length?'known':all.length?'past':'missing'
    if(all.length)total++
    if(state==='past')past++
    let first
    for(const a of all){
      const source=a.recipeSources?.[item]
      if(source?.source==='discovered' && (!first || first.time>source.time))first={name:a.name,time:source.time}
    }
    rows.set(item,{item,tier,people,state,first})
  }
  return {rows,residents,total,past,missing:rows.size-total}
}

// Each leaf represents one physical ingredient. If both halves need wood,
// show it on both paths. No layout or edge is specific to a recipe.
export function recipeTree(item){
  const nodes=[],edges=[]
  let leaves=0
  const depth=levels.get(item)
  function expand(key,row){
    const start=leaves
    const inputs=FORMULAS[key]?.map(part=>expand(part,row-1))||[]
    if(!inputs.length)leaves++
    const node={key,row,span:leaves-start,center:inputs.length?
      inputs.reduce((n,part)=>n+part.center,0)/inputs.length:start+.5}
    nodes.push(node)
    for(const part of inputs)edges.push({from:part,to:node})
    return node
  }
  expand(item,depth)
  return {depth,nodes,edges,leaves}
}

function diagram(item,rows){
  const {depth,leaves,nodes,edges}=recipeTree(item)
  const cx=n=>1000*n.center/leaves
  const lines=edges.map(({from,to})=>{
    const ax=cx(from),bx=cx(to),ay=100*from.row+50,by=ay+100,mid=ay+50
    const corner=Math.sign(bx-ax)*Math.min(16,Math.abs(bx-ax)/2)
    const state=rows.get(from.key)?.state||rows.get(to.key).state
    return `<path data-from="${from.key}" data-to="${to.key}" data-state="${state}"
      d="M${ax} ${ay}V${mid-13} Q${ax} ${mid} ${ax+corner} ${mid} H${bx-corner} Q${bx} ${mid} ${bx} ${mid+13} V${by}"/>`
  }).join('')
  const cards=nodes.map(n=>{
    const row=rows.get(n.key),state=row?.state
    const label=name(n.key)+' · '+(row?status(state):local('Raw material','Surowiec'))
    const attr=row?`data-branch="${n.key}" data-state="${state}" aria-pressed="${n.key===item}"`:`data-material="${n.key}"`
    return `<button ${attr} title="${esc(label)}" aria-label="${esc(label)}"
      style="left:${cx(n)/10}%;top:${100*(n.row+.5)/(depth+1)}%;--span:${n.span}">
      ${pixel(n.key,row?28:22)}<span>${name(n.key)}</span>${row?badge(state):''}</button>`
  }).join('')
  return `<div class="tree-graph" data-leaves="${leaves}" style="--width:${leaves};--rows:${depth+1}">
    <svg viewBox="0 0 1000 ${100*(depth+1)}" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${cards}
  </div>`
}

function searchIndex(rows){
  return [...rows.values()].map(row=>{
    const keys=[row.item,...FORMULAS[row.item]]
    const terms=normal([...keys,...keys.map(t)].join(' '))
    return {...row,label:name(row.item),terms}
  }).sort((a,b)=>a.label.localeCompare(b.label,language()))
}

export function technologyTree(w,showDialog,requested,detail,catalogue){
  const {rows,total,past,missing,residents}=discoveries(w)
  const index=searchIndex(rows)
  const results=order.map(n=>index.filter(r=>r.tier===n))
  const tabs=[['all',local('All','Wszystkie'),rows.size],
    ['found',local('Discovered','Odkryte'),total],['missing',local('Missing','Brakujące'),missing]]
  const currentTitle=local('Search recipes or ingredients','Szukaj receptury lub składnika')
  const treeHeading=local('Select a recipe to see how to make it. Select a raw material to find its uses.',
    'Wybierz recepturę, aby zobaczyć jej składniki. Wybierz surowiec, aby znaleźć jego zastosowania.')
  const legend=['known',...(past?['past']:[]),'missing'].map(k=>`<span>${badge(k)}${status(k)}</span>`).join('')
  const start=[...rows.values()].sort((a,b)=>b.tier-a.tier || b.people.length-a.people.length)[0]
  let current=rows.has(requested)?requested:start.item,filter='all'
  showDialog(treeTitle(),`<div id="techTree" class="body" translate="no">
    <div class="tree-top">
      <div class="tree-progress">
        <div>${local('Recipes discovered','Odkryte receptury')} <b>${total} / ${rows.size}</b></div>
        <div class="meter"><span style="width:${100*total/rows.size}%"></span></div>
      </div>
      <div class="tree-legend">${legend}</div>
      <button id="backToRecipes" title="${catalogueTitle()}">${icon('book',17)}${catalogueTitle()}</button>
    </div>
    <div class="tree-layout">
      <div id="treeIndex">
        <div id="treeFilters">${tabs.map(([k,label,n])=>`<button data-filter="${k}">${label}<small>${n}</small></button>`).join('')}</div>
        <div class="tree-find"><input id="treeQuery" type="search" placeholder="${currentTitle}" aria-label="${currentTitle}" autocomplete="off">
          <button id="treeToggle" aria-controls="treeResults" aria-label="${local('Recipe list','Lista receptur')}">${icon('down',17)}</button>
        </div>
        <div id="treeResults"></div>
      </div>
      <div id="treeFocus" class="tree-focus">
        <div class="tree-tip">${icon('focus',15)}${treeHeading}</div>
        <div id="treeCanvas"></div>
        <article id="techDetail" tabindex="-1" aria-live="polite"></article>
      </div>
    </div>
  </div>`)
  const input=$('treeQuery'),list=$('treeResults')
  function inspect(item){
    current=item
    const {people,state,first}=rows.get(item)
    const discovered=first?`<span>${local('First discovery','Pierwsze odkrycie')} · ${esc(first.name)} · ${local('Day ','Dzień ')}${clock({time:first.time}).day}, ${stamp(first.time)}</span>`:''
    $('treeCanvas').innerHTML=diagram(item,rows)
    $('techDetail').innerHTML=detail(w,item,people,residents,
      `<div class="tree-record"><strong data-state="${state}">${badge(state)}${status(state)}</strong>${discovered}</div>`)
    for(const b of list.querySelectorAll('[data-result]'))b.setAttribute('aria-pressed',b.dataset.result===item)
    $('treeCanvas').scrollLeft=Math.max(0,($('treeCanvas').scrollWidth-$('treeCanvas').clientWidth)/2)
    $('treeFocus').scrollTop=0
  }
  function browse(reveal=false){
    const words=normal(input.value).split(/[^a-z0-9]+/).filter(Boolean)
    for(const b of $('treeFilters').children)b.setAttribute('aria-pressed',b.dataset.filter===filter)
    list.innerHTML=results.map((group,i)=>{
      const matches=group.filter(r=>(filter==='all'||(r.state==='missing')===(filter==='missing')) &&
        words.every(word=>r.terms.includes(word)))
      if(!matches.length)return ''
      const n=group.filter(r=>r.state!=='missing').length
      return `<section><h4>${level(order[i])}<span>${n} / ${group.length}</span></h4>
        ${matches.map(r=>`<button data-result="${r.item}" data-state="${r.state}" aria-pressed="${current===r.item}"
          aria-label="${esc(r.label+' · '+status(r.state))}">${pixel(r.item,23)}${r.label}${badge(r.state)}</button>`).join('')}
      </section>`
    }).join('') || `<p>${local('No matching recipes.','Brak pasujących receptur.')}</p>`
    list.scrollTop=0
    const selected=list.querySelector('[aria-pressed=true]')
    const first=list.querySelector('[data-result]')
    if(reveal && selected)list.scrollTop=selected.offsetTop-list.clientHeight/2
    if(!selected && first)inspect(first.dataset.result)
  }
  function open(on){
    $('treeIndex').classList.toggle('open',on)
    $('treeToggle').setAttribute('aria-expanded',on)
  }
  inspect(current)
  open(false)
  browse(true)
  input.oninput=()=>{open(true);browse()}
  input.onfocus=()=>open(true)
  input.onkeydown=e=>{
    if(e.key==='Enter'){
      const first=list.querySelector('[data-result]')
      if(first){input.blur();first.click()}
    }
  }
  $('techTree').onclick=e=>{
    const b=e.target.closest('button')
    if(!b || b.hasAttribute('data-person'))return
    const {branch,result,component,upgrade,material}=b.dataset
    if(b.id==='backToRecipes')return catalogue(w,showDialog,current)
    if(b.id==='treeToggle')return open(!$('treeIndex').classList.contains('open'))
    if(b.dataset.filter || material){
      filter=b.dataset.filter||'all'
      if(material)input.value=name(material)
      open(true)
      browse()
      if(material)$('modal').scrollTop=0
      return
    }
    const key=branch||result||component||upgrade
    if(!key)return
    if(!result && !list.querySelector(`[data-result="${key}"]`)){
      input.value=''
      filter='all'
    }
    inspect(key)
    if(!result)browse(true)
    open(false)
    $('modal').scrollTop=0
    if(!result || !list.clientHeight)$('techDetail').focus({preventScroll:true})
  }
}
