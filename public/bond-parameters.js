// Simulation parameters for observers. No psychological scale is converted
// into HP or PZ in the source studies. These are adjustable game values.
const control=(base,min,max,step,label,help)=>Object.freeze({base,min,max,step,label,help})
const scale=(en,pl,english,polish)=>control(100,0,300,5,[en,pl,'%'],[english,polish])
export const bondParameters={
  meetingGain:scale('Familiarity','Oswojenie przez kontakt',
    'Separate encounters within 68 px earn progressively less. Staying beside someone counts once.',
    'Każde kolejne spotkanie w promieniu 68 px daje coraz mniej. Ciągłe przebywanie obok siebie to jedno spotkanie.'),
  similarityGain:scale('Similarity on meeting','Podobieństwo przy spotkaniu',
    'A small bonus for similar personalities. The first meetings matter most. Strangers start neutral.',
    'Niewielka premia za podobieństwo osobowości. Najbardziej liczą się pierwsze spotkania. Obcy zaczynają neutralnie.'),
  exchangeGain:scale('Trades and gifts','Wymiana i podarunki',
    'Changes the weight of past trades and gifts in current opinions.',
    'Zmienia wpływ dotychczasowych wymian i darów na obecną sympatię.'),
  refusalLoss:scale('Rejected offer','Odrzucona oferta',
    'Only the proposer records a rejection. An expired offer is neutral.',
    'Odmowę odczuwa osoba, która złożyła ofertę. Wygaśnięcie oferty jest neutralne.'),
  grievance:control(50,0,100,5,['Breach of trust','Utrata zaufania','%'],[
    'After theft or an attack the victim discounts this share of positive impressions until receiving help or trading with the offender. The memory of harm stays.',
    'Po kradzieży lub ataku ofiara pomija tę część dobrych wrażeń do czasu otrzymania pomocy od sprawcy lub wymiany z nim. Pamięć o krzywdzie pozostaje.']),
  friendship:control(45,5,100,1,['Friendship threshold','Próg przyjaźni','pts','pkt'],[
    'Both people must reach the threshold, meet and have a positive interaction. A theft or assault breaks the bond until it is repaired.',
    'Obie osoby muszą osiągnąć próg, spotkać się i mieć dobre wspólne doświadczenie. Po kradzieży lub ataku więź trzeba odbudować.']),
  friendEnergy:control(.45,0,2,.01,['Energy in good company','Energia przy przyjacielu','/ s'],[
    'Gain each second near one or more friends, before ordinary costs. Cannot revive a collapsed villager.',
    'Przyrost na sekundę w pobliżu co najmniej jednego przyjaciela, przed zwykłymi kosztami. Nie przywraca sił po zapaści.']),
  friendJoy:control(12,0,50,1,['Pleasure in good company','Radość ze spotkania','pts','pkt'],[
    'Only while with a friend. Additional friends do not multiply the effect.',
    'Tylko w obecności przyjaciela. Liczba obecnych przyjaciół nie mnoży premii.']),
  lonelinessDelay:control(90,0,960,5,['Time alone before fatigue','Czas samotności do zmęczenia','s'],[
    'Time without company. A close encounter resets the clock.',
    'Czas bez towarzystwa. Bliskie spotkanie zeruje licznik.']),
  solitudeCost:control(.06,0,1,.01,['Isolation cost','Koszt osamotnienia','/ s'],[
    'Additional energy loss after the delay. Extraversion scales the rate from half to one and a half times the value.',
    'Dodatkowa utrata energii po upływie ustawionego czasu. Zależnie od ekstrawersji wynosi od 50 do 150% tej wartości.']),
  groupSaving:control(20,0,80,5,['Teamwork savings','Oszczędność w grupie','%'],[
    'Reduces the cost of working on the same house or moving together. Standing near a worker is not enough.',
    'Obniża koszt wspólnej pracy nad tym samym domem lub wspólnej podróży. Samo stanie obok nie wystarcza.'])
}

export const conflictParameters={
  aggression:scale('Interpersonal aggression','Agresja między mieszkańcami',
    'Zero disables interpersonal attacks for everyone. Above zero, adjusts the tendency in the demo. Codex still chooses its actions.',
    'Zero wyłącza ataki na innych we wszystkich trybach. Wartości dodatnie zmieniają skłonność w demie. Codex nadal decyduje sam.'),
  assaultDamage:control(8,0,40,1,['Health lost in a conflict','Utrata zdrowia w starciu','HP','PZ'],[
    'At zero damage the conflict can still affect feelings and relationships.',
    'Przy zerowych obrażeniach starcie może nadal wpływać na uczucia i relacje.']),
  assaultCost:control(6,0,25,1,['Energy cost to initiator','Koszt energii sprawcy','pts','pkt'],[
    'Spent by the initiator only when an attack takes place.',
    'Sprawca traci energię tylko wtedy, gdy atak doszedł do skutku.']),
  assaultCooldown:control(20,1,120,1,['Time to cool down','Czas na ochłonięcie','s'],[
    'Minimum interval between attacks by the same person.',
    'Minimalny odstęp między atakami tej samej osoby.']),
  witnessInfluence:scale('Imitation after witnessing','Naśladowanie przemocy',
    'Scales the temporary effect of seeing violence on the tendency to repeat it. Fades over 120 s.',
    'Wpływ obserwacji przemocy na skłonność do jej powtórzenia. Wygasa przez 120 s.'),
  witnessMood:scale('Witness feelings','Emocje świadka',
    'Distress or occasional satisfaction, depending on temperament and the relationship with the victim. Fades over 40 s.',
    'Cierpienie lub sporadyczna satysfakcja, zależnie od osobowości i relacji z poszkodowaną osobą. Wygasa przez 40 s.')
}
