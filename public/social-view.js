// Read-only live view. A chart selection pins one clock interval without
// touching the simulation clock, and all filters stay outside the save.
import {$,esc,icon,face,stamp} from './ui.js'
import {t} from './i18n.js'
import {language} from './language.js'
import {clock} from './sim.js'
import {groups,socialGroups,socialStats,socialPeriod,socialExamples,socialCSV,HOUR,EXAMPLES} from './social.js'
import {bondsShell,paintBonds} from './bond-view.js'

const local=(en,pl)=>language()==='pl'?pl:en
const label=key=>local(...labels[key])
const labels={
  all:['All interactions','Wszystkie interakcje'],pro:['Prosocial','Prospołeczne'],coop:['Cooperation','Współpraca'],
  anti:['Antisocial','Antyspołeczne'],other:['Other','Pozostałe'],
  gift:['Gifts delivered','Przekazane dary'],feast:['Feasts that fed others','Uczty dla innych'],
  publicStore:['Public deposits','Dokładanie do wspólnych zapasów'],guard:['Guarding someone else','Ochrona innej osoby'],
  teach:['Tools taught','Nauka narzędzi'],lesson:['Recipes taught','Nauka receptur'],tip:['Resource or danger reports','Wieści o zasobach lub zagrożeniach'],
  trade:['Completed trades','Zakończone wymiany'],house:['Jointly built cottages','Wspólnie ukończone domy'],
  assault:['Attacks on residents','Ataki na mieszkańców'],attacked:['Attacks suffered','Doznane ataki'],
  lostHP:['Health lost to attacks by residents','Utracone punkty zdrowia wskutek ataków mieszkańców'],
  witnesses:['Times an attack was witnessed','Suma świadków ataków'],
  theft:['Items stolen','Kradzieże'],say:['Direct messages','Wiadomości bezpośrednie'],broadcast:['Broadcasts heard','Usłyszane ogłoszenia'],
  offer:['Offers made','Złożone oferty'],decline:['Offers declined','Odmowy wymiany'],withdrawOffer:['Offers withdrawn','Wycofane oferty'],
  book:['Books published','Wydane książki'],post:['Library posts','Wpisy w bibliotece'],reply:['Comments','Komentarze'],
  read:['First reads of a peer’s work','Pierwsze lektury cudzych tekstów'],proposal:['Proposals','Wnioski'],vote:['Explicit votes','Oddane głosy'],
  emergency:['Food gifts to someone at zero energy','Dary żywnościowe przy zerowej energii odbiorcy'],
  fed:['Times a guest gained energy','Porcje, które dodały energii gościom'],
  learned:['Recipes learned from a peer','Receptury poznane od innych'],
  builders:['Contributions to joint builds','Udziały we wspólnych budowach'],
  blocks:['Hits softened by another guard','Ataki osłabione dzięki cudzej ochronie'],
  savedHP:['Health saved by guards','Punkty zdrowia ocalone przez obrońców'],
  lastFood:['Thefts of the last food or drink','Utrata ostatniej porcji jedzenia lub napoju'],
  count:['Count','Liczba'],perHour:['Village / h','Wioska / h'],perPerson:['Per person-hour','Na osobogodz.'],share:['Share','Udział'],
  total:['Since tracking began','Od początku pomiaru'],hour:['This hour','Bieżąca godzina'],today:['Today','Dzisiaj'],
  yesterday:['Yesterday','Wczoraj'],week:['7 days incl. today','7 dni z dzisiejszym'],
  actions:['Breakdown','Zachowania'],examples:['Examples','Przykłady'],people:['Residents','Mieszkańcy'],method:['Method','Metoda'],
  monitor:['Social monitor','Monitor społeczny']
}
const formatters=new Map()
function num(n,places=2){
  if(n==null)return '—'
  if(n>0 && n<10**(-places)/2)return '<'+num(10**(-places),places)
  const k=language()+places
  if(!formatters.has(k))formatters.set(k,new Intl.NumberFormat(language(),{maximumFractionDigits:places}))
  return formatters.get(k).format(n)
}
const pct=n=>n==null?'—':num(n,1)+'%'
const time=t=>local('D','Dz. ')+clock({time:t}).day+' · '+stamp(t)
const span=r=>time(r.from)+' – '+(clock({time:r.from}).day===clock({time:r.to}).day?stamp(r.to):time(r.to))
const dot=g=>`<i class="soc-dot" data-group="${g}"></i>`
const mix=r=>`<div class="soc-mix" aria-hidden="true">${groups.map(g=>`<i data-group="${g}" style="width:${r[g].share||0}%"></i>`).join('')}</div>`

