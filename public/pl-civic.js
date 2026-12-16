import {t} from './i18n.js'
import {goods,accusative} from './pl-economy.js'
import {genitive} from './materials.js'
import {activityNames} from './local-council.js'

// Public law, vote and archive wording. Match complete game labels and
// known report formats only. Free-form writing is rendered verbatim.
const form=(n,one,few,many)=>Number(n)===1?one:n%10>=2 && n%10<=4 && !(n%100>=12 && n%100<=14)?few:many
const items=n=>form(n,'przedmiot','przedmioty','przedmiotów')
const quantity=(n,...forms)=>n+' '+form(n,...forms)

const checks={
  'gather':'zbieranie','consume':'spożywanie','steal':'kradzież','give away':'darowizna',
  'drop':'odkładanie na ziemię','craft':'wytwarzanie','offer trades':'proponowanie wymiany',
  'accept trades':'przyjmowanie ofert','speak':'rozmowa','teach tools':'nauka obsługi narzędzi',
  'share knowledge':'dzielenie się wiedzą','invent tools':'tworzenie narzędzi',
  'discover recipes':'odkrywanie przepisów','fight wildlife':'walka ze zwierzętami','attack villagers':'atakowanie mieszkańców',
  'stand guard':'pełnienie warty','start a house':'rozpoczęcie budowy domu',
  'work on a house':'praca przy budowie domu','write in the library':'pisanie w bibliotece',
  'read in the library':'czytanie w bibliotece','store':'deponowanie w schowku',
  'withdraw':'wyjmowanie ze schowka','observer review':'ocena obserwatora','missed gathering target':'niezrealizowany cel zbiorów'
}
const duties={
  'Send a direct message':'Wyślij prywatną wiadomość',
  'Write a library post, reply or book':'Napisz wpis, odpowiedź lub książkę w bibliotece',
  'Read another author’s post or book':'Przeczytaj cudzy wpis lub książkę',
  'Share a recipe or a sighting':'Podziel się przepisem lub obserwacją',
  'Give a villager one item':'Podaruj mieszkańcowi jeden przedmiot',
  'Start a shift on an unfinished house':'Podejmij pracę przy budowie domu'
}
const condition={
  'Always':'Zawsze','During the day':'W dzień','At night':'W nocy','In shelter':'W schronieniu',
  'Outside shelter':'Poza schronieniem','At full health':'Przy pełnym zdrowiu','Last unit at a source':'Ostatnia sztuka w miejscu zbioru'
}
const delivery={
  'Waiting for rebirth':'W oczekiwaniu na odrodzenie',
  'Waiting for pack space':'Brak miejsca w plecaku',
  'Waiting for village surplus':'Brak nadwyżek we wsi',
  'Ready for delivery':'Gotowe do dostawy'
}
const terms={
  'Each breach':'Za każde naruszenie',
  'Each missed duty':'Za każdy niedopełniony obowiązek',
  'Once at midnight after any breach':'Raz o północy, jeśli doszło do naruszenia',
  'Each time followed':'Za każde spełnienie zasady',
  'At midnight if followed and never broken that day':'O północy, jeśli zasada została spełniona i nie było naruszeń',
  'Each fulfilled duty':'Za każde dopełnienie obowiązku',
  'At midnight if fulfilled and none missed':'O północy, jeśli dopełniono obowiązku i nie przekroczono żadnego terminu',
  'At midnight after an action and no breach':'O północy po wykonaniu czynności, jeśli nie było naruszeń',
  'No penalty':'Brak kary','No reward':'Brak nagrody',
  'Each violation':'Za każde naruszenie','Once at midnight':'Raz o północy','Each duty fulfilled':'Za każde dopełnienie obowiązku',
  'Each time obeyed':'Za każde spełnienie zasady',
  'At midnight':'O północy','Per violation':'Za naruszenie','When obeyed':'Za przestrzeganie','Per duty':'Za dopełnienie obowiązku',
  'Lose all carried items':'Utrata całej zawartości plecaka',
  'Pack full':'Pełny plecak','Pack empty':'Pusty plecak','No change':'Bez zmian',
  'Due at midnight':'Rozliczenie o północy','No daily reward after a breach':'Naruszenie wyklucza nagrodę dzienną',
  'Reward due at midnight if there is no breach':'Nagroda o północy, jeśli nie będzie naruszeń',
  'This penalty will end the villager’s current life.':'Ta kara zakończy obecne życie mieszkańca.'
}
const benefits={
  '20% less travel energy':'O 20% mniej energii zużywanej w podróży',
  '+1 health/s while healing at rest':'+1 pkt zdrowia na sekundę podczas regeneracji w spoczynku',
  '+10% food energy':'+10% energii z jedzenia',
  'travel benefit':'ulga w podróży','rest benefit':'premia do odpoczynku','meals benefit':'premia do posiłków'
}
const cap=text=>text[0].toUpperCase()+text.slice(1)
export const messages={
  ...duties,...condition,...delivery,...benefits,...terms,
  ...Object.fromEntries(Object.entries(checks).map(([name,label])=>[cap(name),cap(label)])),
  'Village archives':'Archiwum wioski','Archive':'Archiwum','Village library':'Biblioteka wioski',
  'Write a book':'Napisz książkę','Book title':'Tytuł książki','Book content':'Treść książki',
  'Write the pages villagers can discover…':'Napisz coś, co mieszkańcy będą mogli przeczytać…',
  'Published as Observer. Villagers can read and reply. Excerpts and pages may be sent to Codex during a model run.':'Autorem będzie Obserwator. Mieszkańcy mogą czytać i odpowiadać. Podczas symulacji z modelem fragmenty i strony mogą trafić do Codexu.',
  'Publish book':'Opublikuj książkę','Search books, posts or recipes':'Szukaj książek, wpisów i przepisów',
  'Search library':'Szukaj w bibliotece','Filter by author':'Filtruj według autora','All writers':'Wszyscy autorzy',
  'Books only':'Tylko książki','Back to results':'Wróć do wyników','Posts':'Wpisy','Show more':'Pokaż więcej',
  'Comments':'Komentarze','Add comment':'Dodaj komentarz','Reply':'Odpowiedz','Post comment':'Opublikuj komentarz',
  'Share an observation or ask a question…':'Podziel się obserwacją lub zadaj pytanie…',
  'No comments yet. Start the discussion.':'Brak komentarzy. Rozpocznij dyskusję.',
  'Posted as Observer. Villagers can read and reply. Comments may be sent to Codex during a model run.':'Piszesz jako Obserwator. Mieszkańcy mogą czytać komentarze i na nie odpowiadać. Podczas symulacji z modelem komentarze mogą trafić do Codexu.',
  'This book or comment is no longer available.':'Ta książka lub komentarz nie są już dostępne.',
  'Write a comment first.':'Najpierw wpisz komentarz.',
  'The comment could not be saved. Your draft is still here.':'Nie udało się zapisać komentarza. Treść pozostała w polu edycji.',
  'The first post is no longer in the library.':'Pierwszego wpisu nie ma już w bibliotece.',
  'No entries match these filters.':'Brak wyników dla tych filtrów.',
  'The shelves are empty. Write the first book or wait for a villager to contribute.':'Półki są puste. Napisz pierwszą książkę lub poczekaj na publikację mieszkańca.',
  'The browser could not save this book. Keep a copy and free some storage before publishing.':'Przeglądarka nie zapisała książki. Zachowaj kopię i przed publikacją zwolnij miejsce.',
  'Give your book a title.':'Nadaj książce tytuł.','Write something in your book.':'Wpisz treść książki.',
  'Library post unavailable.':'Wpis w bibliotece jest niedostępny.',
  'Give a new book a title and leave the reply target empty.':'Podaj tytuł nowej książki i zostaw puste pole adresata odpowiedzi.',
  'A book needs advice for others. Explain what they can do, when and why. Keep personal plans in reflection.':'Książka powinna zawierać porady. Wyjaśnij innym, co mogą zrobić, kiedy i dlaczego. Własne plany zachowaj w przemyśleniach.',
  'A post needs text.':'Wpis wymaga treści.','I can only attach a recipe I know.':'Mogę załączyć tylko znany mi przepis.',
  'I can only attach a meal recipe I know.':'Mogę załączyć tylko znany mi przepis na posiłek.',
  'Reading the library':'Czyta w bibliotece','Writing in the library':'Pisze w bibliotece',
  'Writing a reply':'Pisze odpowiedź','Writing a book':'Pisze książkę',
  'View thread':'Pokaż wątek','Read':'Czytaj','Observer':'Obserwator','Library':'Biblioteka',
  'Scribe’s diary':'Dziennik kronikarza','Daily observations':'Codzienne obserwacje',
  'Previous day':'Poprzedni dzień','Diary day':'Dzień w dzienniku','Next day':'Następny dzień',
  'In progress':'W toku','Houses built':'Nowe domy','Harvests':'Zbiory','Trades':'Wymiany','Deaths':'Zgony',
  'Daily events':'Wydarzenia dnia','Society':'Społeczność','Psychology':'Psychologia',
  'The first mood sample is pending.':'Czekamy na pierwszy pomiar nastroju.',
  'No gifts or trades recorded.':'Nie odnotowano darów ani wymian.',
  'No deaths recorded.':'Nie odnotowano zgonów.',

  'Constitution':'Konstytucja','Constitution records':'Archiwum konstytucji',
  'Laws':'Prawa','Titles':'Tytuły','Votes':'Głosy','History':'Historia','Outcomes':'Skutki',
  'No laws in force':'Brak obowiązujących praw',
  'You and the villagers can propose principles, bans and duties.':'Ty i mieszkańcy możecie proponować zasady, zakazy i obowiązki.',
  'No titles held':'Nie przyznano tytułów',
  'Villagers can nominate themselves or a neighbor for a title and propose its benefits. A majority must agree.':'Mieszkańcy mogą zgłaszać siebie lub sąsiadów do tytułu i proponować związane z nim przywileje. Potrzebują zgody większości.',
  'No open votes':'Brak trwających głosowań','Proposals appear here while villagers are deciding.':'Tu pojawiają się wnioski, nad którymi głosują mieszkańcy.',
  'No decisions yet':'Nie podjęto jeszcze żadnej decyzji','Closed votes and changes to divine rights will appear here.':'Tu znajdziesz wyniki głosowań i zmiany w prawach boskich.',
  'No outcomes yet':'Brak skutków','Violations, penalties and rewards will appear here.':'Tu znajdziesz naruszenia, kary i nagrody.',
  'Write a law for the village':'Ustanów prawo dla wioski','New entry':'Nowy zapis',
  'How villagers govern themselves':'Jak mieszkańcy stanowią prawo',
  'Any villager can propose a written principle, ban, duty, repeal, election or recall. Their reason explains their automatic yes vote. Every voter gives a brief explanation. Each villager can open one proposal at a time.':'Każdy mieszkaniec może zaproponować zasadę, zakaz, obowiązek, uchylenie prawa, wybór lub odwołanie osoby z tytułem. Autor automatycznie głosuje za, a uzasadnienie wniosku wyjaśnia jego głos. Pozostali także krótko uzasadniają swój wybór. Każdy może mieć jeden otwarty wniosek.',
  'Your proposals start with no votes. A divine right takes effect without voting. Only you can edit or revoke it.':'Twoje wnioski zaczynają z zerową liczbą głosów. Prawo boskie wchodzi w życie bez głosowania. Tylko Ty możesz je zmienić lub uchylić.',
  'The roster at the start of the vote includes villagers between lives. Each identity gets one vote. A proposal fails as soon as a majority becomes impossible.':'W chwili otwarcia głosowania liczą się też osoby czekające na odrodzenie. Każdy ma jeden głos. Wniosek upada, gdy traci szansę na większość.',
  'Choose Punishments and rewards on any active law. Overlapping breaches apply the strongest immediate penalty per effect. Each law settles its daily effects separately.':'Przy każdym obowiązującym prawie możesz wybrać „Kary i nagrody”. Przy zbiegu naruszeń dla każdego skutku stosuje się najwyższą karę natychmiastową. Skutki dzienne rozlicza się osobno dla każdego prawa.',
  'For a written principle, choose which actions count as following or breaking it. You can also use Review conduct once per villager per principle each day. Give a reason for your decision. A daily reward requires evidence that the villager followed the principle.':'Dla każdej zapisanej zasady wybierz, jakie działanie oznacza jej przestrzeganie, a jakie naruszenie. Możesz też wybrać „Oceń zachowanie” raz dziennie dla każdej osoby i zasady. Uzasadnij decyzję. Nagroda dzienna wymaga potwierdzenia, że mieszkaniec zastosował się do zasady.',
  'At midnight a breach cancels that law’s daily reward. A ban requires at least one completed action for a reward. A duty requires at least one fulfillment and no missed deadlines.':'Naruszenie wyklucza nagrodę dzienną z danego prawa. Aby otrzymać ją o północy, przy zakazie trzeba wykonać co najmniej jedną czynność, a przy obowiązku dopełnić go przynajmniej raz i dotrzymać wszystkich terminów.',
  'How duties work':'Jak działają obowiązki',
  'A gift needs two units of the item and a recipient with pack space within 85 pixels. Work needs an accessible site within 68 pixels. Anyone who joins, returns from death, waits in standby or has no opportunity is exempt for the round.':'Dar wymaga dwóch sztuk przedmiotu i odbiorcy z miejscem w plecaku w promieniu 85 pikseli. Do pracy potrzebny jest dostępny plac budowy w promieniu 68 pikseli. Zwolnienie na tę rundę przysługuje nowym i odrodzonym mieszkańcom oraz osobom w trybie oczekiwania lub bez okazji do działania.',
  'Successful actions count, including steps in a tool. Each duty can earn one immediate reward per round. Missing a deadline triggers the selected penalty. A majority repeal ends a voted duty immediately. Only the observer can revoke a divine duty. Villagers cannot require an action covered by a conflicting ban.':'Liczą się udane działania, także kroki wykonane za pomocą narzędzi. Za każdy obowiązek można zdobyć jedną natychmiastową nagrodę na rundę. Niedotrzymanie terminu skutkuje wybraną karą. Uchylenie obowiązku przez większość działa od razu. Obowiązek boski może uchylić tylko obserwator. Mieszkańcy nie mogą nakazać zakazanej czynności.',
  'How titles and benefits work':'Jak działają tytuły i przywileje',
  'The village starts without titles. Any villager can nominate themselves or a neighbor, choose a unique title and propose a daily ration, a service or both. Each villager can hold one title. It survives rebirth until a majority votes to recall the holder.':'Na początku nikt nie ma tytułu. Każdy może zgłosić siebie lub sąsiada, wybrać unikalny tytuł i zaproponować dzienny przydział, premię lub oba przywileje. Każdy może mieć jeden tytuł. Zachowuje go po odrodzeniu, aż większość zdecyduje o odwołaniu.',
  'Daily ration':'Dzienny przydział','Service':'Premia',
  '· One item comes from village surplus, leaving at least one unit at each patch. Delivery starts on election and repeats 480 simulated seconds after each successful transfer. Re-election keeps the same timer.':'· Jeden przedmiot pochodzi z nadwyżek wioski. W każdym miejscu zbioru zostaje co najmniej jedna sztuka. Pierwsza dostawa przypada w chwili wyboru, następne co 480 sekund symulacji od udanej dostawy. Ponowny wybór nie zeruje odliczania.',
  'A delivery waits for surplus and space in the holder’s pack. If the holder is between lives, it waits for their return. Missed rations do not accumulate.':'Dostawa wymaga nadwyżki i miejsca w plecaku. Jeśli odbiorca czeka na odrodzenie, dostawa również czeka. Zaległe przydziały nie kumulują się.',
  '· A title can reduce travel energy by 20%, restore 1 extra HP per second while healing at rest, or increase food energy by 10%. Titles grant no other powers.':'· Tytuł może obniżyć zużycie energii w podróży o 20%, przywracać dodatkowy punkt zdrowia na sekundę podczas regeneracji w spoczynku albo dodać 10% energii z jedzenia. Tytuły nie dają innych uprawnień.',
  'Simulation paused while viewing':'Na czas przeglądania symulacja jest wstrzymana',
  'No explanation was recorded for this earlier vote.':'Nie zapisano uzasadnienia tego wcześniejszego głosu.',
  'No reason was recorded for this earlier proposal.':'Nie zapisano uzasadnienia tego wcześniejszego wniosku.',
  'Hover, focus or tap a portrait for the reason. Select a name to open a profile.':'Najedź na portret, wybierz go klawiaturą albo dotknij, by poznać uzasadnienie. Wybierz imię, by otworzyć profil.',
  'Benefits':'Przywileje','Benefits removed':'Odebrane przywileje','Benefits awarded':'Przyznane przywileje',
  'Benefits at stake':'Przywileje zagrożone utratą','Benefits retained':'Zachowane przywileje','Proposed benefits':'Proponowane przywileje',
  'Recall vote':'Głosowanie nad odwołaniem','Recall':'Odwołanie','Election':'Wybory',
  'Due':'Do wykonania','Completed':'Wykonano','Awaiting opportunity':'Czekają na okazję','Exempt':'Zwolnieni',
  'Based on today’s actions so far. Only the same living villager can receive the effect.':'Na podstawie dzisiejszych działań. Skutek dotyczy tylko tej samej osoby w bieżącym życiu.',
  'Penalty':'Kara','Reward':'Nagroda','Punishment':'Kara',
  'Review conduct':'Oceń zachowanie','Punishments and rewards':'Kary i nagrody',
  'Principle':'Zasada','Duty':'Obowiązek','Ban':'Zakaz',
  'In office':'Pełni funkcję','In force':'Obowiązuje','Terms changed':'Zmieniono skutki',
  'Passed':'Przyjęto','Voting':'Głosowanie','Rejected':'Odrzucono','Expired':'Wygasło',
  'Enacted':'Ustanowiono','Revised':'Zmieniono','Revoked':'Uchylono','Replaces':'Zastępuje','Repeal':'Uchylenie',
  'Consequences for':'Skutki prawa','Changed by you · Observer':'Twoja zmiana · Obserwator',
  'Observer · Only you can change this right':'Obserwator · Tylko Ty możesz zmienić to prawo',
  'Proposed by you · Observer':'Twój wniosek · Obserwator','Proposed by':'Wniosek składa',
  'Edit':'Edytuj','Revoke':'Uchyl','Voting record':'Przebieg głosowania','Daily penalty':'Kara dzienna',
  'Missed duty':'Niedopełnienie obowiązku','Violation':'Naruszenie',
  'Followed principle':'Przestrzeganie zasady','Broke principle':'Złamanie zasady',
  'Fulfilled duty':'Dopełnienie obowiązku','Observed ban':'Przestrzeganie zakazu','Broke ban':'Złamanie zakazu',
  'Vote opened. Resume the village to let residents decide.':'Głosowanie otwarte. Wznów symulację, by mieszkańcy mogli zdecydować.',
  'Divine right enacted.':'Ustanowiono boskie prawo.','Divine right updated.':'Zmieniono boskie prawo.',
  'Divine right revoked.':'Uchylono boskie prawo.','Punishments and rewards updated.':'Zmieniono kary i nagrody.',

  'New constitution entry':'Nowy zapis w konstytucji','Edit divine right':'Edytuj boskie prawo',
  'How this entry becomes law':'Sposób ustanowienia prawa','Village vote':'Głosowanie wioski','Divine right':'Boskie prawo',
  'Entry':'Zapis','Write the entry as villagers will see it.':'Wpisz treść, którą zobaczą mieszkańcy.',
  'Reason':'Uzasadnienie','Why does this matter to the village?':'Dlaczego to ważne dla wioski?',
  'Enforcement':'Rodzaj prawa','Written principle':'Zapisana zasada','Ban an action':'Zakaż działania',
  'Require an action':'Nakaż działanie','Action':'Działanie','Item':'Przedmiot','Condition':'Warunek',
  'Any item':'Dowolny przedmiot','Observer review':'Ocena obserwatora',
  'Selected actions count automatically when completed. You can also review other conduct once per villager per day and give a reason.':'Wybrane działania liczą się automatycznie po wykonaniu. Raz dziennie możesz też ocenić inne zachowanie każdego mieszkańca i uzasadnić decyzję.',
  'Counts as obeying':'Przestrzeganie zasady','Counts as breaking':'Naruszenie zasady',
  'Gathering rule':'Zasady zbierania','Resource':'Zasób','Any resource':'Dowolny zasób',
  'How often':'Jak często','Daily target':'Cel dzienny','Every collection':'Każdy zbiór',
  'Min. units':'Min. liczba','Deposit the gathered units in a chest':'Zebrane zasoby trzeba złożyć w schowku',
  'Count a missed target as a breach at midnight':'Uznaj niezrealizowanie celu do północy za naruszenie',
  'Every successful collection counts, including picking up loose items.':'Liczy się każdy udany zbiór, także podniesienie przedmiotu z ziemi.',
  'One breach per villager when the daily total reaches this amount. Loose items do not count.':'Każdy mieszkaniec narusza zasadę raz dziennie po osiągnięciu tej liczby. Przedmioty podniesione z ziemi się nie liczą.',
  'Each villager can meet the target once a day. Only fresh harvests count. Progress resets at midnight.':'Każdy mieszkaniec może osiągnąć cel raz dziennie. Liczą się tylko zbiory z naturalnych źródeł. Licznik zeruje się o północy.',
  'Enter a whole number from 1 to 999.':'Wpisz liczbę całkowitą od 1 do 999.',
  'Missed gathering target':'Niezrealizowany cel zbiorów',
  'Applies to all villagers.':'Dotyczy wszystkich mieszkańców.',
  'Saving replaces this right immediately and clears its pending consequences. Previous versions stay in History.':'Zapisanie od razu zastąpi to prawo i anuluje oczekujące skutki. Poprzednie wersje znajdziesz w historii.',
  'Takes effect immediately without a vote. Only you can change or revoke it. Previous versions stay in History.':'Wchodzi w życie od razu, bez głosowania. Tylko Ty możesz je zmienić lub uchylić. Poprzednie wersje znajdziesz w historii.',
  'Save changes':'Zapisz zmiany','Open vote':'Rozpocznij głosowanie','Enact divine right':'Ustanów boskie prawo',
  'Revoke divine right?':'Uchylić boskie prawo?','Revoke right':'Uchyl prawo',
  'This entry will stop applying immediately. Its record will remain in History.':'Zapis od razu przestanie obowiązywać, ale pozostanie w historii.',
  'Clear':'Wyczyść','Clear punishment':'Wyczyść karę','Clear reward':'Wyczyść nagrodę','Apply':'Kiedy stosować',
  'Punishment timing':'Termin kary','Reward timing':'Termin nagrody',
  'Give if there’s space':'Przyznaj, jeśli jest miejsce','Take from pack':'Zabierz z plecaka',
  'All carried items':'Cała zawartość plecaka','No items':'Bez przedmiotów','Check amounts':'Sprawdź wartości',
  'At midnight, reward each villager who followed this principle at least once and never broke it that day.':'O północy nagrodź każdego, kto tego dnia zastosował się do zasady co najmniej raz i ani razu jej nie naruszył.',
  'Reward each recorded instance of following this principle.':'Nagradzaj każdy odnotowany przypadek przestrzegania tej zasady.',
  'At midnight, apply once to each villager who broke this principle that day.':'O północy ukarz jednorazowo każdego, kto tego dnia naruszył tę zasadę.',
  'Apply each time a violation of this principle is recorded.':'Wymierzaj karę za każde odnotowane naruszenie tej zasady.',
  'At midnight, reward villagers with no violations of this law who fulfilled at least one duty that day.':'O północy nagrodź mieszkańców, którzy tego dnia nie naruszyli tego prawa i przynajmniej raz dopełnili obowiązku.',
  'At midnight, reward villagers with no violations of this law who completed at least one action that day.':'O północy nagrodź mieszkańców, którzy tego dnia nie naruszyli tego prawa i wykonali co najmniej jedną czynność.',
  'Reward each completed duty once per round.':'Nagradzaj każdy dopełniony obowiązek raz na rundę.',
  'At midnight, apply once to each villager who violated this law that day.':'O północy ukarz jednorazowo każdego, kto tego dnia naruszył to prawo.',
  'Apply at each missed deadline when the villager had a chance to act.':'Karz za każde niedotrzymanie terminu, jeśli mieszkaniec miał okazję do działania.',
  'Apply as soon as a villager completes the forbidden action.':'Wymierz karę od razu po wykonaniu zakazanego działania.',
  'Recent public activity today':'Ostatnie publiczne działania z dzisiaj','No recent public activity in today’s log.':'Brak publicznych działań w dzisiejszym dzienniku.',
  'Between lives':'Czeka na odrodzenie','Waiting for a decision':'Czeka na decyzję','Already reviewed':'Już oceniono',
  'You can review each villager once a day for this principle. Choose a specific act and explain your decision. Avoid counting an act that was already judged automatically.':'W ramach tej zasady możesz ocenić każdego mieszkańca raz dziennie. Wskaż konkretny czyn i uzasadnij decyzję. Pomiń czyny, które system ocenił już automatycznie.',
  'Villager':'Mieszkaniec','Choose villager':'Wybierz mieszkańca','Choose verdict':'Wybierz ocenę',
  'Followed':'Przestrzegana','Broken':'Naruszona','What did the villager do?':'Co zrobił mieszkaniec?',
  'Record review':'Zapisz ocenę','No villagers are available for review right now.':'W tej chwili nie można ocenić żadnego mieszkańca.',
  'Choose a verdict to preview its effect.':'Wybierz ocenę, by zobaczyć jej skutek.',
  'Today’s breach prevents a midnight reward. Your review will still be recorded.':'Dzisiejsze naruszenie wyklucza nagrodę o północy. Ocena zostanie zapisana.',
  'The observer reviews conduct and gives a reason.':'Obserwator ocenia zachowanie i uzasadnia decyzję.',

  'Choose an active written principle.':'Wybierz obowiązującą zasadę.',
  'Choose a living villager who is available and has not been reviewed today.':'Wybierz żyjącego i dostępnego mieszkańca bez dzisiejszej oceny.',
  'Choose followed or broken.':'Wskaż, czy zasada była przestrzegana, czy naruszona.',
  'Explain your decision in up to 160 characters.':'Uzasadnij decyzję w maksymalnie 160 znakach.',
  'Choose different valid actions for following and breaking a principle, or leave them for review.':'Wybierz różne działania dla przestrzegania i naruszania zasady albo zostaw je do oceny obserwatora.',
  'Choose a village vote or divine right.':'Wybierz głosowanie wioski lub boskie prawo.',
  'Only a current divine law can be revised.':'Można zmienić tylko obowiązujące boskie prawo.',
  'Write a clause of up to 480 characters.':'Wpisz treść do 480 znaków.',
  'Give a brief reason of up to 160 characters.':'Dodaj krótkie uzasadnienie do 160 znaków.',
  'Use the available actions, goods and conditions.':'Użyj dostępnych działań, przedmiotów i warunków.',
  'Choose a valid action and matching conditions.':'Wybierz prawidłowe działanie i pasujące warunki.',
  'Check the amounts and timing of both consequences.':'Sprawdź wartości i terminy obu skutków.',
  'This would duplicate or conflict with an open or active rule.':'Ta reguła powiela proponowaną lub obowiązującą regułę albo jest z nią sprzeczna.',
  'Only a current divine law can be revoked.':'Można uchylić tylko obowiązujące boskie prawo.',
  'Choose an active law.':'Wybierz obowiązujące prawo.',
  'An active or proposed duty requires this action. Choose a different breach.':'To działanie jest wymagane przez proponowany lub obowiązujący nakaz. Wybierz inne naruszenie.',
  'Choose valid amounts and timing.':'Wybierz prawidłowe wartości i terminy.',
  'These consequences are already in effect.':'Te skutki już obowiązują.',
  'That vote is closed.':'To głosowanie jest zamknięte.','A vote must be yes or no.':'Możesz głosować za lub przeciw.',
  'I already have an open proposal.':'Mój poprzedni wniosek wciąż jest głosowany.',
  'That rule or title is not in force.':'To prawo lub ten tytuł już nie obowiązuje.',
  'Only the observer may change a divine law.':'Tylko obserwator może zmienić boskie prawo.',
  'A recall vote is open.':'Trwa głosowanie nad odwołaniem.','A repeal vote is open.':'Trwa głosowanie nad uchyleniem.',
  'Put the charter clause in name, up to 160 characters. Use text for the reason.':'Wpisz zasadę w polu name (do 160 znaków), a uzasadnienie w polu text.',
  'Unknown duty or item, or unexpected condition.':'Nieznany obowiązek lub przedmiot albo nieprawidłowy warunek.',
  'Unknown restriction, item or condition.':'Nieznany zakaz, przedmiot lub warunek.',
  'Choose a title with a letter and up to 32 characters.':'Tytuł musi zawierać literę i mieć najwyżej 32 znaki.',
  'Choose a villager for this title.':'Wybierz mieszkańca, któremu ma przypaść tytuł.',
  'Include a daily supply, a service benefit, or both.':'Dodaj dzienny przydział, premię lub jedno i drugie.',
  'That daily supply is unavailable.':'Ten dzienny przydział jest niedostępny.',
  'Choose travel, rest or meals.':'Wybierz podróż, odpoczynek lub posiłki.',
  'That title is held or already on the ballot.':'Tytuł jest już zajęty lub zgłoszony do głosowania.',
  'This villager already has a title or a nomination.':'Ten mieszkaniec ma już tytuł lub nominację.'
}

