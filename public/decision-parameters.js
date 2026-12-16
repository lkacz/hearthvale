// All values here belong to the observer's village. Never put this table,
// other minds, or a reference to the world into a villager's model input.
const control=(base,min,max,step,label,help)=>Object.freeze({base,min,max,step,label,help})
const weight=(en,pl,why,because)=>control(100,0,300,5,[en,pl,'%'],[why,because])
const pts=['pt','pkt']
export const decisionParameters=Object.freeze({
  attention:control(55,1,99,1,['Attention threshold','Próg uwagi','/ 100'],[
    'Both discovery modes. A cue below this score does not request reflection. A watched event scores 99 and a crisis 100.',
    'Oba tryby odkrywania. Słabszy sygnał nie wywoła namysłu. Obserwowane zdarzenie ma 99 punktów, kryzys 100.']),
  demoHunger:control(75,0,100,1,['Energy concern below','Niepokój poniżej energii','/ 100'],[
    'Concern rises linearly over the next 65 points of lost energy. It changes the priorities of experiments and plans.',
    'Niepokój narasta liniowo przy utracie kolejnych 65 punktów energii. Wpływa na priorytety prób i planów.']),
  demoInjury:control(20,0,100,1,['Alarm from injury','Alarm po zranieniu','%'],[
    'Added to urgency in proportion to missing health. The alarm is capped at 100%.',
    'Dodatek do pilności proporcjonalny do brakującego zdrowia. Alarm dochodzi do 100%.']),
  demoPain:control(18,0,100,1,['Alarm from suffering','Alarm od cierpienia','%'],[
    'At 100 suffering the full amount is added to urgency.','Przy 100 punktach cierpienia do pilności dochodzi cała wartość.']),
  demoRelief:control(7,0,100,1,['Calming effect of pleasure','Uspokojenie od przyjemności','%'],[
    'At 100 pleasure the full amount is subtracted from urgency.','Przy 100 punktach przyjemności pilność spada o całą wartość.']),
  demoLives:control(4,0,33,1,['Alarm per previous death','Alarm za każdy zgon','%'],[
    'The last three deaths count.','Liczą się maksymalnie trzy wcześniejsze zgony.']),
  demoWorry:control(8,0,100,1,['Alarm from neuroticism','Alarm od neurotyczności','%'],[
    'Additional urgency at the highest level of neuroticism.','Dodatkowa pilność przy maksymalnej neurotyczności.']),
  demoPriors:weight('Initial motives','Motywy wstępne','Scales the situation and initial motives before measured corrections.','Skaluje ocenę sytuacji i początkowych motywów przed korektami za wyniki.'),
  demoNovelty:weight('Novelty bonus','Premia za nowość','Bonus for untested options, decreasing with each attempt.','Premia za niesprawdzone możliwości maleje z każdą próbą.'),
  demoMemory:weight('Own experience','Własne doświadczenie','Direct adjustment from measured outcomes and failures. Memories are still retained and used to find options.','Bezpośrednia korekta za pomiary i niepowodzenia. Pamięć nadal służy do wyszukiwania możliwości.'),
  demoCaution:weight('Caution after failures','Ostrożność po porażkach','How much repeated failures discourage other variants of the same activity.','Jak bardzo kolejne porażki zniechęcają do innych wariantów tej samej czynności.'),
  demoFuture:weight('Later effects','Dalsze skutki','Weights subsequent events, inferred item values and repeated visits.','Wpływ późniejszych zdarzeń, oszacowanej wartości rzeczy i powrotów w znane miejsca.'),
  demoHorizon:control(4,0,4,1,['Look ahead in past trials','Kolejne próby w analizie','steps','kroki'],[
    'How many following steps to associate with a past attempt. Stops at a gap, rebirth or after 48 seconds.',
    'Ile kolejnych kroków powiązać z dawną próbą. Granicą jest przerwa, odrodzenie lub 48 sekund.']),
  demoExamples:weight('Imitation','Naśladowanie','Direct bonus or penalty for a recent example in sight.','Bezpośrednia premia lub kara za niedawny przykład w polu widzenia.'),
  demoReports:weight('Reports from others','Relacje innych','Direct score adjustment from spoken or read measurements. The council also considers testimony separately.','Bezpośrednia korekta za zasłyszane lub przeczytane wyniki. Rada rozważa relacje też osobno.'),
  demoTrust:weight('Personal opinions','Osobiste sympatie','Scales the influence of liking on local assessments, including exchanges and ballots. Does not edit relationships.','Wpływ sympatii na ocenę, w tym wymiany i głosowania. Nie zmienia relacji.'),
  demoRepeat:weight('Repetition penalty','Koszt powtarzania','Discount for repeating one of the last four attempts, stronger for a failed one.','Obniżenie oceny przy powtórzeniu jednej z czterech ostatnich prób, większe po porażce.'),
  demoThreat:weight('Pursuit distraction','Reakcja na pościg','Score lost by unrelated options while being chased. Physical danger and interruptions still apply.','Obniżka oceny niezwiązanych działań podczas pościgu. Faktyczne zagrożenie i przerwania pozostają.'),
  demoDraw:weight('Exploration draw','Losowanie możliwości','Variation in the final ranking. At zero, sampling of options, tied votes and terrain can still vary.','Zmienność końcowego rankingu. Przy zerze nadal mogą się różnić rozważane propozycje, wyrównane głosy i teren.'),
  demoBalance:control(80,0,100,1,['Balance similar choices','Wyrównanie liczby opcji','%'],[
    'Limits the advantage of having many targets for one action.','Ogranicza przewagę czynności, która ma wiele dostępnych celów.'])
})

