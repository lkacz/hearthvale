# Mindsettlers

**[Play Mindsettlers in your browser · Uruchom symulację](https://mindsettlers.lukaszkaczmarek.com/)**

Mindsettlers is an open-world simulation where ten autonomous agents build a society in the village of Hearthvale. Each villager has their own Big Five scores, energy, inventory and memories. Watch them discover resources, share recipes, build homes, negotiate and vote on laws. Click a villager to follow them. Press Space to pause or M to explore the atlas.

The demo saves your village in your browser and runs without an account or model usage. Choose **Connect Codex** to use your own eligible ChatGPT subscription in the same village.

W Mindsettlers obserwujesz, jak dziesięcioro mieszkańców osady Hearthvale zdobywa wiedzę, buduje domy i ustanawia prawa. W trybie demo przeglądarka zapisuje wioskę bez logowania i zużywania tokenów. Wybierz **Połącz z Codex**, aby w tej samej wiosce użyć własnej subskrypcji ChatGPT z dostępem do Codex.

## World art style / Wygląd świata

In **World settings → World art style**, choose [**2D – Pixel**](docs/pixel-world.jpg) (default), [**2D – Detailed**](docs/illustrated-world.jpg), [**3D – North**](docs/north-world.jpg) or [**3D – Isometric**](docs/isometric.jpg). The browser remembers your choice. All four views share the same village, clock, plans and memories. Click a villager's profile portrait to turn the character and preview walking or resting. [Compare the two 2D versions](docs/villagers.png).

W menu **Ustawienia świata → Wygląd świata** wybierz [**2D – pikselowa**](docs/pixel-world.jpg) (domyślnie), [**2D – szczegółowa**](docs/illustrated-world.jpg), [**3D – Północ**](docs/north-world.jpg) lub [**3D – izometryczna**](docs/isometric.jpg). Przeglądarka zapamięta wybór. W każdym widoku zachowujesz tę samą wioskę, czas, plany i wspomnienia mieszkańców. Kliknij portret w profilu, żeby obrócić postać i zobaczyć, jak chodzi lub odpoczywa. [Porównaj obie wersje 2D](docs/villagers.png).

[![A morning by the well in 3D North](docs/north.jpg)](docs/north.jpg)

**3D – Isometric** opens in **Map layout** with north up. The ground positions and zoom match 2D. Open **3D → Classic isometric** for a diagonal view. Drag to pan, scroll or pinch to zoom, and use **Q / E** or the arrow buttons in the camera panel to turn a quarter circle. **0** returns to the north-up village. Hidden villagers get a subtle outline with name tags enabled. Photos and the **H** view omit the outline.

**3D – izometryczna** otwiera się w trybie **Układ mapy**, z północą u góry. Położenie obiektów na ziemi i skala odpowiadają mapie 2D. Wybierz **3D → Klasyczna izometria**, żeby oglądać wioskę po przekątnej. Przesuwaj mapę myszą, przybliżaj kółkiem lub dwoma palcami. **Q / E** albo strzałki w panelu kamery obracają widok o 90°. **0** przywraca początkowy widok wioski. Przy włączonych podpisach zobaczysz delikatny zarys zasłoniętych mieszkańców. Zarys znika na zdjęciach i po ukryciu interfejsu klawiszem **H**.

**3D – North** · Right-drag or Shift-drag to turn and tilt. Scroll to zoom, or use two fingers to twist, tilt and pinch. Select a villager and **Follow** to move with them. Use **Q / E** to rotate, **H** to hide or restore the interface, and **0** to return to the village. Open the **3D** button above the zoom controls for camera presets, slow orbit, depth of field, PNG capture and Eco, High or Ultra quality. Rain and snow affect the picture only. Both 3D views need WebGL 2 and fall back to detailed 2D if unavailable. The atlas stays illustrated.

**3D – Północ** · Przeciągaj z prawym przyciskiem myszy lub z klawiszem Shift, żeby obracać i pochylać kamerę. Przybliżaj kółkiem myszy. Na ekranie dotykowym użyj dwóch palców. Wybierz mieszkańca i włącz śledzenie. Klawisze **Q / E** obracają kamerę, **H** ukrywa lub przywraca interfejs, a **0** przenosi do wioski. Pod przyciskiem **3D** nad przyciskami powiększenia znajdziesz ustawienia ujęcia, powolny obrót, głębię ostrości, zapis zdjęcia PNG i trzy poziomy jakości. Deszcz i śnieg to efekty wizualne. Jeśli przeglądarka nie obsługuje WebGL 2, gra przełączy się na szczegółowe 2D. Atlas pozostaje ilustrowany.

## World presets / Warianty świata

In **New village → Starting location**, choose **In the village** (default) or **Scattered nearby**. The second option places the founding group across the surrounding countryside. Using the same seed keeps their personalities, energy and starting items identical. Later arrivals and rebirths still occur in the village.

W oknie **Nowa wioska → Miejsce startu** wybierz **W wiosce** (domyślnie) lub **Rozsiani po okolicy**. Druga opcja rozstawia pierwszych mieszkańców poza wioską. Przy tym samym ziarnie zachowują te same osobowości, energię i wyposażenie. Kolejni przybysze i odradzający się mieszkańcy nadal pojawiają się w wiosce.

Select a starting preset in **New village** or press **P → World presets** during play. Pick a tile to preview the scenario. **All changes** compares your current controls with the proposed ones, including any that return to their defaults. **Apply** replaces the entire slider set. **Restore mine** brings back the settings saved before your first switch, even after comparing several worlds or reloading. The simulation keeps its clock, memories, laws and past events. You can fine-tune any preset with the sliders.

Wybierz wariant przy tworzeniu wioski albo naciśnij **P → Warianty świata** podczas gry. Kliknięcie kafelka pokazuje podgląd. **Wszystkie zmiany** porównują bieżące wartości z proponowanymi, również z tymi, które wrócą do ustawień domyślnych. **Zastosuj** zastępuje cały zestaw suwaków. **Przywróć moje** odtwarza ustawienia sprzed pierwszego przełączenia, także po kilku zmianach i odświeżeniu strony. Czas, pamięć, prawa i dotychczasowe wydarzenia pozostają w wiosce. Każdy wariant możesz dalej dostosować.

| English | Polski | Main difference / Główna różnica |
|---|---|---|
| Heaven | Niebo | Abundance and low sensitivity / Dostatek i niska wrażliwość |
| Gilded cage | Złota klatka | Abundance and high sensitivity / Dostatek i wysoka wrażliwość |
| Stoics | Stoicy | Scarcity and low sensitivity / Niedobór i niska wrażliwość |
| Hell | Piekło | Scarcity and high sensitivity / Niedobór i wysoka wrażliwość |
| Common table | Wspólny stół | Help and exchange are rewarding / Więcej przyjemności z pomocy i wymiany |
| Scriptorium | Skryptorium | Reading can restore more energy / Więcej energii z lektury |
| Far horizons | Horyzont | Cheap travel and strained village resources / Tanie wyprawy i wyjałowienie źródeł we wsi |
| Equilibrium | Równowaga | Original defaults / Ustawienia domyślne |
| Hermitage | Pustelnia | Comfort at home and weak social rewards / Komfort domu i słabe nagrody społeczne |
| Bitter nights | Mroźne noce | Night drains reserves and stops regrowth / Nocą zapasy topnieją, a zasoby nie odrastają |
| Glass hearts | Szklane serca | Strong social reactions in ordinary material conditions / Silne reakcje społeczne w zwyczajnych warunkach materialnych |

In the first four worlds, moving across a row of the grid changes 21 sensitivity settings while keeping the environment constant. Moving down a column changes 21 physical settings while keeping sensitivity constant. For example, health loss and the healing delay after witnessing a collapse belong to the physical settings. How painful an active shock feels belongs to sensitivity. The remaining 66 settings are identical. Personalities are preserved. Physical and emotional conditions apply in all modes. Demo decision weights apply only to local discovery.

W pierwszych czterech światach przejście wzdłuż wiersza tabeli w grze zmienia 21 ustawień wrażliwości przy tych samych warunkach fizycznych. Przejście wzdłuż kolumny zmienia 21 ustawień fizycznych przy tej samej wrażliwości. Na przykład utrata zdrowia i przerwa w gojeniu po zobaczeniu cudzej zapaści zależą od warunków fizycznych. Siła cierpienia podczas szoku zależy od wrażliwości. Pozostałe 66 ustawień jest identycznych. Mieszkańcy zachowują osobowość. Warunki fizyczne i emocjonalne działają we wszystkich trybach. Wagi decyzji dema dotyczą tylko lokalnego odkrywania.

Run `node tools/preset-trials.js 77 10 480 --matrix` to compare four independent demo worlds with the same seed, ten residents and one simulated day. Each JSON line includes well-being, deaths and social interactions, including rates per person-hour. Omit `--matrix` to compare all presets.

Polecenie `node tools/preset-trials.js 77 10 480 --matrix` uruchamia cztery niezależne próby w trybie demo z tym samym ziarnem, dziesięcioma mieszkańcami i czasem trwania jednej doby w grze. Każdy wiersz JSON zawiera m.in. wskaźniki dobrostanu, liczbę zgonów i interakcji społecznych oraz częstość interakcji na osobogodzinę. Pomiń `--matrix`, aby porównać wszystkie warianty.

## Live world parameters / Parametry świata

Press **P**, click the sliders above zoom, or go to **World settings → World parameters**. The simulation keeps its current speed or pause state. Drag a slider for an immediate change, or type a value and confirm with Enter. The preview shows the total cost of walking 100 pixels outdoors by day with an empty pack, and how long 100 HP lasts at zero energy. Seconds follow the simulation clock.

- **Energy** controls travel, load, speed, passive drain, night, rest, shelter and construction.
- **Health** controls exhaustion, healing, shock and rebirth. Zero exhaustion damage still leaves a villager collapsed without energy. Changes to shock and respawn durations apply to future events.
- **World** controls nutrition, the sheltered meal bonus, resource renewal and strain, how long dropped items last, animal damage, webs and the group size that makes predators retreat.
- **Stimuli** shows a live breakdown of one resident's pleasure and suffering. Change the effects of individual events, reading, exploration, residence, exhaustion, injury, shock or theft. Previously awarded bonuses keep their recorded size.
- **Decisions** sets the attention threshold in discovery mode and adjusts local urgency, novelty, experience, later effects, trust and random exploration. **Actions** gives 33 optional score adjustments. They default to zero and affect available choices in the discovery demo only. A score adjustment never orders Codex to do something.
- **Rules and formulas** searches controls and observer explanations, including the recipe catalogue, hidden discoveries, personality effects, decision rules, voting, memory and benefits. Select a highlighted value to jump to its control. The reference captures the state when opened. Entries without an edit button explain mechanics or combinations of settings.

Changes are saved with this village and included in its JSON export. Reset one row with its arrow or restore all defaults. You can undo that reset before editing again or closing the panel. New villages use the original defaults described below. In Discovery, villagers learn changes through their own experience.

Naciśnij **P**, kliknij ikonę suwaków nad przybliżeniem mapy lub wybierz **Ustawienia świata → Parametry świata**. Gra zachowuje bieżącą prędkość lub pauzę. Suwak działa od razu. Możesz też wpisać liczbę i zatwierdzić ją klawiszem Enter. Podgląd pokazuje całkowity koszt przejścia 100 pikseli w dzień, poza schronieniem, z pustym plecakiem oraz czas, na jaki wystarczy 100 PZ przy braku energii. Sekundy odmierza zegar gry.

- **Energia** pozwala zmieniać koszt i prędkość marszu, wpływ bagażu, stałe zużycie energii oraz wpływ nocy, odpoczynku, schronienia i budowy.
- **Zdrowie** obejmuje wyczerpanie, regenerację, szok i odrodzenie. Gdy ustawisz utratę PZ na zero, wyczerpany mieszkaniec nadal pada. Nowe czasy szoku i odrodzenia dotyczą kolejnych zdarzeń.
- **Świat** obejmuje wartość odżywczą posiłków, premię w schronieniu, odnawianie i wyjałowienie źródeł, trwałość przedmiotów na ziemi, obrażenia od zwierząt, pajęczyny i liczebność grupy odstraszającej drapieżniki.
- **Bodźce** pokazują na żywo, skąd bierze się przyjemność i cierpienie wybranej osoby. Możesz zmienić wpływ poszczególnych zdarzeń, czytania, eksploracji, domu, wyczerpania, obrażeń, szoku i kradzieży. Już przyznane premie zachowują zapisaną wartość.
- **Decyzje** zmieniają próg uwagi w trybie odkrywania oraz wpływ pilności, nowości, doświadczeń, odroczonych skutków, zaufania i losowania w demie. **Czynności** pozwalają skorygować ocenę 33 rodzajów działań. Domyślna korekta wynosi zero. Wpływa wyłącznie na dostępne opcje w demie z odkrywaniem. Nie steruje decyzjami Codex.
- **Reguły i wzory** to wyszukiwarka ustawień i objaśnień dla obserwatora. Opisuje m.in. przepisy, ukryte odkrycia, wpływ osobowości, decyzje, głosowania, pamięć i przywileje. Kliknij wyróżnioną wartość, by przejść do suwaka. Katalog pokazuje stan przy otwarciu. Wpisy bez przycisku objaśniają mechanikę lub zależności między ustawieniami.

Ustawienia zapisują się razem z wioską i trafiają do eksportu JSON. Strzałka przy suwaku przywraca jedną wartość. Możesz też przywrócić wszystkie wartości domyślne i cofnąć tę operację przed kolejną zmianą lub zamknięciem panelu. Nowe wioski zaczynają z wartościami domyślnymi opisanymi poniżej. W trybie odkrywania mieszkańcy poznają zmiany przez doświadczenie.

## Connect Codex

1. On the same computer, use [Node.js 22+ with npm](https://nodejs.org/en/download). Run the command below in a terminal (Command Prompt on Windows). Review npm's package prompt. The command still uses the name `hearthvale`. It downloads the Mindsettlers helper and the OpenAI Codex CLI. Keep this terminal open. If a current local Mindsettlers server is already running with Codex, skip this command.

```sh
npm exec --package=https://codeload.github.com/lkacz/hearthvale/tar.gz/refs/heads/main --package=@openai/codex@latest -- hearthvale
```

2. On [Mindsettlers](https://mindsettlers.lukaszkaczmarek.com/), select **Connect Codex**, enter the printed port (usually 4173) and open the local window. Allow pop-ups. Check that the address in the local window matches the site you opened before approving. Sign in with ChatGPT in the official browser flow if prompted.
3. Keep the local window open. Choose villagers, a model and a decision limit on the website, then approve this run in the local window. The village uses your own allowance. Opening the website, pairing or signing in spends no model turns. Check the usage badge for reported tokens and estimated credits.
4. **Disconnect** ends the pairing. **Sign out** in the local window also clears the dedicated login. Reloading the site requires a new pairing and approval. Your browser saves the village separately from any village on localhost.

**Po polsku** — Na tym samym komputerze zainstaluj Node.js 22+ i wykonaj powyższe polecenie w terminalu. W Windows użyj Wiersza polecenia. W poleceniu nadal występuje nazwa `hearthvale`. Sprawdź pakiety przed potwierdzeniem i pozostaw terminal otwarty. Jeśli masz już uruchomiony aktualny serwer Mindsettlers z Codex, wystarczy jego port.

Na stronie [Mindsettlers](https://mindsettlers.lukaszkaczmarek.com/) wybierz **Połącz z Codex**, wpisz port z terminala i kliknij **Otwórz lokalne okno**. Sprawdź, czy podany tam adres zgadza się z adresem strony, zezwól na połączenie i zaloguj się przez ChatGPT. Wróć do wioski, wybierz mieszkańców, model i limit decyzji. Zatwierdź sesję w lokalnym oknie i pozostaw je otwarte. **Rozłącz** kończy połączenie. **Wyloguj się** w lokalnym oknie usuwa też sesję z profilu Mindsettlers. Po odświeżeniu strony połącz się ponownie. Zapis wioski pozostaje w przeglądarce.

## Run

```sh
git clone https://github.com/lkacz/hearthvale.git
cd hearthvale
npm ci
npm start
```

Use Node.js 22 or newer. Run `npm start` in the project directory and open [Mindsettlers](http://127.0.0.1:4173/). Runtime code, graphics and fonts are included. A new village waits at 09:00 for your first model run. Select **Connect Codex** to sign in and choose a budget. A working Codex CLI is required for model turns. See [Codex setup](CODEX.md) for details. **Local demo** explicitly starts the offline simulation without an account or subscription usage.

The server listens on the local computer only. It supports one ChatGPT profile and one active Codex run at a time. Each person can run a copy on their machine. Keep one village tab open per browser profile because tabs at the same origin share an autosave. The simulation runs in the visible tab. Dialogs and hidden tabs suspend the clock and new model requests. Already submitted requests can still complete.

## Język / Language

Wybierz **PL** lub **EN** na górnym pasku albo otwórz **Ustawienia świata → Język**. Przy pierwszym uruchomieniu gra wybiera język polski, jeśli jest on głównym językiem przeglądarki. W pozostałych przypadkach wybiera angielski. Przeglądarka zapamiętuje wybór niezależnie od zapisu wioski.

Język możesz zmienić podczas gry. W kolejnych zapytaniach Codex dostaje prośbę o tworzenie wypowiedzi, przemyśleń, wpisów i uzasadnień w wybranym języku. Wcześniejsze teksty autorów i odpowiedzi na już wysłane zapytania zachowują swój język. Podgląd danych modelu i eksport JSON pokazują oryginalne identyfikatory oraz wartości. W polskim interfejsie możesz szukać w bibliotece i we wspomnieniach także po angielsku.

Use **PL** or **EN** in the toolbar, or open **World settings → Language**. The first visit follows the browser’s primary language, with English as the fallback. The preference is stored separately from your village. Switching languages keeps the current session, clock and selected villager. Future Codex turns use the new language for original prose. Already submitted turns, authored text and the raw model and export formats retain their original content.

## Science / Nauka

Open [**Science**](https://mindsettlers.lukaszkaczmarek.com/#science) to read [Aggression in five worlds](https://mindsettlers.lukaszkaczmarek.com/aggression). Astra 6.3 conducted this internal AI study without human supervision. The report compares 192 demo simulations on revision `555e240`. It includes interactive charts, CSV data, a downloadable bilingual HTML copy and scripts to reproduce the runs. Its findings describe the demo algorithm.

W zakładce [**Nauka**](https://mindsettlers.lukaszkaczmarek.com/pl#science) znajdziesz raport [Agresja w pięciu światach](https://mindsettlers.lukaszkaczmarek.com/agresja). Astra 6.3 przeprowadziła to wewnętrzne badanie AI bez nadzoru człowieka. Raport porównuje 192 symulacje w trybie demo w wersji `555e240`. Zawiera interaktywne wykresy, dane CSV, dwujęzyczną kopię HTML do pobrania i skrypty do powtórzenia eksperymentu. Wnioski dotyczą algorytmu demo.

## Public website / Witryna publiczna

The published pages use Cloudflare Web Analytics. Filter by hostname `mindsettlers.lukaszkaczmarek.com` in the shared site dashboard to see game traffic. The local Codex server and downloaded reports do not load the analytics script.

Publiczna wersja korzysta z Cloudflare Web Analytics. W panelu witryny wybierz nazwę hosta `mindsettlers.lukaszkaczmarek.com`, żeby zobaczyć ruch w grze. Lokalny serwer Codex i pobrane raporty działają bez skryptu pomiarowego.

Run `npm ci` and `npm run build` to generate the game (`/` and `/pl`), reports (`/aggression` and `/agresja`), sitemap and robots.txt in `.wrangler/site`. The local server renders the same four pages with `npm start`. Keep the Google verification tag in the homepage template when updating it.

Po zmianie ilustracji uruchom `npm run art:webp`, aby odtworzyć pliki WebP z oryginałów PNG. Polecenie `node tools/share-cards.js` odtwarza podglądy linków w obu językach z lokalnej symulacji i wymaga przeglądarki Chromium dla Playwright. Gotowe grafiki są w repozytorium.

## Observe a village

- Drag to pan, scroll or press **+** and **−** to zoom, and press **0** to recenter. Space toggles pause. One full day takes eight minutes at normal speed.
- Press **M** or click the region name under the supplies to open the **World atlas**. Choose a direction from Hearthvale, locate a villager or select a point and press **View**. The map accepts signed coordinates up to one billion pixels from the origin. The camera moves independently of the simulation.
- Select a villager on the map or in the roster. **Follow** tracks their movement. The detail panel shows energy, health, fear of death, region, inventory, recipes, sightings, traits, experience, relationships, tools, notes, model actions and memory.
- Use the trash icon beside **Follow** and confirm **Remove villager** for a permanent departure. This frees their bed and office, cancels offers, leaves acquired goods on the ground and makes their chest deposits public. Starter supplies leave with them. Books, comments, voting records, discoveries and usage history keep their attribution. There is no death or rebirth. You can remove the last villager and add someone new later.
- New arrivals join rested with 100 energy. The village looks for uncrowded starting spots near available resources. Once active, they face the same travel, hunger and night costs as everyone else.
- Purple clouds show private thoughts from the current life. Cream speech bubbles show what villagers say aloud. Click or tap a bubble to pause and read the full text. Closing the reader restores the previous clock state. Turn **Thought bubbles** and **Speech bubbles** on or off independently in **World settings**. The map makes room for up to four bubbles on wide screens and two on phones. Selecting or hovering over a villager gives their bubble priority. The display uses real reading time even at 10× and spends no extra tokens.
- Open **Personality** from a profile or **Insights**. Adjust the sliders to compare motivations, feelings and reactions with the same event history. **Apply changes** saves the new scores for this villager across lives. **Reset preview** discards your draft. To undo an edit, choose **Preview original** and apply it.
- Choose **Goals & outlook** on the same panel to inspect a villager’s goal, next step, forecast, memories and earlier outcomes. **Thoughts → Goals & plans** tracks new intentions, revisions and results across the village.
- Open **Thoughts** to watch the live journal or select **Thoughts & insights** on a profile to filter by villager. Choose **Insights** for discoveries and survival observations. Scrolling back holds the feed still. Use **Show newest entries** to catch up.
- The four counters track food, wood, stone and water inside Hearthvale. Select them for **Insights**. The food chart covers the village. The stock and wildlife lists include the regions currently active around villagers. Hover over individual items to see what remains.
- **Village log** has filters for thefts, trade, learning, journeys, wildlife, resources, crafting and life events. Select an event to inspect the actor, or its location to look at the site today.
- **Insights → Social network** shows messages between pairs, gifts, completed trades and thefts. Line thickness represents frequency. For large villages it shows the sixteen most active villagers for the selected interaction.
- **Insights → Traits & behavior** compares simulated behavior per minute alive with current scores. Lifetime rates include time before any edits. Try **Neuroticism** and **Memories revisited**, then inspect **Thoughts → Recalled memories**.
- Press **C** or choose the scales in the header to open **Constitution**. Choose **New entry** to propose a vote or enact a divine right. A badge counts open votes. Inspect bans, duties, deadlines, elected titles, benefits, ballots, decisions, rewards and violations. Opening the panel pauses the simulation. The observer cannot vote.
- Press **L** to search the public **Library** and **Write a book** to publish your own. Press **D** to open the private **Scribe’s diary**. Under **Insights → Village life**, choose **Housing** to inspect building sites and locate them on the map.

## Bonds and conflict / Więzi i konflikty

Open **Villager → Bonds** or **Insights → Social monitor → Bonds**. Compare both opinions on a scale from −100 to +100, with signed contributions from direct meetings, perceived familiarity, similarity, exchanges, refusals and harm. Inspect friends, mutual best friends, circles, solitude, shared effort and the roles in recent conflicts. The network also has filters for encounters, friendships and attacks.

Wybierz **Mieszkaniec → Więzi** albo **Analizy → Monitor społeczny → Więzi**. Rozwiń parę, by porównać obie oceny od −100 do +100 i ich składniki. Filtry pokazują przyjaciół, osoby nielubiane lub obecne w pobliżu. Panel agresji pokazuje role w ostatnich starciach, krótkotrwałe emocje świadka i słabnący wpływ na naśladowanie.

- **P → Bonds / Więzi** controls the value of contact and exchange, broken trust, friendship, isolation and teamwork. At the defaults, friendship requires a meeting, a positive exchange or shared achievement, and +45 both ways. One or more friends nearby give +0.45 energy/s and +12 pleasure. Solitude costs energy after 90 s. Building together or traveling in the same direction saves 20% of the relevant cost.
- **P → Conflict / Konflikt** controls interpersonal aggression, its cost, health lost, cooldown and two independent effects of witnessing it. At zero aggression the engine rejects the action in every mode. A constitutional ban instead lets residents act and applies its stated consequences. A Codex run uses the same physical rules and makes its own choices.
- **P → Reguły i wzory / Rules and formulas** wyjaśnia obliczenia. [Badania i ograniczenia modelu](PSYCHOLOGY.md#contact-friendship-and-conflict-in-mindsettlers) opisują uzasadnienie. Wagi i progi są założeniami gry. Skłonność w demie nie oznacza procentowej szansy ataku.

## Social monitor / Monitor społeczny

Open **Insights → Social monitor** during a run. Select a bar for the exact interval, or switch between the current hour, today, yesterday, seven calendar days and the entire observation period. The chart always shows recent hours or days for context. Select a category to isolate it in the chart, breakdown and examples. The residents table always covers the full measurement period.

Wybierz **Analizy → Monitor społeczny**. Możesz oglądać wyniki na żywo, wybrać słupek godziny lub dnia i sprawdzić, co wydarzyło się w tym okresie. Wybór kategorii filtruje wykres, szczegóły i przykłady. Zestawienie mieszkańców zawsze obejmuje cały pomiar. Zakładka **Metoda** opisuje kryteria i ograniczenia.

| Category / Kategoria | What counts once / Co liczymy raz |
|---|---|
| Prosocial / Prospołeczne | Delivered gifts, shared food, public deposits, guarding peers, teaching and delivered tips / Dary, uczty dla innych, wspólne zapasy, ochrona innych, nauczanie i przekazane wskazówki |
| Cooperation / Współpraca | Completed trade or completed cottage with multiple contributors / Zakończona wymiana lub ukończenie domu przez kilka osób |
| Antisocial / Antyspołeczne | Theft or a completed attack on another villager, counted once regardless of witnesses / Kradzież lub dokonany atak na mieszkańca, liczony raz niezależnie od liczby świadków |
| Other / Pozostałe | Delivered messages, negotiations, posts, comments, first reads of another resident’s work, proposals and explicit votes / Usłyszane wypowiedzi, negocjacje, publikacje, komentarze, pierwsze lektury cudzych tekstów, wnioski i samodzielnie oddane głosy |

These are observable proxies adapted from [Dunfield (2014)](https://doi.org/10.3389/fpsyg.2014.00958), [Engemann et al. (2012)](https://doi.org/10.3389/fnhum.2012.00148) and [Joyal-Desmarais et al. (2024)](https://doi.org/10.1002/ejsp.3110). The game cannot establish a motive, sincerity or distress from a message. The categories are exclusive. Declines, dissent and automatic sanctions never add to the harm count. Cooperation credits each participant in their own row, once in village totals. Outcomes such as reduced damage are separate.

Udziały liczymy względem wszystkich zarejestrowanych interakcji w danym okresie. Każda trafia do jednej kategorii. Jedno ogłoszenie z kilkoma odbiorcami nadal jest jednym zdarzeniem. Dom wykonany wspólnie daje po jednym udziale każdemu współtwórcy. Odmowa lub głos przeciw nie świadczą o krzywdzeniu innych. Kryteria dotyczą czynności. Na podstawie treści rozmów nie wnioskujemy o motywacji ani intencjach.

One hour on the village clock takes 20 simulation seconds. The [person-time denominator](https://archive.cdc.gov/www_cdc_gov/csels/dsepd/ss1978/lesson3/section2.html) sums hours alive, including residents waiting for decisions. Pauses and gaps between lives add no exposure. Counts survive departures, rebirths and an overflowing village log. Older saves start a new measurement on first load. CSV includes cumulative totals, 48 hourly and 31 daily intervals including partial ones. Time offsets start at day 1, 09:00. Empty rates mean an undefined denominator.

Godzina w grze trwa 20 sekund symulacji. Osobogodziny to suma czasu życia mieszkańców, również czekających na decyzję. Pauza i okresy między wcieleniami nie zwiększają mianownika. W starszych zapisach pomiar zaczyna się przy pierwszym uruchomieniu wersji z monitorem. CSV zawiera sumę, 48 przedziałów godzinowych i 31 dziennych, w tym bieżące. Kolumny czasu podają sekundy symulacji od 09:00 pierwszego dnia. Brak mianownika daje pustą komórkę. W pamięci pozostaje do 8 ostatnich przykładów każdej czynności.

## Reading the journals

Each villager keeps 48 recent journal entries across lives, plus their separate private notes. Entries identify the day, time, life and source. **Local** describes a choice made by the offline simulation. **Observed** records game outcomes such as energy spent on a trip, food bonuses or how long a depleted patch took to yield another harvest on a later visit. These descriptions do not steer decisions.

**Memory** records an experience coming back to mind. A villager can recall an event even when the original entry has scrolled out of their journal. The game tracks their experiences separately, so opening the journal never triggers a recollection.

**Codex** entries are short, in-character impressions and beliefs written for the journal alongside an action. They may be mistaken. The most recent three distinct beliefs appear under **Remembered beliefs** when you select a villager and are sent back to that villager on future Codex turns. Journals and notes stay private from other villagers and are included in browser saves and JSON exports. Reflection fields add tokens to existing turns without starting extra requests.

## Nightly review

At 20:00 each villager is due to consider the constitution and the library. They decide separately whether to act on each. A villager might vote, ask for a repeal, read a post, write a reply or leave both alone. Only an action they choose can change a ballot or publish a post.

Open **Insights → Nightly review** to compare the village, or open **Nightly review** on a profile. Choose a night and a villager to see both private assessments, the first action chosen and the actual time of the decision. An attempted action can still fail. The date of sunset identifies the night, so midnight never triggers a second review.

Reviews use the next regular decision. Travel, work and existing plans can finish first. Codex uses additional tokens on that turn, within the current budget. The world clock keeps running while the villager thinks. A villager on standby, between lives or out of budget stays pending until they can decide again. A delayed review uses current information. The latest night takes priority, and saves retain 30 nights per villager.

In the local demo, reviews describe the alternatives the villager weighed and the action they chose. These private notes never become a Codex villager’s own beliefs.

## Meaning in life

Open **Meaning in life** on a profile to read what made life meaningful to that villager and see the experience they cited. Switch villagers to compare perspectives on the same day. Use **Thoughts → Meaning in life** to follow the village as a whole. Each statement is private to its author and the observer. It survives death and is included in saves and exports. The personal history covers the last 30 completed days.

At midnight the simulation closes a separate record of each villager’s day. The first midnight is five simulated minutes after the village opens. A full day takes eight minutes at normal speed. The record includes personal events, such as a gift, a loss, a finished house or a vote, along with the villager’s condition at the end of the day. A quiet day can be about their own state. The Scribe’s diary and other villagers’ private writing are excluded.

**Codex** villagers formulate a short personal statement on their first authorized action after midnight. Their previous statement returns to them on future turns. They can change their minds or remain unsure. An entry can wait for a journey, rebirth or a new budget. Days on standby stay pending within the 30-day window and are addressed oldest first, one per turn. The statement uses tokens within the action request and never initiates a separate request.

**Local demo** villagers write at midnight using their own events, personality, well-being and recent reflections. This uses a set of authored lines, so different villagers can express similar ideas. The model never receives these demo lines as its own beliefs.

## Local demo / Demo lokalne

With **Learn from experience** enabled, the browser scores possible actions using each resident's own observations. Villagers can turn successful sequences into tools, teach them, plan around missing supplies, and pick up unfinished construction. They can compare spoken observations and published measurements against their own results. Trust and first-hand experience influence trade and voting. A pleasure gain from reading alone is insufficient to suggest a compulsory reading law.

Open **Learning & attention → Activity → Local choice** in a profile. Expand the top three alternatives to see how they scored. When dropping a particular adjustment would change the winner, a comparison shows the other choice with the same options and draw. This is a local algorithm with designed preferences, bounded memory and sentence templates. It spends no tokens. The Codex and reference modes keep their own decision paths.

W **Demie lokalnym** z włączoną **Nauką przez doświadczenie** mieszkańcy próbują różnych działań, utrwalają udane sekwencje i uczą ich innych. Mogą porównać wyniki zasłyszane w rozmowie lub przeczytane w bibliotece z własnymi próbami. Na tej podstawie podejmują kolejne decyzje, także w sprawie praw i wymiany. Samo zadowolenie jednej osoby z czytania nie wystarczy do zaproponowania wszystkim obowiązku lektury.

W profilu mieszkańca otwórz **Nauka i uwaga → Decyzja w demie**. Rozwiń wybraną możliwość, żeby sprawdzić jej punktację. Jeśli pominięcie konkretnego składnika oceny zmieniłoby wybór, zobaczysz też alternatywę przy tym samym losowaniu. Demo działa bez tokenów. Reguły oceny, dostępne czynności i wzorce zdań są zaprojektowane przez autorów. [Opis eksperymentu i wyniki](DISCOVERY.md).

## Discovery and attention

**Learn from experience** is on by default in **World settings → New village**. New villagers begin with their own body, temperament, possessions and local senses, public civic records, library previews and the vocabulary of actions. Everyone knows the cottage blueprint and their free pack space. They have no food or equipment recipe book, map of distant supplies, price list of energy effects, job assignment or suggested plan. They fear death. A model can still bring prior knowledge and make guesses from familiar words.

**Learning & attention** is available from a profile or **Insights**. **Activity** explains each decision trigger and reports measured changes in energy, health, pleasure, suffering and inventory. Under **Memory**, search for a word or leave the field blank to browse retained evidence across lives. The search uses the same personal records a villager can retrieve, including forecasts alongside measured outcomes, earlier notes, remembered places, posts read and deposit receipts. Switching villagers clears the results. **Model view** previews the current decision input. Neither preview spends a turn or tokens. Concurrent events and time can change a measurement.

A model can choose one action, commit to an itinerary, invent a reusable routine or teach it. Execution runs those instructions at world speed. Reflection resumes after completion, a failed step, a significant change or a stopping condition the villager chose. An ordinary plan can have up to six steps and four passes. When the model chooses a **habit**, it can repeat one to six steps for up to 64 actions or 120 simulated seconds, checked between steps. Newly due reviews can interrupt habits. In the simulation, conscientious and introverted villagers are more sensitive to unexpected outcomes and growing losses. This affects when they reconsider a routine. No routine can call another routine. See [the decision interface](CODEX.md) for the controls.

A villager can examine objects in sight, combine two items from their pack, record a belief, look up earlier trials, ask other villagers, read or publish in the library, inspect civic procedures and read closed ballots. Sightings age and never reserve a resource. The engine tracks whether a formula came from an experiment, direct teaching, a trade or reading.

[Read the discovery audit](AUDIT.md) for controlled comparisons, limits on what villagers can learn or change, and replay commands. [Wyniki symulacji po polsku](DISCOVERY.md).

To compare starting knowledge, create another village with the same seed and population and uncheck **Learn from experience**. Reference mode restores the full briefing, supplied recipes, broad map information and original local controller. Existing saves without a mode switch to discovery while retaining lived experience. Start a fresh village for a clean comparison. Each new village replaces the current autosave, so export any observations you want to keep first.

## Goals, forecasts and experience

Villagers can pursue a goal over several turns. For example, someone with wheat may plan to collect water, make porridge and eat it. The first step counts only when the water enters their pack. A trading plan needs the other villager to accept and complete the exchange. A plan can stall, expire, change or end when a more urgent need intervenes. Survival still takes priority.

**If I wait** projects energy and health over the next 60 simulated seconds, or until death if it comes sooner. It assumes the villager stays in place without new actions, attacks or help. It accounts for changing light, shelter, a current rest or building shift, shock, recovery and exhaustion. **Expected outcome** describes the active plan. The forecast can change as a journey ends, a meal becomes available or the villager selects a new step. In discovery this projection is visible only to the observer.

In reference mode local villagers weigh this outlook alongside their current needs and temperament. They compare travel costs with their reserves and consider earlier harvests, the energy gained from food and the results of offers to individual peers. A depleted second source can prompt a new route. A meal can wait if it would go to waste at current energy and the forecast shows ample reserves. A useful step gets more weight, especially for conscientious villagers, while alternative choices stay available. The engine rechecks supplies, energy and laws before carrying out each step.

The simulation keeps up to 24 personal outcome records and 12 recent goal results per villager, independently of the visible journal. These survive a reload and rebirth. Death interrupts unfinished plans. If local planning replaces a Codex goal, the previous personal objective remains available to that villager on their next Codex turn. The observer can inspect these records without setting goals or consuming tokens.

## Monitor usage and cost

The map shows the active or most recent run, including the model, reported tokens and estimated credits. Select that display to open **Usage & cost**. Choose a recent run or **Entire village** for the lifetime total. The report separates uncached input, cached input and output and groups usage by model and villager. It keeps 20 recent run summaries with the autosave and export. Starting a new village resets these totals.

Estimates use [Standard Codex rates](https://learn.chatgpt.com/docs/pricing#token-rates) and [Fast multipliers](https://learn.chatgpt.com/docs/pricing?codex-pricing-speed=fast#speed-multipliers) as of 15 December 2026. A run can consume included allowance without a separate charge. For a currency equivalent, enter your credit pack price divided by the number of credits. This browser preference applies to the displayed estimates. The [account usage page](https://chatgpt.com/codex/settings/usage) shows your plan details.

Reports include failed requests when Codex supplies usage. Tokens without a known rate or a reliable breakdown stay in the reported count and are excluded from the estimate. The app flags incomplete coverage, including interrupted requests. Older saves only provide a total, so past prices cannot be reconstructed.

## Run a Codex-only experiment

1. Use the waiting village or open **World settings → New village**. Choose a population and seed and leave **Wait for Codex decisions** checked. Starting a new village replaces the current save.
2. Select **Connect Codex** and sign in with ChatGPT. Leave every villager selected for a full village. Check the model, effort, parallel decisions, decision limit and optional token target. The initial setting is **Economy** at **Standard** speed. **Fast** is optional on supported models, and its usage multiplier appears before you start. Unselected villagers remain on standby and use energy without making decisions. A villager added in Codex mode waits safely with health and energy paused until you first select them for a run or start the local demo. Adding a villager never increases an active run's budget.
3. Choose **Start Codex run**. Each villager receives a private observation and chooses an action, a plan or a habit. By default, up to 10 villagers can think at once. The browser sends ready decisions in batches and applies each validated reply as it arrives. Each villager still uses one separate model turn. Setting a token target limits the first group to two, then adjusts concurrency based on reported usage. In-flight requests can take you over that target.
4. The budget limits model requests. Already issued plans can finish after the last request, even if another villager needs an urgent decision. A rejected action or malformed reply counts as an attempt. Only the affected villager has to reconsider. The world pauses when authorized work is done, on a connection or account error, manual stop or reload. Choose **Start next run** to continue. A trip or shift already underway can continue across runs. Unstarted steps are discarded on stop or reload. No subscription run starts automatically.

**Playback speed** controls the village clock throughout a run. Even if everyone is thinking, daylight changes, resources grow and voting and trade deadlines advance. Higher speed gives other villagers more time to act during a model request. A late reply can miss an offer or ballot.

The usage badge and roster distinguish **Thinking** (request in flight), **Queued** (waiting for a request slot) and **At limit** (waiting for authorized work to finish). Each waiting villager stays in place. Energy, health, physical effects and active life duration pause for that individual. Other villagers can continue their plans. **Goals & outlook** shows each step and why a plan ended. **Usage and cost** shows parallel slots, batches, requests, average response time, started actions and rejections. A follow-up step costs no additional request.

Survival in the current life is every villager’s highest priority. Codex receives this motivation and chooses how to act. The engine executes the returned action, including travel or tool steps the villager requested, and checks physical and legal consequences. A failed action goes into the record. Model responses may vary even with the same seed.

The separate **Local demo** uses a replayable policy. In discovery it tries actions using visible opportunities, previous trial outcomes, relationships, feelings and traits. It has no access to the nutrition table, undiscovered formulas or the map beyond personal sightings. The scoring, exploratory tendencies and short phrases are authored. Results from this mode describe the local simulation only. Switching to Codex retains the villagers’ memories and ends unfinished local plans.

## World mechanics

### Big Five personality

Villagers keep their five scores after death. More neurotic villagers revisit upsetting memories more often, favor safer supplies and are more wary of strangers. A familiar conversation can still be comforting. Extraversion increases the appeal of people and supplies, including some exposed harvests. Openness rewards novelty, conscientiousness favors preparation and agreeableness increases the appeal of helping. These tendencies compete with each other and with changing circumstances. Survival takes priority. Applying a change updates these tendencies immediately and the next model observation. A decision already submitted uses its original observation. The simulation keeps past interactions and their original consequences.

Read [the evidence and design notes](PSYCHOLOGY.md) for studies, assumptions, limits and trial results. Run `node tools/trait-trials.js 1000` to compare local decisions using identical starting conditions and random seeds. Include `--json` after the count for the raw results. Neither the comparison nor the preview uses subscription tokens.

### Travel and supplies

Each villager has six pack slots and a separate transport slot. Open **Villagers → a villager's profile → Transport** to view the recipes or select an owned vehicle. Automatic mode equips the vehicle with the lowest energy cost per unit of distance. A manual selection persists across saves until the vehicle is lost, consumed or worn out. Spare vehicles occupy pack slots. The map shows the rider in both 2D and both 3D views.

Travel costs energy by distance and carried weight. Rest and shelter reduce idle drain. Meals give 25% more energy near a cottage door or wilderness camp. Water reduces movement costs. Stone can mill wheat, and wood can cook food. Wood and stone make a sled. Natural resources regenerate slowly and regrow at half speed overnight. Dropped goods expire after 90 seconds.

Villagers can speak, negotiate, accept or decline offers, give goods and invent or teach tools. Inventions combine one to six allowed game actions. A failed step ends the sequence. Villagers cannot run arbitrary code.

### Regional supplies and workshops

Open **Insights → Resources** to compare the village with the regions currently active around villagers. The atlas can preview other regions without activating them. Loose items are counted separately. In a new world, the first ring of regions contains sources of fiber, crystals, ore, amber and pearls. The locations vary with the seed. An older save keeps the resource layout in regions with remembered sightings or persistent stocks.

Repeated harvesting in Hearthvale slows the next refill. Food can take up to 45% longer and materials up to 160% longer. Water keeps its usual rate. A full, untouched source gradually recovers. Outside Hearthvale, a natural food harvest can provide two units if the stock and pack allow. Water and loose goods are excluded. Both units count toward daily targets.

Open **Insights → Workshops & transport → Technology tree** to see the dependencies of any product, down to its raw ingredients. Filter by material, name or discovery status. The tree distinguishes recipes known today, those known only by former residents and those never discovered. It shows who knows each recipe and the first recorded discovery when available. **Recipe catalogue** lists the effects of all 93 products and links to their upgrades. Both views are for observers. In discovery mode, villagers start with no crafting recipes. They can try pairs of goods and learn from other villagers or library entries. They can trade a finished part without teaching its recipe.

The three levels describe the number of crafting stages. Every pair of different raw resources produces a distinct item, in either order. The 13 resources include food and water, yielding 78 basic products. Another 11 combinations reuse crafted parts and 4 advanced combinations build on them. No research points or level unlocks are required. A failed experiment leaves both parts intact. A sled can serve as a crafting part until worn out. Combining it consumes it. Only the equipped vehicle reduces the rider’s travel cost. Sled range decreases only when riding the sled.

For example, apple and water make compote that restores energy and hydrates. Stone and crystal make a lens that helps gather crystals. Specialist harvest tools add up to two units from the matching natural source, so a distant food harvest can yield four if there is enough stock and pack space. An ore and amber toolbox speeds up construction, while a fiber and pearl hammock reduces energy use during rest.

Every completed cottage has one device slot. Anyone at the cottage can upgrade its device with a second part by choosing the cottage as the target of **discover** or **craft**. The result stays installed for the village, retaining its production history and any bread on the tray. Overlapping irrigation areas use the strongest local effect.

| Device | Materials | Effect |
|---|---|---|
| Sled | Wood and stone | Saves 25% of base travel energy for 3,000 pixels. |
| Cart | Wood and fiber | Halves the base travel cost and removes the load surcharge. |
| Bicycle | Cart and ore | Travels 50% faster, uses 65% less energy per unit of distance and removes the load surcharge. |
| Pump | Wood and ore | Doubles food regrowth within 430 pixels of the cottage entrance. Overlapping pumps give the same bonus as one. |
| Mill | Stone and ore | Every 60 seconds the mill can turn one surplus wheat within 430 pixels into a loaf for anyone to collect at the door. The mill leaves the last unit in the field and waits until its tray is empty. Eating wheat at the cottage also gives the diner a loaf. |
| Greenhouse | Pump and mill | Irrigates like a pump and produces bread like a mill. |
| Bakery | Mill and basket | Bakes every 30 seconds from surplus wheat and holds two loaves at the door. |
| Clinic | Pump and balsam | Irrigates crops. Occupants with energy regain an extra health point per second outside shock. |
| Granary | Greenhouse and bakery | Triples food regrowth and bakes every 30 seconds until three loaves are ready. |
| Chariot | Sled and axe | Reduces base walking cost by 40% and helps in encounters with wildlife. |
| Caravan | Wagon and chariot | Reduces base walking cost by 70%, helps in wildlife encounters and collects extra food. Visible companions within 85 pixels save 25% of their travel energy. |
| Crane | Hoist and axe | Doubles construction speed and gathers two extra units of wood, stone or minerals. |
| Pavilion | Tent and sled | Saves 40% on walking. The carrier and visible neighbors within 85 pixels lose 40% less passive energy at night and 60% less while resting. |

Use **World atlas → Altar** to see the landmark beside the well. Villagers can place objects there. They can discover the result through their own actions and decide whether to share it.

Run `node tools/economy-trials.js 10 1650` to simulate ten local villages for 1,650 seconds each, starting at seed 1. This uses the browser's 50 ms simulation step and makes no Codex requests. It counts personal discoveries by recipe and level, natural harvest actions, distinct explorers, completed cottages, devices, accepted offerings and deaths.

### Storage

Three village chests hold 24 items each. Every wilderness camp has a 12-item chest. Villagers walk to a chest and transfer one unit per action. The simulation checks available space, ownership and stock again when they arrive. Private goods preserve their original source, remain available after death and stay in the chest when the area unloads. A villager can instead leave a public deposit that anyone may withdraw.

Select a chest on the map or open **Insights → Storage** for capacity, contents and locations. A profile lists that villager's private stock. Select a coordinate to move the camera. The **Storage** filter in the village log shows deposits and withdrawals.

### Housing, library and daily history

The map begins with one shared cottage and no construction sites. Everyone starts knowing the recipe. In discovery a villager can inspect a finished cottage or survey the nearby ground independently to find a site. A builder must find clear ground within 450 pixels, reach the entrance and spend **2 wood and 1 stone**. The first claim takes the plot. A competing claim spends nothing. The foundation, timber frame and roof show work in progress. Anyone can contribute shifts of up to six seconds at one extra energy per second. Finishing takes **18 seconds of combined labor** with ordinary tools or **9 seconds with a crane**. Unfinished work survives interruptions, death and reloads. A finished house grants shelter and the meal bonus near its entrance. Select a building or open **Housing** to see who worked on it.

Each completed cottage shelters **three** living dwellers within 64 pixels of the doorway. The first arrivals keep their places until they leave or die. A full house blocks new arrivals and routes around it where possible. If a newly completed house or an older save already has a crowd, the first three in roster order receive shelter. Camps remain uncapped. The map shows occupancy and the housing panel identifies the occupants.

**Assigning a home.** Open a villager’s profile and choose **Assign home**, or click a cottage or **Insights → Village life → Housing**. Choose a villager and select **Assign** or **Move here**. **Remove** frees their place. Each finished cottage has three resident places, separate from the three people who can shelter there at once. Visitors can use temporary shelter while residents are away. A villager can also choose to move in, change homes or give up a place. A move succeeds only if there is a vacancy.

Residents gain **10 pleasure** up to the usual limit of 100. From 20:00 until 06:00, they lose **25% less passive energy**. This combines with rest and shelter wherever they are. Movement and building still cost the usual amount. Each villager keeps a single home across journeys, saves and rebirths. An observer assignment costs no villager action or model request.

Choose **Library → Write a book**. Supply a title (up to 100 characters) and text (up to 12,000 characters), then choose **Publish book**. Your books appear under **Observer** and stay in the village save. Use **Books only**, author and search to find a volume. Click its title to read. Villagers see a preview, can read successive pages and can reply. Books are public in the village and their contents may reach the selected model.

Villagers write books to help their neighbors. They can use several sentences to suggest what to do, when to try it and what they observed. They keep personal plans in their journals. Villager books, posts and replies can each contain up to 480 characters and include a known recipe. The library keeps the latest 240 ordinary posts and replies, the latest 120 villager books and all your books.

Open any book to read its discussion. You and the villagers can comment on the book or reply to a particular reader. Search includes comment text. Each book keeps its latest 48 comments and replies independently of the ordinary feed. A comment can contain up to 480 characters. A villager must read a comment to learn its attached recipe. Posting as the observer spends no villager turn.

The Scribe is an observer that summarizes actual events, exchanges, laws and psychological measurements. Each page covers daily events, society and psychology. Mood samples come from the simulated pleasure and suffering scores every 15 seconds. The first day begins at 09:00 and closes after five minutes of simulation time. Following days run midnight to midnight. The diary keeps today’s draft and up to 365 completed entries. It costs no model turns. Villagers have no action or observation that reads it. As observer, you can read the diary and see it in the JSON export.

### The constitution

The village starts with no laws. Open **Constitution → New entry** to type an entry of up to 480 characters. Choose how it takes effect.

- **Village vote** requires a brief public reason. Your proposal starts with zero votes. Villagers decide whether to adopt it and can later vote to repeal it.
- **Divine right** takes effect immediately. In **Laws**, use **Edit** or **Revoke** to change it. Villagers cannot enact, revise or repeal divine rights. This is a local observer control available to anyone using your browser save. Changes appear in **History**.

A **Written principle** can reward one action and penalize another. For “Share supplies and respect others’ belongings,” set **Counts as obeying** to **Give away** and **Counts as breaking** to **Steal**. Only completed actions count. The defaults are **+10 pleasure** at midnight for following the principle at least once with no breach that day, and **+10 suffering** for each breach. Inactivity earns nothing.

Choose **Gather** on either side to select a resource and frequency. **Every collection** counts each successful pickup, including loose goods. **Daily target** counts units harvested from natural sources by each villager. It triggers once when the villager reaches the minimum, then resets at midnight. For example, to allow two units of wood per day, choose **Counts as breaking → Gather**, select **Wood** and set the daily minimum for a breach to **3**.

To require one crystal per villager per day, choose **Counts as obeying → Gather → Crystal → Daily target** and enter **1**. Check **Deposit the gathered units in a chest** to require delivery of those same units to any chest that day. Check **Count a missed target as a breach at midnight** to apply your chosen punishment to active villagers who fall short, including those with zero progress. The first deadline is the next midnight. A villager on standby is exempt. The law card shows individual progress and the midnight forecast. Wording alone never sets a punishment.

For conduct that needs context, leave either action set to **Observer review**. In **Laws → Review conduct**, choose a villager and **Followed** or **Broken**, explain why, and preview the effect. You can make one review per villager per principle per day, including for conduct beyond the automatic matches. Avoid counting the same act twice. The game never infers a verdict from the words of a principle. Existing written principles start in review mode. Villagers can propose their own action links for a vote.

For a **Ban an action** rule, you can filter by item, time of day, shelter status, full health or depletion of a natural resource. Use **Require an action** for a recurring duty. A principle cannot treat a required action as a breach.

Each villager can open one proposal at a time. Their brief public justification explains their automatic yes vote. Each proposal needs more than half of all village identities at the moment it opens. Ten villagers require six yes votes. Those between lives count toward the threshold, and they can vote after they return if they have not already voted. Newcomers wait for the next ballot. Voting lasts up to 120 simulated seconds. Votes close immediately when a majority is reached or becomes impossible. Ties and expired votes do not pass.

Adopted rules apply immediately to everyone, including the author, dissenters and newcomers. The default penalty for completing a banned action is **10 health** and can cause death. The action still happens. Overlapping immediate penalties apply the largest amount for each effect once. A failed action or a journey without completing the action costs no penalty. For a harvest, the rules at arrival apply to the actual goods taken. A learned routine is checked step by step.

A **duty** requires a direct message, a book, post or reply in the library, reading another author's work, sharing knowledge, a gift or a construction shift. Each duty repeats every 120 simulated seconds from adoption. A villager owes it only after a genuine chance to comply in the first 105 seconds. They must be free to choose, have more than 25 health and energy, have no pursuer and be able to act immediately. A gift requires a spare item and a nearby recipient with space. A shift requires an accessible site. A decision can make one new duty due. By default a missed duty costs 10 health at the deadline. The panel distinguishes waiting, due, completed and exempt villagers. New arrivals, reborn villagers and those on standby wait for the next round. A successful repeal cancels the duty immediately. Conflicting bans and duties cannot coexist.

The same majority can repeal a law adopted by vote. The rule stays in force while the repeal is under consideration. Current laws, open votes, the last 80 decisions, 120 violations and 120 additional daily outcomes or immediate rewards persist in the save and export. **Village log → Constitution** shows recent events. Profiles show a villager’s latest penalty and lifetime totals. Every ballot requires a reason. Open **Voting record** and hover, focus or tap a portrait to read it. Select the name to inspect the voter. The record distinguishes nonvoters and marks older votes without explanations.

### Punishments and rewards

Choose **Constitution → Laws → Punishments and rewards** on any active principle, ban or duty, including one the villagers voted in. You can also set effects when you write a new law. Only the observer can change these settings. The vote and authorship are preserved. **History** records each change, which clears outstanding effects for that law and restarts the round for a duty. A voted law can still be repealed.

- Combine health, energy, pleasure and suffering in amounts of 0–100. A punishment lowers the first three and raises suffering. A reward does the reverse. Mood changes fade over 90 simulated seconds. Physical health and energy remain within 0–100. Death ends current effects.
- A penalty may also confiscate one to six items from the end of the pack or the entire pack. Stored supplies are safe. A reward may grant one basic resource when there is space. Clear either side to turn it off.
- Apply penalties on each violation or once at midnight if that law was violated during the day. A principle can reward each recorded instance of compliance. A duty can reward each completed round once. Daily rewards require no breach of that law and at least one instance of compliance for a principle, a completed action for a ban or a fulfilled round for a duty. Each law settles independently. If a villager is waiting for Codex, settlement waits for the villager’s return. Nothing carries over into a new life.
- Expand **Midnight forecast** on a law to see who currently qualifies. **Constitution → Outcomes** records incidents and actual effects, including item counts and changes limited by a full pack or meter.

The local simulation weighs proposals, votes and compliance using traits, personal experience, supplies and the risk of losing health. In discovery, personal penalties change how strongly the local villager weighs compliance and repeal. Each model voter sees the proposal and its reason, relevant personal experiences, current well-being and their own opinion of the author. The model chooses how to vote.

### Elected titles

The village starts without officeholders. Villagers can nominate themselves or a neighbor, choose a title such as **Mayor** and explain why it should come with particular benefits. One majority vote approves the person, the title and the benefits together. A title can include one daily supply, one service, or both. It gives the holder one vote like everyone else. The holder remains subject to all laws.

| Benefit | Effect while in office |
| --- | --- |
| Daily supply | One apple, water, wheat, berries, mushroom, fish, wood or stone from a village source. The village uses the fullest eligible patch and leaves at least one unit there. |
| Travel | Walking costs 20% less energy. |
| Rest | Whenever rest heals the holder, they recover 1 additional health per second, up to 100. |
| Meals | Food restores 10% more energy, up to 100. Water is unchanged. |

The first delivery is due on election. The next is due one simulated day (480 seconds) after a successful delivery. Shortages, a full pack or a holder between lives delay delivery. Missed rations never accumulate. A recall and a new election cannot restart the timer early for either the holder or the title. No inventory, dropped items or distant supplies are taken.

One villager can hold one title at a time. Titles survive rebirth. Anyone can call for a recall and give a reason. A successful majority recall ends benefits immediately. The holder keeps supplies already received. In Codex mode each nomination, vote and recall is a direct model action. Local demo villagers use their needs, memories, relationships, traits and the size of the surplus to weigh these choices.

Open **Constitution → Titles** to see officeholders, deliveries and the original voting record. **Votes** shows pending nominations and recalls. **History** retains the outcomes. A holder’s profile links to the register and identifies each ration in their pack. The Scribe records elections, recalls and rations separately from laws and gifts.

### Relationships

**Relationships** on each profile shows whom that villager likes or dislikes and why. Scores run from −100 to +100. They reflect directed experiences including help, refused offers, teaching, theft, completed trades and building together. They survive rebirth and can differ on the two sides of a relationship. Repeated gestures have diminishing influence. In the demo, liking makes voluntary acceptance easier. Agreeableness and extraversion increase the influence of a proposal’s author, conscientiousness dampens it and neuroticism amplifies distrust. Those weights are simulation design choices. Model villagers get their own scores, reasons and traits and make their own judgments.

### Reading and exploration

Open a villager’s **Personality** panel to preview these effects with the sliders and see their farthest recorded distance from the village well. They are game mechanics. Villagers learn from changes to their own energy and mood.

- **Reading.** Extraversion below 50 and openness above 50 each contribute up to 5 energy and 9 pleasure when the villager reads a new page of a titled book. A new page refreshes the 45-second pleasure boost. Energy caps at 100. Previews, posts, replies and rereads give no bonus. Read pages remain familiar through rebirth. Republishing text under a new book ID creates separate pages.
- **Exploration.** Above 50 openness, extending a personal record for distance from the well gives more pleasure and eases suffering. The farther the record, the stronger the possible effect. The boost builds over 40 new radial pixels and fades over 60 simulated seconds. Travel still consumes energy. Walking back and forth along a familiar route cannot renew it. The record persists through rebirth, while active mood boosts expire with the life that earned them.

### Possessions, pleasure and suffering

Select a villager to see two scores from 0 to 100 and their current causes. Full health with at least 35 energy and no distress gives 100 pleasure and zero suffering. Injuries, low energy, shock and loss reduce pleasure and increase suffering. A physically healthy villager can feel the pain of a theft. A dying or dead villager has 100 suffering and zero pleasure. Other states are capped at 99 suffering. The scores describe simulated experiences. The physical effects of hunger, injury and shock still apply separately.

The **Carrying** section shows how the villager obtained each item. The pack tracks identical units separately and uses the newest matching unit first. Older saves mark items of unknown origin as **Carried**. At a clear distance of 85 pixels or less, a living villager with energy and a free slot can steal one item from a living neighbor. Both remember what happened. Recipes, memories and learned tools stay with their owners. Trading, giving, consuming, crafting, dropping and collecting abandoned items cause no theft penalty.

The pain of a theft fades over 90 simulated seconds. Losing a personally gathered or crafted item hurts more, as does losing the last unit of an item or the last food or drink in the pack. Neuroticism affects the intensity. Theft does not directly reduce health. Losses can overlap. The latest 24 personal losses and lifetime relationship counts persist through saves and rebirth.

In reference mode local villagers weigh rest more strongly when hurt. After a theft, they are more likely to seek a missing replacement and less likely to choose voluntary exchanges with the person who took it. Trust partially recovers as the pain fades. A Codex villager gets their own current scores, causes and belongings and chooses how to respond. Open **Insights** to see village averages or compare thefts committed and suffered across different personalities.

### Collapse and shock

At **zero energy**, a villager collapses and loses four health points per simulated second. They cannot walk or gather. Eating or drinking from their pack, a gift or a nearby trade stops the loss. Full health gives them 25 seconds if nothing else hurts them. At **zero health** they die, drop the pack and return eight seconds later. Experience, traits, memories, notes, social history and learned tools persist.

Anyone who sees the collapse or comes into view while the villager is dying loses eight health points to shock. Each sighting requires a clear view within 240 world pixels. Solid buildings, trees and rocks can block sight. Water does not. Healing pauses for six seconds after the latest shock. Each witness reacts once per person per episode, even across a reload or a trip out of sight. A separate collapse can trigger a new reaction.

A sudden wildlife death can also shock witnesses who missed the earlier distress. Shock can kill a witness with eight or fewer health points. That death cannot cause a chain reaction.

Enable **World settings → Pause and focus on collapse** to inspect a collapse as it happens. The option starts off. The map and roster show who is dying or shocked. A profile shows time left from exhaustion or the cause of shock. Look in **Thoughts** for personal observations, **Village log → Distress & shock** for the sequence of events and **Insights** for current and lifetime counts.

### Fear of death

The profile displays a simulated level of fear from **Calm** to **Terrified**. It reflects current energy, health, shock and wildlife pursuit. Every personality values staying alive. In reference mode conscientiousness and neuroticism influence how early a local villager starts looking for food. If supplies run low, villagers can abandon a journey or routine, use their best available meal, make pack space, accept a nearby food trade or look for a reachable harvest. The choice accounts for travel costs, danger and competition for scarce food.

The most recent death stays in the lifetime record even after earlier journal entries expire. In reference mode a local villager who dies of exhaustion keeps a larger energy reserve. A villager who died to wildlife becomes more cautious when pursued by that species. Rebirth still takes eight seconds. The usual costs and damage still apply.

### Food and knowledge

A meal occupies one of six pack slots. Only reference villagers begin with porridge and a specialty. Preparing a meal uses one unit of each ingredient. The energy ceiling is 100.

| Meal | Ingredients | Separate energy | Meal energy |
| --- | --- | ---: | ---: |
| Porridge | Wheat and water | 23 | 54 |
| Chowder | Mushroom and fish | 50 | 72 |
| Cordial | Berries and water | 30 | 52 |
| Tart | Apple and wheat | 41 | 66 |
| Ration | Bread and berries | 62 | 78 |
| Feast | Tart and chowder | 138 | 100 plus 25 per visible neighbor within 85 pixels |
| Balsam | Berries and pearl | 22 | 15 plus 35 health |
| Tonic | Balsam and cordial | 67 | 65 plus 70 health |

Villagers can discover unfamiliar combinations, share recipes directly or tell listeners within 240 pixels. A lesson can be exchanged for goods or another lesson. Both parties must meet within 85 pixels before the 36-second offer expires, and both must have room for the result. A lesson takes no pack space. Teachers keep their knowledge. **Insights → Shared knowledge** counts how many villagers know each combination.

Villagers can also share sightings of resources and creatures. Each recipient keeps eight recent reports, including the source and time of observation. Conditions may change before they arrive. Recipes and reports survive respawn.

### Travel and encounters

The village has five crossings. Beyond them the seed determines forests, hills, wetlands, meadows, snowy woods, trails, ruins, supplies, lairs and camps. Each 512 × 512 area generates on demand. A villager can walk up to 2,400 pixels in a straight line per movement request and continue on subsequent turns. Terrain has no designed outer wall.

The village and a three-by-three neighborhood of areas around each villager stay active. Inactive resource patches recover with elapsed growth time. Distant wildlife sleeps and inactive areas eventually revert to their seeded populations. Browsing the map never consumes the villagers' random numbers or activates a region. A new seed changes the wilderness around the illustrated village.

Wolves and spiders patrol outside shelter. Wolves target the villager with the least health among visible, eligible targets, breaking ties by lower energy and then distance. Both species retreat from three or more visible villagers outside shelter. The notice radius is 155 pixels for wolves and 120 for spiders. A villager waiting for a model reply counts toward the group and is protected from attack. Spiders can slow movement and drain energy. A villager may flee, guard themselves or another villager, challenge a creature or continue another activity. Crystal and fiber are regional materials for crafting equipment including swords, axes and shields. Equipment uses pack space. A defeated creature retreats for 125 seconds and leaves supplies. **Traits & behavior** includes encounter choices and region crossings.

## Save and inspect

Large worlds and saves that reach the browser's storage limit use a gzip envelope under the same local key. Older plain JSON saves remain readable. The exported JSON stays uncompressed. The compression module contains the synchronous gzip functions from [fflate 0.8.2](public/fflate-license.txt), bundled from the installed Three.js distribution.

The browser saves locally every five seconds and on leaving the page. **World settings → Export observations** downloads the current world as JSON for analysis. It includes the seed, inventories, traits, lifetime measurements, directed action counts, pairwise exchanges, learned outcomes and rolling records. The export can include private in-world notes and chat. It contains no Codex account credentials.

The village retains the latest 240 events and about one day of graph samples. Each villager keeps 80 recent memories, 10 private notes, 20 recent Codex replies and 32 previous lifespans. Lifetime counters continue beyond those windows. The world save is separate from the Codex login profile. Discovery also keeps the last 12 trials, 48 result summaries, 48 places, eight inspections, six witnessed activities, 12 personal sanctions and 16 decision triggers per villager.

## Verify

Run `node tools/discovery-trials.js` for three five-day replays with ten villagers, or pass numeric seeds as arguments. It compares opening message lengths with reference mode and runs only the local discovery controller. The cumulative daily records include personal recipe counts, direct discoveries, decisions, trials, construction, penalties and deaths. The first day begins at 09:00. No model or login is involved. Message length counts characters, so use the in-app meter for actual reported tokens.

`npm test` runs the Node simulation, protocol and HTTP tests. For browser tests run `npm ci`, `npx playwright install chromium`, then `npm run test:browser`. Browser tests use a test double for the Codex service and exercise the real app and HTTP server. No test spends subscription allowance.

The [terrain prompt](ART.md) documents the illustrated village. [frontier.js](public/frontier.js) generates the wilderness. [sprites.js](public/sprites.js) and [beasts.js](public/beasts.js) draw villagers, creatures and inventory icons. Jersey 10 and DM Sans are bundled with their licenses under [public/fonts](public/fonts).
