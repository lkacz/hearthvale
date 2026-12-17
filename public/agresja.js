// Published snapshot of MINDSETtlers 555e240. No game state, model or
// network connection is needed to explore the study after it loads.
;(function(){
'use strict'
const $=id=>document.getElementById(id)
const data=JSON.parse($('data').textContent)
const {ids,keys,eventKeys,blocks,days,n,B,full,diffs}=data
const main=[0,1,2,3,4],all=ids.map((_,j)=>j)
const colors=['#7dddb7','#a4bcff','#bdc8d9','#ffcc75','#ff9082','#9dc8ff','#bdb2fb','#b4c8f6']
const color=i=>'style="--c:'+colors[i]+'"'
const sum=(list,get)=>list.reduce((s,v)=>s+get(v),0)
const tuples=(k,rows)=>rows.map(t=>Object.fromEntries(k.map((s,i)=>[s,t[i]])))
const rowset=blocks.map(({worlds})=>worlds.map(w=>tuples(keys,w.stats)))
const meanRate=(amount,denom,base=1000)=>denom?base*amount/denom:null
const highest=main.slice().sort((i,j)=>full[j].perHour-full[i].perHour)[0]
const level=(index,max)=>max?Math.min(100,index*100/max):0
const track=(v,limit)=>`<div class="track" aria-hidden="true"><i style="width:${level(v,limit)}%"></i></div>`
const stoic=full[3],hell=full[4]
const [head,lo,hi,wealth,scarce,observed,banned,stoicEcho,bannedTheft]=diffs
const daily=main.map(j=>Array.from({length:days},(_,k)=>sum(rowset,w=>w[j][k].attacks)))
const combined=Array.from({length:days},(_,k)=>sum(daily,rows=>rows[k]))
const counts=rowset.map(worlds=>worlds.map(rows=>sum(rows,r=>r.attacks)))
let activeDay=combined.indexOf(Math.max(...combined)),group=0,range=0
const ranges=[[1,10],[1,3],[4,7],[8,10]]
function measure(i,range){
  const [a,b]=ranges[range]
  const series=rowset.map(v=>v[i].slice(a-1,b))
  const rows=series.flat(),total=k=>sum(rows,r=>r[k])
  const h=total('hours'),attacks=total('attacks')
  return {
    rate:meanRate(attacks,h),attacks,perMeeting:meanRate(attacks,total('meetings')),
    share:meanRate(attacks,total('all'),100),
    positive:100*series.filter(run=>run.some(s=>s.attacks)).length/n,
    theft:meanRate(total('theft'),h),meetings:total('meetings')/rows.length,deaths:total('deaths')/rows.length,
    coop:meanRate(total('coop'),h),suffering:meanRate(total('suffering'),total('alive'),1)
  }
}
const measures=ranges.map((_,r)=>main.map(i=>measure(i,r)))

// Explicit report links take precedence over the app preference. This
// reader never changes the language of a running village or its save.
function preferred(){
  const requested=new URL(location.href).searchParams.get('lang')
  if(['pl','en'].includes(requested))return requested
  if(document.documentElement.dataset.offline)return document.documentElement.lang
  if(location.pathname==='/aggression')return 'en'
  if(location.pathname==='/agresja')return 'pl'
  try{
    const appLanguage=localStorage.getItem('hearthvale.language')
    if(['pl','en'].includes(appLanguage))return appLanguage
  }catch{}
  return /^pl\b/i.test(navigator.language)?'pl':'en'
}
const labels=Array.from(document.querySelectorAll('[data-en]'),node=>[node,node.dataset.pl??node.textContent])
function render(lang){
  const pl=lang==='pl'
  const t=(en,polish)=>pl?polish:en
  const names=t(['Heaven','Gilded cage','Equilibrium','Stoics','Hell',
    'Hell without imitation bonus','Hell with theft ban','Stoics without imitation bonus'],data.names)
  const short=names.slice(0,5)
  const hints=t(['Abundance · Low sensitivity','Abundance · High sensitivity','Default settings','Scarcity · Low sensitivity','Scarcity · High sensitivity'],
    ['Dostatek · niska wrażliwość','Dostatek · wysoka wrażliwość','Domyślne warunki','Niedobór · niska wrażliwość','Niedobór · wysoka wrażliwość'])
  const fmt=(x,d=0)=>x==null?'—':Number(x).toLocaleString(t('en-US','pl-PL'),{minimumFractionDigits:d,maximumFractionDigits:d})
  const signed=(x,d=2)=>(x>0?'+':x<0?'−':'')+fmt(Math.abs(x),d)
  const who=i=>`<span class="who" ${color(i)}><i class="dot"></i>${short[i]}</span>`
  const interval=({interval:[lo,hi]})=>'['+fmt(lo,2)+t(', ','; ')+fmt(hi,2)+']'
  const att=num=>fmt(num)+' '+t(num===1?'attack':'attacks',num===1?'atak':num%10>=2&&num%10<=4&&!(num%100>=12&&num%100<=14)?'ataki':'ataków')
  document.documentElement.lang=lang
  const canonical=document.querySelector('link[rel=canonical]')
  const route=pl?'/agresja':'/aggression'
  if(canonical)canonical.href='https://mindsettlers.lukaszkaczmarek.com'+route
  document.querySelector('.logo').href='https://mindsettlers.lukaszkaczmarek.com'+(pl?'/pl':'/')
  for(const [el,polish] of labels)el.textContent=t(el.dataset.en,polish)
  document.title=document.querySelector('h1').textContent+' · MINDSETtlers'
  $('ranges').setAttribute('aria-label',t('Time range','Okres'))
  $('print').title=t('Print or save as PDF','Drukuj raport lub zapisz jako PDF')
  const toggle=$('lang')
  toggle.lang=t('pl','en')
  toggle.textContent=toggle.lang.toUpperCase()
  toggle.title=t('Przełącz na język polski','Switch to English')
  toggle.setAttribute('aria-label',toggle.title)
  toggle.onclick=()=>{
    const next=toggle.lang
    if(location.protocol!=='file:'){
      const url=new URL(location.href)
      if(url.pathname.endsWith('.html'))url.searchParams.set('lang',next)
      else{
        url.searchParams.delete('lang')
        url.pathname=next==='pl'?'/agresja':'/aggression'
      }
      window.history.replaceState(null,'',url)
    }
    render(next)
  }

  $('design').textContent=fmt(n*ids.length)+t(' simulations  ·  10 villagers  ·  10 days each',' symulacji  ·  10 mieszkańców  ·  po 10 dób')
  $('lead').innerHTML=t(
    `Villagers attacked one another <b>${hell.attacks} times in Hell</b> and <b>never in Heaven</b>. The <b>${names[highest]}</b> recorded the highest rate, with <b>${fmt(full[highest].perHour,2)}</b> attacks per 1,000 person-hours.`,
    `W Piekle doszło do <b>${hell.attacks} ataków</b> między mieszkańcami, w Niebie <b>do żadnego</b>. Najczęściej atakowali <b>${names[highest]}</b>, <b>${fmt(full[highest].perHour,2)}</b> razy na 1000 osobogodzin.`)
  $('duel').innerHTML=[4,0].map(i=>`<div ${color(i)}><strong>${full[i].attacks}</strong><b>${names[i]}</b><br><span class="note">${full[i].positive} ${t('of '+n+' villages with attacks','z '+n+' wiosek z atakiem')}</span></div>`).join('')
  const pairRows=[[t('More attacks in Hell','Więcej ataków w Piekle'),head.higher,4],[t('Same count','Tyle samo'),head.equal,2],[t('More attacks in Heaven','Więcej ataków w Niebie'),head.lower,0]]
  $('pairCount').innerHTML=pairRows.map(([name,total,i])=>`<div class="side"><span>${name}</span><b>${total} / ${n}</b></div>`).join('')+
    '<div class="stack" aria-hidden="true">'+pairRows.map(([,v,i])=>`<i style="--c:${colors[i]};width:${100*v/n}%"></i>`).join('')+'</div>'
  $('pairNote').innerHTML=t(
    `The difference was <b>${signed(head.delta)}</b> attacks per 1,000 person-hours. The 95% interval was ${interval(head)}. Other runs in Heaven could still see attacks.`,
    `Różnica częstości wyniosła <b>${signed(head.delta)}</b> na 1000 osobogodzin. Przedział 95% wynosi ${interval(head)}. Brak ataków w tych próbach nie wyklucza ich w innych wioskach.`)
  const notes=t({
    rate:'Only attacks on other villagers count. Time between death and rebirth is excluded from person-hours.',
    attacks:'The total counts completed attacks on other villagers. Thefts, refusals and encounters with animals are separate.',
    perMeeting:'An encounter starts when two villagers see each other at close range. Attacks and encounters have different ranges, so this ratio cannot predict the chance of an attack at a meeting.',
    share:'Percentage of all recorded social interactions, including messages, trades and votes.',
    positive:'Percentage of villages with at least one attack in the selected period. Each village counts once.',
    theft:'Thefts per 1,000 hours lived by villagers. Theft alone does not count as an attack.',
    meetings:'Mean number of encounters between pairs per village-day. A continuous encounter counts once.',
    deaths:'Mean deaths from all causes per village-day. A villager can die again after rebirth.',
    coop:'Completed trades and joint construction events per 1,000 person-hours. Each event counts once per village.',
    suffering:'Average suffering among living villagers, sampled every simulation second on a scale from 0 to 100.'
  },{
    rate:'Liczą się ataki na mieszkańców i czas ich życia. Okresy między śmiercią a powrotem nie wchodzą do mianownika.',
    attacks:'Suma dokonanych ataków. Kradzieże, odmowy i starcia ze zwierzętami są liczone osobno.',
    perMeeting:'Spotkanie to początek bliskiego kontaktu wzrokowego pary. Zasięg spotkania i ataku jest różny. Ten wskaźnik nie jest prawdopodobieństwem ataku.',
    share:'Odsetek wśród wszystkich interakcji zarejestrowanych przez monitor społeczny, w tym rozmów, wymian i głosowań.',
    positive:'Odsetek wiosek z co najmniej jednym atakiem w wybranym okresie. Każda wioska liczy się raz.',
    theft:'Liczba kradzieży na 1000 godzin życia mieszkańców. Żadna kradzież sama w sobie nie jest liczona jako atak.',
    meetings:'Średnia liczba bezpośrednich spotkań par w ciągu jednej doby wioski. Długi kontakt tej samej pary liczy się raz.',
    deaths:'Średnia liczba zgonów z dowolnej przyczyny na dobę całej wioski. Odrodzona osoba może umrzeć ponownie.',
    coop:'Zakończone wymiany i wspólne budowy na 1000 osobogodzin. Każde zdarzenie liczy się raz dla całej wioski.',
    suffering:'Średnia z odczytów cierpienia żyjących mieszkańców co sekundę symulacji. Skala gry sięga od 0 do 100.'
  })
  function showBars(){
    const key=$('measure').value,values=measures[range].map(m=>m[key])
    const limit=['positive','suffering'].includes(key)?100:Math.max(...values)
    const digits=key==='attacks'?0:key==='share'?3:['suffering','meetings','positive','deaths'].includes(key)?1:2
    $('bars').innerHTML=main.map(i=>`<div class="rankrow" ${color(i)}><div><strong>${short[i]}</strong><small>${hints[i]}</small></div>
      ${track(values[i],limit)}<div class="value">${fmt(values[i],digits)}${['positive','share'].includes(key)?'%':''}</div></div>`).join('')
    $('measureNote').textContent=notes[key]
    for(const btn of document.querySelectorAll('[data-range]'))btn.setAttribute('aria-pressed',String(+btn.dataset.range===range))
  }
  $('measure').onchange=showBars
  $('ranges').onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    range=+b.dataset.range
    showBars()
  }
  showBars()
  const cells=[0,1,3,4].map(i=>`<div class="cell" ${color(i)}><b>${short[i]}</b><strong>${fmt(full[i].perHour,2)}</strong><span>${att(full[i].attacks)}</span></div>`)
  $('matrix').innerHTML=`<div></div><div class="axis">${t('Low<br>sensitivity','Niska<br>wrażliwość')}</div><div class="axis">${t('High<br>sensitivity','Wysoka<br>wrażliwość')}</div>
    <div class="axis">${t('Abundance','Dostatek')}</div>${cells[0]}${cells[1]}<div class="axis">${t('Scarcity','Niedobór')}</div>${cells[2]}${cells[3]}`
  $('effectsLead').innerHTML=t(
    `Attacks were more frequent under scarcity at both sensitivity levels. Sensitivity settings affect how villagers experience loss, respond to hunger and weigh risks. The aggression setting stayed constant.<br><br><b>Conflicts recurred more often among the Stoics.</b> ${stoic.hitPairs} pairs fought among the Stoics and ${hell.hitPairs} in Hell. After each pair’s first clash, the Stoics recorded ${stoic.repeatedPair} repeat attacks and Hell recorded ${hell.repeatedPair}.`,
    `Przy obu poziomach wrażliwości w światach niedoboru ataki były częstsze. Wrażliwość obejmuje odczuwanie strat, reakcję na głód i ostrożność w decyzjach. Waga agresji była stała.<br><br><b>U Stoików częściej wracały te same konflikty.</b> Do starć doszło w ${stoic.hitPairs} parach osób u Stoików i w ${hell.hitPairs} w Piekle. Po pierwszym starciu w każdej parze nastąpiło łącznie ${stoic.repeatedPair} kolejnych ataków u Stoików i ${hell.repeatedPair} w Piekle.`)
  const descriptions=t(
    ['Scarcity at low sensitivity','Scarcity at high sensitivity','Higher sensitivity in abundance','Higher sensitivity in scarcity'],
    ['Niedobór przy niskiej wrażliwości','Niedobór przy wysokiej wrażliwości','Większa wrażliwość w dostatku','Większa wrażliwość w niedoborze'])
  $('effects').innerHTML=[lo,hi,wealth,scarce].map((d,j)=>`<div class="effect"><span>${descriptions[j]}<small>${short[d.b]} → ${short[d.a]}</small></span><strong style="--c:${d.interval[0]>0?'var(--red)':d.interval[1]<0?'var(--mint)':'var(--bright)'}">${signed(d.delta)}</strong><small>${interval(d)}</small></div>`).join('')

  $('legend').innerHTML=main.map(who).join('')
  const svgBox=$('timeline')
  function highlight(k){
    activeDay=k
    const shade=$('dayShade')
    shade.setAttribute('x',shade.getAttribute('width')*k+27)
    $('timeRead').innerHTML='<b>'+t('Day ','Doba ')+(k+1)+'</b>'+main.map(j=>`<span class="who" ${color(j)}><i class="dot"></i>${short[j]} <b>${daily[j][k]}</b></span>`).join('')
  }
  function graph(){
    const width=Math.max(230,svgBox.clientWidth),height=212,chartHeight=168
    const band=(width-33)/days,step=Math.max(1,Math.ceil(Math.max(...daily.flat())/4))
    const pad=band*.13,barWidth=(band-2*pad)/5
    const y=v=>chartHeight+11-v/(step*4)*chartHeight
    const content=[`<rect id="dayShade" width="${band}" height="193" y="0" fill="#758dad" fill-opacity="0.11" rx="5"/>`]
    for(let i=0;i<=4;i++)content.push(`<path stroke="#74869e" stroke-opacity="0.35" d="M27 ${y(i*step)}H${width-6}"/><text x="17" y="${y(i*step)+4}" text-anchor="end">${i*step}</text>`)
    for(let k=0;k<days;k++){
      const x=27+k*band
      main.forEach(j=>{
        const v=daily[j][k]
        if(v)content.push(`<rect x="${x+pad+j*barWidth}" y="${y(v)}" width="${barWidth*.86}" height="${y(0)-y(v)}" rx="${Math.min(3,barWidth/4)}" fill="${colors[j]}"/>`)
      })
      content.push(`<text x="${x+band/2}" text-anchor="middle" y="201">${k+1}</text><rect tabindex="0" role="button" class="hit" aria-label="${t('Day','Doba')} ${k+1}, ${main.map(j=>short[j]+' '+daily[j][k]).join(', ')}" data-day="${k}" x="${x}" width="${band}" y="0" height="210"/>`)
    }
    svgBox.innerHTML=`<svg viewBox="0 0 ${width} ${height}" aria-label="${t('Attacks per day. Select a day for details.','Liczba dokonanych ataków na dobę. Wybierz dobę, żeby zobaczyć szczegóły.')}">${content.join('')}</svg>`
    highlight(activeDay)
  }
  svgBox.onpointerover=svgBox.onfocusin=svgBox.onclick=e=>{if(e.target.dataset.day!=null)highlight(+e.target.dataset.day)}
  graph()
  window.onresize=window.onbeforeprint=graph
  const peak=Math.max(1,...counts.flat())
  const col=(i,label,cell=false)=>`<button data-index="${i}" class="${cell===false?'num':label>0?'nonzero'+(label/peak>.55?' strong':''):''}" aria-label="${t('Group','Skład')} ${i+1}${cell===false?'':', '+short[cell]+', '+att(label)}" style="--c:${colors[cell]||colors[0]};--pct:${20+70*label/peak}%" title="${t('Group','Skład')} ${i+1} · ${blocks[i].seed}">${label||'·'}</button>`
  $('heat').style.gridTemplateColumns='104px repeat('+n+',minmax(0,1fr))'
  $('heat').innerHTML='<span class="axis">'+t('Group','Skład')+'</span>'+blocks.map((b,k)=>col(k,k+1)).join('')+
    main.map(j=>who(j)+counts.map((r,k)=>col(k,r[j],j)).join('')).join('')
  function choose(i){
    group=i
    const b=blocks[i],v=counts[i]
    for(const btn of $('heat').querySelectorAll('button'))btn.setAttribute('aria-pressed',String(+btn.dataset.index===i))
    const trial=b.worlds[4],hits=tuples(eventKeys,trial.events)
    let detail=t('In Hell, this group saw no attacks.','W tym składzie w Piekle nie doszło do ataku.')
    if(hits.length){
      const first=hits[0],back=hits.find(e=>e.actor===first.target && e.target===first.actor)
      const actor=first.actor+1,target=first.target+1
      detail=t(
        `In Hell, the first attack came on day ${first.day}. Villager ${actor} attacked villager ${target}.`,
        `Pierwszy atak w Piekle nastąpił w dobie ${first.day}. Osoba nr ${actor} zaatakowała osobę nr ${target}.`)
      if(first.previouslyRobbed)detail+=t(` Villager ${target} had stolen from villager ${actor}.`,` Osoba nr ${target} wcześniej ją okradła.`)
      if(back)detail+=t(` The roles reversed on day ${back.day}.`,` W dobie ${back.day} role się odwróciły.`)
    }
    const audit=data.audit.find(row=>row.block===b.index && row.id==='hell')
    if(audit)detail+=t(
      ` The most recent theft between them occurred ${fmt(audit.secondsAfterTheft,2)} simulation seconds earlier. The attacker’s opinion of the other villager was ${audit.opinionBefore} just before the attack.`,
      ` Od ostatniej kradzieży w tej parze upłynęło ${fmt(audit.secondsAfterTheft,2)} s symulacji. Opinia sprawcy tuż przed atakiem wynosiła ${audit.opinionBefore} pkt.`)
    const controls=t(
      `With the imitation bonus off, Hell recorded ${att(v[5])} and the Stoics recorded ${att(v[7])}. Hell with a theft ban recorded ${att(v[6])}.`,
      `Po wyłączeniu premii za naśladowanie w Piekle odnotowano ${att(v[5])}, a u Stoików ${att(v[7])}. W Piekle z zakazem kradzieży odnotowano ${att(v[6])}.`)
    $('cohort').innerHTML=`<div class="cohortLabel"><strong>${t('Group','Skład')} ${i+1}</strong><small>${t('Seed','Ziarno')} ${b.seed}</small></div>
      <p>${main.map(j=>short[j]+' <b>'+v[j]+'</b>').join(' &nbsp;·&nbsp; ')}</p>
      <p>${detail} ${controls}</p>`
  }
  $('heat').onclick=e=>{if(e.target.dataset.index!=null)choose(+e.target.dataset.index)}
  choose(group)
  const priorChoice=$('historyChoice').value||'-1'
  $('historyChoice').innerHTML=`<option value="-1">${t('Five main worlds','Pięć głównych światów')}</option>`+all.map(i=>`<option value="${i}">${names[i]}</option>`).join('')
  $('historyChoice').value=priorChoice
  function showHistory(){
    const j=+$('historyChoice').value,list=j<0?main:[j]
    const total=k=>sum(list,i=>full[i][k])
    const h=total('attacks')
    if(!h){
      $('history').innerHTML='<p class="empty">'+t('No attacks occurred in these runs.','W tych próbach nie doszło do żadnego ataku.')+'</p>'
      return
    }
    const cards=[
      ['previouslyRobbed',t('The target had previously stolen from the attacker.','W tylu atakach poszkodowana osoba wcześniej okradła sprawcę.')],
      ['previouslyAttacked',t('The target had previously attacked this villager.','W tylu atakach sprawca wcześniej doświadczył ataku tej samej osoby.')],
      ['repeatedPair',t('The same two villagers had fought before, in either direction.','Tyle starć było kolejnymi w tej samej parze, w dowolnym kierunku.')],
      ['seen',t('At least one other villager witnessed the attack.','Tyle ataków widział przynajmniej jeden inny mieszkaniec.')]
    ]
    const line=t(
      `In ${total('previouslyHarmed')} of ${h} cases, the attacker already remembered a theft or an attack by the same villager.`,
      `Łącznie w ${total('previouslyHarmed')} z ${h} przypadków sprawca miał już w pamięci kradzież lub atak ze strony tej samej osoby.`)
    $('history').innerHTML=cards.map(([k,label])=>`<div><strong>${total(k)} <span>/ ${h}</span></strong><p>${label}</p></div>`).join('')+
      `<p style="grid-column:1/-1">${line}</p>`
  }
  $('historyChoice').onchange=showHistory
  showHistory()

  const repeat=data.audit
  const lags=repeat.map(e=>e.secondsAfterTheft).sort((a,b)=>a-b)
  const median=(lags[Math.floor((lags.length-1)/2)]+lags[Math.floor(lags.length/2)])/2
  const firstCount=sum(main,j=>full[j].positive)
  const evidence=repeat.filter(e=>e.theftAt<e.at).length
  const allHits=sum(main,j=>full[j].attacks)
  const pairRepeat=sum(main,j=>full[j].repeatedPair)
  const peaceful=sum(main,j=>n-full[j].positive)
  const firstFinding=t(
    `In every village that saw a clash, <b>the first attacker targeted someone who had stolen from them</b>. No villager attacked another in the other ${peaceful} villages.`,
    `W każdej wiosce, w której doszło do starcia, <b>pierwszy atak był skierowany przeciwko osobie, która wcześniej okradła sprawcę</b>. W ${peaceful} pozostałych wioskach nikt nikogo nie zaatakował.`)
  const findingNote=t(
    `In all ${evidence} replays, the attacker already held a negative opinion of the other villager. The median time between the most recent theft and the first attack was ${fmt(median,1)} simulation seconds, about ${fmt(median*3,0)} minutes on the village clock. Of ${allHits} attacks, ${pairRepeat} were repeat encounters between the same two villagers.`,
    `We wszystkich ${evidence} powtórkach sprawca już przed atakiem miał ujemną opinię o drugiej osobie. Mediana czasu od ostatniej takiej kradzieży do pierwszego ataku wyniosła ${fmt(median,1)} s symulacji, czyli około ${fmt(median*3,0)} min w grze. Spośród ${allHits} ataków aż ${pairRepeat} stanowiły kolejne starcia w tej samej parze.`)
  $('origin').innerHTML=`<div class="eyebrow">${t('Before the first attack · Five main conditions','Przed pierwszym atakiem · 5 głównych wariantów')}</div>
    <div class="originFact"><strong>${evidence} / ${firstCount}</strong><p>${firstFinding}</p></div>
    <p class="note">${findingNote}</p>`
  const alt=full[7]
  const sameTime=blocks.filter(b=>JSON.stringify(b.worlds[3].events.map(e=>e.slice(0,4)))===JSON.stringify(b.worlds[7].events.map(e=>e.slice(0,4)))).length
  const adjusted={delta:-stoicEcho.delta,interval:stoicEcho.interval.slice().reverse().map(v=>-v)}
  const change=t(
    `With the bonus off, attacks fell in <b>${stoicEcho.higher}</b> village pairs, rose in <b>${stoicEcho.lower}</b> and stayed the same in <b>${stoicEcho.equal}</b>. In ${sameTime} pairs, either the timing and participants matched for every attack or neither village saw any.`,
    `Po wyłączeniu premii liczba ataków spadła w <b>${stoicEcho.higher}</b> parach wiosek, wzrosła w <b>${stoicEcho.lower}</b> i nie zmieniła się w <b>${stoicEcho.equal}</b>. W ${sameTime} parach pokryły się też czas i uczestnicy wszystkich ataków lub w obu wioskach nie było starć.`)
  const estimate=t(
    `Switching off the bonus changed the rate by ${signed(adjusted.delta)} attacks per 1,000 person-hours. The 95% interval was ${interval(adjusted)}. The direction of the change is uncertain.`,
    `Zmiana na 1000 osobogodzin po wyłączeniu premii wyniosła ${signed(adjusted.delta)}. Przedział 95% ${interval(adjusted)}. Kierunek zmiany w tej próbie jest niepewny.`)
  const witnessNote=t(
    `Among the Stoics, witnesses saw ${stoic.seen} of ${stoic.attacks} attacks. Only one attacker had an active bonus for recently witnessing violence. Changing one option affects other choices, so some runs can diverge over time.`,
    `U Stoików świadkowie widzieli ${stoic.seen} z ${stoic.attacks} ataków. Tylko raz sprawca miał aktywną premię po niedawnej obserwacji przemocy. Włączenie lub wyłączenie jednej możliwości wpływa na wybór innych działań, więc część rozgrywek może z czasem przebiegać zupełnie inaczej.`)
  $('rare').innerHTML=`<div class="eyebrow">${t('Additional comparison · Stoics','Dodatkowe porównanie · Stoicy')}</div>
    <h3>${t('The same test in a less sensitive village','Ta sama próba w mniej wrażliwej wiosce')}</h3>
    <div class="sensitivity"><div><strong>${stoic.attacks} → ${alt.attacks}</strong><p>${t('Attacks before and after switching off the imitation bonus','Ataki przed wyłączeniem premii za naśladowanie i po jej wyłączeniu')}</p></div>
    <div><p>${change}</p><p class="note">${estimate}</p></div></div>
    <p class="note controlDiff">${witnessNote}</p>`

  $('controlLead').textContent=t(
    `Two comparisons switch off the bonus for imitating violence, one in Hell and one among the Stoics. A separate series in Hell adds a theft ban while keeping the original witness response. All three use the same ${n} groups.`,
    `Dwie próby sprawdzają skutki wyłączenia premii za naśladowanie przemocy w Piekle i u Stoików. W osobnej serii w Piekle obowiązuje zakaz kradzieży przy zachowaniu pierwotnych reakcji świadków. Każda seria obejmuje te same ${n} składy.`)
  function double(j,k,label){
    const max=Math.max(full[j][k],hell[k])
    return `<div class="duoline"><span>${label}</span>${[4,j].map(i=>`<div ${color(i)}><b>${fmt(full[i][k])}</b>${track(full[i][k],max)}</div>`).join('')}</div>`
  }
  const echoMatches=blocks.filter((b,i)=>counts[i][4]===counts[i][5]).length
  const eventMatches=blocks.filter(b=>JSON.stringify(b.worlds[4].events.map(e=>e.slice(0,4)))===JSON.stringify(b.worlds[5].events.map(e=>e.slice(0,4)))).length
  function control(j,title,description,conclusion,diff){
    const label=j===5?t('No bonus','Bez premii świadka'):t('Theft ban','Z zakazem')
    const nearZero=Math.abs(diff.delta)<.005
    const gap=nearZero?t('less than 0.005','mniej niż 0,005'):signed(diff.delta)
    const note=t(
      `The rate in Hell minus the control rate was <b>${gap}</b> per 1,000 person-hours.`,
      `Różnica częstości między Piekłem a wariantem kontrolnym na 1000 osobogodzin wyniosła <b>${gap}</b>.`)
    return `<article class="card"><h3>${title}</h3><p>${description}</p>
     <div class="duoline"><span></span><small>${names[4]}</small><small>${label}</small></div>
     ${double(j,'attacks',t('Attacks','Ataki'))}${double(j,'theft',t('Thefts','Kradzieże'))}
     <p class="controlDiff">${conclusion}</p>
     <p class="note">${note} ${nearZero?'':t('95% interval ','Przedział 95% ')+interval(diff)+'.'}</p></article>`
  }
  $('controls').innerHTML=control(5,t('Imitation bonus off','Bez premii za naśladowanie'),
    t('Witnesses still remember the event and react emotionally. The control removes the extra tendency to attack for 120 simulation seconds after witnessing violence.',
      'Świadkowie nadal pamiętają zdarzenie i reagują na nie emocjonalnie. Wyłączona jest premia, która przez 120 sekund symulacji po zdarzeniu zwiększa skłonność do ataku.'),
    t(`Attack counts matched in <b>${echoMatches} of ${n}</b> village pairs. Attack times and participants also matched in ${eventMatches} pairs, including those with no attacks. In standard Hell, witnesses saw ${hell.seen} of ${hell.attacks} attacks.`,
      `Liczba ataków była identyczna w <b>${echoMatches} z ${n}</b> par wiosek. Także czas i uczestnicy wszystkich ataków pokryli się w ${eventMatches} parach, wliczając spokojne rozgrywki. W zwykłym Piekle świadkowie byli obecni przy ${hell.seen} z ${hell.attacks} ataków.`),observed)+
    control(6,t('Theft ban from day one','Zakaz kradzieży od początku'),
      t('Villagers cannot repeal this law. They can still steal, but each completed theft costs the offender 10 health points.',
        'Mieszkańcy nie mogą uchylić tego prawa. Nadal mogą kraść, ale każda dokonana kradzież kosztuje sprawcę 10 PZ.'),
      t(`The villages with a ban recorded <b>${fmt(100*banned.raw/hell.attacks,1)}% fewer attacks</b>. Attacks fell in ${banned.higher} of ${n} pairs and stayed the same in ${banned.equal}. Thefts fell in all ${bannedTheft.higher} pairs. Other choices may also have changed.`,
        `W wioskach z zakazem odnotowano <b>o ${fmt(100*banned.raw/hell.attacks,1)}% mniej ataków</b>. W ${banned.higher} z ${n} par ich liczba spadła, a w ${banned.equal} pozostała taka sama. Kradzieży było mniej we wszystkich ${bannedTheft.higher} parach. Zmienić się mogły również inne decyzje mieszkańców.`),banned)
  const columns=t(
    ['Condition','Attacks','Villages with<br>an attack','Person-<br>hours','Attacks per 1,000<br>person-hours','Encounters','Thefts','Deaths','Mean<br>suffering'],
    ['Wariant','Ataki','Wioski<br>z atakiem','Osobo-<br>godziny','Ataki na<br>1000 os.godz.','Spotkania','Kradzieże','Zgony','Średnie<br>cierpienie'])
  $('raw').innerHTML=`<thead><tr>${columns.map(h=>'<th scope="col">'+h+'</th>').join('')}</tr></thead><tbody>${all.map(i=>{
    const r=full[i]
    return `<tr class="${i>=5?'control':''}" ${color(i)}><td>${names[i]}</td><td>${fmt(r.attacks)}</td><td>${r.positive} / ${n}</td><td>${fmt(r.hours,1)}</td><td>${fmt(r.perHour,2)}</td><td>${fmt(r.meetings)}</td><td>${fmt(r.theft)}</td><td>${fmt(r.deaths)}</td><td>${fmt(r.meanSuffering,1)}</td></tr>`
  }).join('')}</tbody>`

  const versionLink=`<a href="https://github.com/lkacz/hearthvale/tree/${data.version}" rel="noopener noreferrer">${data.version}</a>`
  $('method').innerHTML=t(
    `<p><b>Sample.</b> Astra 6.3 conducted this internal AI study without human supervision. Each run used the local discovery mode in revision ${versionLink}, with no Codex calls. Ten villagers started together at 09:00 and lived through 10 days with rebirth enabled. A village-day lasted 480 simulation seconds, in steps of 0.05 seconds. The experiment covered ${fmt(n*ids.length*days)} village-days. Each chart day runs from 09:00 to 09:00.</p>
    <p><b>Matched groups.</b> Each of the ${n} groups entered five main conditions and three controls. Checks confirmed that the same group started with matching personalities, supplies, positions, energy, health and resources across all eight conditions. Each run created a fresh world and could unfold differently.</p>
    <p><b>Conditions.</b> In abundance, resources regrow at 280% of the default rate. Basic upkeep costs 0.10 energy per second and walking 100 pixels costs 1.2 energy. Under scarcity the corresponding values are 55%, 0.68 and 4.8. Healing and rebirth also change. Sensitivity affects emotional responses and the weights used in local decisions. Both axes change several settings together. The aggression weight, cost of attacking and initial traits stayed fixed across the comparisons. Only the theft ban series imposed an extra law. Elsewhere villagers set their own rules.</p>
    <p><b>Replays.</b> Each main run with aggression was replayed up to the first attack. The audit checked the attacker’s memory in the preceding step, the time of the theft and both villagers’ identities. Replays do not count as additional villages.</p>
    <p><b>Measurement.</b> An attack counts once when the engine registers a completed “assault” on another villager. The count excludes failed attempts, theft, injury by animals and legal penalties. An encounter starts when two villagers see each other within 68 pixels. Records span previous lives. Well-being averages cover living villagers sampled once per simulation second.</p>
    <p><b>Uncertainty.</b> Each rate divides total events by total person-hours in that condition. Paired comparisons resampled entire groups with replacement ${fmt(B)} times. Intervals show the 2.5th and 97.5th percentiles. Rebirth changes the time available to act. When no attacks occurred in the sample, this method cannot estimate the risk of rare events beyond it. Comparisons are descriptive, without adjustment for multiple comparisons.</p>
    <p><b>Interpretation.</b> The demo chooses among competing actions. A strong alarm can shift priority toward survival. Dislike and remembered harm increase the tendency toward conflict. These findings describe this specific algorithm. They cannot establish how people behave or predict Codex sessions. The three controls were exploratory and were added during analysis. The interval for the difference between Stoics and Hell includes zero, so their order could change in a new series.</p>
    <p><b>Reproduction.</b> Save the three scripts in the root of the linked game revision and use Node.js 24. The final arguments in the first command specify the worker count and results folder. English CSV files use commas and decimal points. Attack records number villagers from 1 in CSV and from 0 in JSON and the scripts.</p>`,
    `<p><b>Próba.</b> Astra 6.3 przeprowadziła to wewnętrzne badanie AI bez nadzoru człowieka. Wersja ${versionLink} działała w lokalnym trybie odkrywania bez wywołań Codex. W każdej próbie 10 osób zaczynało w wiosce o 09.00 i przeżywało kolejne 10 dób z możliwością odrodzenia. Doba trwała 480 s symulacji, krok 0,05 s. To daje ${fmt(n*ids.length*days)} dób wioski. Doby na wykresie biegną od 09.00 do 09.00.</p>
    <p><b>Porównywalność.</b> Każdy z ${n} składów pojawił się w pięciu wariantach gry i trzech wariantach kontrolnych. Kontrola potwierdziła zgodność początkowych cech osobowości, zapasów, położenia, energii, zdrowia i zasobów. Po rozpoczęciu rozgrywki losy wiosek mogły się rozejść. Dla każdej próby powstawał nowy świat.</p>
    <p><b>Warunki.</b> W światach dostatku odrastanie zasobów wynosi 280% normy, podstawowy koszt życia 0,10 energii/s, a koszt przejścia 100 px to 1,2 energii. W niedoborze odpowiednio 55%, 0,68 i 4,8. Zmieniają się też m.in. gojenie i odrodzenia. Parametry wrażliwości obejmują reakcje emocjonalne oraz wagi lokalnych decyzji. Obie osie zmieniają całe zestawy ustawień. Waga agresji, koszt ataku i cechy startowe postaci pozostają takie same. Tylko w serii z zakazem kradzieży obowiązywało dodatkowe prawo narzucone z góry. W pozostałych mieszkańcy sami ustanawiali przepisy.</p>
    <p><b>Powtórki.</b> Każda główna rozgrywka z agresją została powtórzona do pierwszego ataku. Kontrola objęła stan pamięci sprawcy w kroku poprzedzającym atak, czas kradzieży i tożsamość obu osób. Powtórki nie zwiększają liczby niezależnych wiosek.</p>
    <p><b>Pomiar.</b> Atak to pojedyncze dokonane starcie z innym mieszkańcem, zarejestrowane przez silnik jako „assault”. Próby bez skutku, kradzieże, krzywdy od zwierząt i kary prawne są poza tym licznikiem. Spotkanie oznacza początek bezpośredniego kontaktu wzrokowego pary do 68 px. Liczniki zachowują pamięć poprzednich żyć. Średnie samopoczucie dotyczy żywych mieszkańców. Pomiar odbywał się co sekundę symulacji.</p>
    <p><b>Niepewność.</b> Częstość to suma zdarzeń podzielona przez sumę osobogodzin w danym wariancie. Przy obliczaniu różnic zachowano pary, losując ze zwracaniem całe składy ${fmt(B)} razy. Przedziały wyznaczają percentyle 2,5 i 97,5%. Odradzanie zmienia czas dostępny do działania. Gdy w próbie nie ma ataków, metoda nie szacuje ryzyka rzadkich zdarzeń poza próbą. Porównania są opisowe, bez korekty na liczbę zestawień.</p>
    <p><b>Interpretacja.</b> Demo wybiera spośród konkurujących działań. Silny alarm może zwiększyć priorytet przeżycia. Niechęć i pamięć krzywdy zwiększają skłonność do konfliktu. Wyniki opisują konkretną wersję algorytmu. Nie można z nich wnioskować o zachowaniach ludzi ani przewidywać przebiegu sesji Codex. Próby kontrolne miały charakter eksploracyjny i doszły w trakcie analizy. Przedział dla różnicy między Stoikami a Piekłem obejmuje zero, dlatego kolejność tych wariantów może zmienić się w kolejnej serii.</p>
    <p><b>Powtórzenie.</b> Zapisz trzy skrypty w katalogu głównym wskazanej wersji gry i uruchom w Node.js 24. Ostatnie argumenty pierwszej komendy oznaczają liczbę równocześnie liczonych wiosek i katalog wyników. Polskie pliki CSV używają średnika i przecinka dziesiętnego. Wiersze CSV z atakami numerują osoby od 1. Dane JSON i skrypty używają identyfikatorów od 0.</p>`)+
    `<code>node run-aggression.mjs 0 ${n} 10 ${ids.join(',')} 4 runs
  node audit.mjs runs . 4
  node analyze.mjs runs . ${n}</code>`

  // CSV follows the reader's locale. Keep raw JSON and reproduction scripts
  // unchanged so they can be compared byte for byte between languages.
  function csv(which){
    const delimiter=t(',',';')
    const decimal=v=>pl?String(v).replace('.',','):String(v)
    const encode=rows=>'\uFEFF'+rows.map(row=>row.join(delimiter)).join('\r\n')+'\r\n'
    if(which==='first'){
      const header=t(
        ['group','seed','condition_id','attacker_number','target_number','theft_seconds_from_start','attack_seconds_from_start','elapsed_seconds','attacker_opinion_before'],
        ['skład','ziarno','kod_wariantu','sprawca_nr','poszkodowany_nr','kradzież_s_od_startu','atak_s_od_startu','odstęp_s','opinia_sprawcy_przed_atakiem'])
      const rows=data.audit.map(r=>[r.block+1,r.seed,r.id,r.actor+1,r.target+1,r.theftAt,r.at,r.secondsAfterTheft,r.opinionBefore].map(decimal))
      return encode([header,...rows])
    }
    const prefix=t(['group','seed','condition','condition_id','initial_state_hash'],['skład','ziarno','wariant','kod_wariantu','skrót_stanu_początkowego'])
    const values=t(
      ['attacks','thefts','health_lost_to_attacks','attack_witnesses_sum','trades','gifts','declines','offers','cooperation','help','all_interactions','encounters','deaths_all_causes','person_hours','attacks_per_1000_person_hours','attacks_per_1000_encounters','attacks_percent_of_interactions','mean_suffering','mean_pleasure','mean_energy','zero_energy_readings_percent','final_friendships','final_negative_opinions'],
      ['ataki','kradzieże','utracone_PZ_w_atakach','suma_świadków_ataków','wymiany','dary','odmowy','oferty','współpraca','pomoc','wszystkie_interakcje','spotkania','zgony_wszystkie_przyczyny','osobogodziny','ataki_na_1000_osobogodzin','ataki_na_1000_spotkań','procent_interakcji_stanowiących_ataki','średnie_cierpienie','średnia_przyjemność','średnia_energia','udział_odczytów_bez_energii_proc','przyjaźnie_na_koniec','ujemne_opinie_na_koniec'])
    const events=t(
      ['day','seconds_from_start','attacker_number','target_number','health_lost','witnesses','attacker_previously_robbed_by_target','attacker_previously_attacked_by_target','refusal_by_target','witness_bonus_active_after_event','attacker_opinion_after'],
      ['doba','sekunda_od_startu','sprawca_nr','poszkodowany_nr','utracone_PZ','liczba_świadków','sprawca_wcześniej_okradziony_przez_tę_osobę','sprawca_wcześniej_zaatakowany_przez_tę_osobę','odmowa_ze_strony_tej_osoby','aktywna_premia_świadka_po_zdarzeniu','opinia_sprawcy_po_zdarzeniu'])
    const lines=[[...prefix,...(which==='events'?events:[which==='days'?t('day','doba'):t('days','doby'),...values])]]
    for(const [index,b] of blocks.entries())for(const j of all){
      const pre=[b.index+1,b.seed,names[j],ids[j],b.cohort]
      if(which==='events'){
        for(const row of tuples(eventKeys,b.worlds[j].events)){
          lines.push([...pre,row.day,row.at,row.actor+1,row.target+1,row.damage,row.witnesses,+row.previouslyRobbed,+row.previouslyAttacked,+row.refused,+row.recentWitness,row.opinionAfter])
        }
        continue
      }
      const selected=rowset[index][j]
      for(const rows of which==='days'?selected.map(row=>[row]):[selected]){
        const t=Object.fromEntries(keys.map(k=>[k,sum(rows,r=>r[k])]))
        const last=rows.at(-1)
        lines.push([...pre,which==='days'?last.day:rows.length,t.attacks,t.theft,t.lostHP,t.witnesses,t.trades,t.gifts,t.declines,t.offers,t.coop,t.pro,t.all,t.meetings,t.deaths,t.hours,
          meanRate(t.attacks,t.hours),meanRate(t.attacks,t.meetings),meanRate(t.attacks,t.all,100),
          meanRate(t.suffering,t.alive,1),meanRate(t.pleasure,t.alive,1),meanRate(t.energy,t.alive,1),
          meanRate(t.empty,t.alive,100),last.friends,last.negative])
      }
    }
    const cell=v=>v==null?'':typeof v==='number'?decimal(+v.toFixed(7)):'"'+v.replaceAll('"','""')+'"'
    return encode(lines.map(line=>line.map(cell)))
  }
  const filenames={
    first:t('aggression-first-attacks.csv','agresja-pierwsze-ataki.csv'),
    runs:t('aggression-villages.csv','agresja-wioski.csv'),
    days:t('aggression-days.csv','agresja-doby.csv'),
    events:t('aggression-attacks.csv','agresja-ataki.csv'),
    json:'report.json',runner:'run-aggression.mjs',analysis:'analyze.mjs',audit:'audit.mjs'
  }
  for(const button of document.querySelectorAll('[data-download]'))button.onclick=()=>{
    const key=button.dataset.download,name=filenames[key]
    const source=JSON.parse($('source').textContent)
    const text=key==='json'?JSON.stringify(data):source[key]??csv(key)
    saveFile(name,text,name.endsWith('csv')?'text/csv;charset=utf-8':'application/octet-stream')
  }
}

function saveFile(name,text,type){
  const link=document.createElement('a')
  link.download=name
  link.href=URL.createObjectURL(new Blob([text],{type}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),4000)
}

$('print').onclick=()=>window.print()
render(preferred())

// Package both translations, fonts, data and scripts for offline use.
if(/^https?:$/.test(location.protocol)){
  const offline=$('offline')
  offline.hidden=false
  offline.onclick=async()=>{
    offline.disabled=true
    const lang=document.documentElement.lang
    const download=async path=>{
      const response=await fetch(path)
      if(!response.ok)throw Error('Missing local file')
      return response
    }
    try{
      const js=await (await download('agresja.js')).text()
      let html=await (await download(location.href)).text()
      for(const path of ['fonts/dm.woff2','fonts/dm-ext.woff2','fonts/jersey.woff2']){
        const bytes=new Uint8Array(await (await download(path)).arrayBuffer())
        const base64=bytes.toBase64?bytes.toBase64():btoa(String.fromCharCode(...bytes))
        html=html.replace('url('+path+')','url(data:font/woff2;base64,'+base64+')')
      }
      const close='<'+'/script>'
      html=html.replace(/<html lang="(pl|en)">/,'<html lang="'+lang+'" data-offline="true">')
        .replace(/<script\b[^>]*\bdata-cf-beacon=[^>]*><\/script>/g,'')
        .replace('<script defer src="agresja.js">'+close,()=>'<script>\n'+js+'\n'+close)
      if(!html.includes('data-offline="true"')||!html.includes(js))throw Error('Missing offline assets')
      saveFile(lang==='en'?'MINDSETtlers-aggression.html':'MINDSETtlers-agresja.html',html,'text/html;charset=utf-8')
    }catch{offline.textContent=lang==='en'?'Retry download':'Spróbuj pobrać ponownie'}
    finally{offline.disabled=false}
  }
}
})()
