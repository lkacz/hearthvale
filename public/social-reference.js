// Observer-only reference. Reading these aggregates must not create a
// memory, advance a clock, sample a decision or copy any private prose.
import {ACTIONS,PLAN_ACTIONS,TOOL_ACTIONS} from './sim.js'
import {SIGHT} from './distress.js'
import {CAPACITY,LAW_MOOD_SECONDS} from './experience.js'
import {VOTING_SECONDS,PENALTY,lawChoices} from './constitution.js'
import {principleDefaults} from './law-consequences.js'
import {maxGatherCount} from './gather-rule.js'
import {DUTY_SECONDS,GRACE} from './duties.js'
import {MEANING_DAYS} from './meaning.js'
import {NIGHT_HISTORY} from './night.js'
import {BOOK_LIMIT,BOOK_TITLE,BOOK_PAGE,BOOK_LENGTH,COMMENT_LENGTH,COMMENT_LIMIT,POST_LIMIT,DAY_LIMIT} from './archive.js'
import {salience} from './learning.js'
import {parameter} from './parameters.js'
import {decisionWait} from './waiting.js'

const cues=[
  ['threat','Threat','Zagrożenie','79 + 0.32N'],
  ['injury','Injury','Obrażenia','65 + 0.46N'],
  ['loss','Theft','Kradzież','66 + 0.40N'],
  ['offer','Offer','Oferta','45 + 0.38E + 0.16A − 0.16N'],
  ['message','Message or lesson','Wiadomość lub nauka','36 + 0.52E + 0.12A − 0.20N'],
  ['vote','New ballot','Nowe głosowanie','41 + 0.26A + 0.24O'],
  ['novelty','Discovery or new region','Odkrycie lub nowy region','41 + 0.50O'],
  ['discrepancy','Unexpected energy change','Zaskakująca zmiana energii','51 + 0.22O + 0.38C'],
  ['shock','Witness shock','Szok świadka','85'],
  ['law','Legal consequences','Skutki prawa','90'],
  ['crisis','Energy reaches zero','Wyczerpanie energii','100']
]