export function socialPreview(w){
  if(!w.social)return ''
  const r=socialStats(w.social.total)
  return `<div class="section soc-preview" translate="no">
    <h3 class="row split">${local('Social behaviour','Zachowania społeczne')}<b>${num(r.all.count)}</b></h3>
    ${mix(r)}
    ${groups.map(g=>`<div class="soc-line">${dot(g)}<span>${label(g)}</span><b>${num(r[g].count)}</b><span>${pct(r[g].share)}</span></div>`).join('')}
    <div class="fine">${local('Since','Od')} ${time(r.from)} · ${num(r.all.perPerson)} ${local('/ person-hour','/ osobogodz.')}</div>
    <button class="outline" id="openSocial" aria-controls="socialMonitor">${icon('chart',17)}${label('monitor')}${icon('right',15)}</button>
  </div>`
}

const measures=['count','perHour','perPerson','share']
function values(m){
  return `<b>${num(m.count)}</b><span>${num(m.perHour)}</span><span>${num(m.perPerson)}</span><strong>${pct(m.share)}</strong>`
}
const headings=()=>`<div class="soc-line soc-columns"><span>${local('Behaviour','Zachowanie')}</span>
  ${measures.map(k=>`<span title="${label(k)}" data-unit="${k}">${label(k)}</span>`).join('')}</div>`
