// Observer only. These values never enter a prompt, perception or villager's
// notebook. Build fresh rows for the current village, including unsaved edits.
import {parameter} from './parameters.js'
import {ALTAR,resources,COTTAGE_CAPACITY,SHELTER_RADIUS,spawns} from './map.js'
import {regionAt} from './frontier.js'
import {CAPACITY} from './experience.js'
import {SIGHT} from './distress.js'
import {HOUSING} from './housing.js'
import {passiveDrain} from './residence.js'
import {regrowth,strainStep} from './land.js'
import {kinds,reach,contact,range,escapeRange} from './wildlife.js'
import {STORAGE_REACH} from './storage.js'
import {altarReach,pumpRadius,workshopEffects} from './industry.js'
import {transport,walkDistance,bicycleSpeed} from './benefits.js'
import {FOOD,FORMULAS,foodEnergy,nutritionEnergy,recipeTier} from './exchange.js'
import {extraEffect} from './materials.js'
import {goods} from './pl-economy.js'

const regions = [
  ['Bloomfields','Kwietne Łąki','fiber','wheat'],
  ['Amberwood','Bursztynowy Las','amber','fiber'],
  ['Frostpine','Mroźna Knieja','crystal','ore'],
  ['Sunstone Hills','Słoneczne Wzgórza','ore','crystal'],
  ['Willowfen','Wierzbowe Bagna','pearl','fiber'],
  ['Mosswood','Mszysty Bór','amber','fiber']
]