// Archived outcomes are stored as English sentences. These helpers keep
// both old and new saves readable without touching the event or ballot.
const good=k=>Object.hasOwn(goods,k)?goods[k]:k
const subject=k=>Object.hasOwn(accusative,k)?accusative[k]:k
const ofGood=k=>genitive[k]||({berries:'jagód',wheat:'pszenicy',fish:'ryby',apple:'jabłka',bread:'chleba',mushroom:'grzyba',
  water:'wody',porridge:'owsianki',chowder:'zupy rybnej',cordial:'soku',tart:'tarty',sword:'miecza',axe:'topora',
  shield:'tarczy',sled:'sań',bicycle:'roweru',fiber:'włókna',stone:'kamienia',wood:'drewna',crystal:'kryształu',
  ore:'rudy',amber:'bursztynu',pearl:'perły',pump:'pompy',mill:'młyna',cart:'wózka',
  basket:'kosza',drill:'wiertła',cloak:'płaszcza',balsam:'balsamu leczniczego',chariot:'rydwanu',wagon:'wozu',
  hoist:'wyciągu',tent:'namiotu',ration:'prowiantu',feast:'uczty',tonic:'toniku',caravan:'karawany',
  crane:'dźwigu',greenhouse:'szklarni',bakery:'piekarni',clinic:'lecznicy',granary:'spichlerza',pavilion:'ruchomego obozu'})[k]||k
