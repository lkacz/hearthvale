import {parameter} from './parameters.js'
import {moodParameters,reactionsByKind,reactionKey,traitLabels} from './mood-parameters.js'
import {BOOK_SECONDS,EXPLORATION_SECONDS} from './comfort.js'
import {LOSS_SECONDS,LAW_MOOD_SECONDS} from './experience.js'

const sources={
  company:['Friends nearby','Obecność przyjaciół'],
  witness:['Witnessing violence','Obserwowanie przemocy'],
  collapse:['Collapse or death','Zapaść lub śmierć'],
  health:['Current health','Bieżące zdrowie'],
  energyPain:['Fatigue','Zmęczenie'],
  lawReward:['Constitutional reward','Nagroda za przestrzeganie prawa'],
  lawPenalty:['Constitutional penalty','Kara za złamanie prawa'],
  bookPleasure:['Reading','Lektura'],
  explorePleasure:['Exploration','Odkrywanie świata'],
  limits:['Caps and rounding','Limity i zaokrąglenia']
}
export function sourceLabel(key,lang){
  return (sources[key]||moodParameters[key]?.label)?.[lang==='pl'?1:0]||key
}

// Observer-only reference. Values reflect the current world, including a
// draft preview passed in by the parameter editor.
export function moodReference(w,lang){
  const pl=lang==='pl',i=pl?1:0
  const t=(en,polish)=>pl?polish:en
  const v=key=>parameter(w,key)
  const percent=key=>v(key)+'%'
  return [
    {title:t('How feelings combine','Jak powstają odczucia'),rows:[
      [t('Limits','Granice'),t(
        'Zero health or energy overrides all bonuses with 0 pleasure and 100 suffering. Otherwise pleasure ranges from 0 to 100 and suffering from 0 to 99.',
        'Przy zerowym zdrowiu lub energii wszystkie premie ustępują 0 pkt przyjemności i 100 pkt cierpienia. W pozostałych sytuacjach przyjemność wynosi 0–100, a cierpienie 0–99.')],
      [t('Trait scores','Cechy'),t(
        'Scores range from 0 to 100. N = neuroticism, C = conscientiousness, A = agreeableness. These are game rules.',
        'Skala cech wynosi 0–100. N oznacza neurotyczność, C sumienność, a A ugodowość. To reguły gry.')],
      [t('Fatigue F','Zmęczenie F'),v('painThreshold')?t(
        'F = 0 at or above '+v('painThreshold')+' energy. Below that, F rises linearly toward 1 as energy approaches 0.',
        'F = 0 od poziomu '+v('painThreshold')+' energii. Poniżej tego progu F rośnie liniowo do 1 w miarę spadku energii do 0.'):t('F = 0 at any energy.','F = 0 dla każdej wartości energii.')],
      [t('Physical pain','Ból fizyczny'),t(
        'Each missing HP adds (0.58 + 0.0028 × N) × '+percent('injuryPain')+'. Fatigue adds F × (17 + 0.12 × C + 0.06 × N) × '+percent('energyPain')+'.',
        'Za każdy brakujący PZ dochodzi (0,58 + 0,0028 × N) × '+percent('injuryPain')+'. Za zmęczenie F × (17 + 0,12 × C + 0,06 × N) × '+percent('energyPain')+'.')],
      [t('Shock','Szok'),t(
        'While in shock, distress gains (8 + 0.10 × N + 0.06 × A) × '+percent('shockPain')+'. The separate witness cost is '+v('shock')+' HP and healing is blocked for '+v('shockSeconds')+' s.',
        'W czasie szoku obciążenie rośnie o (8 + 0,10 × N + 0,06 × A) × '+percent('shockPain')+'. Osobno świadek traci '+v('shock')+' PZ, a leczenie ustaje na '+v('shockSeconds')+' s.')],
      [t('Theft','Kradzież'),t(
        'The owner adds 20 + rounded N/10, plus 14 for own work, 8 for the last of its kind and 12 for the last food. Multiply by '+percent('theftPain')+'. Up to 24 losses fade separately over '+LOSS_SECONDS+' s.',
        'Osoba okradziona dolicza 20 + zaokrąglone N/10, dodatkowo 14 za własną pracę, 8 za ostatnią sztukę danego rodzaju i 12 za ostatnie jedzenie. Mnożnik '+percent('theftPain')+'. Do 24 strat zanika niezależnie w '+LOSS_SECONDS+' s.')],
      [t('Distress D','Obciążenie D'),t(
        'D = theft + shock + negative reactions (up to 40). D is capped at 100. Add D to physical pain and round suffering up.',
        'D = kradzież + szok + negatywne reakcje (do 40). D wynosi najwyżej 100. Dodaj D do bólu fizycznego i zaokrąglij cierpienie w górę.')],
      [t('Pleasure','Przyjemność'),t(
        'Comfort H = HP × (1 − F × '+percent('energyComfortLoss')+') × (1 − D/100). Positive reactions, capped at 25, add a bonus multiplied by min(1, (100 − H)/30) × (1 − D/160). Round the total down.',
        'Komfort H = PZ × (1 − F × '+percent('energyComfortLoss')+') × (1 − D/100). Dodatnie reakcje, do 25 pkt, mnoży się przez min(1, (100 − H)/30) × (1 − D/160) i dodaje do H. Suma jest zaokrąglana w dół.')],
      [t('Later adjustments','Dalsze zmiany'),t(
        'Apply law effects, then reading and exploration, then residence. Enforce limits after each stage. The inspector groups rounding and caps separately.',
        'Kolejno uwzględnij skutki prawa, lekturę i odkrywanie świata, a na końcu dom. Limity obowiązują po każdym etapie. Podgląd pokazuje łączną korektę limitów i zaokrągleń.')]
    ]},
    {title:t('Bonuses and consequences','Premie i konsekwencje'),rows:[
      [t('Constitution','Konstytucja'),t(
        'Each effect fades linearly over '+LAW_MOOD_SECONDS+' s in this life. Round the sum for each feeling to the nearest point.',
        'Każdy efekt zanika liniowo przez '+LAW_MOOD_SECONDS+' s w bieżącym życiu. Suma dla każdego odczucia jest zaokrąglana do najbliższego punktu.')],
      [t('Reading','Lektura'),t(
        'First read of a book page only. Add up to '+v('bookEnergy')+' energy and '+v('bookPleasure')+' pleasure separately for extraversion below 50 and openness above 50. Scale each by distance from 50 divided by 50. The new pleasure bonus replaces the old one and fades in '+BOOK_SECONDS+' s. Edits affect future reads.',
        'Tylko za pierwsze przeczytanie strony książki. Do '+v('bookEnergy')+' energii i '+v('bookPleasure')+' przyjemności osobno za ekstrawersję poniżej 50 i otwartość powyżej 50. Mnożnik to odległość od 50 podzielona przez 50. Nowa premia przyjemności zastępuje poprzednią i zanika w '+BOOK_SECONDS+' s. Zmiany dotyczą kolejnych lektur.')],
      [t('Exploration','Odkrywanie świata'),t(
        'With openness above 50, multiply '+v('explorePleasure')+' pleasure and '+v('exploreRelief')+' relief by (openness − 50)/50 × d/(700 + d), where d is the farthest distance from the well. Only walking past the record charges the bonus. Each new pixel adds 1/40 up to 1. It loses 1/'+EXPLORATION_SECONDS+' per second.',
        'Powyżej 50 otwartości pomnóż '+v('explorePleasure')+' przyjemności i '+v('exploreRelief')+' ulgi przez (otwartość − 50)/50 × d/(700 + d), gdzie d jest rekordem odległości od studni. Tylko marsz poza rekord zwiększa premię. Każdy nowy piksel dodaje 1/40 do maksimum 1. Co sekundę ubywa 1/'+EXPLORATION_SECONDS+'.')],
      [t('Rounding','Zaokrąglanie'),t(
        'For reading and exploration, round each positive contribution to at least 1 before fading. Round again after fading. Both end with this life.',
        'Przy lekturze i odkrywaniu dodatnie składniki przed wygasaniem zaokrąglają się do co najmniej 1. Po uwzględnieniu wygasania są ponownie zaokrąglane. Obie premie kończą się wraz z życiem.')],
      [t('Residence','Zamieszkanie'),t(
        'Having a home adds '+v('homePleasure')+' pleasure and reduces remaining passive night drain by '+percent('homeSaving')+' wherever the resident is. Assignment survives rebirth.',
        'Dom daje '+v('homePleasure')+' przyjemności i zmniejsza pozostałe bierne zużycie energii nocą o '+percent('homeSaving')+' niezależnie od miejsca pobytu. Przypisanie trwa po odrodzeniu.')]
    ]},
    {title:t('Reactions and memory','Reakcje i pamięć'),rows:[
      [t('Reading the table','Jak czytać tabelę'),t(
        'Ranges show peaks from trait 0 to 100 at the current weight, before limits. Each reaction fades linearly and rounds to the nearest point. Repetition refreshes the same type. Only the 10 latest types remain.',
        'Zakres pokazuje wartości początkowe dla cechy od 0 do 100 z bieżącą wagą, przed limitami. Reakcja zanika liniowo i zaokrągla się do najbliższego punktu. Powtórzenie odświeża reakcję tego samego rodzaju. Pozostaje 10 ostatnich rodzajów.')],
      ...Object.entries(reactionsByKind).map(([kind,[trait,base,scale,seconds]])=>{
        const key=reactionKey(kind),weight=v(key)/100
        const peak=n=>Math.abs(Math.round(n*weight))
        return [sourceLabel(key,lang),[traitLabels[trait][i],peak(base)+'–'+peak(base+scale)+' '+
          (base>0?t('pleasure','pkt przyjemności'):t('suffering','pkt cierpienia')),seconds+' s',percent(key)].join(' · ')]
      }),
      [t('Conversation','Rozmowa'),t(
        'A past theft makes a conversation uneasy. During shock or recall, strangers cause unease and familiar people add reassurance. One gift, trade or three talks create familiarity.',
        'Rozmowa ze sprawcą wcześniejszej kradzieży budzi niepokój. W szoku lub podczas powrotu wspomnień obcy budzą niepokój, a znajomi dodają otuchy. Wystarczy dar, wymiana lub trzy rozmowy.')],
      [t('Recall','Nawrót wspomnień'),t(
        'The highest score wins. Score = recall window/4 − 0.3 × age in seconds. Subtract 1 from all but the newest. A zero mood weight preserves memories.',
        'Wraca wspomnienie z najwyższym wynikiem. Wynik to czas możliwości nawrotu/4 − 0,3 × wiek w sekundach. Odejmij 1 od wszystkich poza najnowszym. Zerowa waga reakcji zachowuje pamięć.')]
    ]},
    {title:t('Tendencies in the personality panel','Skłonności w panelu osobowości'),rows:[
      [t('Inputs','Dane wejściowe'),t(
        'O = openness, C = conscientiousness, E = extraversion, A = agreeableness, N = neuroticism. Use full trait scores. Round and limit each result to 0–100. These are tendencies, not probabilities.',
        'O to otwartość, C sumienność, E ekstrawersja, A ugodowość, N neurotyczność. Użyj pełnych wartości cech. Zaokrąglij i ogranicz wynik do 0–100. Te liczby opisują skłonności, nie prawdopodobieństwa.')],
      [t('Revisiting the past','Wracanie do przeszłości'),t(
        'R = 8 + 0.86N. The interval between recalls in seconds is 59 − 0.49R, rounded.',
        'R = 8 + 0,86N. Odstęp między nawrotami wspomnień w sekundach to zaokrąglony wynik 59 − 0,49R.')],
      [t('Caution','Ostrożność'),t(
        '20 + 0.48N + 0.21C − 0.13E. Add 13 during shock or recall and 15 below 55 HP.',
        '20 + 0,48N + 0,21C − 0,13E. Dodaj 13 podczas szoku lub nawrotu wspomnienia i 15 poniżej 55 PZ.')],
      [t('Social contact','Kontakty społeczne'),t(
        '25 + 0.64E + 0.12A − 0.16N. Subtract a further 0.10N during shock or recall.',
        '25 + 0,64E + 0,12A − 0,16N. Odejmij dodatkowe 0,10N podczas szoku lub nawrotu wspomnienia.')],
      [t('Seeking resources','Szukanie zasobów'),t('17 + 0.64E + 0.14C','17 + 0,64E + 0,14C')],
      [t('Curiosity','Ciekawość'),t('8 + 0.78O + 0.10E','8 + 0,78O + 0,10E')],
      [t('Planning','Planowanie'),t('9 + 0.73C + 0.15N','9 + 0,73C + 0,15N')],
      [t('Cooperation','Współpraca'),t('9 + 0.79A + 0.08E','9 + 0,79A + 0,08E')]
    ]}
  ]
}