function matrix(r,selected){
  return headings()+groups.map(g=>`<button class="soc-line soc-class" data-group="${g}" data-select-group="${g}" aria-pressed="${g===selected}">
    <span>${dot(g)}${label(g)}</span>${values(r[g])}</button>`).join('')+
    `<div class="soc-line soc-sum"><span>${local('Total','Razem')}</span>${values(r.all)}</div>`
}
function context(r){
  return `<b>${span(r)}</b><span>${num(r.hours)} h</span>
    <span>${local('Mean alive','Średnio żywych')} <b>${num(r.mean)}</b></span>
    <span><b>${num(r.personHours)}</b> ${local('person-hours','osobogodz.')}</span>`
}
function breakdown(r,group){
  return headings()+groups.filter(g=>group==='all'||group===g).map(g=>{
    const entries=socialGroups[g].map(key=>{
      const n=r.counts[key]||0
      return `<div class="soc-line soc-action" data-kind="${key}"><span>${label(key)}</span>${values({
        count:n,perHour:r.hours?n/r.hours:null,perPerson:r.personHours?n/r.personHours:null,share:r.all.count?n/r.all.count*100:null
      })}</div>`
    }).join('')
    const extra={pro:['emergency','fed','learned','blocks','savedHP'],anti:['lastFood','lostHP','witnesses'],coop:['builders'],other:[]}[g]
    return `<div class="soc-box" data-group="${g}"><h4>${dot(g)}${label(g)} · ${num(r[g].count)}</h4>${entries}
      ${extra.length?`<div class="soc-effects">${extra.map(key=>`<div>${label(key)} <b>${num(r.effects[key]||0)}</b></div>`).join('')}</div>`:''}</div>`
  }).join('')
}
function exampleRows(w,row,group){
  const events=socialExamples(w.social,row,group==='all'?null:group)
  const name=id=>esc(w.agents[id]?.name||'#'+id)
  const goods=key=>key?.startsWith('recipe:')?local('Recipe','Receptura')+' · '+esc(t(key.slice(7))):esc(t(key))
  const list=events.map(e=>{
    const names=(e.others||[]).map(name).join(', ')+(e.more?' +'+e.more:'')
    const verb=e.key==='assault'?local(' attacked ',' atakuje '):e.key==='theft'?local(' stole from ',' okrada '):
      e.key==='house'?' + ':e.key==='trade'?' ↔ ':e.key==='read'?' ← ':' → '
    const detail=e.key==='assault'?local('Health lost','Utrata PZ')+' · '+num(e.damage)+' · '+local('Witnesses','Świadkowie')+' · '+num(e.witnesses):
      e.item?goods(e.item)+(e.want?' ↔ '+goods(e.want):''):
      e.site?esc(e.site):e.listeners?local('Listeners','Słuchacze')+' · '+e.listeners:''
    return `<div class="soc-example" data-group="${e.group}"><time>${time(e.at)}</time>
      <span>${dot(e.group)}${label(e.key)}</span><div><b>${name(e.id)}${names?verb+names:''}</b>${detail?' · '+detail:''}</div></div>`
  }).join('')
  return `<p>${local('Latest examples in the selected interval. Up to','Najnowsze przykłady z wybranego okresu. Pamięć obejmuje do')} ${EXAMPLES}
    ${local('saved per action type across the entire run. The totals include every occurrence.',
      'ostatnich zdarzeń każdego rodzaju w całej historii. Liczniki obejmują wszystkie wystąpienia.')}</p>`+
    (list||`<p>${local('No example retained for this selection.','Brak zachowanych przykładów dla tego wyboru.')}</p>`)
}
function residentRows(w,sort){
  const s=w.social
  const rows=w.agents.map(a=>({a,p:s.people[a.id]||{}}))
  rows.sort((a,b)=>(b.p[sort]||0)-(a.p[sort]||0)||a.a.id-b.a.id)
  const short={life:'h',pro:local('Help','Pomoc'),coop:local('Coop','Wsp.'),anti:local('Harm','Szk.'),other:local('Other','Inne'),robbed:local('Lost','Straty'),attacked:local('Hit','Ataki')}
  const headings=['life',...groups,'robbed','attacked'].map(k=>{
    const title=k==='life'?'h':k==='robbed'?local('Robbed','Okradziony'):label(k)
    return `<button data-order="${k}" title="${title}" aria-label="${title}" aria-pressed="${k===sort}">
      <span>${title}</span><span>${short[k]}</span></button>`
  }).join('')
  return `<p>${local('All residents since','Wszyscy mieszkańcy od')} ${time(s.total.from)}. ${local(
    'Hours count time alive. A trade or joint build counts for each partner. The final two columns show items stolen from this resident and attacks suffered. Select a column to sort.',
    'Godziny obejmują czas życia. Handel i wspólną budowę liczymy każdemu uczestnikowi. Dwie ostatnie kolumny pokazują liczbę skradzionych tej osobie rzeczy i doznanych ataków. Kliknij nagłówek, aby posortować.')}</p>
    <div class="soc-person soc-columns"><span>${local('Resident','Mieszkaniec')}</span>
    ${headings}</div>
    ${rows.map(({a,p})=>`<div class="soc-person"><span>${face(a.id,24)}${esc(a.name)}${a.departed?local(' (left)',' (poza wsią)'):''}</span>
      <span>${num((p.life||0)/HOUR)}</span>${[...groups,'robbed','attacked'].map(k=>`<b data-group="${k}">${num(p[k]||0)}</b>`).join('')}</div>`).join('')}`
}

