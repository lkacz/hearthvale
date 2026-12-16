// Both opinions belong to the observer's view of a pair. Never send this
// comparison, another person's reactions or the group totals to an agent.
import {$,esc,icon,face,stamp} from './ui.js'
import {t} from './i18n.js'
import {language} from './language.js'
import {roster} from './roster.js'
import {clock} from './sim.js'
import {opinion,meetingEffect} from './affinity.js'
import {bondView} from './bonds.js'
import {conflictView,aggressionRisk} from './conflict.js'
import {parameter} from './parameters.js'
import {decisionWait} from './waiting.js'

const local=(en,pl)=>language()==='pl'?pl:en
const num=n=>String(Number(n.toFixed(2))).replace('.',local('.',','))
const signed=n=>(n>0?'+':n<0?'−':'')+num(Math.abs(n))
const name=(w,id)=>esc(w.agents[id]?.name||'#'+id)
const bestLabel=()=>local('Best friend','Najlepszy przyjaciel')
const circleLabel=()=>local('Circle','Paczka')
const friendsLabel=()=>local('Friends','Przyjaciele')
const tone=n=>n>0?'plus':n<0?'minus':'equal'
const filters=()=>({all:local('All contacts','Wszystkie kontakty'),friends:friendsLabel(),negative:local('Dislikes','Niechęć'),near:local('Nearby','W pobliżu')})

export function bondStatus(b,id){
  const tags=[]
  if(b.best===id)tags.push(bestLabel())
  else if(b.friends.includes(id) && !b.circle.includes(id))tags.push(local('Friend','Przyjaciel'))
  if(b.circle.includes(id))tags.push(circleLabel())
  return tags.length?`<span class="bond-tag">${tags.join(' · ')}</span>`:''
}

function company(a,b){
  if(!a.alive)return local('Returning','W trakcie powrotu')
  if(decisionWait(a))return local('Waiting','Oczekiwanie')
  if(a.energy<=0)return local('Exhausted','Bez energii')
  if(b.lonely)return local('Lonely','Samotność')+' · '+Math.floor(b.alone)+' s'
  if(!b.nearby.length)return local('Alone','Bez towarzystwa')+' · '+Math.floor(b.alone)+' s'
  return local('Nearby','W pobliżu')+' · '+b.nearby.length
}

export function bondPreview(w,a){
  const b=bondView(w,a)
  const best=b.best!=null?name(w,b.best):null
  return `<button id="openBonds" class="outline" aria-controls="socialMonitor" translate="no">
    ${best?face(b.best,28):icon('people',20)}
    <span><b>${local('Bonds','Więzi')} · ${best?best:friendsLabel()+' '+b.friends.length}</b>
      <small>${company(a,b)}${b.energy?' · '+signed(b.energy)+' '+local('energy/s','energii/s'):''}</small>
    </span>${icon('right',15)}</button>`
}

const cell=(title,value)=>`<div><b>${value}</b>${title}</div>`
function overview(people,views){
  let pairs=0,best=0,circles=0,lonely=0
  for(const a of people){
    const b=views.get(a.id)
    pairs+=b.friends.filter(id=>id>a.id).length
    if(b.best!=null && b.best>a.id)best++
    if(b.circle.length)circles++
    if(a.alive && b.lonely)lonely++
  }
  return cell(local('Friendships','Przyjaźnie'),pairs)+cell(local('Best-friend pairs','Pary najlepszych przyjaciół'),best)+
    cell(local('Residents in circles','Osoby w paczkach'),circles)+cell(local('Lonely now','Odczuwają samotność'),lonely)
}
const peerButton=(w,id)=>`<button data-bond-select="${id}">${face(id,22)}${name(w,id)}</button>`
const effect=(key,value,suffix='')=>`<div>${key}<b class="${tone(value)}">${signed(value)}${suffix}</b></div>`