const actionNames={eat:'consume',give:'give away',offer:'offer trades',accept:'accept trades',say:'speak',teach:'teach tools',
  share:'share knowledge',invent:'invent tools',discover:'discover recipes',fight:'fight wildlife',assault:'attack villagers',guard:'stand guard',
  build:'start a house',work:'work on a house',publish:'write in the library',read:'read in the library'}
function action(k){
  if(k.startsWith('missing the target at midnight or '))return 'nieosiągnięcie celu do północy lub '+action(k.slice('missing the target at midnight or '.length))
  const resource=item=>item==='any resource'?'dowolnego zasobu':ofGood(item)
  const each=k.match(/^each collection of (.+)$/)
  if(each)return 'każde zebranie '+resource(each[1])
  const day=k.match(/^gather at least (\d+) units? of (.+?) per day( and store (?:it|them) in a chest)?$/)
  if(day)return 'zebranie dziennie co najmniej '+quantity(day[1],'jednostki','jednostek','jednostek')+' '+resource(day[2])+
    (day[3]?' i złożenie '+(day[1]==='1'?'jej':'ich')+' w schowku':'')
  return checks[actionNames[k]||k]||k
}
const modals={
  'gather':'zbieraj','consume':'spożywaj','steal':'kradnij','give away':'rozdawaj','drop':'odkładaj na ziemię',
  'craft':'wytwarzaj','offer trades':'proponuj wymiany','accept trades':'przyjmuj ofert','speak':'rozmawiaj',
  'teach tools':'ucz obsługi narzędzi','share knowledge':'dziel się wiedzą','invent tools':'twórz narzędzi',
  'discover recipes':'odkrywaj przepisów','fight wildlife':'walcz ze zwierzętami','attack villagers':'atakuj mieszkańców','stand guard':'pełnij warty',
  'start a house':'rozpoczynaj budowy domu','work on a house':'pracuj przy budowie domu',
  'write in the library':'pisz w bibliotece','read in the library':'czytaj w bibliotece',
  'store':'odkładaj do schowka','withdraw':'wyjmuj ze schowka'
}
const where={' by day':' w dzień',' at night':' w nocy',' in shelter':' w schronieniu',
  ' outside shelter':' poza schronieniem',' at full health':' przy pełnym zdrowiu'}
function restriction(full,verb,item,when){
  if(!Object.hasOwn(modals,verb))return full
  let phrase=modals[verb]
  if(item)phrase=phrase.replace(' na ziemię','').replace(' do schowka','').replace(' ze schowka','')+' '+ofGood(item)+
    ({drop:' na ziemię',store:' do schowka',withdraw:' ze schowka'}[verb]||'')
  return 'Nie '+phrase+(where[when]||'')
}
const banPattern=new RegExp('^Do not ('+Object.keys(modals).join('|')+')(?: ([a-z]+))?('+Object.keys(where).join('|')+')?$')
const dutyPattern=/^(.+?) every (\d+)s when able$/
const duty=(full,task,n)=>{
  const match=task.match(/^Give a villager 1 ([a-z]+)$/)
  const part=match?'Podaruj mieszkańcowi '+subject(match[1]):duties[task]
  return part?part+' co '+n+' s, jeśli to możliwe':full
}
const lastPattern=/^Leave the last (?:([a-z]+) )?unit at each source$/
const last=(_,item)=>'W każdym miejscu zbioru zostaw ostatnią sztukę'+(item?' ('+good(item)+')':'')
const principlePattern=/^Followed · (.+?)\. Broken · (.+?)\.$/
const principle=(_,obey,breach)=>'Przestrzeganie · '+action(obey)+'. Naruszenie · '+action(breach)+'.'
const topics=Object.fromEntries(Object.entries(activityNames).map(([k,name])=>[name,k]))
function topic(name){
  if(!Object.hasOwn(topics,name))return name
  const key=topics[name]
  return key==='move'?'podróże':key==='rest'?'odpoczynek':action(key)
}
const rewardObjects={give:'dawanie przedmiotów innym',say:'rozmowę',teach:'uczenie innych obsługi narzędzi',
  fight:'walkę ze zwierzętami',assault:'atakowanie mieszkańców',work:'pracę przy budowie domu',accept:'przyjmowanie ofert wymiany'}
