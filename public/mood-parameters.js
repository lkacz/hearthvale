// Shared by the engine, controls and observer reference. A reaction's peak
// before weighting is base + scale × trait / 100, with signed points.
export const reactionsByKind={
  harvest:['extraversion',2,12,16,'Gathering supplies','Zbieranie zasobów'],
  company:['extraversion',2,16,24,'Conversation or trade','Rozmowa lub wymiana'],
  novelty:['openness',2,15,28,'Entering a different region','Wejście do innego regionu'],
  insight:['openness',4,19,32,'Learning a recipe or tool','Poznanie przepisu lub narzędzia'],
  progress:['conscientiousness',2,15,24,'Finishing a craft','Ukończenie wyrobu'],
  help:['agreeableness',2,18,30,'Giving or teaching','Obdarowanie lub nauczanie'],
  support:['agreeableness',4,10,26,'Receiving a gift','Otrzymanie daru'],
  safety:['neuroticism',2,12,18,'Recovery or reassurance','Odzyskanie sił lub otuchy'],
  missed:['extraversion',-1,-7,14,'Finding a depleted source','Zastanie pustego źródła'],
  blocked:['openness',-1,-9,16,'An unsuccessful experiment','Nieudany eksperyment'],
  setback:['conscientiousness',-1,-9,16,'Failed gathering or breaking a rule','Nieudane zbiory lub złamanie prawa'],
  conflict:['agreeableness',-1,-11,28,'Stealing or attacking','Kradzież lub atak na kogoś'],
  wary:['neuroticism',-1,-9,15,'Uneasy conversation','Niepokój podczas rozmowy'],
  alarm:['neuroticism',-2,-14,22,'Exposure to danger','Kontakt z zagrożeniem'],
  refusal:['neuroticism',-1,-9,15,'An offer turned down','Odrzucenie oferty'],
  recalled:['neuroticism',-1,-10,12,'Recalling a distressing event','Powrót przykrego wspomnienia']
}
export const replaySeconds={alarm:85,refusal:50,loss:90,death:220,shock:80,violation:70,setback:45}
export const reactionKey=kind=>'mood_'+kind
export const traitLabels={
  openness:['openness','otwartość'],conscientiousness:['conscientiousness','sumienność'],
  extraversion:['extraversion','ekstrawersja'],agreeableness:['agreeableness','ugodowość'],
  neuroticism:['neuroticism','neurotyczność']
}

const points=(base,label,help)=>({base,min:0,max:100,step:1,label:[...label,'pts','pkt'],help})
const percent=(label,help,base=100,max=300)=>({base,min:0,max,step:5,label:[...label,'%'],help})
export const moodParameters={
  painThreshold:points(35,['Low energy threshold','Próg niskiej energii'],[
    'Below this level, discomfort grows as energy falls. Zero disables the gradient. Collapse still causes maximum pain.',
    'Poniżej progu spadek energii nasila dyskomfort. Zero wyłącza stopniowy efekt. Zapaść nadal oznacza maksymalny ból.']),
  energyComfortLoss:percent(['Loss of comfort from fatigue','Spadek komfortu przy zmęczeniu'],[
    'Maximum fraction of pleasure from health lost as energy approaches zero.',
    'Maksymalna część przyjemności ze zdrowia tracona, gdy energia zbliża się do zera.'],50,100),
  injuryPain:percent(['Pain from injuries','Ból z powodu obrażeń'],[
    'Scales suffering from missing health. Neuroticism increases sensitivity.',
    'Skaluje cierpienie z powodu utraty zdrowia. Neurotyczność zwiększa wrażliwość.']),
  energyPain:percent(['Pain from fatigue','Ból z powodu zmęczenia'],[
    'Scales suffering below the low energy threshold. Conscientiousness and neuroticism increase it.',
    'Skaluje cierpienie przy niskiej energii. Wzmacniają je sumienność i neurotyczność.']),
  shockPain:percent(['Distress in shock','Cierpienie w szoku'],[
    'While shocked, a witness suffers more and feels less pleasure. Health loss and healing delay are separate.',
    'Świadek w szoku bardziej cierpi i odczuwa mniej przyjemności. Utrata zdrowia i przerwa w leczeniu są niezależne.']),
  theftPain:percent(['Distress after a theft','Cierpienie po kradzieży'],[
    'Scales the emotional cost of stolen possessions. The memory and effects on trust remain.',
    'Skaluje ból po stracie skradzionych rzeczy. Pamięć zdarzenia i jego wpływ na zaufanie pozostają.']),
  homePleasure:points(10,['Pleasure from having a home','Przyjemność z posiadania domu'],[
    'Added to pleasure while assigned to a finished cottage, even when away.',
    'Dodatek za przypisanie do gotowej chaty działa również poza nią.']),
  homeSaving:percent(['Night saving for residents','Nocna oszczędność mieszkańców domów'],[
    'Reduces passive night drain even away from home, after other savings.',
    'Zmniejsza bierne zużycie energii nocą także poza domem, po innych zniżkach.'],25,100),
  bookEnergy:points(5,['Reading energy per trait','Energia z lektury na cechę'],[
    'Peak per trait on the first read of a book page. Low extraversion and high openness add up.',
    'Maksimum za każdą cechę przy pierwszej lekturze strony książki. Niska ekstrawersja i wysoka otwartość sumują się.']),
  bookPleasure:points(9,['Reading pleasure per trait','Przyjemność z lektury na cechę'],[
    'Peak per trait for a newly read page. A new bonus replaces the last one and fades in 45 s.',
    'Maksimum za każdą cechę przy pierwszej lekturze strony. Nowa premia zastępuje poprzednią i zanika w 45 s.']),
  explorePleasure:points(32,['Exploration pleasure','Przyjemność z odkrywania'],[
    'Upper limit for a new distance record on foot from the well. Requires openness above 50.',
    'Górna granica za nowy rekord odległości od studni osiągnięty pieszo. Wymaga otwartości powyżej 50.']),
  exploreRelief:points(24,['Exploration relief','Ulga z odkrywania'],[
    'Upper limit on suffering eased by the same distance record. Both effects fade within 60 s.',
    'Maksymalna ulga w cierpieniu za ten sam rekord. Oba efekty zanikają w ciągu 60 s.'])
}
for(const [kind,[trait,base,scale,seconds,en,pl]] of Object.entries(reactionsByKind)){
  const [name,nazwa]=traitLabels[trait]
  const span=Math.abs(base)+'–'+Math.abs(base+scale)
  moodParameters[reactionKey(kind)]=percent([en,pl],[
    'At 100%, '+span+' '+(base>0?'pleasure':'suffering')+' before limits, depending on '+name+'. Fades over '+seconds+' s.',
    'Przy 100% daje '+span+' pkt '+(base>0?'przyjemności':'cierpienia')+' przed limitami. Wpływ ma '+nazwa+'. Efekt zanika w '+seconds+' s.'
  ])
}