export function worldReference(w={},lang='en'){
  const pl=lang==='pl'
  const t=(en,polish)=>pl?polish:en
  const item=k=>pl?goods[k]:k
  const cap=s=>s[0].toUpperCase()+s.slice(1)
  const list=keys=>keys.map(item).join(', ')
  const n=x=>String(Number(x.toFixed(5))).replace('.',pl?',':'.')
  const p=key=>parameter(w,key)
  const f=key=>n(p(key))
  const groups=[]
  const group=(en,polish)=>{
    const rows=[]
    groups.push({title:t(en,polish),rows})
    return (label,text)=>rows.push([label,text])
  }
  const life=group('Time, health and rebirth','Czas, zdrowie i odrodzenie')
  life(t('Starting location','Miejsce startu'),w.start==='scattered'?t(
    'Scattered nearby. Founders start on open ground outside the village, beyond the initial detection range of wildlife and at least 64 px apart. The seed determines their positions. Later arrivals and rebirths use the village.',
    'Rozsiani po okolicy. Pierwsi mieszkańcy zaczynają na wolnym terenie poza wioską, poza początkowym zasięgiem wykrywania przez zwierzęta i co najmniej 64 px od siebie. O położeniu decyduje ziarno losowania. Nowi i odradzający się mieszkańcy pojawiają się w wiosce.'):t(
    `In the village. Founders take turns using ${spawns.length} fixed starting points. Later arrivals and rebirths also use the village.`,
    `W wiosce. Pierwsi mieszkańcy zajmują kolejno ${spawns.length} stałych punktów startowych. Nowi i odradzający się mieszkańcy również pojawiają się w wiosce.`))
  life(t('Village clock','Zegar wioski'),t(
    'Starts at 09:00. One second of simulation advances the clock by 3 minutes. A full day takes 480 s. Night lasts from 20:00 to 06:00.',
    'Początek o 09:00. Sekunda symulacji przesuwa zegar o 3 minuty. Doba trwa 480 s, a noc od 20:00 do 06:00.'))
  life(t('Arrival','Przybycie'),t(
    'Health and energy each cap at 100. Founders start at full health with 52–98 energy. Later arrivals start with both at 100.',
    'Maksymalny poziom zdrowia i energii to po 100 pkt. Założyciele zaczynają z pełnym zdrowiem i energią 52–98 pkt. Późniejsi przybysze mają po 100 pkt obu zasobów.'))
  const drain=(night,rest=false,inside=false)=>n(passiveDrain({parameters:w.parameters},{inventory:{}},night,rest,inside))
  life(t('Passive loss','Bierne zużycie'),t(
    `Outdoors without equipment, energy falls by ${drain(false)} per second by day and ${drain(true)} at night (×${f('night')}). Movement and work cost extra.`,
    `Na zewnątrz bez sprzętu ubywa ${drain(false)} pkt energii/s za dnia i ${drain(true)} w nocy (×${f('night')}). Ruch i praca kosztują dodatkowo.`))
  life(t('Rest and shelter','Odpoczynek i schronienie'),t(
    `Rest lasts 6 s and uses ${f('rest')}% of normal passive energy. Shelter multiplies that cost by ${f('shelter')}% even when active. Together they cost ${drain(false,true,true)}/s by day or ${drain(true,true,true)}/s at night. Rest alone adds no energy.`,
    `Odpoczynek trwa 6 s i kosztuje ${f('rest')}% zwykłego biernego zużycia energii. W schronieniu koszt mnoży się przez ${f('shelter')}% także podczas aktywności. Razem dają ${drain(false,true,true)} pkt/s za dnia lub ${drain(true,true,true)} w nocy. Sam odpoczynek nie odnawia energii.`))
  life(t('Natural healing','Naturalne leczenie'),t(
    `Above ${f('threshold')} energy, health rises by ${f('healing')}/s or ${f('restHealing')}/s during rest. Shock pauses healing. Only the strongest night aid and strongest rest aid apply, separately.`,
    `Przy energii powyżej ${f('threshold')} pkt zdrowie rośnie o ${f('healing')} pkt/s lub ${f('restHealing')} pkt/s podczas odpoczynku. Szok wstrzymuje leczenie. Z wyposażenia liczy się osobno najlepsza ochrona nocna i najlepsza pomoc w odpoczynku.`))
  life(t('At zero energy','Przy zerowej energii'),t(
    `Collapse stops walking, gathering and construction. Health falls by ${f('exhaustion')}/s until energy returns. Food in the pack can still be eaten.`,
    `Zasłabnięcie uniemożliwia marsz, zbieranie i budowę. Do odzyskania energii ubywa ${f('exhaustion')} pkt zdrowia/s. Nadal można zjeść żywność z plecaka.`))
  life(t('Shock','Szok'),t(
    `Each visible collapse or sudden death costs a witness ${f('shock')} health and pauses recovery for ${f('shockSeconds')} s. Each person in distress counts once per episode. Death from shock causes no further wave.`,
    `Widok zasłabnięcia lub nagłej śmierci kosztuje świadka ${f('shock')} pkt zdrowia i wstrzymuje leczenie na ${f('shockSeconds')} s. Każda osoba w kryzysie liczy się raz na epizod. Śmierć z szoku nie wywołuje kolejnej fali.`))
  life(t('At zero health','Przy zerowym zdrowiu'),t(
    `Death drops the pack and clears the sled and hydration. After ${f('respawn')} s the villager returns at one of ${spawns.length} locations with ${f('rebirthHealth')} health and ${f('rebirth')} energy. Waking takes 1.8 s.`,
    `Po śmierci zawartość plecaka zostaje na ziemi, znikają sanie i nawodnienie. Po ${f('respawn')} s mieszkaniec wraca w jednym z ${spawns.length} miejsc ze zdrowiem ${f('rebirthHealth')} i energią ${f('rebirth')}. Przebudzenie trwa 1,8 s.`))

  const travel=group('Travel and visibility','Podróż i widoczność')
  travel(t('Field of view','Pole widzenia'),t(
    `Sight extends ${SIGHT} px. Buildings and solid obstacles block sight and movement. Water blocks walking but leaves the view open.`,
    `Zasięg wzroku wynosi ${SIGHT} px. Budynki i stałe przeszkody blokują widoczność i ruch. Przez wodę widać, choć nie można przejść.`))
  travel(t('Journey','Wędrówka'),t(
    `Speed is ${f('speed')} px/s. A destination outside the village or a trip back can span up to 2400 px in a straight line. Detours count toward actual distance. New buildings or a full doorway can force a new route.`,
    `Prędkość wynosi ${f('speed')} px/s. Cel wyprawy poza wioskę lub powrotu może leżeć do 2400 px w linii prostej. Koszt obejmuje objazdy. Nowy budynek lub pełna chata mogą wymusić zmianę trasy.`))
  const full=n(p('travel')*(1+CAPACITY*p('load')/100))
  travel(t('Backpack','Plecak'),t(
    `Each unit takes one of ${CAPACITY} slots. Walking 100 px costs ${f('travel')} energy plus ${f('load')}% of the base per unit, or ${full} when full, before equipment.`,
    `Każda sztuka zajmuje jedno z ${CAPACITY} miejsc. Marsz na 100 px kosztuje ${f('travel')} pkt energii plus ${f('load')}% podstawy za sztukę. Pełny plecak bez pomocy sprzętu oznacza koszt ${full} pkt.`))
  travel(t('Transport priority','Pierwszeństwo transportu'),t(
    'One vehicle fits outside the pack. In the profile, choose a vehicle or let the most energy-efficient one take the slot. Spares take pack space. Only riding the sled wears it out. A pendant or staff can lower the cost of sled travel.',
    'Jeden pojazd ma osobne miejsce poza plecakiem. W profilu wybierz pojazd lub zostaw automatyczny wybór najoszczędniejszego. Zapasowe pojazdy zajmują miejsce w plecaku. Sanie zużywają się tylko podczas jazdy. Wisior lub kostur może obniżyć jej koszt.'))
  travel(t('Hydration and company','Nawodnienie i towarzystwo'),t(
    'Water hydrates for 35 s. Drinking again keeps the later expiry. Hydration halves distance cost. A visible companion carrying a caravan within 85 px further multiplies it by 0.75.',
    'Woda nawadnia na 35 s. Kolejny napój zachowuje późniejszy termin wygaśnięcia. Nawodnienie zmniejsza koszt drogi o połowę. Widoczny towarzysz z karawaną w promieniu 85 px dodatkowo mnoży koszt przez 0,75.'))

  const sources=group('Gathering and regrowth','Zbieranie i odnawianie zasobów')
  sources(t('Harvest','Zbiór'),t(
    'Gathering takes 1.8 s within 26 px. Take 1 unit, limited by supply and free slots. Wild food outside the village yields 1 extra, except water. Only the strongest matching tool applies. Loose items are picked up singly.',
    'Zbiór trwa 1,8 s w zasięgu 26 px. Podstawa to 1 sztuka. Poza wioską dzika żywność daje dodatkową porcję, z wyjątkiem wody. Działa tylko najlepsze pasujące narzędzie. Zapas i miejsce w plecaku ograniczają zbiór. Luźne rzeczy podnosi się pojedynczo.'))
  sources(t('Growth clock','Tempo odnowy'),t(
    `Sources refill one unit at a time up to capacity. Daytime rate is ${f('growth')}% of base. At night multiply by ${f('nightGrowth')}%. Unvisited areas also replenish. Times below assume no strain or irrigation.`,
    `Źródła uzupełniają się po jednej sztuce do pełna. Tempo w dzień to ${f('growth')}% podstawy. W nocy mnoży się je przez ${f('nightGrowth')}%. Odległe obszary też się odnawiają. Poniższe czasy pomijają wyjałowienie i nawadnianie.`))
  const time=(seconds,rate)=>rate?n(seconds/rate)+' s':t('paused','wstrzymane')
  for(const [label,seconds] of [[cap(item('water')),regrowth('water')],[t('Food','Żywność'),regrowth('apple')],[t('Wood, fiber, stone and minerals','Drewno, włókno, kamień i minerały'),regrowth('wood')]]){
    const day=time(seconds,p('growth')/100),night=time(seconds,p('growth')*p('nightGrowth')/10000)
    sources(label,t(`Base ${seconds} s · day ${day} · night ${night}`,`Podstawa ${seconds} s · dzień ${day} · noc ${night}`))
  }
  const farm=n(strainStep(w,'apple')*100),mine=n(strainStep(w,'stone')*100)
  sources(t('Village strain','Wyjałowienie we wsi'),t(
    `Each unit regrown adds ${farm}% of base time for food (up to +45%) or ${mine}% for materials (up to +160%). While full, a source loses 100 percentage points of strain per 55 growth seconds. Water and frontier sources are exempt.`,
    `Każda odnowiona sztuka wydłuża czas o ${farm}% podstawy dla żywności (do +45%) lub ${mine}% dla materiałów (do +160%). Pełne źródło traci 100 punktów procentowych wyjałowienia na 55 s odnowy. Woda i źródła poza wsią są wolne od tego efektu.`))

  const stock=group('Village stocks','Zapasy w źródłach wioski')
  const village=w.nodes?.filter(r=>!r.zone && !r.dropped)??resources
  for(const kind of new Set(resources.map(r=>r.type))){
    const sites=village.filter(r=>r.type===kind)
    const total=sites.reduce((sum,r)=>sum+(r.amount??r.max),0)
    const max=sites.reduce((sum,r)=>sum+r.max,0)
    const strain=n(100*Math.max(0,...sites.map(r=>r.strain||0)))
    stock(cap(item(kind)),t(
      `${total} / ${max} units · ${sites.length} sources · longest strain delay +${strain}%`,
      `${total} / ${max} szt. · źródła ${sites.length} · największe opóźnienie przez wyjałowienie +${strain}%`))
  }
  const frontier=group('Frontier and deposits','Pogranicze i złoża')
  frontier(t('Terrain','Teren'),t(
    'The 1536 × 1024 px village borders an open world. Each new 512 × 512 px tile has 3–6 sources of 2–5 units, including a food patch and a regional specialty. Residents activate their tile and its eight neighbors.',
    'Wioskę o wymiarach 1536 × 1024 px otacza otwarty świat. Każde nowe pole 512 × 512 px ma 3–6 źródeł po 2–5 sztuk, w tym źródło żywności i miejscową specjalność. Mieszkańcy aktywują swoje pole i osiem sąsiednich.'))
  const edges=[[0,-1,'north','północ'],[1536,0,'east','wschód'],[0,1024,'south','południe'],[-1,0,'west','zachód']]
  for(const [en,polish,a,b] of regions){
    const side=edges.find(([x,y])=>regionAt(w.seed,x,y)===en)
    const direction=side?t(side[2],side[3]):t('farther out','dalsze tereny')
    frontier(t(en,polish),cap(direction)+' · '+list([a,b]))
  }

  const housing=group('Construction and shelter','Budowa i schronienie')
  const {wood,stone,width,height,seconds,shift,reach:workReach}=HOUSING
  housing(t('Site','Działka'),t(
    `One cottage exists at the start. Each new entrance needs clear ground ${width} × ${height} px to its north within a 450 px survey radius. Keep roads, buildings, supplies and people clear.`,
    `Na początku istnieje jedna chata. Nowe wejście wymaga wolnego terenu ${width} × ${height} px na północ od drzwi w zasięgu 450 px. Działkę blokują m.in. drogi, budynki, zasoby i ludzie.`))
  housing(t('Foundation','Fundament'),t(
    `The site is checked again on arrival. Starting construction costs ${wood} wood and ${stone} stone, once. Shelter begins at ${seconds} worker-seconds.`,
    `Po dotarciu budowniczy ponownie sprawdza teren i raz płaci za fundament (drewno ×${wood}, kamień ×${stone}). Schronienie działa po ${seconds} s łącznej pracy wszystkich budowniczych.`))
  housing(t('Work shift','Zmiana robocza'),t(
    `Any worker within ${workReach} px with a clear path can add up to ${shift} s per shift at ${f('work')} extra energy/s. Work accumulates. Only the fastest tool counts.`,
    `Każdy z wolną drogą w zasięgu ${workReach} px może pracować do ${shift} s na zmianę za dodatkowe ${f('work')} pkt energii/s. Praca się sumuje. Liczy się najszybsze narzędzie.`))
  housing(t('Doorway','Wejście'),t(
    `The first ${COTTAGE_CAPACITY} living arrivals within ${SHELTER_RADIUS} px are sheltered. Leaving or dying frees a spot. Camps have the same radius with no limit.`,
    `Pierwsze ${COTTAGE_CAPACITY} żywe osoby w promieniu ${SHELTER_RADIUS} px znajdują schronienie. Wyjście lub śmierć zwalnia miejsce. W obozie zasięg jest taki sam, a liczba miejsc nieograniczona.`))
  housing(t('Residence','Zamieszkanie'),t(
    `Each cottage separately registers ${COTTAGE_CAPACITY} residents. A home survives rebirth and saves ${f('homeSaving')}% of passive night energy even when away. Registration reserves no physical space.`,
    `Chata ma osobno ${COTTAGE_CAPACITY} miejsca stałego zamieszkania. Dom pozostaje po odrodzeniu i oszczędza ${f('homeSaving')}% biernego zużycia energii nocą także na wyjeździe. Zamieszkanie nie rezerwuje miejsca przy wejściu.`))

  const stores=group('Storage and altar','Magazyny i ołtarz')
  stores(t('Chests','Skrzynie'),t(
    `Three village chests hold 24 units each. A camp chest holds 12. Deposit or withdraw one unit within ${STORAGE_REACH} px in 1.3 s. Personal deposits remain private through death. Public goods are available to anyone.`,
    `Trzy skrzynie wioski mieszczą po 24 sztuki, obozowe po 12. Włożenie lub wyjęcie sztuki z odległości do ${STORAGE_REACH} px trwa 1,3 s. Prywatne rzeczy pozostają własnością po śmierci. Wspólne może zabrać każdy.`))
  stores(t('Dropped items','Upuszczone rzeczy'),t(
    `Loose items vanish after ${f('looseLifetime')} s. Matching drops less than 30 px apart form one pile with a new deadline. Stored goods and bread on workshop trays never expire.`,
    `Luźne rzeczy znikają po ${f('looseLifetime')} s. Takie same przedmioty upuszczone bliżej niż 30 px tworzą stos z nowym terminem. Rzeczy w skrzyniach i chleb na tacach nie znikają.`))
  stores(t('Offering','Ofiara'),t(
    `Drop a crystal, amber or pearl in sight of the altar (${ALTAR.x}, ${ALTAR.y}) within ${altarReach} px. This consumes one unit, instantly fills health and energy to 100 and fills all empty slots. The action lasts 2 s.`,
    `Upuszczenie kryształu, bursztynu lub perły w zasięgu ${altarReach} px od widocznego ołtarza (${ALTAR.x}, ${ALTAR.y}) zużywa jedną sztukę. Zdrowie i energia natychmiast wracają do 100, a wolne miejsca się zapełniają. Czynność trwa 2 s.`))
  stores(t('Random draw per slot','Losowanie dla każdego miejsca'),cap(list(['berries','wheat','fish','apple','bread','mushroom','porridge','chowder','cordial','tart']))+'.')

  const wildlife=group('Wildlife and danger','Zwierzęta i zagrożenia')
  for(const [id,{notice,pace,power,interval,loot}] of Object.entries(kinds)){
    const hp=n(power*p('wildlife')/100)
    wildlife(t(cap(id),id==='wolf'?'Wilk':'Pająk'),t(
      `Notices at ${notice} px · ${pace} px/s · −${hp} health every ${n(interval)} s without protection · drops ${item(loot)}.`,
      `Wykrywa z ${notice} px · ${pace} px/s · bez ochrony −${hp} pkt zdrowia co ${n(interval)} s · pozostawia ${item(loot)}.`))
  }
  wildlife(t('Pursuit','Pościg'),t(
    'Wolves target the lowest health, then energy, then distance. Spiders keep their target or choose the nearest. The target must be visible, outside shelter and within 240 px of the lair. Pursuit extends detection by 48 px.',
    'Wilk wybiera najmniej zdrowia, przy remisie mniej energii, potem mniejszą odległość. Pająk trzyma się celu lub wybiera najbliższego. Cel musi być widoczny, poza schronieniem, do 240 px od legowiska. W pościgu zasięg rośnie o 48 px.'))
  const slow=p('webSeconds')?t(
    `Walking slows to ${n(walkDistance(1,1,w))} px/s for ${f('webSeconds')} s.`,
    `Marsz zwalnia do ${n(walkDistance(1,1,w))} px/s na ${f('webSeconds')} s.`):
    t('New webs no longer slow walking.','Nowe pajęczyny nie spowalniają marszu.')
  wildlife(t('Contact and web','Kontakt i pajęczyna'),t(
    `An animal needs a clear path within ${contact} px and at least 2.6 s after a target change. Each spider hit drains ${f('web')} energy. ${slow}`,
    `Zwierzę potrzebuje wolnej drogi do ${contact} px i co najmniej 2,6 s od zmiany celu. Każde trafienie pająka odbiera ${f('web')} pkt energii. ${slow}`))
  wildlife(t('Animal retreat','Ucieczka zwierząt'),t(
    `Minimum visible group outside shelter in detection range · ${f('retreatCount')}. Retreat at 135% speed continues 2.2 s after the group disperses.`,
    `Minimalna liczba widocznych osób poza schronieniem w zasięgu zwierzęcia · ${f('retreatCount')}. Ucieczka z prędkością 135% trwa jeszcze 2,2 s po rozproszeniu grupy.`))
  wildlife(t('Escape','Ucieczka mieszkańca'),t(
    `Within ${escapeRange} px, try to move 194, 119 or 63 px farther from the animal along a clear route. Ordinary travel costs apply.`,
    `W zasięgu ${escapeRange} px mieszkaniec szuka wolnej drogi oddalającej od zwierzęcia o długości 194, 119 lub 63 px. Obowiązuje zwykły koszt marszu.`))
  wildlife(t('Guard','Ochrona'),t(
    `Costs 2 energy and 2.4 s, lasts 11 s. Self-guard leaves 46% of damage. A helper within ${range} px leaves 30% and spends 1 energy per hit. Apply the shield, round up, then scale by ${f('wildlife')}%.`,
    `Koszt 2 pkt energii i 2,4 s, czas działania 11 s. Samoobrona pozostawia 46% obrażeń. Pomocnik w zasięgu ${range} px ogranicza je do 30% i traci 1 pkt energii na trafienie. Po tarczy wynik zaokrągla się w górę i mnoży przez ${f('wildlife')}%.`))
  wildlife(t('Encounter','Starcie'),t(
    `A clear encounter within ${reach} px costs 3 energy and 1.6 s. Base score 20, best equipment only. Animals recover 1.6 health/s when idle, up to 100. At zero they leave loot and return after 125 s.`,
    `Starcie bez przeszkód do ${reach} px kosztuje 3 pkt energii i 1,6 s. Wynik podstawowy 20, liczy się najlepszy sprzęt. Bezczynne zwierzę odzyskuje 1,6 pkt zdrowia/s do 100. Przy zerze zostawia łup i wraca po 125 s.`))

  const making=group('Nutrition and crafting','Odżywianie i wytwarzanie')
  making(t('Meals','Posiłki'),t(
    `Eating or drinking takes 2.4 s. The amounts listed include ${f('nutrition')}% nutrition. Shelter adds ${f('shelterMeal')}% after milling and cooking. Health and hydration bonuses stay fixed.`,
    `Jedzenie lub picie trwa 2,4 s. Podane wartości uwzględniają odżywczość ${f('nutrition')}%. Schronienie daje +${f('shelterMeal')}% po mieleniu i gotowaniu. Premie zdrowia i nawodnienia są stałe.`))
  making(t('Milling and cooking','Mielenie i gotowanie'),t(
    `Carrying stone doubles wheat energy and keeps the stone. Cooking consumes 1 wood for +${n(nutritionEnergy(w,10))} energy on anything edible except water.`,
    `Kamień w plecaku podwaja energię z pszenicy i pozostaje w plecaku. Gotowanie zużywa 1 drewno za +${n(nutritionEnergy(w,10))} pkt energii przy każdym posiłku poza wodą.`))
  making(t('Combining items','Łączenie przedmiotów'),t(
    'Two different ingredients, in either order, make one item in 3 s. Successful experiments consume both and teach the recipe. A failed combination keeps both ingredients.',
    'Dwa różne składniki w dowolnej kolejności dają jeden przedmiot w 3 s. Udana próba zużywa oba i uczy przepisu. Po nieudanej próbie oba pozostają.'))
  making(t('Workshop','Warsztat'),t(
    `Fit one device per finished cottage within 40 px in 4 s. An installed part can be upgraded on site. Only the strongest irrigation applies to food within ${pumpRadius} px, excluding water.`,
    `Jedno urządzenie na ukończoną chatę, montaż do 40 px w 4 s. Zamontowaną część można ulepszyć na miejscu. Na żywność do ${pumpRadius} px działa najsilniejsze nawadnianie, z wyjątkiem wody.`))
  making(t('Bread trays','Tace z chlebem'),t(
    `A free tray slot allows one loaf from the richest active wheat field within ${pumpRadius} px, leaving at least one unit. Eating wheat in a cottage with a baking device also gives a loaf.`,
    `Wolne miejsce na tacy pozwala upiec chleb z najzasobniejszego aktywnego pola pszenicy do ${pumpRadius} px. Musi zostać co najmniej 1 sztuka. Zjedzenie pszenicy w chacie z wypiekiem też daje chleb.`))

  const benefits={
    water:t('Hydration for 35 s.','Nawodnienie na 35 s.'),
    tonic:t('+70 health.','+70 pkt zdrowia.'),
    balsam:t('+35 health.','+35 pkt zdrowia.'),
    feast:t(`Visible neighbors within 85 px gain ${n(nutritionEnergy(w,25))} energy each.`,`Widoczni sąsiedzi do 85 px dostają po ${n(nutritionEnergy(w,25))} pkt energii.`),
    axe:t('+1 wood. Encounter score 36.','+1 drewno. Wynik starcia 36.'),
    sword:t('Encounter score 46.','Wynik starcia 46.'),
    shield:t('Halves wildlife damage.','Zmniejsza obrażenia od zwierząt o połowę.'),
    sled:t('Walking costs 25% less without load fees for 3000 px. Also a component.','Marsz −25% bez dopłaty za ciężar przez 3000 px. Także składnik.'),
    bicycle:t(`Speed ×${n(bicycleSpeed)} · ${n(p('speed')*bicycleSpeed)} px/s. Unlimited range.`,
      `Prędkość ×${n(bicycleSpeed)} · ${n(p('speed')*bicycleSpeed)} px/s. Zasięg bez ograniczeń.`),
    cloak:t('Night drain −40%.','Nocne zużycie −40%.'),
    tent:t('Night drain −40%, rest drain −60%.','Zużycie nocą −40%, przy odpoczynku −60%.'),
    pavilion:t('Night drain −40%, rest drain −60% for carrier and visible neighbors within 85 px.','Zużycie nocą −40%, przy odpoczynku −60% dla właściciela i widocznych sąsiadów do 85 px.'),
    drill:t('+1 stone or mineral.','+1 kamień lub minerał.'),
    hoist:t('+2 stone or minerals.','+2 szt. kamienia lub minerałów.'),
    crane:t('+2 wood, stone or minerals. Construction ×2.','+2 szt. drewna, kamienia lub minerałów. Budowa ×2.'),
    chariot:t('Encounter score 58.','Wynik starcia 58.'),
    caravan:t('Encounter score 58. Visible companions within 85 px save 25% of travel energy.','Wynik starcia 58. Widoczni towarzysze do 85 px oszczędzają 25% energii w drodze.'),
    clinic:t('+1 health/s with positive energy outside shock, even below the healing threshold.','+1 pkt zdrowia/s przy dodatniej energii bez szoku, także poniżej progu leczenia.')
  }
  const raw=group('Unprocessed food','Żywność nieprzetworzona')
  const meals=group('Recipes · food and drinks','Przepisy · jedzenie i napoje')
  const tools=group('Recipes · tools and equipment','Przepisy · narzędzia i sprzęt')
  const vehicles=group('Recipes · transport','Przepisy · transport')
  const machines=group('Recipes · cottage devices','Przepisy · urządzenia w chatach')
  for(const key of new Set([...Object.keys(FOOD),...Object.keys(FORMULAS)])){
    const parts=FORMULAS[key],device=workshopEffects[key],vehicle=transport[key]
    const row=!parts?raw:device?machines:vehicle||key==='sled'?vehicles:FOOD[key]?meals:tools
    const text=[]
    if(parts)text.push(t('Level ','Poziom ')+recipeTier(key)+' · '+parts.map(item).join(' + ')+'.')
    const energy=foodEnergy(w,key)
    const extra=extraEffect(key,pl,energy)
    if(extra)text.push(extra)
    else if(energy)text.push('+'+n(energy)+t(' energy.',' pkt energii.'))
    if(vehicle)text.push(t(`Travel costs ${n(100*(1-vehicle))}% less without load fees.`,`Koszt podróży −${n(100*(1-vehicle))}% bez dopłaty za ciężar.`))
    if(['basket','wagon','caravan'].includes(key))text.push(t('+1 food except water.','+1 porcja żywności poza wodą.'))
    if(device?.growth>1)text.push(t('Food growth ×','Odnowa żywności ×')+device.growth+'.')
    if(device?.tray)text.push(t(`One loaf every ${device.interval} s · tray capacity ${device.tray}.`,`Chleb co ${device.interval} s · pojemność tacy ${device.tray}.`))
    if(benefits[key])text.push(benefits[key])
    row(cap(item(key)),text.join(' '))
  }
  return groups
}