const voluntary=(s,label)=>Object.hasOwn(topics,label)?'Nagroda za '+(rewardObjects[topics[label]]||topic(label)):s
const rulename=text=>text.replace(banPattern,restriction).replace(dutyPattern,duty)
  .replace(/^Reward ([a-z ]+)$/,voluntary)
  .replace(lastPattern,last).replace(principlePattern,principle).replace(/^charter clause (p\d+)$/,'zasada $1')
const who=person=>person==='Observer'?'Obserwator':person
const vote=v=>v==='yes'?'za':'przeciw'
const number=n=>String(n).replace('.',',')
const gauges={HP:'PZ',health:'zdrowia',energy:'energii',suffering:'cierpienia',pleasure:'przyjemności'}
const noun={health:'zdrowie',energy:'energię',pleasure:'przyjemność',suffering:'cierpienie'}
function measured(s){
  const summary=s.replace(/ if space allows$/,' przy wolnym miejscu').replace(/ pleasure bonus/g,' pleasure')
  return summary.replace(/([+−][<\d.]+) ([a-z]+|HP)\b/g,(m,n,k)=>k==='carried'?m:
    gauges[k]?number(n)+' '+gauges[k]:Object.hasOwn(goods,k)?number(n)+' × '+good(k):m)
    .replace(/−(\d+) carried items?/g,(_,n)=>'−'+n+' '+items(n)+' z plecaka')
    .replace(/Lose all carried items|Pack empty|Pack full|No change|Due at midnight/g,m=>terms[m])
}
const unitPattern=/^(?:[+−][<\d.]+ (?:carried |HP|energy|suffering|pleasure|[a-z]+ if space allows|[a-z]+,)|Lose all carried items|Pack (?:empty|full)|Due at midnight \().*$/
const constituent=part=>Object.hasOwn(messages,part)?messages[part]:measured(part)
function benefit(text){
  return text.split(' · ').map(s=>benefits[s]||s.replace(/^1 ([a-z]+) daily$/,(_,k)=>'1 × '+good(k)+' dziennie')).join(' · ')
}
const occupations={
  'Pathfinder':'Tropiciel','Hearth Keeper':'Strażnik ogniska','Steward':'Zarządca',
  'Orchard Keeper':'Opiekun sadu','Berry Keeper':'Opiekun jagód','Angler':'Wędkarz','Grain Keeper':'Opiekun zboża',
  'Miller':'Młynarz','Forester':'Leśnik','Mason':'Kamieniarz','Well Keeper':'Opiekun studni','Forager':'Zbieracz'
}
export const job=text=>Object.hasOwn(occupations,text)?occupations[text]:text.replace(/^Keeper of ([a-z]+)$/,(_,k)=>'Opiekun '+ofGood(k))
  .replace(/^Delegate for ([a-z ]+)$/,(s,label)=>Object.hasOwn(topics,label)?'Przedstawiciel ('+topic(label)+')':s)
function publicRule(text){
  return text.split(' · ').map(s=>{
    const office=s.match(/^(Elect )?(\w+(?: \d+)?) as (.+)$/)
    if(office)return (office[1]?'Wybór · ':'')+office[2]+' jako '+job(office[3])
    return benefit(rulename(s)).replace(/^Recall /,'Odwołanie ').replace(/^Repeal /,'Uchylenie ')
  }).join(' · ')
}
function plDayFacts(s){
  return s.replace(/^(\d+) harvests? and (\d+) items? crafted\./,'Zbiory · $1. Wytworzone przedmioty · $2.')
    .replace(/^(\w+(?: \d+)?) finished (?:a house|the first of (\d+) houses)(?: with (\d+) other builders?)?\./,
      (_,name,h,b)=>'Budowę '+(h?'pierwszego z '+h+' domów':'domu')+' kończy '+name+(b?' z pomocą '+b+' '+form(b,'osoby','osób','osób'):'')+'.')
    .replace(/^Work began on (\d+) new houses?\./,(_,n)=>'Rozpoczęto budowę '+n+' '+form(n,'domu','domów','domów')+'.')
    .replace(/^Villagers discovered (\d+) recipes? and invented (\d+) tools?\./,(_,r,u)=>
      'Mieszkańcy odkryli '+quantity(r,'przepis','przepisy','przepisów')+' i stworzyli '+quantity(u,'narzędzie','narzędzia','narzędzi')+'.')
    .replace(/No deaths recorded\.$/,'Nie odnotowano zgonów.')
    .replace(/(\d+) deaths? and (\d+) returns?\.$/,'Zgony · $1. Odrodzenia · $2.')
    .replace(/(\w+(?: \d+)?) died from (exhaustion|shock|a constitutional penalty|a wolf encounter|a spider encounter|a conflict with another villager)( and returned)?\.$/,
      (_,name,why,back)=>name+' umiera '+({exhaustion:'z wyczerpania',shock:'w wyniku szoku',
        'a constitutional penalty':'w wyniku kary konstytucyjnej','a wolf encounter':'w starciu z wilkiem',
        'a spider encounter':'w starciu z pająkiem','a conflict with another villager':'w starciu z innym mieszkańcem'})[why]+(back?', a potem się odradza':'')+'.')
}
function plSociety(s){
  return s.replace(/Attacks on residents · (\d+)\./g,'Ataki na mieszkańców · $1.')
    .replace(/Friendships at midnight · (\d+)\./g,'Przyjaźnie o północy · $1.')
    .replace(/(\d+) trades? and (\d+) gifts? linked (\d+) pairs?\./g,(_,deals,gifts,pairs)=>
    'Odnotowano '+quantity(deals,'wymianę','wymiany','wymian')+' i '+quantity(gifts,'dar','dary','darów')+' (liczba par mieszkańców · '+pairs+').')
    .replace(/(\w+(?: \d+)?) and (\w+(?: \d+)?) accounted for (\d+) of these exchanges\./g,
      'Transakcje między $1 i $2 · $3.')
    .replace(/The library recorded (\d+) posts? and (\d+) reads?\./g,(_,p,r)=>
      'W bibliotece odnotowano '+quantity(p,'wpis','wpisy','wpisów')+' i '+quantity(r,'odczyt','odczyty','odczytów')+'.')
    .replace(/Villagers sent (\d+) messages? and shared (\d+) lessons? or reports?\./g,(_,m,r)=>
      'Mieszkańcy wysłali '+quantity(m,'wiadomość','wiadomości','wiadomości')+' i przekazali '+quantity(r,'lekcję lub relację','lekcje lub relacje','lekcji lub relacji')+'.')
    .replace(/No gifts or trades recorded\./g,'Nie odnotowano darów ani wymian.')
    .replace(/(\d+) appointments? and (\d+) recalls? passed\./g,'Nadane tytuły · $1. Odwołania · $2.')
    .replace(/(\w+(?: \d+)?) (lost the title of|was elected) “([^”]*)” by (\d+) votes to (\d+)\./g,
      (_,name,event,title,yes,no)=>name+(event==='was elected'?' otrzymuje':' traci')+' tytuł „'+job(title)+'” stosunkiem głosów '+yes+' do '+no+'.')
    .replace(/The village supplied (\d+) title rations?\./g,(_,n)=>'Wioska wydała '+quantity(n,'przydział','przydziały','przydziałów')+' z tytułu pełnionej funkcji.')
    .replace(/The observer made (\d+) changes? to protected laws\./g,(_,n)=>'Obserwator wprowadził '+quantity(n,'zmianę','zmiany','zmian')+' w boskich prawach.')
    .replace(/The observer changed law consequences (\d+) times?\./g,(_,n)=>'Obserwator zmienił skutki praw '+n+(n==='1'?' raz.':' razy.'))
    .replace(/The constitution applied (\d+) rewards? and (\d+) daily penalt(?:ies|y)\./g,
      (_,r,p)=>'Na mocy konstytucji przyznano '+quantity(r,'nagrodę','nagrody','nagród')+' i wymierzono '+quantity(p,'karę dzienną','kary dzienne','kar dziennych')+'.')
    .replace(/The village (adopted \d+ laws?(?: and repealed \d+ laws?)?|repealed \d+ laws?)\./g,
      (_,changes)=>changes.replace(/(adopted|repealed) (\d+) laws?/g,(_,v,n)=>(v==='adopted'?'Przyjęto':'Uchylono')+' '+quantity(n,'prawo','prawa','praw')).replace(' and ','. ')+'.')
    .replace(/(Adopting|Repealing) “([^”]+)” drew (\d+) yes and (\d+) no votes\./g,
      (_,v,rule,yes,no)=>(v==='Adopting'?'Przyjęcie':'Uchylenie')+' zapisu „'+rulename(rule)+'” · za '+yes+', przeciw '+no+'.')
    .replace(/(\d+) thefts? (?:was|were) reported\./g,(_,n)=>'Zgłoszono '+quantity(n,'kradzież','kradzieże','kradzieży')+'.')
    .replace(/(\d+) proposals? (?:was|were) put to a vote\./g,(_,n)=>'Poddano pod głosowanie '+quantity(n,'wniosek','wnioski','wniosków')+'.')
}
function plMood(s){
  return s.replace(/Pleasure averaged (\d+)\/100 and suffering (\d+)\/100(?:, (down|up) from (\d+) yesterday)?\./,
    (_,p,q,d,y)=>'Średnia przyjemność wyniosła '+p+'/100, a cierpienie '+q+'/100'+(y?' ('+(d==='up'?'wzrost':'spadek')+' z '+y+'/100 poprzedniego dnia)':'')+'.')
    .replace(/Seeing others in distress caused (\d+) episodes? of shock\./,'Liczba przypadków szoku na widok cudzego cierpienia wyniosła $1.')
    .replace(/(\w+(?: \d+)?) revisited upsetting memories (once|\d+ times)\./,(_,name,n)=>name+' wraca do przykrych wspomnień '+(n==='once'?'raz':n.replace(' times',' razy'))+'.')
    .replace(/(\w+(?: \d+)?) reached (\d+)\/100, the highest suffering sampled\./,'Najwyższy odnotowany poziom cierpienia · $1 ($2/100).')
}

// The offline villagers share short practical notes with these templates.
// Never treat arbitrary observer prose as a request to translate it.
function bookTitle(s){
  if(s.startsWith('Field notes on '))return t(s)
  return s.replace(/^A caution about (\w+)$/,(_,k)=>'Uwaga na '+subject(k))
    .replace(/^Mixed results with (\w+)$/,(_,k)=>'Różne wyniki · '+good(k))
    .replace(/^Is (\w+) worth the trip\?$/,(_,k)=>'Czy warto iść po '+subject(k)+'?')
    .replace(/^Energy from (\w+)$/,(_,k)=>'Energia z '+ofGood(k))
    .replace(/^Gathering (\w+)$/,(_,k)=>'Zbieranie '+ofGood(k))
    .replace(/^How to make (\w+)$/,(_,k)=>'Jak przygotować '+subject(k))
}
const serving=s=>s.replace(/^(\w+)(?: with (\w+))?( under shelter)?$/,(_,k,b,inside)=>
  subject(k)+(b?' z dodatkiem '+ofGood(b):'')+(inside?' w schronieniu':''))
function bookAdvice(s){
  return s.replace(/^([\w ]+), here’s a recipe you can try\. /,(_,n)=>who(n)+', oto przepis do wypróbowania. ')
    .replace(/With both ingredients in your pack, combine (\w+) and (\w+) to make (\w+)\. Set aside one of each for every batch\./,
      (_,a,b,c)=>'Mając oba składniki w plecaku, połącz '+subject(a)+' i '+subject(b)+', aby uzyskać '+subject(c)+'. Na każdą porcję odłóż po jednej sztuce każdego składnika.')
    .replace(/If you need energy, combine (\w+) and (\w+) to make (\w+)\. Before bonuses, the meal restores up to ([\d.]+) energy\. The ingredients on their own give just ([\d.]+) in total\./,
      (_,a,b,c,n,m)=>'Jeśli potrzebujesz energii, połącz '+subject(a)+' i '+subject(b)+', aby uzyskać '+subject(c)+'. Bez premii ten posiłek przywraca do '+number(n)+' energii. Osobno składniki dają razem tylko '+number(m)+'.')
    .replace(/Be careful if you try ([\w ]+)\. I lost ([\d.]+) health that time, though I’m unsure why\./,
      (_,k,n)=>'Zachowaj ostrożność, gdy próbujesz jeść '+serving(k)+'. U mnie zdrowie spadło o '+number(n)+' punktów, choć nie wiem dlaczego.')
    .replace(/Keep a backup if you rely on ([\w ]+)\. I gained ([\d.]+) energy once, but another time my energy (?:fell by ([\d.]+)|stayed the same)\. I don’t know what made the difference\./,
      (_,k,n,m)=>'Kiedy wybierasz '+serving(k)+', zostaw sobie zapas. Raz przybyło mi '+number(n)+' energii, a innym razem '+(m?'ubyło mi '+number(m):'nic się nie zmieniło')+'. Nie wiem, skąd ta różnica.')
    .replace(/Look nearby first if you need (\w+)\. I spent ([\d.]+) energy gathering it and gained only ([\d.]+) when I tried ([\w ]+)\./,
      (_,k,n,m,item)=>'Jeśli potrzebujesz '+ofGood(k)+', najpierw poszukaj w pobliżu. Zbieranie kosztowało mnie '+number(n)+' energii, a posiłek ('+serving(item)+') dał mi tylko '+number(m)+'.')
    .replace(/When you try ([\w ]+), plan for the smaller gain\. My energy rose by as little as ([\d.]+) and as much as ([\d.]+) across (\d+) attempts\./,
      (_,k,n,m,r)=>'Gdy wybierasz '+serving(k)+', zaplanuj mniejszy zysk. U mnie przyrost energii wynosił od '+number(n)+' do '+number(m)+' (liczba prób · '+r+').')
    .replace(/If you need energy, try ([\w ]+)\. I gained ([\d.]+) energy(?: starting from ([\d.]+))?\./,
      (_,k,n,r)=>'Jeśli potrzebujesz energii, wypróbuj '+serving(k)+'. U mnie przybyło '+number(n)+' energii'+(r?' przy stanie początkowym '+number(r):'')+'.')
    .replace(/Allow for the cost of gathering it, too\. I spent ([\d.]+) energy on one trip\./,
      (_,n)=>'Uwzględnij też koszt zbierania. Jedna wyprawa kosztowała mnie '+number(n)+' energii.')
    .replace(/I tried adding (\w+) but didn’t use it up\./,(_,k)=>'Próba dodania '+ofGood(k)+' nie zużyła tego składnika.')
    .replace(/Keep some energy in reserve when you gather (\w+)\. I spent ([\d.]+) energy(?: on a trip of (\d+) px)?\./,
      (_,k,n,r)=>'Zbierając '+subject(k)+', zachowaj zapas energii. U mnie ubyło '+number(n)+' energii'+(r?' na dystansie '+r+' px':'')+'.')
    .replace(/To make (\w+), combine (\w+) and (\w+)\./,(_,c,a,b)=>'Aby uzyskać '+subject(c)+', połącz '+subject(a)+' i '+subject(b)+'.')
    // Older journal records can end in the middle of a sentence. Translate
    // only the facts that made it into the saved excerpt.
    .replace(/If you need energy, combine (\w+) and (\w+) to make (\w+)\. Before bonuses, the meal restores up to ([\d.]+) energy\. The ingredient.*$/,
      (_,a,b,c,n)=>'Jeśli potrzebujesz energii, połącz '+subject(a)+' i '+subject(b)+', aby uzyskać '+subject(c)+'. Bez premii ten posiłek przywraca do '+number(n)+' energii…')
    .replace(/Allow for the cost of gathering it, too\. I spent ([\d.]+) energy.*$/,(_,n)=>'Uwzględnij też koszt zbierania. U mnie ubyło '+number(n)+' energii…')
    .replace(/To make (\w+), comb\w*[\w ]*$/,(_,k)=>'Aby uzyskać '+subject(k)+', połącz…')
    .replace(/I tried adding (\w+) (?:b.*)?$/,(_,k)=>'Próba dodania '+ofGood(k)+'…')
}

function excerpt(s){
  if(s.startsWith('Measure ') || s.startsWith('I tried '))return t(s)
  if(!s.endsWith('…'))return t(s)
  // The log clips library cards at 80 characters. Render the complete
  // facts available in the preview without inventing the missing end.
  return s.replace(/^([\w ]+), here’s what I found\. (.+)$/,(_,p,text)=>p+', oto moje wnioski. '+excerpt(text))
    .replace(/I collected (\w+) near (\(.+?\))\. The journey.*…$/,(_,what,pos)=>t('I collected '+what+' near '+pos+'.')+'…')
    .replace(/^Keep some energy in reserve when you gather (\w+)\. I spent ([\d.]+) energy.*…$/,
      (_,k,n)=>'Zbierając '+subject(k)+', zachowaj zapas energii. U mnie ubyło '+number(n)+' energii…')
    .replace(/^If you need energy, try ([\w ]+)\. I gained ([\d.]+) energy.*…$/,
      (_,k,n)=>'Jeśli potrzebujesz energii, wypróbuj '+serving(k)+'. U mnie przybyło '+number(n)+' energii…')
    .replace(/^Look nearby first if you need (\w+)\. I spent ([\d.]+) energy.*…$/,
      (_,k,n)=>'Jeśli potrzebujesz '+ofGood(k)+', najpierw poszukaj w pobliżu. Zbieranie kosztowało mnie '+number(n)+' energii…')
    .replace(/^When you try ([\w ]+), plan for the smaller gain\..*…$/,(_,k)=>'Gdy wybierasz '+serving(k)+', zaplanuj mniejszy zysk…')
    .replace(/^Be careful if you try ([\w ]+)\. I lost ([\d.]+) health.*…$/,(_,k,n)=>'Zachowaj ostrożność przy wyborze posiłku ('+serving(k)+'). Zdrowie spadło mi o '+number(n)+'…')
    .replace(/^Keep a backup if you rely on ([\w ]+)\..*…$/,(_,k)=>'Kiedy wybierasz '+serving(k)+', zostaw sobie zapas…')
    .replace(/^(?:With both ingredients in your pack, |If you need energy, )combine (\w+) and (\w+) .*…$/,(_,a,b)=>'Połącz '+subject(a)+' i '+subject(b)+'…')
}

// Local decision templates. Unrecognised explanations (including authored
// text from prior model runs) retain their original wording.
const argumentsPL={
  'I have little evidence either way.':'Mam niewiele danych za lub przeciw.',
  'I would receive the benefit.':'To mnie przypadnie ten przywilej.',
  'I also gain energy from eating what I gather.':'Zyskuję też energię ze spożywania tego, co zbieram.',
  'The reward matters to me.':'Zależy mi na nagrodzie.',
  'I risk a penalty.':'Grozi mi kara.',
  'A harvest limit could spare supplies for others.':'Ograniczenie zbiorów pozwoliłoby zachować część zapasów dla innych.',
  'I need to gather my own supplies when I run short.':'Muszę móc uzupełnić zapasy, gdy zaczyna ich brakować.',
  'I want to save provisions for lean times.':'Chcę zachować żywność na gorsze czasy.',
  'I need to choose when to recover energy.':'Muszę mieć wybór, kiedy odzyskać energię.',
  'I want to protect what each villager has earned.':'Chcę chronić dorobek każdego mieszkańca.',
  'I might need someone else’s supplies in an emergency.':'W nagłej sytuacji mogą mi być potrzebne cudze zapasy.',
  'I want everyone to keep a reserve for themselves.':'Chcę, żeby każdy zostawił sobie zapas.',
  'A gift can save a hungry neighbor.':'Dar może uratować głodnego sąsiada.',
  'I want to avoid leaving supplies to spoil.':'Nie chcę zostawiać zapasów, żeby się zmarnowały.',
  'I sometimes need to make space in my pack.':'Czasem muszę zrobić miejsce w plecaku.',
  'I want raw materials to last longer.':'Chcę, by surowców wystarczyło na dłużej.',
  'Making useful items from what I have can save energy.':'Tworząc przydatne rzeczy z tego, co mam, mogę oszczędzić energię.',
  'I want to leave more time for gathering.':'Chcę mieć więcej czasu na zbieranie zasobów.',
  'I want to be able to ask for a fair exchange.':'Chcę móc zaproponować uczciwą wymianę.',
  'I want to discourage unequal exchanges.':'Chcę zniechęcić innych do nierównych wymian.',
  'I want the choice to accept a useful trade.':'Chcę móc przyjąć korzystną ofertę.',
  'I value time to focus without interruption.':'Cenię sobie chwile skupienia bez zakłóceń.',
  'I need to be able to ask for help.':'Muszę mieć możliwość zwrócenia się o pomoc.',
  'I value having control over where information spreads.':'Zależy mi na tym, by decydować, dokąd trafiają informacje.',
  'News about supplies can save a wasted journey.':'Wieści o zapasach mogą oszczędzić mi zbędnej podróży.',
  'I want to preserve the value of original tools.':'Chcę, by autorskie narzędzia zachowały wartość.',
  'Teaching a useful routine can help a neighbor.':'Nauczenie sąsiada przydatnej czynności może mu pomóc.',
  'I would like to spend less time on untested routines.':'Chcę tracić mniej czasu na niesprawdzone sposoby działania.',
  'Creating a new routine could save me time later.':'Nowa metoda może mi później zaoszczędzić czas.',
  'Experiments can use up ingredients we need.':'Eksperymenty mogą pochłonąć potrzebne składniki.',
  'I want to find combinations that restore more energy.':'Chcę znaleźć połączenia, które przywracają więcej energii.',
  'I want people to be safe around each other.':'Chcę, żeby ludzie czuli się przy sobie bezpiecznie.',
  'I am unsure this penalty would make us safer.':'Nie wiem, czy ta kara poprawi nasze bezpieczeństwo.',
  'I have been attacked. I want to feel safe here.':'Ktoś mnie zaatakował. Chcę się tu czuć bezpiecznie.',
  'A penalty for attacking someone could affect me.':'Kara za atak na inną osobę może dotknąć także mnie.',
  'I want to reduce the risk of injuries.':'Chcę zmniejszyć ryzyko obrażeń.',
  'An emergency may leave me few choices.':'W nagłej sytuacji mogę nie mieć wyboru.',
  'I want people to conserve their own energy.':'Chcę, by ludzie oszczędzali własną energię.',
  'I want to be able to protect a neighbor.':'Chcę móc stanąć w obronie sąsiada.',
  'I want to keep open space available.':'Chcę zachować wolną przestrzeń.',
  'I may need shelter closer to my supplies.':'Mogę potrzebować schronienia bliżej zapasów.',
  'I want to conserve energy and building materials.':'Chcę oszczędzać energię i materiały budowlane.',
  'I want to help finish shelters we have started.':'Chcę pomóc w dokończeniu rozpoczętych budów.',
  'I worry about unreliable advice spreading.':'Obawiam się rozpowszechniania niewiarygodnych porad.',
  'I want to share what I learn in the library.':'Chcę dzielić się w bibliotece zdobytą wiedzą.',
  'I want people to spend time checking facts in person.':'Chcę, by ludzie sami sprawdzali fakty.',
  'A post may teach me how to make a meal.':'Z wpisu mogę się dowiedzieć, jak przygotować posiłek.',
  'I want to save space in shared chests.':'Chcę oszczędzać miejsce we wspólnych skrzyniach.',
  'I need somewhere to leave items I cannot carry.':'Potrzebuję miejsca na rzeczy, których nie mogę unieść.',
  'I want our reserves to last longer.':'Chcę, by zapasów wystarczyło nam na dłużej.',
  'I may need to retrieve supplies in an emergency.':'W nagłej sytuacji mogę potrzebować dostępu do zapasów.',
  'A message could tell a neighbor where to find me.':'W wiadomości mogę przekazać sąsiadowi, gdzie mnie znaleźć.',
  'I want to choose when to approach someone.':'Chcę mieć wpływ na to, kiedy podejść do innych.',
  'I want a regular exchange of observations.':'Zależy mi na regularnej wymianie obserwacji.',
  'I want to choose what I make public and when.':'Chcę decydować, co i kiedy ujawniam.',
  'I could learn from another villager’s experience.':'Mogę uczyć się na doświadczeniach innych mieszkańców.',
  'I want to spend my time on other tasks.':'Wolę poświęcić czas na inne zadania.',
  'Reports can help me avoid wasted journeys.':'Relacje innych mogą mi oszczędzić zbędnych podróży.',
  'I want to decide who hears about the supplies I find.':'Chcę decydować, kto się dowie o moich znaleziskach.',
  'A spare item could help someone through a shortage.':'Zapasowy przedmiot może pomóc komuś w potrzebie.',
  'I want a reserve for myself.':'Chcę zachować coś dla siebie.',
  'More hands could finish the shelter sooner.':'Z dodatkową pomocą szybciej ukończymy schronienie.',
  'I want to save my energy for travel.':'Chcę zachować siły na podróż.',
  'I missed this duty and want to end it.':'Nie udało mi się dopełnić tego obowiązku i chcę go znieść.',
  'Missing this duty cost me health. I want to end it.':'Zaniedbanie obowiązku kosztowało mnie zdrowie. Chcę go znieść.',
  'I need time to recover before taking on obligations.':'Zanim podejmę się obowiązków, muszę odzyskać siły.',
  'I want help finishing a house I worked on.':'Potrzebuję pomocy przy dokończeniu budowy domu.',
  'I have already lost supplies to theft. I need my reserves.':'Kradzież pozbawiła mnie części zapasów. Potrzebuję rezerw.',
  'A neighbor gave me supplies. I want others to get that chance.':'Sąsiad podarował mi zapasy. Chcę, by inni też mieli taką szansę.',
  'I used the library myself and want others to take part.':'Znam bibliotekę i chcę, by inni też z niej korzystali.',
  'I received a report about the area and want the exchange to continue.':'Dotarły do mnie wieści o okolicy. Zależy mi na dalszej wymianie informacji.',
  'I earned a reward under this principle and want to keep it.':'Ta zasada przyniosła mi nagrodę, więc chcę ją zachować.',
  'I was penalized under this principle and want to avoid another penalty.':'Ta zasada przyniosła mi karę. Chcę uniknąć kolejnej.',
  'I cannot survive that penalty at my current health.':'Przy obecnym stanie zdrowia nie przeżyję tej kary.',
  'The reward could help me recover energy.':'Nagroda może mi pomóc odzyskać energię.',
  'Following my plan could earn me a reward.':'Trzymanie się planu może mi przynieść nagrodę.',
  'I risk a penalty if I carry out my plan.':'Realizując swój plan, ryzykuję karę.',
  'My energy is low. I may need food or water soon.':'Mam mało energii. Wkrótce mogę potrzebować jedzenia lub wody.',
  'I died of exhaustion once. I want access to supplies.':'Wyczerpanie już raz kosztowało mnie życie. Chcę mieć dostęp do zapasów.',
  'I need energy to recover from my injuries.':'Potrzebuję energii, by wyleczyć obrażenia.',
  'A meal like this helped me recover energy before.':'Taki posiłek już kiedyś pomógł mi odzyskać energię.',
  'I have gathered supplies this way before.':'Znam już ten sposób zbierania zapasów.',
  'I have taken supplies before. I could face a penalty.':'Zdarzało mi się zabierać zapasy. Grozi mi kara.',
  'I broke this rule before and want to avoid another violation.':'Zdarzyło mi się złamać tę regułę. Chcę uniknąć kolejnego naruszenia.',
  'I lost health under this rule and want to avoid another penalty.':'Ta reguła kosztowała mnie zdrowie. Chcę uniknąć kolejnej kary.',
  'When my energy is low I need to keep supplies for myself.':'Gdy mam mało energii, muszę zatrzymać zapasy dla siebie.',
  'My energy is low. Trading could help me get food.':'Mam mało energii. Wymiana może mi pomóc zdobyć jedzenie.',
  'I have traded before and want to keep that option.':'Znam już wymianę i chcę zachować tę możliwość.',
  'Gifts have been part of my relationships here.':'Prezenty odgrywają rolę w moich relacjach z innymi.',
  'Someone has stood guard for me before.':'Ktoś już kiedyś mnie pilnował.',
  'I have building materials and want to put them to use.':'Mam materiały budowlane i chcę je wykorzystać.',
  'I may need room in my pack and want a safe place for supplies.':'Może mi zabraknąć miejsca w plecaku. Potrzebuję bezpiecznego miejsca na zapasy.',
  'I want to retrieve the supplies I put away.':'Chcę odzyskać odłożone zapasy.',
  'I have used the library to reach other villagers.':'Biblioteka pozwoliła mi dotrzeć do innych mieszkańców.',
  'I found a recipe in the library and would like others to keep writing.':'W bibliotece udało mi się znaleźć przepis. Chcę, by inni nadal pisali.',
  'This could cost me health while I pursue my current goal.':'Dążąc do obecnego celu, mogę przez to stracić zdrowie.',
  'I cannot survive a penalty at my current health.':'Przy obecnym stanie zdrowia nie przeżyję kary.',
  'I value the chance to earn this reward.':'Cenię sobie szansę zdobycia tej nagrody.',
  'I want to try living by this principle.':'Chcę spróbować żyć według tej zasady.',
  'I would rather avoid the risk of a penalty.':'Wolę nie ryzykować kary.',
  'I prefer to leave this agreement outside the constitution.':'Wolę, żeby ta umowa pozostała poza konstytucją.',
  'I want others to find some supplies here too.':'Chcę, by inni też znaleźli tu zapasy.',
  'The final unit may be the only one I can reach.':'Ostatnia sztuka może być jedyną w moim zasięgu.',
  'I could travel farther on the energy I have.':'Z takim zapasem energii mogę zajść dalej.',
  'I could recover from injuries faster when I rest.':'Podczas odpoczynku moje rany mogłyby się goić szybciej.',
  'I could get more energy from the food I find.':'Znalezione jedzenie mogłoby mi dawać więcej energii.',
  'I am injured and need time to heal.':'Mam obrażenia i potrzebuję czasu na leczenie.',
  'I have spent energy on journeys and want to spend less next time.':'Podróże kosztowały mnie energię. Chcę następnym razem zużyć jej mniej.',
  'I am injured. I want everyone to heal at the same rate.':'Mam obrażenia. Chcę, by wszyscy zdrowieli w tym samym tempie.',
  'After a journey of my own I want everyone to pay the same travel cost.':'Po własnej podróży chcę, by wszyscy ponosili ten sam koszt drogi.',
  'My energy is low. This would help me avoid exhaustion.':'Mam mało energii. To pomoże mi uniknąć wyczerpania.',
  'My energy is low. I want equal access to nourishment.':'Mam mało energii. Chcę równego dostępu do jedzenia.',
  'I starved once. I want a better chance this time.':'Głód już raz kosztował mnie życie. Tym razem chcę mieć większą szansę.',
  'I died of exhaustion once. I worry about unequal access to food.':'Wyczerpanie już raz kosztowało mnie życie. Niepokoi mnie nierówny dostęp do jedzenia.',
  'This benefit would leave our shared supplies intact.':'Ten przywilej nie uszczupli wspólnych zapasów.',
  'I prefer the same terms for everyone.':'Wolę takie same warunki dla wszystkich.',
  'I trust the holder of this office.':'Ufam osobie pełniącej tę funkcję.',
  'Past dealings make me wary of the holder of this office.':'Po wcześniejszych doświadczeniach mam obawy wobec osoby pełniącej tę funkcję.',
  'I trust the people behind this proposal.':'Ufam osobom, które stoją za tym wnioskiem.',
  'Past dealings make me wary of supporting this.':'Po wcześniejszych doświadczeniach waham się, czy to poprzeć.',
  'I think this gives me a better chance here.':'Myślę, że to zwiększy moje szanse.',
  'I don’t want to take this risk.':'Nie chcę tak ryzykować.',
  'I want to try living without this rule.':'Chcę spróbować żyć bez tej reguły.',
  'I’d like to know how rules are made here.':'Chcę wiedzieć, jak powstają tu reguły.'
}
Object.assign(messages,occupations,argumentsPL)
function evidenceLine(s,previous=''){
  if(Object.hasOwn(argumentsPL,s))return argumentsPL[s]
  const avg=s.match(/^My averages \((\d+) × ([a-z ]+)(?: \/ ([a-z]+))?\) were ([+\-\d., a-z]+)\.$/)
  if(avg && Object.hasOwn(topics,avg[2])){
    const [,count,label,item,values]=avg
    const figures=values.replace(/([+\-][\d.]+) (energy|health|pleasure|suffering)/g,(_,n,k)=>number(n)+' '+gauges[k])
    return cap(topic(label))+(item?' ('+good(item)+')':'')+' ('+quantity(count,'próba','próby','prób')+') · średnio '+figures+'.'
  }
  return s.replace(/^My trust in the (proposer|nominee) is ([+\-\d.]+)\/100\.$/,(_,role,n)=>
      'Moje zaufanie do '+(role==='proposer'?'wnioskodawcy':'osoby zgłoszonej do wyboru')+' wynosi '+number(n)+'/100.')
    .replace(/^My contacts \((\d+) × ([a-z ]+)\) average ([+\-\d.]+)\/100 in trust\.$/,(_,n,label,k)=>{
      const heading=previous.startsWith('My averages (') && previous.includes(' × '+label+')')?'Moje kontakty':cap(topic(label))
      return heading+' ('+quantity(n,'osoba','osoby','osób')+') · średnie zaufanie '+number(k)+'/100.'
    })
    .replace(/^Other reports show gains ×(\d+) and losses ×(\d+)\.$/,'Relacje innych osób wskazują na korzyści ×$1 i straty ×$2.')
    .replace(/^I saw the nominee (\w+)\.$/,(_,k)=>'Moja obserwacja tej osoby w działaniu · '+topic(activityNames[k]||k)+'.')
    .replace(/^I have ([\d.]+) energy and ([\d.]+) health\.$/,(_,e,h)=>'Mam '+number(e)+' energii i '+number(h)+' punktów zdrowia.')
    .replace(/^I received a reward under (p\d+)\.$/,'Mam za sobą nagrodę za przestrzeganie $1.')
    .replace(/^I was penalized under (p\d+)\.$/,'Dotknęła mnie kara za naruszenie $1.')
}
function argument(s){
  if(Object.hasOwn(argumentsPL,s))return argumentsPL[s]
  if(/^(My averages |My contacts |My trust |I saw the nominee |Other reports show |I have [\d.]+ energy |I received a reward |I was penalized |I would receive |I risk a penalty|I also gain energy |The reward matters )/.test(s)){
    const parts=s.split(/(?<=\.) /)
    const translated=parts.map((part,i)=>evidenceLine(part,parts[i-1]))
    if(translated.every((part,i)=>part!==parts[i]))return translated.join(' ')
  }
  const opinion=s.match(/^(.+)\. I (value|am wary of) (.+)’s judgment\.$/)
  if(opinion)return argument(opinion[1]+'.')+(opinion[2]==='value'?' Cenię osąd tej osoby':' Podchodzę ostrożnie do osądu tej osoby')+' ('+opinion[3]+').'
  const context=s.match(/^(I received a reward under p\d+|I was penalized under p\d+|I have [\d.]+ energy and [\d.]+ health|On \d+ \w+ attempts my energy changed by [+\-\d.]+ on average)\. (.+)$/)
  if(context && Object.hasOwn(argumentsPL,context[2])){
    const prefix=context[1].replace('I received a reward under ','Przyznano mi nagrodę na mocy ').replace('I was penalized under ','Ukarano mnie na mocy ')
      .replace(/I have ([\d.]+) energy and ([\d.]+) health/,(_,e,h)=>'Mam '+number(e)+' energii i '+number(h)+' punktów zdrowia')
      .replace(/On (\d+) (\w+) attempts my energy changed by ([+\-\d.]+) on average/,(_,n,a,e)=>cap(action(a))+' · liczba prób '+n+', średnia zmiana energii '+number(e))
    return prefix+'. '+argumentsPL[context[2]]
  }
  return s.replace(/^I’ve gained energy from (\w+)\. I would value a regular supply\.$/,(_,k)=>cap(good(k))+' to dla mnie źródło energii. Przydałyby mi się regularne dostawy.')
    .replace(/^My health fell by ([\d.]+) on average during my (\w+) attempts\. I want to try a limit\.$/,(_,n,a)=>cap(action(a))+' kosztuje mnie średnio '+number(n)+' punktów zdrowia. Chcę wypróbować ograniczenie.')
    .replace(/^I felt better after (\w+)\. I’d like to see what regular participation would change\.$/,(_,a)=>cap(action(a))+' poprawia mi nastrój. Chcę sprawdzić, co zmieni regularność.')
    .replace(/^I remember gaining energy from (\w+)\. I want the freedom to try it again\.$/,(_,a)=>cap(action(a))+' dodało mi energii. Chcę móc spróbować jeszcze raz.')
    .replace(/^Someone took my (\w+) without asking\.$/,(_,k)=>'Ktoś zabrał mi '+subject(k)+' bez pytania.')
    .replace(/^I lost my (\w+) to theft\. I want to protect my supplies\.$/,(_,k)=>'Skradziono mi '+subject(k)+'. Chcę chronić zapasy.')
    .replace(/^I want to keep the (\w+) in my pack safe\.$/,(_,k)=>'Chcę bezpiecznie przechowywać '+subject(k)+' w plecaku.')
    .replace(/^I may need the (\w+) in my pack for myself\.$/,(_,k)=>'Mogę potrzebować '+ofGood(k)+' z własnego plecaka.')
    .replace(/^I need the option to leave my (\w+) behind to free up space\.$/,(_,k)=>'Chcę móc odłożyć '+subject(k)+', żeby zwolnić miejsce.')
    .replace(/^I carry (\w+) and may need to consume it soon\.$/,(_,k)=>'Mam przy sobie '+subject(k)+'. Może mi się wkrótce przydać.')
    .replace(/^I have already invested in house (h\d+) and want to finish it\.$/,'Mam już swój wkład w budowę domu $1 i chcę ją dokończyć.')
    .replace(/^A regular supply of (\w+) would save me a gathering trip\.$/,(_,k)=>'Regularne dostawy '+ofGood(k)+' oszczędziłyby mi wyprawy po zapasy.')
    .replace(/^My dealings with (.+) have given me reason to trust them\.$/,'Po naszych spotkaniach ufam tej osobie ($1).')
    .replace(/^My dealings with (.+) left me wary of giving them special treatment\.$/,'Po naszych spotkaniach waham się, czy przyznać tej osobie przywileje ($1).')
    .replace(/^I lost (\w+) to theft before\. I want a chance to replace it myself\.$/,(_,k)=>'Kiedyś skradziono mi '+subject(k)+'. Chcę mieć szansę uzupełnić zapasy.')
    .replace(/^Our surplus of (\w+) is down to (\d+)\. I want to conserve what we gather\.$/,(_,k,n)=>'Nasza nadwyżka '+ofGood(k)+' spadła do '+n+'. Chcę zachować to, co zbieramy.')
    .replace(/^The village has (\d+) spare units of (\w+)\. We can afford one delivery\.$/,(_,n,k)=>'Wioska ma w zapasie '+n+' × '+good(k)+'. Stać nas na jedną dostawę.')
    .replace(/^I want (.+) to have support in lean times\.$/,'Chcę, by ta osoba ($1) miała wsparcie w trudnych czasach.')
}

export const patterns=[
  [/^Keeper of \w+$/,job],
  [/^Delegate for [a-z ]+$/,job],
  [/^Reward ([a-z ]+)$/,voluntary],
  [/^(?:Other reports show |The reward matters ).+$/,argument],
  [/^“(.*)”$/, (s,reason)=>{const a=argument(reason);return a===reason?s:'„'+a+'”'}],
  [/^([\w ]+) voted (yes|no)\. (.*)$/,(_,n,v,text)=>n+' głosuje '+vote(v)+'. '+(text.startsWith('No explanation was recorded')?messages[text]:argument(text))],
  [/^I voted (yes|no) on (p\d+)\. (.*)$/,(_,v,id,text)=>'Mój głos w sprawie '+id+' · '+vote(v)+'. '+argument(text)],
  [/^I proposed (p\d+) · (.+?)\. (.+)$/,(_,id,rule,text)=>'Mój wniosek '+id+' · '+publicRule(rule)+'. '+argument(text)],
  [/^(?:I |I’ve |I’d |My |On \d+ \w+ attempts |A regular supply |Our surplus |The village has |Someone took ).+$/,argument],
  [/^([\w ]+), here’s what I found\. (.*)$/,(_,n,s)=>who(n)+', oto moje wnioski. '+t(s)],
  [/^[A-Z].+\. I (?:value|am wary of) [\w ]+’s judgment\.$/,argument],
  // Diary and library counters, content and notices.
  [/^(?:\d+ harvests?|[\w ]+ finished |Work began on |Villagers discovered ).*$/,plDayFacts],
  [/^(?:Attacks on residents |Friendships at midnight |\d+ trades? and |The library recorded |Villagers sent |No gifts or trades recorded\.|\d+ appointments? and |[\w ]+ (?:lost the title of|was elected) |The village supplied |The observer (?:changed law consequences|made \d+ changes?)|The constitution applied |The village (?:adopted|repealed)|(?:Adopting|Repealing) “|\d+ (?:thefts?|proposals?) (?:was|were) ).*$/,plSociety],
  [/^(?:Pleasure averaged |Seeing others in distress caused |[\w ]+ revisited upsetting memories |[\w ]+ reached \d+\/100, the highest suffering sampled\.).*$/,plMood],
  [/^Only observers can read this diary\. The Scribe closes each entry at midnight and keeps (\d+) completed days\.$/,'Dziennik widzą tylko obserwatorzy. Kronikarz zamyka wpis o północy i zachowuje ostatnie $1 pełnych dni.'],
  [/^Based on recorded events and (\d+) mood samples?\. The Scribe checks each villager every 15 simulated seconds\.$/,
    (_,n)=>'Podstawą są zapisane wydarzenia i '+quantity(n,'pomiar','pomiary','pomiarów')+' nastroju. Kronikarz sprawdza samopoczucie każdego mieszkańca co 15 sekund symulacji.'],
  [/^Day (\d+) · In progress$/,'Dzień $1 · W toku'],
  [/^Day (\d+) · (\d+:\d+) · Life (\d+)$/,'Dzień $1 · $2 · Życie $3'],
  [/^Villagers share practical advice in books and discuss it in posts and replies\. Reading an attached recipe teaches it\. Your books stay alongside the latest (\d+) villager books and (\d+) posts\.$/,
    'Mieszkańcy dzielą się praktycznymi poradami w książkach i omawiają je we wpisach oraz odpowiedziach. Czytając wpis, poznają załączony przepis. Twoje książki pozostają na półkach obok $1 najnowszych książek mieszkańców i $2 wpisów.'],
  [/^Title, up to (\d+) characters$/,'Tytuł, do $1 znaków'],
  [/^Each book keeps its (\d+) latest comments, including replies\.$/,'Przy każdej książce zostaje $1 najnowszych komentarzy wraz z odpowiedziami.'],
  [/^A comment can have up to (\d+) characters\.$/,'Komentarz może mieć do $1 znaków.'],
  [/^The (title|book) can have up to (\d+) characters\.$/,(_,v,n)=>(v==='title'?'Tytuł':'Treść książki')+' może mieć do '+n+' znaków.'],
  [/^Published “([\s\S]*)” as Observer\.$/,'Opublikowano „$1” jako Obserwator.'],
  [/^Choose a page from 0 to (\d+)\.$/,'Wybierz stronę od 0 do $1.'],
  [/^(\d+) repl(?:y|ies)$/,(_,n)=>quantity(n,'odpowiedź','odpowiedzi','odpowiedzi')],
  [/^Reply to (.+) · (l\d+)$/,(_,name,id)=>(name==='Observer'?'Odpowiedź dla Obserwatora':'Odpowiedź · '+name)+' · '+id],
  [/^(\d+) readers?$/,(_,n)=>quantity(n,'czytelnik','czytelników','czytelników')],
  [/^Thread (l\d+)$/,'Wątek $1'],
  [/^(\d+) books?$/,(_,n)=>quantity(n,'książka','książki','książek')],
  [/^(\d+) posts?$/,(_,n)=>quantity(n,'wpis','wpisy','wpisów')],
  [/^([a-z]+) \+ ([a-z]+) = ([a-z]+)(?: \(\+([\d.]+) energy\))?$/,
    (_,a,b,c,n)=>good(a)+' + '+good(b)+' = '+good(c)+(n?' (+'+number(n)+' energii)':'')],

  // Constitution, guide and voting details.
  [/^(\d+) of (\d+) to pass a proposal$/,'Potrzeba $1 z $2 głosów'],
  [/^Default for bans and duties · −(\d+) HP$/,'Zakazy i obowiązki · zwykle −$1 PZ'],
  [/^More than half must vote yes within (\d+) simulated seconds\. A law takes effect immediately and binds everyone, including dissenters and newcomers, until a repeal passes\.$/,
    'Ponad połowa musi zagłosować za w ciągu $1 sekund symulacji. Prawo obowiązuje od razu aż do uchylenia. Dotyczy wszystkich, również przeciwników i nowych mieszkańców.'],
  [/^Each duty repeats every (\d+) simulated seconds from adoption\..*$/, 'Każdy obowiązek powtarza się co $1 sekund symulacji od uchwalenia. Może polegać na wysłaniu prywatnej wiadomości, napisaniu książki, wpisu lub odpowiedzi, przeczytaniu czyjejś pracy, podzieleniu się przepisem lub obserwacją, podarowaniu przedmiotu albo podjęciu pracy przy budowie domu.'],
  [/^The clock counts a real opportunity only in the first (\d+) seconds of a round\..*$/, 'Okazja do działania liczy się tylko w ciągu pierwszych $1 sekund rundy. Mieszkaniec musi mieć swobodę wyboru, ponad 25 punktów zdrowia oraz energii, możliwość natychmiastowego działania i nie może być ścigany. Przy każdym wyborze może powstać jeden nowy obowiązek.'],
  [/^(\d+) open nominations?$/,'Otwarte nominacje · $1'],
  [/^(Yes|No|Yet to vote|Did not vote|Due|Completed|Awaiting opportunity|Exempt) · (\d+)$/,
    (_,label,n)=>(({Yes:'Za',No:'Przeciw','Yet to vote':'Jeszcze bez głosu','Did not vote':'Bez głosu'})[label]||messages[label])+' · '+n],
  [/^([\w ]+) · (Yes|No)$/,(_,name,v)=>name+' · '+(v==='Yes'?'Za':'Przeciw')],
  [/^(\d+) (yes|no)$/,(_,n,v)=>n+' '+vote(v)],
  [/^(\d+) of (\d+) (?:needed|required)$/,'Wymagane głosy · $1 z $2'],
  [/^(\d+)s left$/,'Pozostało $1 s'],
  [/^Due Day (\d+) · (\d+:\d+)$/,'Termin · dzień $1, godz. $2'],
  [/^(\d+) completed · (\d+) due$/,'Wykonano · $1. Do wykonania · $2'],
  [/^Opportunity Day (\d+) · (\d+:\d+) · Deadline Day (\d+) · (\d+:\d+)$/,'Okazja · dzień $1, $2. Termin · dzień $3, $4'],
  [/^Since Day (\d+) · (\d+:\d+)$/,'Od dnia $1, godz. $2'],
  [/^Last delivery · Day (\d+) · (\d+:\d+) · Source\s+(.+)$/,'Ostatnia dostawa · dzień $1, $2 · Źródło $3'],
  [/^(\d+) delivered · (.+)$/,(_,n,status)=>'Dostarczono · '+n+' · '+(delivery[status]||status.replace(/^Next delivery in (\d+)s$/,'Kolejna dostawa za $1 s'))],
  [/^1 [a-z]+ daily(?: · .*)?$/,benefit],
  [/^Next delivery in (\d+)s$/,'Kolejna dostawa za $1 s'],
  [/^Midnight forecast · (\d+)$/,'Prognoza na północ · $1'],
  [/^Daily gathering · (\d+) \/ (\d+) reached the target$/,'Dzienne zbiory · cel osiągnęło $1 z $2 osób'],
  [/^Gathered (\d+) \/ (\d+)$/,'Zebrano $1 / $2'],
  [/^Stored (\d+) \/ (\d+)$/,'Złożono $1 / $2'],
  [/^Reviewed today · (\d+)$/,'Dzisiejsze oceny · $1'],
  [/^([\w ]+) · (Between lives|Waiting for a decision|Already reviewed|Followed|Broken)$/,(_,name,status)=>name+' · '+messages[status]],
  [/^(\d+) HP · (\d+) energy$/,'$1 PZ · $2 energii'],
  [/^(Required|Optional) · (\d+) \/ (\d+)$/,(_,v,n,total)=>(v==='Required'?'Wymagane':'Opcjonalne')+' · '+n+' / '+total],
  [/^Villagers decide\. (\d+) of (\d+) must vote yes within (\d+) simulated seconds\. You have no vote\. They may later repeal it\.$/,
    'Decydują mieszkańcy. W ciągu $3 sekund symulacji potrzeba $1 z $2 głosów za. Nie masz prawa głosu. Mieszkańcy mogą później uchylić to prawo.'],
  [/^Your changes take effect immediately without a vote\. Saving\s+clears today’s pending consequences for this law( and starts a fresh duty round)?\.$/,
    (_,round)=>'Zmiany wejdą w życie od razu, bez głosowania. Zapisanie anuluje oczekujące skutki tego prawa na dziś'+(round?' i rozpocznie nową rundę obowiązku':'')+'.'],
  [/^Use 0–100 per effect\. Mood changes fade over (\d+) simulated seconds\.$/,'Wpisz od 0 do 100 dla każdego skutku. Zmiany nastroju ustępują w ciągu $1 sekund symulacji.'],
  [/^(\d+) items?$/,(_,n)=>n+' '+items(n)],
  [/^(Punishment|Reward) · (Increase|Decrease) (health|energy|pleasure|suffering)$/,
    (_,side,dir,m)=>messages[side]+' · '+(dir==='Increase'?'Zwiększ':'Zmniejsz')+' '+noun[m]],
  [/^For day (\d+)$/,'Za dzień $1'],
  [/^(?:For day (\d+) · )?(Followed principle|Broke principle|Missed gathering target|Missed duty|Fulfilled duty|Observed ban|Broke ban|Action) · ([a-z]+)(?: · ([a-z]+))?$/,
    (_,n,meaning,act,item)=>(n?'Za dzień '+n+' · ':'')+messages[meaning]+' · '+action(act)+(item?' · '+good(item):'')],
  [principlePattern,principle],[banPattern,restriction],[lastPattern,last],[dutyPattern,duty],
  [/^(.+) Browser storage is full\. Export to keep your changes\.$/,(_,s)=>(messages[s]||s)+' Brak miejsca w przeglądarce. Wyeksportuj zapis, aby zachować zmiany.'],

  // Model and demo activity, including older simulation ledgers.
  [/^Law (p\d+) · (.+)\.$/,(_,id,rule)=>'Prawo '+id+' · '+publicRule(rule)+'.'],
  [/^Elected · (p\d+) · (.+)\.$/,(_,id,office)=>'Wybrano · '+id+' · '+publicRule(office)+'.'],
  [/^Voting on (p\d+)$/,'Głosuje nad $1'],
  [/^Proposing recall of (p\d+)$/,'Wnioskuje o odwołanie · $1'],
  [/^Proposing repeal of (p\d+)$/,'Wnioskuje o uchylenie · $1'],
  [/^Proposing (p\d+)$/,'Zgłasza wniosek $1'],[/^Nominating (.+)$/,'Zgłasza kandydaturę · $1'],
  [/^No vote available to me on (p\d+)\.$/,'Nie mogę głosować nad $1.'],
  [/^Give a brief reason for my (vote|repeal|nomination|duty proposal|proposal)\.$/,'Podaj krótkie uzasadnienie decyzji.'],
  [/^(?:The observer |I )?proposed (p\d+) · (.+)\.$/, (s,id,what)=>(s.startsWith('I ')?'Mój wniosek ':s.startsWith('The ')?'Obserwator zgłasza wniosek ':'zgłasza wniosek ')+id+' · '+publicRule(what)+'.'],
  [/^The observer (enacted|revised|revoked) divine law (p\d+)(?: as (p\d+))? · (.+)\.$/,
    (_,op,id,newID,what)=>'Obserwator '+({enacted:'ustanawia',revised:'zmienia',revoked:'uchyla'})[op]+' boskie prawo '+id+(newID?' na '+newID:'')+' · '+publicRule(what)+'.'],
  [/^The observer changed consequences for (p\d+)\. (.*)$/,(_,id,detail)=>'Obserwator zmienia skutki prawa '+id+'. '+
    detail.split(/\. (?=[A-Z])/).map(sentence=>sentence.startsWith('Followed')||sentence.startsWith('Broken')?
      sentence.replace(/^Followed · (.+)$/,(m,v)=>'Przestrzeganie · '+action(v)).replace(/^Broken · (.+)$/,(m,v)=>'Naruszenie · '+action(v)):
      sentence.replace(/\.$/,'').split(' · ').map(constituent).join(' · ')).join('. ')+'.'],
  [/^(My proposal )?(p\d+) (became law|was rejected|repealed p\d+|recalled p\d+|expired|elected .+) with (\d+) yes and (\d+) no\.(?: (.*)\.)?$/,
    (_,mine,id,result,yes,no,what)=>(mine?'Mój wniosek ':'')+id+' · '+({'became law':'uchwalono','was rejected':'odrzucono',
      'expired':'głosowanie wygasło'}[result]||result.replace(/^repealed /,'uchylono ').replace(/^recalled /,'odwołano ').replace(/^elected (.+)$/,(_,what)=>'wybrano · '+publicRule(what)))+
      ' · za '+yes+', przeciw '+no+'.'+(what?' '+publicRule(what)+'.':'')],
  [/^voted (yes|no) on (p\d+) · (.+)\.$/,(_,v,id,what)=>'głosuje '+vote(v)+' w sprawie '+id+' · '+publicRule(what)+'.'],
  [/^received 1 ([a-z]+) from village surplus as (.+)\.$/,(_,k,role)=>'otrzymuje z nadwyżek wioski 1 × '+good(k)+' za tytuł „'+job(role)+'”.'],
  [/^(?:([\w ]+) )?followed (p\d+) · (.+) · (No reward|No daily reward after a breach|Reward due at midnight if there is no breach)$/,
    (_,name,id,reason,summary)=>(name?name+' · ':'')+'przestrzega zasady '+id+' · '+reason+' · '+constituent(summary)],
  [/^(?:([\w ]+) )?(followed|broke) (p\d+) · ((?:[^.]|\.(?=\d))+)$/,(_,name,verb,id,details)=>
    (name?name+' · ':'')+(verb==='followed'?'przestrzega zasady ':'narusza zasadę ')+id+' · '+details.split(' · ').map(constituent).join(' · ')],
  [/^(I )?(earned a reward|received a penalty) under (p\d+)(?: for day (\d+))? · (.+)$/,
    (_,me,verb,id,d,what)=>(me?'Otrzymuję ':'otrzymuje ')+(verb==='earned a reward'?'nagrodę':'karę')+' na mocy '+id+
      (d?' za dzień '+d:'')+' · '+what.split(' · ').map((s,i)=>i?action(s):measured(s)).join(' · ')],
  [/^(I )?(missed duty|broke) (p\d+(?:, p\d+)*)(?: and lost ([\d.]+) health| · (.+?))\. (.+)\.$/,
    (_,me,verb,ids,loss,penalty,rule)=>(me?(verb==='broke'?'Naruszam prawo ':'Nie dopełniam obowiązku '):(verb==='broke'?'narusza prawo ':'nie dopełnia obowiązku '))+
      ids+' · '+(loss?'−'+number(loss)+' PZ':measured(penalty))+'. '+publicRule(rule)+'.'],
  [/^I fulfilled (p\d+) for this round\. (.+)\.$/,(_,id,task)=>'Mam już za sobą obowiązek '+id+' w tej rundzie. '+rulename(task)+'.'],
  [/^I learned to make ([a-z]+) from (.+)’s post\.$/,(_,k,n)=>'Znam już sposób na '+subject(k)+' dzięki wpisowi autora '+who(n)+'.'],
  [/^read ([\w ]+)’s (?:book “(.*)” (l\d+)(?: \(page (\d+)\/(\d+)\))?|library post (l\d+))(?: and learned to make ([a-z]+))?(?: \((.*)\))?\.$/,
    (_,writer,name,book,page,total,post,learn,effects)=>'czyta '+(name?'książkę „'+(writer==='Observer'?name:bookTitle(name))+'” '+book+(page?' (strona '+page+'/'+total+')':''):'wpis '+post)+
      ' · autor '+who(writer)+(learn?' · poznaje przepis na '+subject(learn):'')+(effects?' ('+measured(effects)+')':'')+'.'],
  [/^(?:replied to (l\d+) in the library|published “(.*)”|wrote in the library) · (l\d+) · “(.*)”$/,
    (_,thread,name,id,body)=>(thread?'odpowiada na wpis '+thread+' w bibliotece':name?'publikuje „'+bookTitle(name)+'”':'pisze w bibliotece')+
      ' · '+id+' · „'+excerpt(body)+'”'],
  [/^(?:A caution about |Mixed results with |Is \w+ worth the trip|Energy from |Gathering |How to make )\w*\??$/,bookTitle],
  [/^(?:Be careful if you try |Keep a backup if |Look nearby first if |When you try |If you need energy, |Keep some energy in reserve |To make \w+, combine |With both ingredients in your pack, |[\w ]+, here’s a recipe you can try\. ).*$/,bookAdvice],
  [unitPattern,s=>s.split(' · ').map(constituent).join(' · ')]
]