function portrait(w,a,b,c){
  const role={actor:local('Initiator','Sprawca'),victim:local('Target','Ofiara'),witness:local('Witness','Świadek')}
  const totals=w.social?.people?.[a.id]
  const active=parameter(w,'aggression')>0 || c.recent.length>0 || totals?.assaults>0 || totals?.attacked>0
  const recent=c.recent.slice(0,3).map(e=>`<div><time>${local('D','Dz. ')}${clock(e).day} · ${stamp(e.time)}</time>
    <b>${name(w,e.actor)} → ${name(w,e.target)}</b><span>${role[e.role]}</span></div>`).join('')
  const circles=b.circle.map(id=>peerButton(w,id)).join('')
  return `<div class="bond-portrait">
    <div>${face(a.id,40)}<div><h3>${name(w,a.id)}</h3><span>${company(a,b)}</span></div></div>
    <div><span>${bestLabel()}</span>${b.best!=null?peerButton(w,b.best):'—'}</div>
    <div><span>${circleLabel()}</span>${circles||'—'}</div>
  </div>
  <div class="bond-effects">
    ${effect(local('Social energy','Energia z relacji'),b.energy,'/s')}
    ${effect(local('Pleasure with friends','Radość ze spotkania'),b.pleasure)}
    ${effect(local('Group savings','Oszczędność w grupie'),b.saving,'%')}
  </div>
  ${active?`<details id="bondViolence">
    <summary>${local('Interpersonal aggression','Agresja między mieszkańcami')}
      <span>${local('Attacks','Ataki')} · ${totals?.assaults||0}</span>${icon('down',14)}</summary>
    <div class="bond-witness">
      <div>${local('Attacks suffered','Doznane ataki')} <b>${totals?.attacked||0}</b></div>
      <div>${local('Cooldown','Czas na ochłonięcie')} <b>${Math.ceil(c.cooldown)} s</b></div>
      <div>${local('Imitation after witnessing','Naśladownictwo po obserwacji')} <b>${num(100*c.exposure)} / 100</b></div>
      <div>${local('Witness pleasure','Przyjemność świadka')} <b>${signed(c.pleasure)}</b></div>
      <div>${local('Witness distress','Cierpienie świadka')} <b>${signed(c.suffering)}</b></div>
    </div>
    ${recent?`<div class="bond-history">${recent}</div>`:''}
    <p>${local('A witness’s mood depends on personality and prior feelings toward the person harmed. Mood effects fade over 40 s, the influence on imitation over 120 s.',
      'Na emocje świadka wpływają osobowość i wcześniejsza opinia o ofierze. Emocje słabną przez 40 s, a wpływ na naśladowanie przez 120 s.')}</p>
  </details>`:''}`
}

function direction(w,a,b,value,conflict,enabled){
  const score=value.score*parameter(w,'demoTrust')/100
  const risk=enabled?Math.round(100*aggressionRisk(a.traits,score,conflict.exposure)):0
  const reasons=value.reasons.map((reason,i)=>{
    const points=value.contributions[i]
    return `<li>${esc(t(reason))}<b class="${tone(points)}">${signed(points)}</b></li>`
  }).join('')
  return `<div><h4>${esc(a.name)} → ${esc(b.name)} <b class="${tone(value.score)}">${signed(value.score)}</b></h4>
    ${reasons?`<ul>${reasons}</ul>`:`<p>${local('No evidence yet.','Brak doświadczeń.')}</p>`}
    ${enabled?`<div class="bond-risk">${local('Aggression tendency','Skłonność do agresji')} <b>${risk} / 100</b></div>`:''}</div>`
}

// A zero-centred scale makes a mutual liking and a one-sided relationship
// distinguishable, even when both directions have the same absolute score.
function bar(label,score){
  const pct=Math.abs(score)*.5
  return `<div class="bond-score ${tone(score)}"><span>${label}</span>
    <i aria-hidden="true"><i style="left:${score<0?50-pct:50}%;width:${pct}%"></i></i>
    <b>${signed(score)}</b></div>`
}