function method(s){
  const pl=language()==='pl'
  const text=pl?[
    ['Jak czytać liczby','Od '+time(s.total.from)+' liczymy każde wykonane działanie społeczne jeden raz, także gdy dociera do grupy. Cztery rozłączne kategorie składają się na wszystkie zarejestrowane interakcje. Oceniany jest rodzaj czynności, bez przypisywania motywów czy cech charakteru. Nagrody i nakazy mogą mieć wpływ na decyzje.'],
    ['Prospołeczne','Pomoc lub dzielenie się. Dar po dostarczeniu, odłożenie przedmiotu dla wszystkich, uczta dająca energię innej osobie, rozpoczęcie ochrony sąsiada, nauka narzędzia lub receptury i przekazanie informacji o zasobach lub zagrożeniach. Nie zakładamy, że ktoś wykorzysta dar lub wskazówkę.'],
    ['Współpraca','Wymiana, przy której obie strony przekazały dobra lub wiedzę, albo ukończenie domu dzięki co najmniej dwóm osobom. Liczymy materiały założyciela i faktycznie wykonaną pracę. Współpracę pokazujemy oddzielnie od jednostronnej pomocy.'],
    ['Antyspołeczne','Kradzież przedmiotu lub dokonany atak na innego mieszkańca. Atak liczymy raz, nawet przy wyłączonych obrażeniach. Oddzielnie sumujemy utracone punkty zdrowia i liczbę świadków każdego ataku. Ta sama osoba może widzieć kilka ataków. Do tej kategorii nie wliczamy odmowy, sprzeciwu w głosowaniu, naruszenia prawa ani walki ze zwierzęciem.'],
    ['Pozostałe','Wiadomości z odbiorcą, oferty, ich odrzucanie i wycofywanie, publikacje, komentarze, pierwsza lektura tekstu innego mieszkańca, wnioski i samodzielnie oddane głosy. Nie oceniamy tonu, prawdziwości ani pocieszania na podstawie słów. Pomijamy próby bez skutku, same obserwacje, automatyczny głos autora, kary, szok i działania obserwatora.'],
    ['Częstość i udział','Godzina na zegarze wioski trwa 20 sekund symulacji. Wioska / h to liczba zdarzeń podzielona przez obserwowane godziny. Na osobogodzinę dzielimy ją przez sumę czasu życia mieszkańców w tym okresie. Dziesięć osób przez pół godziny daje 5 osobogodzin. Wliczamy żyjących czekających na decyzję, pomijamy przerwy między życiami i po odejściu. Pauza zatrzymuje pomiar.'],
    ['Granice pomiaru','Udział to procent wszystkich interakcji z wybranego okresu, również po wybraniu jednej kategorii. Kreska oznacza brak mianownika. Bieżące przedziały są niepełne, więc ich częstości mogą się szybko zmieniać. Godziny liczymy od pełnej godziny, dni od północy. Wykres pokazuje ostatnie 24 godziny zegarowe lub do 31 dni, łącznie z bieżącym przedziałem.'],
    ['Dane i eksport','Dla starszych zapisów pomiar zaczyna się przy pierwszym otwarciu z monitorem. CSV zawiera sumę od początku pomiaru, 31 ostatnich dni i 48 godzin. Czas startu i końca podano w sekundach symulacji. Liczniki skutków są osobne, np. pomoc obrońcy mierzymy różnicą utraty zdrowia przy tym samym ataku z ochroną i bez niej.']
  ]:[
    ['How to read the numbers','From '+time(s.total.from)+' each completed social act counts once, even if addressed to a group. Four mutually exclusive categories make up all recorded interactions. These are behavioural proxies. Incentives and laws may influence actions. We cannot infer motives or character.'],
    ['Prosocial','Helping and sharing. Delivered gifts, public deposits, feasts that restore someone else’s energy, starting to guard a peer, teaching a tool or recipe and delivering resource or danger reports. Receiving an item or a tip does not guarantee its use.'],
    ['Cooperation','Completed exchanges of goods or knowledge and completed cottages with at least two contributors. Providing the materials and doing actual work both qualify. Joint acts are reported separately from one-way help.'],
    ['Antisocial','Taking an item without consent or attacking another resident. Each completed attack counts once, even with damage disabled. Health lost and the number of witnesses at each attack are separate totals. One person can witness several attacks. Declining a trade, dissent, breaking a rule or fighting wildlife alone do not qualify.'],
    ['Other','Messages with listeners, offers, declines, cancellations, publications, comments, first reads of a peer’s writing, proposals and explicit votes. We do not infer tone, truthfulness or comforting from text. Failed attempts, mere observation, automatic author votes, penalties, shock and observer actions are excluded.'],
    ['Rates and shares','A village hour lasts 20 simulated seconds. Divide the number of events by observed hours for the village rate, or by the combined living time of residents for the person-hour rate. Ten people for half an hour give 5 person-hours. Living residents waiting for decisions count. Gaps between lives and time after departure do not. Pausing stops the clock.'],
    ['Measurement limits','Shares use all interactions in the selected interval, even when filtering a category. A dash means no denominator. Rates may fluctuate in incomplete intervals. Hours begin on the hour and days at midnight. The chart shows up to 24 clock hours or 31 days, including the current interval.'],
    ['Data and export','Existing saves start tracking on the first load with this monitor. CSV includes lifetime totals, the latest 31 days and 48 hours. Interval endpoints are in simulation seconds. Effects are separate, e.g. health saved compares damage on the same hit with and without a peer’s guard.']
  ]
  const links=[['Dunfield (2014)','10.3389/fpsyg.2014.00958'],['Engemann et al. (2012)','10.3389/fnhum.2012.00148'],['Joyal-Desmarais et al. (2024)','10.1002/ejsp.3110']]
  return `<div class="soc-method">${text.map(([title,copy])=>`<h4>${title}</h4><p>${copy}</p>`).join('')}
    <h4>${local('Research behind this adaptation','Publikacje, na których oparto klasyfikację')}</h4>
    <div>${links.map(([l,doi])=>`<a href="https://doi.org/${doi}" target="_blank" rel="noopener noreferrer">${l} ↗</a>`).join('')}
    <a href="https://archive.cdc.gov/www_cdc_gov/csels/dsepd/ss1978/lesson3/section2.html" target="_blank" rel="noopener noreferrer">${local('CDC · Person-time','CDC · Osoboczas')} ↗</a></div></div>`
}