export function socialReference(w,lang){
  const pl=lang==='pl'
  const l=(en,polish)=>pl?polish:en
  const formula=s=>pl?s.replaceAll('.',','):s
  const groups=[]
  const group=(en,polish)=>groups.push({title:l(en,polish),rows:[]})
  const row=(en,polish,body,opis=body)=>groups.at(-1).rows.push([l(en,polish),l(body,opis)])
  const people=(w.agents||[]).filter(a=>!a.departed)
  const living=people.filter(a=>a.alive)
  const waiting=living.filter(a=>decisionWait(a)).length
  const book=w.constitution||{}
  const active=book.active||[]
  const posts=w.library?.posts||[]
  const attention=parameter(w,'attention')
  const horizon=parameter(w,'demoHorizon')
  const social=parameter(w,'demoTrust')+'%'
  const setting=k=>formula(String(parameter(w,k)))
  const codex=w.decisionMode==='codex'
  const names=list=>list.join(', ')

  group('Starting knowledge & perception','Wiedza początkowa i percepcja')
  row('Arrival','Początek życia',
    'The first group starts with 100 HP and 52–98 energy. Later arrivals start with 100 energy near visible supplies, away from crowds where possible.',
    'Pierwsza grupa zaczyna ze 100 PZ i energią 52–98. Późniejsi przybysze mają 100 energii. W miarę możliwości trafiają blisko widocznych zasobów i z dala od tłumu.')
  row('Starting possessions','Początkowy ekwipunek',
    '75% chance of one random item from basic foods, water, wood and stone. Otherwise the pack is empty.',
    '75% szans na jeden losowy przedmiot spośród podstawowej żywności, wody, drewna i kamienia. W pozostałych przypadkach plecak jest pusty.')
  row('Personality','Osobowość',
    'Five independent draws from 0 to 100. Traits survive rebirth. Editing a trait changes future reactions and recalculates opinions from the same history.',
    'Pięć niezależnych losowań od 0 do 100. Cechy pozostają po odrodzeniu. Zmiana cechy wpływa na dalsze reakcje i przelicza oceny innych osób na podstawie tej samej historii.')
  row('Discovery mode','Tryb odkrywania',
    'Residents know the controls, the cottage plan, their body, belongings and public institutions. They start without crafting recipes, a map of supplies or a table of effects.',
    'Mieszkańcy znają dostępne czynności, plan domu, własny stan, dobytek i instytucje publiczne. Na początku nie znają przepisów, mapy zasobów ani tabeli skutków działań.')
  row('Sight','Zasięg wzroku',
    SIGHT+' px. Walls and solid terrain obstruct sight. Water alone does not. A remembered location gives no live stock reading.',
    SIGHT+' px. Ściany i stałe przeszkody zasłaniają widok. Sama woda go nie zasłania. Pamięć miejsca nie pokazuje aktualnego zapasu.')
  row('Visible at one time','W pojedynczej obserwacji',
    'Up to 16 resources, 12 neighbors, 6 creatures, 6 houses, 4 camps and 6 chests, nearest first. Inspection can reveal local quantities or free plots.',
    'Do 16 zasobów, 12 sąsiadów, 6 stworzeń, 6 domów, 4 obozów i 6 skrzyń, od najbliższych. Oględziny mogą ujawnić ilość zasobu lub wolne działki.')
  row('Witnesses','Świadkowie',
    'A visible action can reveal the actor, action and object. The recipe, contents of a pack and the actor’s private outcome stay hidden.',
    'Świadek może rozpoznać osobę, czynność i przedmiot. Przepis, zawartość plecaka i osobiste skutki pozostają ukryte.')

  group('Decisions & available actions','Decyzje i dostępne czynności')
  row('Control now','Sterowanie teraz',
    (codex?'Codex':w.decisionMode==='local'?'Local demo':'No mode selected')+' · living '+living.length+'/'+people.length+' · waiting with body clock held '+waiting,
    (codex?'Codex':w.decisionMode==='local'?'Lokalne demo':'Brak wybranego trybu')+' · przy życiu '+living.length+'/'+people.length+' · zatrzymany zegar ciała '+waiting)
  row('Local demo','Lokalne demo',
    'A local algorithm ranks available alternatives from personal evidence, personality, incentives and a random draw. Its explanations use templates. No model calls.',
    'Lokalny algorytm ocenia dostępne możliwości na podstawie osobistych doświadczeń, cech, zachęt i losowania. Wyjaśnienia korzystają z szablonów. Bez wywołań modelu.')
  row('Codex','Codex',
    'Each selected resident receives a private observation and chooses an action or plan in JSON. The instructions name death as the greatest fear and leave goals and relationships open.',
    'Każdy wybrany mieszkaniec dostaje prywatną obserwację i wybiera czynność lub plan w formacie JSON. Instrukcja wskazuje śmierć jako największy lęk i pozostawia wybór celów oraz relacji.')
  row('Parallel decisions','Równoległe decyzje',
    'Separate requests can finish out of order. With a token target, at most two start before the first usage report. Later concurrency uses the remaining budget and mean cost per turn.',
    'Odpowiedzi na osobne zapytania mogą nadejść w różnej kolejności. Przy limicie tokenów przed pierwszym raportem zużycia ruszają najwyżej dwa. Później liczą się pozostały budżet i średni koszt tury.')
  row('Waiting & standby','Oczekiwanie i gotowość',
    'A queued or thinking resident pauses bodily time. Offers and ballots keep running. Ordinary unselected residents still lose energy. A new Codex arrival waits safely for first activation.',
    'W kolejce i podczas namysłu zatrzymuje się zegar ciała danej osoby. Oferty i głosowania biegną dalej. Niewybrani nadal tracą energię. Nowy mieszkaniec w trybie Codex czeka bezpiecznie do pierwszej aktywacji.')
  row('Rejected decisions','Odrzucone decyzje',
    'An invalid action ends that attempt. The village continues without a substitute decision. A connection error or a run limit can pause the simulation.',
    'Błędna czynność kończy daną próbę. Wioska działa dalej bez decyzji zastępczej. Błąd połączenia lub limit sesji może wstrzymać symulację.')
  row('Action identifiers','Identyfikatory czynności',names(ACTIONS))
  row('Observation & memory','Obserwacja i pamięć',
    'Inspect a visible object, survey a plot, search memory, library or council, review voting records or keep a private note.',
    'Oględziny obiektu, szukanie działki, przeszukiwanie pamięci, biblioteki i rady, sprawdzanie głosowań lub zapisywanie prywatnych notatek.')
  row('Physical choices','Czynności w świecie',
    'Move, rest, choose or leave a home, gather, eat, drop, store, withdraw, test a pair, craft, build, work, guard, fight or flee.',
    'Ruch, odpoczynek, wybór lub opuszczenie domu, zbiór, posiłek, odkładanie, przechowywanie, pobieranie, próba połączenia, wytwarzanie, budowa, praca, warta, walka lub ucieczka.')
  row('Social choices','Czynności społeczne',
    'Speak, share, give, steal, offer, accept, decline, invent, teach, use a routine, plan, read, publish, propose a rule or duty, nominate, vote or seek repeal.',
    'Rozmowa, dzielenie się wiedzą, dar, kradzież, oferta, zgoda, odmowa, tworzenie, nauka i użycie procedury, planowanie, czytanie, publikacja, wniosek o prawo lub obowiązek, nominacja, głosowanie i uchylenie.')

  group('Memory & evidence','Pamięć i doświadczenie')
  row('Personal records','Prywatne zapisy',
    '80 events, 10 recent and 14 older notes, 48 remembered locations, 8 inspections, 8 reports about places and 6 witnessed actions. Rebirth retains learning.',
    '80 zdarzeń, 10 bieżących i 14 starszych notatek, 48 miejsc, 8 oględzin, 8 doniesień o miejscach i 6 zaobserwowanych działań. Wiedza pozostaje po odrodzeniu.')
  row('Trial outcomes','Wyniki prób',
    '12 recent attempts, 24 older examples, 48 summaries, 12 penalties and 12 rewards. Measurements include travel and simultaneous changes, so attribution can be wrong.',
    '12 ostatnich prób, 24 starsze przykłady, 48 podsumowań, 12 kar i 12 nagród. Pomiar obejmuje podróż oraz równoczesne zmiany, więc mieszkaniec może błędnie rozpoznać przyczynę.')
  row('Local memory','Pamięć lokalna',
    'Up to 28 successive trials and 96 attempts to teach a tool. Separate records identify rejected tastes, failed combinations and the recipients of particular recipes.',
    'Do 28 kolejnych prób i 96 prób nauczania procedur. Oddzielne zapisy dotyczą odrzuconych smaków, nieudanych połączeń oraz odbiorców poszczególnych przepisów.')
  row('Codex context','Kontekst Codex',
    'Initially up to 4 recent trials, 4 summaries, 5 places, 1 inspection, 4 sightings and 5 recent events per decision. The resident can search older evidence.',
    'W każdej decyzji początkowo do 4 ostatnich prób, 4 podsumowań, 5 miejsc, 1 oględzin, 4 obserwacji innych i 5 ostatnich zdarzeń. Mieszkaniec może szukać starszych danych.')
  row('Beliefs & forecasts','Przekonania i prognozy',
    'Codex retains 24 distinct insights and 12 forecasts. Up to 3 recent beliefs appear directly. The observer sees 48 brief journal entries per person.',
    'Codex zachowuje 24 różne spostrzeżenia i 12 prognoz. Do 3 ostatnich przekonań trafia bezpośrednio do kolejnej decyzji. Obserwator widzi 48 krótkich wpisów na osobę.')
  row('Memory search','Przeszukiwanie pamięci',
    'A page of matching evidence can contain up to 4 sightings, 4 trials, 3 notes, 3 beliefs, 3 goals, 3 forecasts, 2 daily reflections and 2 past readings.',
    'Strona wyników może zawierać do 4 obserwacji, 4 prób, 3 notatek, 3 przekonań, 3 celów, 3 prognoz, 2 dziennych refleksji i 2 wcześniejszych lektur.')

  group('Plans, tools & reflection','Plany, procedury i refleksja')
  row('Plan','Plan',
    '2–6 steps, optionally repeated for 2, 3 or 4 passes. Every step pays normal costs and checks conditions again. A failure ends the sequence.',
    '2–6 kroków, opcjonalnie 2, 3 lub 4 przebiegi. Każdy krok ma zwykły koszt i ponowną kontrolę warunków. Niepowodzenie przerywa sekwencję.')
  row('Habit','Nawyk',
    'A Codex habit repeats 1–6 steps for up to 64 actions or 120 s. Checks happen between steps. A new review, violation or danger can interrupt repetition.',
    'Nawyk Codex powtarza 1–6 kroków do 64 czynności lub 120 s. Kontrola następuje między krokami. Nowy przegląd, naruszenie prawa lub zagrożenie może przerwać powtarzanie.')
  row('Loss over a habit','Strata podczas nawyku',
    'Before a new pass, lost energy + twice lost HP since the start can stop the habit at 21 − 0.11 × (conscientiousness − extraversion). Eating or responding to danger may continue.',
    'Przed powtórką utrata energii i podwojona utrata PZ od początku mogą zatrzymać nawyk po osiągnięciu 21 − 0,11 × (sumienność − ekstrawersja). Posiłek lub reakcja na zagrożenie może trwać dalej.')
  row('Allowed plan steps','Dozwolone kroki planu',names(PLAN_ACTIONS))
  row('Tools','Procedury',
    '12 names per person, up to 32 characters each. A tool contains 1–6 steps. Teaching copies the steps. A tool cannot change residence.',
    '12 nazw na osobę, do 32 znaków każda. Procedura obejmuje 1–6 kroków. Nauka kopiuje kroki. Procedura nie może zmienić miejsca zamieszkania.')
  row('Allowed tool steps','Dozwolone kroki procedury',names(TOOL_ACTIONS))
  row('Voluntary stop','Własny warunek zatrzymania',
    'A resident can watch for an offer, message, ballot, novelty, surprise or a drop below a chosen energy or health value from 0 to 100.',
    'Mieszkaniec może wybrać ofertę, wiadomość, głosowanie, nowość, zaskoczenie lub spadek energii albo zdrowia poniżej wybranego progu od 0 do 100.')
  row('First-person goals','Własne cele',
    'Codex can set, revise, continue, complete or abandon a goal. Goal 160 characters, milestone 120, forecast 180. A standalone prediction lasts 30 s. History retains 12 goals.',
    'Codex może wyznaczyć, zmienić, kontynuować, zakończyć lub porzucić cel. Cel do 160 znaków, etap do 120, prognoza do 180. Samodzielna prognoza trwa 30 s. Historia mieści 12 celów.')
  row('Nightly review','Nocny przegląd',
    '20:00–06:00. Two private assessments of up to 200 characters each cover the constitution and library. Participation remains optional. Keep '+NIGHT_HISTORY+' nights.',
    '20:00–06:00. Dwie prywatne oceny do 200 znaków każda dotyczą konstytucji i biblioteki. Udział jest dobrowolny. Pamięć obejmuje '+NIGHT_HISTORY+' nocy.')
  row('Meaning in life','Sens życia',
    'Each day ends with up to 8 personal experiences across different areas. A reflection cites one, up to 240 characters. Codex can complete pending days later. Keep '+MEANING_DAYS+' days.',
    'Na koniec dnia mieszkaniec wybiera spośród maksymalnie 8 osobistych doświadczeń z różnych dziedzin. Refleksja do 240 znaków odwołuje się do jednego z nich. Codex może nadrobić zaległości. Pamięć obejmuje '+MEANING_DAYS+' dni.')

  group('Attention & interruptions','Uwaga i przerwanie działania')
  row('Attention threshold','Próg uwagi',
    attention+'/100. The strongest qualifying cue wins. A requested event scores 99. The figures below show ordinary scores among living residents, before any requested override.',
    attention+'/100. Wygrywa najsilniejszy sygnał spełniający próg. Wybrane zdarzenie otrzymuje 99. Poniżej zakresy zwykłych wyników wśród żyjących mieszkańców, przed uwzględnieniem wybranego warunku.')
  row('How to read the formulas','Jak czytać wzory',
    'Here each letter is a trait minus 50. O openness, C conscientiousness, E extraversion, A agreeableness, N neuroticism. Subtract 0.22C except at zero energy. Round to 0–100.',
    'Tutaj każda litera oznacza wartość cechy minus 50. O otwartość, C sumienność, E ekstrawersja, A ugodowość, N neurotyczność. Odejmij 0,22C z wyjątkiem sygnału wyczerpania. Zaokrąglij do zakresu 0–100.')
  for(const [kind,en,polish,base] of cues){
    const values=living.map(a=>salience(a.traits||{},kind,a.controlled)).filter(Number.isFinite)
    const range=values.length?Math.min(...values)+'–'+Math.max(...values):'—'
    const hit=values.filter(v=>v>=attention).length
    const extra=kind==='discrepancy'?' + 0.10(C − E) [Codex]':''
    row(en,polish,formula(base+extra)+l(' · current range ',' · obecny zakres ')+range+
      l(' · at threshold or above ',' · próg osiąga ')+hit+'/'+values.length)
  }
  row('Surprise','Zaskoczenie',
    'With earlier successes, an energy change at least 10 points away from the earlier mean can trigger reflection.',
    'Po wcześniejszych sukcesach zmiana energii różniąca się od dotychczasowej średniej o co najmniej 10 punktów może wywołać refleksję.')
  row('During travel or rest','W trakcie drogi lub odpoczynku',
    'Danger, shock, exhaustion and a new crisis may interrupt a trip or rest immediately. Social cues generally wait for the next step. A theft or a new law can interrupt a plan independently.',
    'Zagrożenie, szok, wyczerpanie lub nowy kryzys mogą natychmiast przerwać drogę albo odpoczynek. Sygnały społeczne zwykle czekają do kolejnego kroku. Kradzież lub nowe prawo mogą osobno przerwać plan.')

  group('Fear & critical condition','Lęk i stan krytyczny')
  row('Crisis','Kryzys',
    'Energy ≤ 10 or HP ≤ 22. Visible pursuit also counts when reserves are low or the resident is vulnerable. A crisis may interrupt a commitment without choosing a replacement.',
    'Energia ≤ 10 lub PZ ≤ 22. Widoczny pościg też wywołuje kryzys przy małej rezerwie lub podatności na zagrożenie. Kryzys może przerwać działanie bez narzucania następnego.')
  row('Safety reserve','Rezerwa bezpieczeństwa',
    'Use raw traits. 30 + round(0.105C + 0.055N − 0.015E), plus 3 during a recurring memory and 6 after a last death from exhaustion.',
    'Użyj pełnych wartości cech. 30 + zaokrąglenie(0,105C + 0,055N − 0,015E), dodatkowo 3 przy nawrocie wspomnienia i 6 po ostatniej śmierci z wyczerpania.')
  row('Low reserves','Mała rezerwa',
    'Energy at or below the personal reserve, or HP below 65 with energy ≤ 40.',
    'Energia na poziomie osobistej rezerwy lub poniżej, albo mniej niż 65 PZ przy energii ≤ 40.')
  row('Vulnerability','Podatność na zagrożenie',
    'HP below 55, or 70 if the pursuer is the same species that caused the last death. Add round(0.10 × (N − 50) − 0.05 × (E − 50)) to the threshold.',
    'Poniżej 55 PZ lub 70 PZ, jeśli ściga ten sam gatunek, który spowodował ostatnią śmierć. Do progu dodaj zaokrąglenie(0,10 × (N − 50) − 0,05 × (E − 50)).')
  row('Fear levels','Poziomy lęku',
    'A crisis means terror. Pursuit, low reserves, vulnerability or shock cause fear. Recurring memories, HP below 80 or energy below reserve + 12 cause unease. Otherwise calm.',
    'Kryzys oznacza przerażenie. Pościg, mała rezerwa, podatność lub szok wywołują strach. Nawrót wspomnień, mniej niż 80 PZ lub energia poniżej rezerwy + 12 powodują niepokój. W pozostałych sytuacjach panuje spokój.')

  group('Learning & confidence in the demo','Nauka i pewność ocen w demie')
  row('Similar situations','Podobne sytuacje',
    'Difference D = absolute energy gap / 36 + absolute HP gap / 42. Add 0.6 for different shelter and 0.5 for a day/night mismatch. Weight = (0.13 + 0.87 × exp(−D)) / (1 + newer trials / 14).',
    'Różnica D = bezwzględna różnica energii / 36 + bezwzględna różnica PZ / 42. Dodaj 0,6 za inną osłonę i 0,5 za zmianę dnia na noc lub odwrotnie. Waga = (0,13 + 0,87 × exp(−D)) / (1 + nowsze próby / 14).')
  row('Confidence','Pewność oceny',
    'Sum the weights of matching trials, then divide by that sum + 0.9. Familiar actions rely more on measured results and less on imitation.',
    'Zsumuj wagi pasujących prób i podziel przez tę sumę powiększoną o 0,9. Przy znanych czynnościach rośnie znaczenie pomiarów, a maleje wpływ naśladowania.')
  row('Delayed effects','Odroczone skutki',
    'Subsequent steps considered within 48 s · '+horizon+'. Their weighted mean is limited to ±2. Multiply by confidence and by 0.30–0.95 as conscientiousness rises.',
    'Liczba kolejnych kroków uwzględnianych w ciągu 48 s · '+horizon+'. Średnia ważona mieści się w granicach ±2. Pomnóż ją przez pewność oceny i współczynnik od 0,30 do 0,95 rosnący z sumiennością.')
  row('Imitation','Naśladowanie',
    'Each recent example starts at 0.5 + opinion / 100 and fades over 50 s. The sum is limited to −1…1.35 before scaling by personality, confidence and observer settings.',
    'Każdy niedawny przykład zaczyna z wagą 0,5 + opinia / 100, która zanika przez 50 s. Suma mieści się w zakresie −1…1,35 przed uwzględnieniem osobowości, pewności i ustawień obserwatora.')
  row('Trust in reports','Zaufanie do relacji',
    'Trust = 0.5 + opinion / 200. A report of n trials gets weight trust × n / (n + 2). Repeated copies from one author count once. Personal trials reduce outside influence.',
    'Zaufanie = 0,5 + opinia / 200. Relacja z n prób ma wagę zaufanie × n / (n + 2). Kopie od jednego autora liczą się raz. Własne próby osłabiają wpływ cudzych relacji.')
  row('Reports & free text','Relacje i swobodny tekst',
    'The demo can compare structured reports from actual speech or reading. Free text alone cannot create a measured result. Codex also interprets the words it receives.',
    'Demo porównuje ustrukturyzowane relacje z rozmów i lektur. Sam tekst nie tworzy pomiaru. Codex interpretuje także treść otrzymanych słów.')
  row('Learned routines','Wyuczone procedury',
    'The demo tests chains of 2–5 steps using known inputs, measured outcomes, pack space, risks and deadlines. Repeated gains can support invention and teaching.',
    'Demo rozważa ciągi 2–5 kroków na podstawie znanych składników, pomiarów, miejsca w plecaku, ryzyka i terminów. Powtarzalne korzyści sprzyjają tworzeniu i nauczaniu procedur.')

  group('Relationships & exchange','Relacje i wymiana')
  row('Personal opinion in the demo','Osobista opinia w demie',
    'The demo uses '+social+' of the opinion score for personal choices, capped at ±100. O openness, A agreeableness, E extraversion, N neuroticism.',
    'Przy osobistych wyborach demo używa '+social+' oceny z ograniczeniem do ±100. O oznacza otwartość, A ugodowość, E ekstrawersję, N neurotyczność.')
  row('Opinion','Opinia',
    'Separate scores persist across lives. Cap positive memories at 100, apply the breach of trust, then subtract losses and round to −100…+100. Traits here run from 0 to 100. The discovery view gives the two strongest reasons.',
    'Każda osoba ma własną ocenę, również po odrodzeniu. Dodaj dobre wrażenia do 100, uwzględnij utratę zaufania, odejmij straty i zaokrąglij do −100…+100. Cechy mają tu skalę 0–100. Mieszkaniec w trybie odkrywania widzi dwie główne przyczyny.')
  row('In person','Spotkanie bezpośrednie',
    'Once per second, count the start of mutual visual contact within 68 px. Only active residents with energy qualify. Waiting for a decision cannot split one visit into two. After n encounters add 18 × (1 − 0.82ⁿ) × '+setting('meetingGain')+'%.',
    'Co sekundę sprawdzamy początek wzajemnego kontaktu wzrokowego do 68 px. Liczą się aktywne osoby z energią. Oczekiwanie na decyzję nie dzieli wizyty na dwie. Po n spotkaniach dolicz 18 × (1 − 0,82ⁿ) × '+setting('meetingGain')+'%.')
  row('First impressions','Pierwsze wrażenia',
    'Similarity S = 100 minus the mean absolute difference across five traits, rounded at each meeting. Meeting i, starting at 1, adds 6 × (S / 100) × 0.5ⁱ × '+setting('similarityGain')+'%. Later trait edits affect future samples.',
    'Podobieństwo S to 100 minus średnia bezwzględna różnica pięciu cech, po zaokrągleniu. Spotkanie i od 1 daje 6 × (S / 100) × 0,5ⁱ × '+setting('similarityGain')+'%. Edycja cech zmieni kolejne pomiary.')
  row('Exchange weights','Wagi wymiany',
    'Multiply trade and gift values below by '+setting('exchangeGain')+'% and explicit refusal by '+setting('refusalLoss')+'%. Withdrawing an offer or letting it expire is neutral.',
    'Pomnóż poniższe wartości dotyczące handlu i darów przez '+setting('exchangeGain')+'%, a odmowy przez '+setting('refusalLoss')+'%. Wycofanie i wygaśnięcie oferty są neutralne.')
  row('Broken trust','Naruszone zaufanie',
    'The victim discounts positive impressions by '+setting('grievance')+'% after a theft or attack. A later trade, gift received, knowledge shared with the victim, joint build or protection can restore trust. The original memory still counts.',
    'Po kradzieży lub ataku ofiara zmniejsza wagę dobrych wrażeń o '+setting('grievance')+'%. Zaufanie może przywrócić późniejsza wymiana, otrzymany dar, uzyskana wiedza, wspólna budowa lub realna ochrona. Pierwotna krzywda nadal się liczy.')
  row('Repeated events','Powtarzane zdarzenia',
    'Each type multiplies its first contribution by 1 + min(1, log₂(count) / 3). The multiplier reaches 2 after eight events and stops growing.',
    'Wpływ każdego rodzaju zdarzeń to wartość pierwszego zdarzenia razy 1 + min(1, log₂(liczba) / 3). Po ośmiu zdarzeniach mnożnik osiąga 2 i dalej nie rośnie.')
  for(const [en,polish,s] of [
    ['Attacked by them','Atak na mnie','−68 − 0.25N'],
    ['Saw them attack another','Widok ataku tej osoby na kogoś','−4 − 0.12A'],
    ['Robbed by them','Kradzież na moją szkodę','−48 − 0.30N'],
    ['Gift received','Otrzymany dar','18 + 0.17A'],
    ['Gift given','Przekazany dar','3 + 0.04A'],
    ['Completed trade','Udana wymiana','10 + 0.07E'],
    ['My offer declined','Odrzucono moją ofertę','−3 − 0.08N'],
    ['Tool learned','Nauka procedury','12 + 0.13O'],
    ['Direct knowledge sharing','Wiedza przekazana bezpośrednio','6 + 0.09O'],
    ['Reply to my post','Odpowiedź na mój wpis','1 + 0.03E'],
    ['First recipe read per author','Pierwszy przeczytany przepis danego autora','5 + 0.08O'],
    ['Shared construction','Wspólna budowa','14 + 0.10A'],
    ['Protected when hurt','Ochrona przy zranieniu','22 + 0.12N'],
    ['Guarded, until protected','Warta do czasu udzielenia ochrony','9 + 0.05A'],
    ['Direct conversation','Rozmowa bezpośrednia','1 + 0.035E']
  ])row(en,polish,formula(s))
  row('Speech & reports','Mowa i doniesienia',
    'Speech of up to 160 characters reaches listeners under 240 px away. Direct messages and formal sharing require sight. A shared sighting records the place and time.',
    'Wypowiedź do 160 znaków dociera na odległość mniejszą niż 240 px. Wiadomości prywatne i przekazywanie wiedzy wymagają widoczności. Doniesienie zawiera miejsce i czas.')
  row('Barter','Handel wymienny',
    'One good or known recipe for another. Offers expire after 36 s. A new offer replaces the previous one to the same person. Acceptance checks terms, inventory, knowledge and pack space again.',
    'Jeden przedmiot lub znany przepis w zamian za inny. Oferta wygasa po 36 s. Nowa zastępuje wcześniejszą dla tej samej osoby. Przy zgodzie następuje ponowna kontrola warunków, zasobów, wiedzy i pojemności plecaka.')
  row('Contact','Kontakt',
    'Giving and accepting trades can approach within 85 px automatically. Theft requires clear sight within 85 px, energy and pack space. The owner recognizes the thief.',
    'Przekazanie daru i przyjęcie wymiany mogą automatycznie zbliżyć do 85 px. Kradzież wymaga widoczności do 85 px, energii i miejsca w plecaku. Właściciel rozpoznaje sprawcę.')

  group('Friends, circles & effort','Przyjaciele, paczki i wysiłek')
  row('Mutual friendship','Wzajemna przyjaźń',
    'Rechecked each second. Requires both scores ≥ '+setting('friendship')+', a meeting and at least one positive exchange or shared achievement. Harm blocks the tie until repaired. Mutual first choices are best friends. Ties use the other person’s score, then ID.',
    'Co sekundę sprawdzamy obie oceny ≥ '+setting('friendship')+', spotkanie i przynajmniej jedną pozytywną wymianę lub wspólne osiągnięcie. Po krzywdzie trzeba naprawić relację. Wzajemny pierwszy wybór oznacza najlepszych przyjaciół. Remisy rozstrzyga ocena drugiej osoby, potem identyfikator.')
  row('Circles','Paczki',
    'Groups of 3–5 form automatically when everyone is friends with everyone else. Start with the strongest mutual ties, ranking by the lower score then the sum. One circle per person.',
    'Paczki 3–5 osób tworzą się automatycznie, gdy wszyscy przyjaźnią się ze sobą. Najpierw łączymy najsilniejsze pary według niższej oceny, potem sumy. Każdy może należeć do jednej paczki.')
  row('Being together','Wspólne przebywanie',
    'One or more friends nearby give +'+setting('friendEnergy')+' energy/s and +'+setting('friendJoy')+' pleasure while together. No stacking or revival. In the demo a visible friend adds 0.9 to approaching, loneliness adds 0.7.',
    'Przy co najmniej jednym przyjacielu zyskujesz +'+setting('friendEnergy')+' energii/s i +'+setting('friendJoy')+' przyjemności. Premia się nie mnoży i nie podnosi po zapaści. W demie widok przyjaciela dodaje 0,9 do oceny podejścia, samotność dodaje 0,7.')
  row('Social isolation','Osamotnienie',
    'After '+setting('lonelinessDelay')+' s alone lose '+setting('solitudeCost')+' × (0.5 + E / 100) energy/s. Starts no earlier than the first sample. Any direct contact resets the timer.',
    'Po '+setting('lonelinessDelay')+' s bez towarzystwa ubywa '+setting('solitudeCost')+' × (0,5 + E / 100) energii/s. Najwcześniej od pierwszego pomiaru. Każde bezpośrednie spotkanie zeruje licznik.')
  row('Travel and building','Marsz i budowa',
    'Save '+setting('groupSaving')+'% of walking or labor cost with at least one active neighbor within 68 px moving within 45° of your direction or working on the same house. Ordinary drain continues.',
    'Oszczędzasz '+setting('groupSaving')+'% kosztu marszu lub pracy przy co najmniej jednej aktywnej osobie do 68 px, która idzie w podobnym kierunku (do 45°) lub buduje ten sam dom. Stały koszt życia pozostaje.')

  group('Conflict & witnesses','Konflikt i świadkowie')
  row('Interpersonal aggression','Agresja między mieszkańcami',
    'Both must be active and within 75 px. The initiator must see the other person. Cost '+setting('assaultCost')+' energy, up to '+setting('assaultDamage')+' HP lost, cooldown '+setting('assaultCooldown')+' s. At 0% aggression the action is disabled. Constitution rules still apply.',
    'Obie osoby muszą być aktywne i w odległości do 75 px. Sprawca musi widzieć drugą osobę. Koszt '+setting('assaultCost')+' energii, strata do '+setting('assaultDamage')+' PZ, przerwa '+setting('assaultCooldown')+' s. Przy agresji 0% czynność jest wyłączona. Obowiązują zasady konstytucji.')
  row('Demo tendency R','Skłonność w demie R',
    'Scale traits to 0–1. A = agreeableness, C = conscientiousness, N = neuroticism. D = dislike, L = liking, each 0–1 after the opinion slider. X = exposure. Limit R to 0–1. It is a preference, not a probability.',
    'Cechy w skali 0–1. A to ugodowość, C sumienność, N neurotyczność. D to niechęć, L sympatia, obie 0–1 po zmianie wagi opinii. X to ekspozycja. Ogranicz R do 0–1. To skłonność, a nie prawdopodobieństwo.')
  row('Tendency formula','Wzór skłonności',formula('R = (D × (0.12 + 0.52 × (1 − A) + 0.19 × (1 − C) + 0.12N) + X × (0.13 + 0.14 × (1 − A))) × (1 − 0.85L)'))
  row('Choice','Wybór',
    'If R and aggression are positive, the discovery demo starts at 2 + 1.6 × ln(R × '+setting('aggression')+'%) − alarm. Memory, laws and competing actions affect selection. Codex receives personal observations and makes its own decision.',
    'Gdy R i agresja są dodatnie, wyjściowa ocena w demie odkrywczym to 2 + 1,6 × ln(R × '+setting('aggression')+'%) − alarm. Liczą się też pamięć, prawa i inne możliwości. Codex dostaje osobiste obserwacje i sam podejmuje decyzję.')
  row('Witness exposure X','Ekspozycja świadka X',
    'An active witness must see both people. Each incident adds 0.35 × '+setting('witnessInfluence')+'%, falling linearly to zero in 120 s. Cap at 1. Only the last ten conflicts in the current life contribute.',
    'Aktywny świadek musi widzieć obie osoby. Każde zdarzenie dodaje 0,35 × '+setting('witnessInfluence')+'% i wygasa liniowo przez 120 s. Limit 1. Liczy się do dziesięciu ostatnich konfliktów w bieżącym życiu.')
  row('Witness response F','Reakcja świadka F',formula('F = 3 + 6A + 5N + 7L − 15 × (1 − A) × D'))
  row('What the witness feels','Uczucia świadka',
    'Use the opinion of the victim at that moment. Positive F adds distress, negative F gives up to 6 pleasure per event. Fades in 40 s. Scale by '+setting('witnessMood')+'%, capped at 30 distress and 8 pleasure. These are game hypotheses.',
    'Liczy się opinia o ofierze w chwili zdarzenia. Dodatnie F daje cierpienie, ujemne do 6 przyjemności na zdarzenie. Wygasanie przez 40 s. Po przemnożeniu przez '+setting('witnessMood')+'% limity wynoszą 30 cierpienia i 8 przyjemności. To hipotezy przyjęte w grze.')

  group('Constitution & voting','Konstytucja i głosowania')
  row('In force now','Obecnie',
    'Laws '+active.length+' · protected '+active.filter(p=>p.divine).length+' · open ballots '+(book.pending?.length||0)+' · titles '+(book.titles?.length||0),
    'Prawa '+active.length+' · chronione '+active.filter(p=>p.divine).length+' · otwarte głosowania '+(book.pending?.length||0)+' · tytuły '+(book.titles?.length||0))
  const majority=Math.floor(people.length/2)+1
  row('Majority','Większość',
    'A new motion needs '+majority+' of '+people.length+' votes. The opening roster fixes the threshold for '+VOTING_SECONDS+' s. Adoption or mathematical rejection ends the vote immediately. Others expire.',
    'Nowy wniosek wymaga '+majority+' głosów z '+people.length+'. Skład w chwili otwarcia ustala próg na '+VOTING_SECONDS+' s. Osiągnięcie większości lub utrata szansy na nią kończy głosowanie. Pozostałe wnioski wygasają.')
  row('Eligibility','Prawo głosu',
    'One vote per identity, even after rebirth. New arrivals wait for new ballots. Each resident can open one proposal at a time and automatically votes yes.',
    'Jeden głos na osobę, także po odrodzeniu. Nowi czekają na kolejne głosowania. Mieszkaniec może mieć jeden otwarty wniosek i automatycznie głosuje za nim.')
  row('Public reasons','Publiczne uzasadnienia',
    'Proposals, votes, elections, recalls and repeals require reasons of up to 160 characters. A proposal explains its author’s vote. The history holds 80 records.',
    'Wnioski, głosy, wybory, odwołania i uchylenia wymagają uzasadnienia do 160 znaków. Wniosek uzasadnia głos autora. Historia mieści 80 zapisów.')
  row('Voter information','Informacje dla głosującego',
    'Each voter receives their own relevant experiences, terms, tally and opinions about the proposer or nominee when known. A majority binds dissenters too.',
    'Głosujący otrzymuje własne istotne doświadczenia, warunki, liczbę głosów i dostępne opinie o autorze lub kandydacie. Wynik wiąże też przeciwników.')
  row('Loyalty in the demo','Lojalność w demie',
    'The proposer’s opinion score / 100 contributes with a factor of 0.22 to 0.84 as agreeableness rises. A repeal reverses the value of keeping the rule. Loyalty still concerns the person proposing repeal.',
    'Ocena autora podzielona przez 100 ma mnożnik od 0,22 do 0,84 rosnący z ugodowością. Przy uchyleniu ocena utrzymania zasady zmienia znak. Lojalność nadal dotyczy autora wniosku o uchylenie.')
  row('Observer & divine rights','Obserwator i prawa boskie',
    'The observer has no vote. They can submit a clause of up to 480 characters for a vote with a reason, or enact it immediately. Only the observer can revise or revoke divine rights.',
    'Obserwator nie głosuje. Może skierować zapis do 480 znaków z uzasadnieniem pod głosowanie albo wprowadzić go od razu. Tylko obserwator może zmienić lub cofnąć prawo boskie.')
  row('Restrictions','Zakazy',
    'A completed action can trigger a ban at all times, by day, by night, inside or outside shelter, at full HP or on taking the last natural unit. Some bans filter by item.',
    'Zakaz może obejmować zakończoną czynność zawsze, w dzień, w nocy, w schronieniu lub poza nim, przy pełnym zdrowiu albo przy zebraniu ostatniej naturalnej sztuki. Niektóre zakazy dotyczą konkretnego przedmiotu.')
  row('Actions covered by bans','Czynności objęte zakazami',names(Object.keys(lawChoices.verbs)))
  row('Written principles','Zasady pisane',
    'Villagers can propose up to 160 characters. Separate actions can count as compliance and breach. Text alone never triggers a penalty. A reasoned observer review is allowed once per available resident per principle per day.',
    'Mieszkańcy mogą zaproponować do 160 znaków. Osobne czynności mogą oznaczać przestrzeganie i naruszenie zasady. Sam tekst nie uruchamia kary. Obserwator może ocenić dostępną osobę z uzasadnieniem raz dziennie dla każdej zasady.')
  row('Daily gathering','Dzienne zbiory',
    'A target of 1–'+maxGatherCount+' fresh natural units may also require depositing those same units in a chest. The threshold counts once per life per day. A required shortfall counts at midnight even with zero gathered.',
    'Cel 1–'+maxGatherCount+' świeżo zebranych naturalnych sztuk może wymagać złożenia tych samych sztuk w skrzyni. Próg liczy się raz na życie w danym dniu. Brak wymaganego zbioru liczy się o północy, także przy zerowym zbiorze.')

  group('Duties, rewards & penalties','Obowiązki, nagrody i kary')
  row('Available duties','Dostępne obowiązki',
    'Direct speech, publishing, reading someone else’s work, sharing, giving or a construction shift. Each round lasts '+DUTY_SECONDS+' s from adoption. Conflicting bans and duplicate duties are rejected.',
    'Rozmowa bezpośrednia, publikacja, czytanie cudzego wpisu, dzielenie się wiedzą, dar lub zmiana na budowie. Runda trwa '+DUTY_SECONDS+' s od uchwalenia. Sprzeczne zakazy i powielone obowiązki są odrzucane.')
  row('Feasible opportunity','Możliwość wykonania',
    'One decision can activate one duty before the last '+GRACE+' s, with HP and energy both above 25, no visible pursuit and a feasible action. Any successful matching step can fulfill it.',
    'Jedna decyzja może aktywować jeden obowiązek przed ostatnimi '+GRACE+' s. Potrzebne są PZ i energia powyżej 25, brak widocznego pościgu i wykonalna czynność. Udany pasujący krok może ją wypełnić.')
  row('Exceptions','Wyjątki',
    'Giving needs a spare and a recipient with room within 85 px. Work needs an unfinished site in reach. No missed-duty charge while waiting for Codex. New, reborn and standby residents wait for the next round.',
    'Dar wymaga nadwyżki i odbiorcy z miejscem w plecaku do 85 px. Praca wymaga dostępnej budowy. Oczekiwanie na Codex zwalnia z kary za niewypełnienie obowiązku. Nowi, odrodzeni i nieaktywni czekają do kolejnej rundy.')
  const pain=principleDefaults.penalty.suffering,reward=principleDefaults.reward.pleasure
  row('Default consequences','Domyślne skutki',
    'Breaking a ban or missing a due duty costs '+PENALTY+' HP. Written principles give +'+pain+' suffering per breach and +'+reward+' pleasure at midnight for compliance without breach. Check each law for overrides.',
    'Naruszenie zakazu lub pominięcie wymagalnego obowiązku kosztuje '+PENALTY+' PZ. Zasady pisane dają +'+pain+' cierpienia za naruszenie i +'+reward+' przyjemności o północy za przestrzeganie bez naruszeń. Konkretne prawa mogą zmienić te wartości.')
  row('Adjustable effects','Regulowane skutki',
    'Each meter can change by 1–100. Mood effects fade over '+LAW_MOOD_SECONDS+' s. Rewards may grant one basic item if space allows. Penalties take 1–'+CAPACITY+' items from the end of the pack or the whole pack. Chests are safe.',
    'Zmiana wskaźnika wynosi 1–100. Wpływ na nastrój zanika przez '+LAW_MOOD_SECONDS+' s. Nagroda może dać jeden podstawowy przedmiot, jeśli jest miejsce. Kara zabiera 1–'+CAPACITY+' przedmiotów od końca plecaka albo całą zawartość. Skrzynie są bezpieczne.')
  row('Overlapping penalties','Nakładające się kary',
    'For one action, only the largest immediate penalty per component applies. Daily effects settle separately per law at midnight. A breach cancels the daily reward. A ban reward requires completed activity.',
    'Dla jednej czynności działa największa natychmiastowa kara w każdej kategorii. Skutki dzienne rozlicza się osobno dla każdego prawa o północy. Naruszenie anuluje nagrodę dzienną. Nagroda za respektowanie zakazu wymaga ukończonej czynności.')
  row('Pending effects','Odroczone skutki',
    'While waiting for a model, daily effects are held for that life until the wait ends. Repeal, replacement or changed terms cancel outstanding effects.',
    'Podczas oczekiwania na model skutki dzienne są odraczane do końca oczekiwania w tym samym życiu. Uchylenie, zastąpienie lub zmiana warunków anuluje oczekujące skutki.')

  group('Titles & benefits','Tytuły i przywileje')
  row('Elections','Wybory',
    'Nominate yourself or another resident for a unique title of up to 32 characters. One title per identity survives rebirth. Majority recall or departure ends it.',
    'Można nominować siebie lub inną osobę do unikalnego tytułu o długości do 32 znaków. Jeden tytuł na osobę pozostaje po odrodzeniu. Odbiera go większość w głosowaniu lub odejście z wioski.')
  row('Benefit package','Zakres przywilejów',
    'One ration, one service or both. Services reduce walking energy by 20%, add 1 HP/s during resting recovery or boost food energy by 10% except water. No extra voting power.',
    'Jedna racja, jeden przywilej lub oba. Do wyboru koszt marszu mniejszy o 20%, dodatkowy 1 PZ/s podczas leczenia w spoczynku lub 10% więcej energii z jedzenia poza wodą. Bez dodatkowych głosów.')
  row('Rations','Racje',
    'Apple, water, wheat, berries, mushroom, fish, wood or stone. First delivery upon election, then every 480 s from delivery. Re-election preserves the timer.',
    'Jabłko, woda, pszenica, jagody, grzyb, ryba, drewno lub kamień. Pierwsza dostawa po wyborze, kolejne co 480 s od dostarczenia. Ponowny wybór zachowuje termin.')
  row('Shortages','Niedobory',
    'Take from the richest eligible village source, leaving at least one unit. Wait for surplus, a living recipient and pack space. Missed rations do not accumulate.',
    'Dostawa z najzasobniejszego dostępnego źródła we wsi zostawia co najmniej jedną sztukę. Czeka na nadwyżkę, żyjącego odbiorcę i miejsce w plecaku. Zaległe racje się nie kumulują.')

  group('Library & Scribe','Biblioteka i Kronikarz')
  row('Collection now','Aktualne zbiory',
    'Books '+posts.filter(p=>p.title).length+' · all entries '+posts.length+' · completed diary days '+(w.diary?.entries?.length||0),
    'Książki '+posts.filter(p=>p.title).length+' · wszystkie wpisy '+posts.length+' · zakończone dni kroniki '+(w.diary?.entries?.length||0))
  row('Resident publications','Publikacje mieszkańców',
    'Write from anywhere in 3 s. Book titles allow 32 characters, bodies and posts 480. Books should give practical advice. Codex cannot copy its current private intention verbatim into a book.',
    'Pisanie z dowolnego miejsca zajmuje 3 s. Tytuł do 32 znaków, treść książki i wpis do 480. Książki mają dawać praktyczne rady. Codex nie może skopiować aktualnego prywatnego zamiaru do książki.')
  row('Observer publications','Publikacje obserwatora',
    'Titles up to '+BOOK_TITLE+' characters, books up to '+BOOK_LENGTH+', comments up to '+COMMENT_LENGTH+'. Observer books are outside the resident book limit.',
    'Tytuł do '+BOOK_TITLE+' znaków, książka do '+BOOK_LENGTH+', komentarz do '+COMMENT_LENGTH+'. Książki obserwatora nie wchodzą do limitu mieszkańców.')
  row('Retention','Przechowywanie',
    POST_LIMIT+' ordinary posts, '+BOOK_LIMIT+' resident books and '+COMMENT_LIMIT+' comments per book. Retiring a book removes its discussion.',
    POST_LIMIT+' zwykłych wpisów, '+BOOK_LIMIT+' książek mieszkańców i '+COMMENT_LIMIT+' komentarzy na książkę. Wraz z książką znika dyskusja.')
  row('Reading','Czytanie',
    'Reading a page of up to '+BOOK_PAGE+' characters takes 2 s. A preview of 80 characters teaches no recipe. Reading teaches a known attachment. The reader keeps the current and 8 earlier pages.',
    'Czytanie strony do '+BOOK_PAGE+' znaków trwa 2 s. Podgląd 80 znaków nie uczy przepisu. Lektura uczy przepisu załączonego przez autora. Czytelnik zachowuje bieżącą stronę i 8 wcześniejszych.')
  row('Daily diary','Kronika dnia',
    'The Scribe composes a private summary at the day boundary from recorded events, exchanges, laws and mood samples every 15 s. It keeps '+DAY_LIMIT+' days. Only observers can read it.',
    'Kronikarz na koniec dnia tworzy prywatne podsumowanie zdarzeń, wymian, praw i pomiarów nastroju co 15 s. Przechowuje '+DAY_LIMIT+' dni. Dostęp ma tylko obserwator.')
  return groups
}