function pair(w,a,b,c,peer){
  const {p,forward,back}=peer
  const m=meetingEffect(w,a,p)
  const enabled=parameter(w,'aggression')>0
  const description=m.count?`<div class="bond-meet">
    <span>${local('Familiarity','Znajomość')} <b>${signed(m.familiarity)}</b></span>
    <span>${local('Mean similarity','Średnie podobieństwo')} <b>${num(m.similarity)}%</b></span>
    <span>${local('Similarity bonus','Premia za podobieństwo')} <b>${signed(m.bonus)}</b></span>
  </div>`:''
  return `<details data-bond-peer="${p.id}">
    <summary>
      <div class="bond-peer">${face(p.id,32)}<div><b>${esc(p.name)}</b>
        ${bondStatus(b,p.id)}<small>${local('Meetings','Spotkania')} · ${m.count}${b.nearby.includes(p.id)?' · '+local('Nearby','Obok'):''}</small></div></div>
      <div class="bond-bars">
        ${bar(esc(a.name)+' → '+esc(p.name),forward.score)}
        ${bar(esc(p.name)+' → '+esc(a.name),back.score)}
      </div>${icon('down',16)}
    </summary>
    ${description}
    <div class="bond-directions">
      ${direction(w,a,p,forward,c,enabled)}
      ${direction(w,p,a,back,conflictView(w,p),enabled)}
    </div>
    <div class="bond-other">${enabled?`<span>${local('The demo weighs this tendency alongside energy, memories, laws and other choices. The score is not a probability.',
      'W demie liczą się też energia, pamięć, prawa i inne możliwości. Skłonność nie jest prawdopodobieństwem ataku.')}</span>`:''}
      ${peerButton(w,p.id)}</div>
  </details>`
}

function relationships(w,a,b,c,filter){
  const ids=new Set([...Object.keys(a.ties),...Object.keys(a.affinities||{}),...b.friends.map(String),...b.nearby.map(String)])
  const pairs=[]
  for(const id of ids){
    const p=w.agents[id]
    if(!p || p===a || p.departed)continue
    if(filter==='friends' && !b.friends.includes(p.id) || filter==='near' && !b.nearby.includes(p.id))continue
    const forward=opinion(w,a,p,true)
    if(filter==='negative' && forward.score>=0)continue
    const back=opinion(w,p,a,true)
    pairs.push({p,forward,back,weight:Math.max(Math.abs(forward.score),Math.abs(back.score))})
  }
  pairs.sort((x,y)=>y.weight-x.weight || x.p.id-y.p.id)
  return pairs.map(p=>pair(w,a,b,c,p)).join('') || `<p class="empty">${filter==='all'?
    local('No contacts yet.','Nie było jeszcze kontaktów.'):local('No matching contacts.','Brak pasujących kontaktów.')}</p>`
}