function exportSocial(w){
  const url=URL.createObjectURL(new Blob([socialCSV(w.social)],{type:'text/csv;charset=utf-8'}))
  const link=document.createElement('a')
  link.download='mindsettlers-social-'+w.seed+'-'+Math.floor(w.time)+'.csv'
  link.href=url
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
}

const opts=(keys,active)=>keys.map(k=>`<option value="${k}" ${k===active?'selected':''}>${label(k)}</option>`).join('')
const panels=['actions','examples','people','method']
const shortTime=(r,daily)=>daily?local('D','Dz. ')+clock({time:r.from}).day:stamp(r.from)
const rate=(value,metric)=>metric==='share'?pct(value):num(value)
function timeline(rows,daily,metric,group,pin){
  const shown=group==='all'?groups:[group]
  const max=metric==='share'?100:Math.max(...rows.map(r=>r[group][metric]||0))
  const bars=rows.map(r=>{
    const total=r[group][metric]
    const desc=span(r)+' · '+shown.map(k=>label(k)+' '+rate(r[k][metric],metric)).join(' · ')
    const stacks=shown.map(k=>`<i data-group="${k}" style="height:${max?100*(r[k][metric]||0)/max:0}%"></i>`).join('')
    return `<button data-bin="${r.from}" aria-label="${esc(desc)}" aria-pressed="${pin===r.from}"
      class="${r.closed?'':'soc-open'}">${stacks}<span>${total==null?'—':''}</span></button>`
  }).join('')
  const mid=Math.floor(rows.length/2)
  return `<div id="socScale"><span>${max?rate(max,metric):''}</span><span>0</span></div><div class="soc-bars">${bars}</div>
    <div class="soc-axis"><span>${shortTime(rows[0],daily)}</span>
    <span>${rows.length>4?shortTime(rows[mid],daily):''}</span>
    <span>${rows.length>1?shortTime(rows.at(-1),daily):''}</span></div>`
}

// Compare completed, equally long intervals only. For a changing population
// the person-hour rate avoids interpreting more residents as more activity.
function comparison(rows,daily,group){
  const duration=daily?24:1
  const [before,after]=rows.slice(-3,-1)
  if(!after || [before,after].some(r=>!r.closed || r.hours!==duration || !r.personHours))return ''
  const title=daily?local('Last two full days','Dwie ostatnie pełne doby'):local('Last two full hours','Dwie ostatnie pełne godziny')
  const change=after[group].perPerson-before[group].perPerson
  return `<span>${title} · ${label(group)}</span><b>${num(before[group].perPerson)} → ${num(after[group].perPerson)} ${local('/ person-hour','/ osobogodz.')}</b>
    ${Math.abs(change)>=.005?`<strong>${change>0?'+':'−'}${num(Math.abs(change))}</strong>`:''}`
}