// Optional, additive preferences. They operate only on feasible candidates
// and never make an item, hidden destination or recipe appear.
const targets={
  assault:['Attack a villager','Atak na mieszkańca'],
  move:['Walk','Marsz'],gather:['Gather','Zbieranie'],drop:['Drop or place','Odkładanie'],eat:['Eat or drink','Jedzenie lub picie'],
  rest:['Rest or settle','Odpoczynek lub zamieszkanie'],observe:['Inspect','Oględziny'],discover:['Test a pair','Próba łączenia'],
  craft:['Craft','Wytwarzanie'],build:['Start a house','Rozpoczęcie budowy'],work:['Work on a house','Praca na budowie'],
  store:['Deposit','Odkładanie w skrzyni'],withdraw:['Withdraw','Pobranie ze skrzyni'],give:['Give','Darowizna'],
  steal:['Steal','Kradzież'],offer:['Offer','Oferta'],accept:['Accept','Przyjęcie oferty'],decline:['Decline or cancel','Odmowa lub wycofanie'],
  say:['Talk','Rozmowa'],share:['Share a discovery','Podzielenie się odkryciem'],read:['Read','Czytanie'],publish:['Publish or reply','Publikacja lub odpowiedź'],
  plan:['Make a plan','Ułożenie planu'],invent:['Save a routine','Zapisanie procedury'],use:['Use a routine','Użycie procedury'],
  teach:['Teach a routine','Nauka procedury'],guard:['Guard','Ochrona'],flee:['Flee','Ucieczka'],fight:['Confront an animal','Starcie ze zwierzęciem'],
  propose:['Propose a law','Wniosek o prawo'],require:['Propose a duty','Wniosek o obowiązek'],nominate:['Nominate','Nominacja'],
  repeal:['Seek repeal','Wniosek o uchylenie'],vote:['Cast a vote','Oddanie głosu']
}
export const actionParameters=Object.freeze(Object.fromEntries(Object.entries(targets).map(([k,label])=>
  ['bias_'+k,control(0,-10,10,.1,[...label,...pts])])))

export function preferences(w){
  if(!w.parameters)return
  const prefs={}
  for(const [key,value] of Object.entries(w.parameters)){
    const rule=decisionParameters[key]||actionParameters[key]
    if(rule && key!=='attention' && Number.isFinite(value) && value>=rule.min && value<=rule.max)prefs[key]=value
  }
  if(Object.keys(prefs).length)return prefs
}
export const setting=(v,key)=>v.preferences?.[key]??decisionParameters[key].base
export const scale=(v,key)=>setting(v,key)/100