function evidence(){
  const sources=[
    ['https://pmc.ncbi.nlm.nih.gov/articles/PMC8357142/',local('Proximity','Bliskość')],
    ['https://journals.sagepub.com/doi/10.1177/0265407508096700',local('Similarity','Podobieństwo')],
    ['https://pubmed.ncbi.nlm.nih.gov/36976885/',local('Social isolation','Izolacja')],
    ['https://www.sciencedirect.com/science/article/pii/S0047235218301259',local('Personality','Osobowość')],
    ['https://onlinelibrary.wiley.com/doi/10.1002/ab.21887',local('Aggression','Agresja')],
    ['https://pubmed.ncbi.nlm.nih.gov/32008134/',local('Witnesses','Świadkowie')]
  ]
  return `<details id="bondBasis"><summary>${local('How bonds form · research and assumptions','Jak powstają więzi · badania i założenia')}${icon('down',14)}</summary>
    <p>${local('Familiarity grows more slowly after the first meetings. Similarity matters most at the start. Best friends are mutual first choices. A circle forms when 3–5 residents are all friends with one another.',
      'Kolejne spotkania dają coraz mniej punktów. Podobieństwo liczy się najbardziej na początku. Najlepsi przyjaciele wybierają się wzajemnie na pierwszym miejscu. Paczka powstaje, gdy 3–5 osób przyjaźni się ze sobą nawzajem.')}</p>
    <p>${local('The strongest personality link to aggression is low agreeableness. In a bad relationship the demo also weighs lower conscientiousness and sensitivity to stress. Extraversion alone adds no aggression. Codex decides from personal observations.',
      'Najsilniejszy związek z agresją ma niska ugodowość. Przy niechęci demo uwzględnia też niższą sumienność i wrażliwość na stres. Sama ekstrawersja nie zwiększa agresji. Codex decyduje na podstawie własnych obserwacji.')}</p>
    <p>${local('The points, energy changes and reactions to witnessing harm are game assumptions. See World parameters → Rules for calculations.',
      'Punktacja, zmiany energii i reakcje na widok krzywdy to założenia gry. Obliczenia znajdziesz w parametrach świata w sekcji reguł.')}</p>
    <div>${sources.map(([href,title])=>`<a href="${href}" target="_blank" rel="noopener noreferrer">${title} ↗</a>`).join('')}</div>
  </details>`
}

export function bondsShell(){
  return `<div id="socBonds" hidden>
    <div id="bondOverview"></div>
    <div class="bond-choice">
      <label>${local('Perspective','Perspektywa')}<select id="bondResident"></select></label>
      <label>${local('Show','Pokaż')}<select id="bondFilter">${Object.entries(filters()).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
    </div>
    <div id="bondNow"></div>
    <div id="bondRule"></div>
    ${evidence()}
    <div id="bondList"></div>
  </div>`
}

export function paintBonds(w,selection,filter){
  const container=$('socBonds')
  const top=container.scrollTop
  const expanded=new Set([...container.querySelectorAll('details[open]')].map(d=>d.id || d.dataset.bondPeer))
  const focused=container.contains(document.activeElement)?document.activeElement:null
  const key=focused?.closest('details')?.dataset.bondPeer
  const people=roster(w)
  const views=new Map(people.map(a=>[a.id,bondView(w,a)]))
  const a=people.find(a=>a.id===selection)??people[0]
  const update=(id,html)=>{
    const el=$(id)
    if(el.source!==html){el.innerHTML=html;el.source=html}
  }
  update('bondOverview',overview(people,views))
  update('bondResident',people.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join(''))
  $('bondResident').value=a?.id??''
  $('bondFilter').value=filter
  $('bondResident').disabled=$('bondFilter').disabled=!a
  const threshold=parameter(w,'friendship')
  update('bondRule',a?local(
    `Liking ranges from −100 to +100. Friendship requires a meeting, a positive exchange and at least +${threshold} both ways. Select a pair for reasons. Adjust settings with P → Bonds.`,
    `Skala sympatii od −100 do +100. Przyjaźń wymaga spotkania, dobrego doświadczenia i co najmniej +${threshold} w obu kierunkach. Rozwiń parę, by poznać powody. Ustawienia znajdziesz pod P → Więzi.`):'')
  if(a){
    const b=views.get(a.id),c=conflictView(w,a)
    update('bondNow',portrait(w,a,b,c))
    update('bondList',relationships(w,a,b,c,filter))
  }else{
    update('bondNow','')
    update('bondList',`<p class="empty">${local('No villagers yet.','Brak mieszkańców.')}</p>`)
  }
  for(const d of container.querySelectorAll('details'))d.open=expanded.has(d.id || d.dataset.bondPeer)
  if(focused && !focused.isConnected){
    const target=key!=null?container.querySelector('[data-bond-peer="'+key+'"] summary'):container.querySelector('#bondViolence summary')
    target?.focus({preventScroll:true})
  }
  container.scrollTop=top
  return a?.id
}
