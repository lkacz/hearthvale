import {$,esc,icon} from './ui.js'
import {roster} from './roster.js'
import {language} from './language.js'
import {feelings,feelingSources} from './experience.js'
import {moodReference,sourceLabel} from './mood-reference.js'
import {socialReference} from './social-reference.js'
import {worldReference} from './world-reference.js'
import {decisionReference} from './decision-reference.js'
import {parameter,parameters} from './parameters.js'

const local=(en,pl)=>language()==='pl'?pl:en
const n=x=>x.toLocaleString(language(),{maximumFractionDigits:2})
const signed=x=>x.toLocaleString(language(),{maximumFractionDigits:1,signDisplay:'exceptZero'})
const norm=s=>s.toLowerCase().replaceAll('ł','l').normalize('NFD').replace(/\p{M}/gu,'')
export const localized=([en,pl])=>local(en,pl)
export function sourcesPanel(w,person){
  const people=roster(w)
  if(!people.length)return ''
  return `<details class="tune-sources" open><summary>${local('Current stimuli','Bodźce teraz')}</summary>
    <select id="stimulusPerson" aria-label="${local('Villager','Mieszkaniec')}">
      ${people.map(a=>`<option value="${a.id}" ${person===a.id?'selected':''}>${esc(a.name)}</option>`).join('')}
    </select>
    <div id="stimulusRows"></div>
    <div class="tune-hint">${local('After temperament, fading and limits. Rows rounded to 0.1.','Po uwzględnieniu osobowości, wygasania i limitów. Wiersze zaokrąglono do 0,1.')}</div>
  </details>`
}

export function paintSources(w){
  const selected=$('stimulusPerson')
  if(!selected)return
  const a=w.agents[Number(selected.value)]
  if(!a || a.departed)return
  const mood=feelings(w,a)
  const lines=feelingSources(w,a)
  const html=`<table><thead><tr><th>${local('Source','Źródło')}</th><th>${local('Pleasure','Przyjemność')}</th><th>${local('Suffering','Cierpienie')}</th></tr></thead>
  <tbody>${lines.map(({key,pleasure,suffering})=>`<tr><td>${esc(sourceLabel(key,language()))}</td><td>${signed(pleasure)}</td><td>${signed(suffering)}</td></tr>`).join('')}</tbody>
  <tfoot><tr><td>${local('Total','Łącznie')}</td><td>${mood.pleasure}</td><td>${mood.suffering}</td></tr></tfoot></table>`
  const target=$('stimulusRows')
  if(target.dataset.time===String(w.time) && target.innerHTML===html)return
  target.dataset.time=w.time
  if(target.innerHTML!==html)target.innerHTML=html
}

// The observer can look up hidden mechanics. These rows are never part of
// the observation used by either kind of decision maker.
export function ruleIndex(w,sections,labels,descriptions){
  const lang=language()
  const rows=sections.map(([,en,pl,keys])=>({
    title:local(en,pl)+' · '+local('Adjustable','Regulacja'),
    rows:keys.map(key=>{
      const {base,min,max,help}=parameters[key]
      const [e,p,u,up=u]=labels[key]
      const unit=local(u,up)
      const value=parameter(w,key)
      const note=help||descriptions[key]||[ 'Added to the final score of this available action in the local demo.',
        'Dodatek do końcowej oceny tej dostępnej czynności w demie lokalnym.']
      return [local(e,p),localized(note)+' '+local('Default','Domyślnie')+' '+n(base)+' '+unit+
        ' · '+n(min)+' – '+n(max)+' '+unit,key,n(value)+' '+unit]
    })
  }))
  return [...rows,...decisionReference(w,lang),...moodReference(w,lang),...worldReference(w,lang),...socialReference(w,lang)]
}

export function showRules(w,sections,labels,descriptions,jump,query=''){
  const groups=ruleIndex(w,sections,labels,descriptions)
  const list=$('parameterList')
  list.innerHTML=`<div class="rule-search">
    <input id="findRule" type="search" aria-label="${local('Find a rule','Znajdź regułę')}"
      placeholder="${local('Find a rule, stimulus or item','Szukaj reguły, bodźca lub przedmiotu')}" value="${esc(query)}">
    <output id="ruleCount"></output></div>
    <div class="tune-hint rule-guide">${local(
      'For observers only. Values at opening. Select a highlighted value to change it. Other entries explain conditions, formulas and limits.',
      'Tylko dla obserwatora. Stan przy otwarciu. Kliknij wyróżnioną wartość, aby ją zmienić. Pozostałe wpisy opisują warunki, wzory i limity.')}</div>
    <div id="ruleGroups"></div>`
  const search=$('findRule'),body=$('ruleGroups')
  const render=()=>{
    const terms=norm(search.value).trim().split(/\s+/).filter(Boolean)
    let count=0
    body.innerHTML=groups.map(({title,rows})=>{
      const matches=rows.filter(([label,detail,key])=>{
        const text=norm([title,label,detail,key].join(' '))
        return terms.every(s=>text.includes(s))
      })
      count+=matches.length
      if(!matches.length)return ''
      return `<details ${terms.length?'open':''}><summary><span>${esc(title)}</span><b>${matches.length}</b></summary>
        ${matches.map(([label,detail,key,value])=>`<article><div><strong>${esc(label)}</strong>
          ${key?`<button data-adjust="${key}" aria-label="${esc(local('Adjust ','Zmień ')+label)}">${esc(value)} ${icon('right',13)}</button>`:''}</div>
          <div class="tune-hint">${esc(detail)}</div></article>`).join('')}</details>`
    }).join('')
    $('ruleCount').textContent=count
    if(!count)body.textContent=local('No matches. Try a shorter word.','Brak wyników. Spróbuj krótszego słowa.')
    list.scrollTop=0
  }
  search.oninput=render
  body.onclick=e=>{
    const button=e.target.closest('[data-adjust]')
    if(button)jump(button.dataset.adjust,search.value)
  }
  render()
}