export function socialMonitor(getWorld,paused){
  const box=$('socialMonitor')
  let period='total',group='all',measure='count',panel='actions',order='pro',daily=false
  let bonds=false,resident,filter='all',origin
  let pin=null,hover=null,last=0,world,rows=[],lang
  function close(focus=false){
    if(box.hidden)return
    box.hidden=true
    box.innerHTML=''
    if(focus)$(origin)?.focus({preventScroll:true})
  }
  function shell(){
    lang=language()
    box.innerHTML=`<div class="soc-header">
      <h2 id="socTitle">${icon('chart',19)}${label('monitor')}</h2>
      <span id="socLive"></span>
      <button id="socExport" class="mini" title="${local('Download all intervals','Pobierz wszystkie przedziały')}">${icon('save',15)}CSV</button>
      <button id="closeSocial" class="icon" aria-label="${local('Close','Zamknij')}">${icon('close')}</button>
    </div>
    <div id="socViews" class="soc-switch">
      <button data-soc-view="activity" aria-controls="socScroll">${icon('chart',14)}${local('Interactions','Interakcje')}</button>
      <button data-soc-view="bonds" aria-controls="socBonds">${icon('people',16)}${local('Bonds','Więzi')}</button>
    </div>
    ${bondsShell()}
    <div id="socScroll">
      <div class="soc-range"><select id="socPeriod" aria-label="${local('Summary period','Okres podsumowania')}">
        ${opts(['total','hour','today','yesterday','week'],period)}
        <option value="pin" disabled hidden>${local('Chart selection','Wybór z wykresu')}</option></select>
        <div id="socContext"></div>
      </div>
      <div id="socMatrix"></div>
      <div id="socMix"></div>
      <div class="soc-toolbar">
        <h3>${local('Trend','Przebieg')}</h3>
        <select id="socGroup" aria-label="${local('Category','Kategoria')}">${opts(['all',...groups],group)}</select>
        <select id="socMeasure" aria-label="${local('Measure','Miara')}">${opts(measures,measure)}</select>
        <div class="soc-switch">${[local('Hours','Godziny'),local('Days','Dni')].map((s,i)=>`<button data-scale="${i}">${s}</button>`).join('')}</div>
      </div>
      <div id="socPlot"></div>
      <div id="socCompare"></div>
      <div id="socHover"></div>
      <div id="socPanels">${panels.map(k=>`<button data-soc-tab="${k}">${label(k)}</button>`).join('')}</div>
      <div id="socDetails"></div>
    </div>`
    $('socPeriod').onchange=e=>{period=e.target.value;pin=null;refresh(true)}
    $('bondResident').onchange=e=>showResident(+e.target.value)
    $('bondFilter').onchange=e=>{filter=e.target.value;refresh(true)}
    $('socMeasure').onchange=e=>{measure=e.target.value;refresh(true)}
    $('socGroup').onchange=e=>{group=e.target.value;refresh(true)}
    $('socExport').onclick=()=>exportSocial(world)
    $('closeSocial').onclick=()=>close(true)
    const preview=e=>{
      const b=e.target.closest('[data-bin]')
      if(b){hover=Number(b.dataset.bin);readout()}
    }
    $('socPlot').onpointerover=$('socPlot').onfocusin=preview
    $('socPlot').onpointerleave=$('socPlot').onfocusout=()=>{hover=null;readout()}
  }
  function showResident(id){
    if(!world.agents[id] || world.agents[id].departed)return
    resident=id
    filter='all'
    for(const d of $('socBonds').querySelectorAll('details[open]'))d.open=false
    refresh(true)
    $('socBonds').scrollTop=0
    $('bondResident').focus({preventScroll:true})
  }
  box.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    const d=button.dataset
    if(d.bondSelect!=null)return showResident(+d.bondSelect)
    if(d.socView)bonds=d.socView==='bonds'
    else if(d.socTab)panel=d.socTab
    else if(d.order)order=d.order
    else if(d.selectGroup)group=d.selectGroup===group?'all':d.selectGroup
    else if(d.scale!=null){daily=d.scale==='1';pin=null;hover=null}
    else if(d.bin!=null)pin=pin===+d.bin?null:+d.bin
    else return
    refresh(true)
  }
  function readout(){
    const r=rows.find(r=>r.from===hover)??rows.find(r=>r.from===pin)
    $('socHover').innerHTML=r?`<b>${span(r)}</b>${groups.map(k=>`<span>${dot(k)}${label(k)} ${rate(r[k][measure],measure)}</span>`).join('')}`:
      local('Select a bar to inspect that interval. Select it again to return. The outlined bar is still in progress.',
        'Wybierz słupek, by sprawdzić okres. Kliknij ponownie, by wrócić. Obrys oznacza trwający przedział.')
  }
  function refresh(force=false){
    if(box.hidden)return
    if(world!==getWorld())return close()
    const now=performance.now()
    const running=!paused()
    if(!force && now-last<500 && lang===language() && $('socLive').classList.contains('running')===running)return
    last=now
    const top=$('socScroll')?.scrollTop||0
    const focus=document.activeElement
    const selector=box.contains(focus)&&['bin','order','selectGroup'].find(key=>focus.dataset[key]!=null)
    if(lang!==language())shell()
    const s=world.social
    $('socLive').classList.toggle('running',running)
    $('socLive').textContent=running?local('Live','Na żywo'):local('Paused','Pauza')
    for(const b of box.querySelectorAll('[data-soc-view]'))b.setAttribute('aria-pressed',String((b.dataset.socView==='bonds')===bonds))
    $('socScroll').hidden=$('socExport').hidden=bonds
    $('socBonds').hidden=!bonds
    if(bonds){
      resident=paintBonds(world,resident,filter)
      return
    }
    const series=daily?s.days:s.hours.slice(-24)
    rows=series.map(socialStats)
    const pinned=series.find(b=>b.from===pin)
    if(!pinned)pin=null
    $('socPeriod').querySelector('[value=yesterday]').disabled=s.days.length<2
    $('socPeriod').value=pinned?'pin':period
    $('socGroup').value=group
    const row=pinned||socialPeriod(s,period)||s.total
    const summary=socialStats(row)
    const put=(id,html)=>{
      const el=$(id)
      if(el.source!==html){el.innerHTML=html;el.source=html}
    }
    put('socContext',context(summary))
    put('socMatrix',matrix(summary,group))
    put('socMix',mix(summary))
    for(const b of box.querySelectorAll('[data-scale]'))b.setAttribute('aria-pressed',String((b.dataset.scale==='1')===daily))
    for(const b of box.querySelectorAll('[data-soc-tab]'))b.setAttribute('aria-pressed',String(b.dataset.socTab===panel))
    put('socPlot',timeline(rows,daily,measure,group,pin))
    put('socCompare',comparison(rows,daily,group))
    readout()
    put('socDetails',panel==='examples'?exampleRows(world,row,group):panel==='people'?residentRows(world,order):
      panel==='method'?method(s):breakdown(summary,group))
    if(selector && !focus.isConnected){
      const attr=selector==='selectGroup'?'select-group':selector
      box.querySelector('[data-'+attr+'="'+focus.dataset[selector]+'"]')?.focus({preventScroll:true})
    }
    $('socScroll').scrollTop=top
  }
  function open(id){
    if(world!==getWorld()){
      world=getWorld()
      period='total';group='all';measure='count';panel='actions';daily=false;pin=null
      resident=undefined
    }
    bonds=id!=null
    origin=bonds?'openBonds':'openSocial'
    if(bonds)resident=id
    filter='all'
    hover=null
    shell()
    box.hidden=false
    refresh(true)
    $('closeSocial').focus({preventScroll:true})
  }
  return {open,close,refresh}
}
