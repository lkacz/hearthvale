import {parameters,parameter,overrides,setParameters} from './parameters.js'

// Each profile is a complete snapshot relative to the engine defaults.
// No scenario scripts, personality edits or bonuses for a particular action.
function preset(id,name,description,question,highlights,values){
  return Object.freeze({id,name,description,question,highlights,values:Object.freeze(values)})
}

export const standardPreset=preset('valley',['Equilibrium','Równowaga'],[
  'The original village. Food runs out, shelter saves energy and the same encounter can feel different to different people.',
  'Pierwotne warunki wioski. Jedzenie się kończy, schronienie oszczędza energię, a to samo spotkanie każdy może przeżyć inaczej.'
],['What changes when only the world changes?','Co się zmieni, gdy zmienisz tylko warunki świata?'],
['drain','growth','theftPain'],{})

// Cross two physical environments with two sensitivities. Missing keys use
// the ordinary world defaults, never the overrides of the preceding preset.
// Shock damage and blocked healing affect the body. The distress of an
// active shock, emotional responses and local alarm weights affect the mind.
const abundance={
  drain:.1,travel:1.2,load:3,night:1,exhaustion:1,healing:3,restHealing:6,threshold:10,
  shock:0,shockSeconds:0,respawn:3,rebirth:95,nutrition:165,growth:280,nightGrowth:100,
  strain:10,wildlife:10,web:0,webSeconds:0,retreatCount:1
}
const scarcity={
  drain:.68,night:2.4,travel:4.8,load:12,nutrition:75,growth:55,nightGrowth:15,strain:225,
  healing:.3,restHealing:.9,threshold:55,exhaustion:6,shock:16,shockSeconds:12,respawn:14,
  rebirth:58,rebirthHealth:78,wildlife:155,web:6,webSeconds:7,retreatCount:4
}
const lowSensitivity={
  painThreshold:15,energyComfortLoss:15,energyPain:15,injuryPain:15,theftPain:15,shockPain:0,
  mood_missed:20,mood_refusal:15,mood_recalled:10,mood_blocked:20,mood_alarm:15,mood_conflict:20,
  mood_setback:20,mood_wary:15,demoPain:5,demoLives:1,demoHunger:45,demoRelief:25
}
const highSensitivity={
  painThreshold:78,energyComfortLoss:85,injuryPain:215,energyPain:245,shockPain:185,theftPain:190,
  mood_missed:225,mood_alarm:210,mood_recalled:235,mood_setback:175,mood_refusal:155,
  demoPain:36,demoWorry:16,demoLives:8,demoHunger:88,demoCaution:165,demoThreat:155
}
function paired(id,environment,sensitivity,name,description,question){
  return preset(id,name,description,question,['growth','drain','painThreshold','theftPain'],
    {...environment,...sensitivity})
}

// Rows change material conditions, columns change sensitivity to distress.
export const presetMatrix=Object.freeze([
  Object.freeze([
    paired('heaven',abundance,lowSensitivity,['Heaven','Niebo'],[
      'Food grows back quickly. Wounds heal readily and even a serious loss leaves little distress.',
      'Jedzenie szybko odrasta, rany łatwo się goją, a nawet dotkliwa strata boli mniej.'
    ],['What do residents seek when almost nothing hurts?','Czego szukają mieszkańcy, gdy prawie nic nie boli?']),
    paired('gilded',abundance,highSensitivity,['Gilded cage','Złota klatka'],[
      'Food and healing are plentiful, as in Heaven. A small drop in energy, rejection or a painful memory can still cause intense distress.',
      'Jedzenie i zdrowie odnawiają się tak szybko jak w Niebie. Już niewielki spadek energii, odmowa czy przykre wspomnienie mogą wywołać silne cierpienie.'
    ],['How does fear of loss affect sharing when food is abundant?',
      'Jak obawa przed stratą wpływa na dzielenie się, gdy jedzenia jest pod dostatkiem?'])
  ]),
  Object.freeze([
    paired('stoics',scarcity,lowSensitivity,['Stoics','Stoicy'],[
      'Food is scarce and travel costs as much as in Hell. Hunger and loss hurt less, but exhaustion and injuries remain just as dangerous.',
      'Jedzenia brakuje, a marsz kosztuje tyle co w Piekle. Głód i strata mniej bolą, choć wyczerpanie i rany są równie groźne.'
    ],['When pain gives little warning, how do residents prepare for scarcity?',
      'Jak mieszkańcy przygotują się na niedobór, gdy ból słabo ostrzega przed zagrożeniem?']),
    paired('hell',scarcity,highSensitivity,['Hell','Piekło'],[
      'Scarcity, costly travel and slow healing leave little margin. Pain starts early. Witnessing another collapse can endanger the entire group.',
      'Niedobór, kosztowny marsz i powolne gojenie zostawiają mały margines błędu. Ból pojawia się wcześnie. Cudza zapaść może zagrozić całej grupie.'
    ],['Do people still help one another under extreme pressure?','Czy pod skrajną presją ludzie nadal sobie pomagają?'])
  ])
])

export const worldPresets=Object.freeze([
  standardPreset,
  ...presetMatrix.flat(),
  preset('commons',['Common table','Wspólny stół'],[
    'Meals in shelter are valuable. Giving, receiving help and exchanging goods feel especially good. Theft hurts both sides.',
    'Posiłek w schronieniu daje więcej energii. Dary, pomoc i wymiana cieszą szczególnie mocno. Kradzież boli obie strony.'
  ],['Who starts sharing when supplies run low?','Kto zacznie się dzielić, kiedy zapasów ubędzie?'],
  ['mood_help','mood_support','shelterMeal'],{
    growth:85,nightGrowth:40,looseLifetime:200,shelterMeal:70,homeSaving:45,homePleasure:20,
    mood_help:275,mood_support:260,mood_company:220,mood_safety:180,mood_conflict:220,
    theftPain:160,mood_refusal:60,demoTrust:175,demoReports:155,demoExamples:160
  }),
  preset('library',['Scriptorium','Skryptorium'],[
    'A new page can restore energy, especially for introverted or open residents. Learning a method brings joy, and failed experiments sting less.',
    'Nowa strona potrafi przywrócić energię, zwłaszcza osobom introwertycznym lub otwartym. Poznanie metody cieszy, a nieudane próby mniej bolą.'
  ],['Does the village develop a tradition of passing on knowledge?','Czy powstanie tradycja przekazywania wiedzy?'],
  ['bookEnergy','bookPleasure','mood_insight'],{
    bookEnergy:28,bookPleasure:36,mood_insight:270,mood_progress:170,mood_blocked:20,
    mood_help:165,mood_novelty:65,explorePleasure:15,attention:47,
    demoReports:225,demoMemory:150,demoFuture:155,demoCaution:55,demoDraw:80
  }),
  preset('horizon',['Far horizons','Horyzont'],[
    'Village sources wear out. Travel is cheap and crossing into a new region feels good. For the curious, a new distance record can relieve distress.',
    'Źródła we wsi się wyczerpują. Marsz jest tani, a dotarcie do nowej krainy cieszy. U osób otwartych rekord odległości łagodzi cierpienie.'
  ],['How far from the well will people build?','Jak daleko od studni powstaną domy?'],
  ['travel','strain','exploreRelief'],{
    travel:.9,load:2,speed:64,strain:400,growth:75,homeSaving:10,homePleasure:4,
    explorePleasure:90,exploreRelief:80,mood_novelty:285,mood_missed:145,mood_alarm:65,
    demoNovelty:185,demoRepeat:145,demoExamples:60,demoCaution:65
  }),
  preset('silence',['Hermitage','Pustelnia'],[
    'Solitude is affordable. A home provides comfort, social approval counts for little and memories of rejection fade into the background.',
    'Można sobie pozwolić na samotność. Dom daje poczucie komfortu. Uznanie innych oraz wspomnienia odmowy mają małe znaczenie.'
  ],['Which bonds survive when social rewards are weak?','Które więzi przetrwają przy słabych nagrodach społecznych?'],
  ['homePleasure','mood_company','mood_refusal'],{
    homePleasure:30,homeSaving:55,rest:10,shelter:20,restHealing:4,bookEnergy:9,
    mood_company:5,mood_support:20,mood_help:20,mood_refusal:5,mood_recalled:20,mood_wary:20,
    mood_safety:35,attention:72,demoTrust:15,demoReports:25,demoExamples:5,
    demoMemory:175,demoFuture:155,demoDraw:70
  }),
  preset('winter',['Bitter nights','Mroźne noce'],[
    'At night, growth stops and energy drains fast. A roof, a home address and a stockpile built up by day can make a difference.',
    'Nocą nic nie odrasta, a energia szybko spada. Liczą się dach nad głową, przypisanie do chaty i zapasy zebrane w dzień.'
  ],['Will residents pool their work before nightfall?','Czy mieszkańcy połączą siły przed zmrokiem?'],
  ['night','nightGrowth','homeSaving'],{
    night:4.4,nightGrowth:0,growth:135,shelter:12,rest:22,work:.6,shelterMeal:60,
    homeSaving:75,homePleasure:25,looseLifetime:38,painThreshold:55,energyPain:175,
    mood_safety:240,mood_progress:145,mood_missed:165,demoFuture:185,demoHunger:82
  }),
  preset('glass',['Glass hearts','Szklane serca'],[
    'The material world stays ordinary. Conversation and help bring intense pleasure, but rejection, theft and witnessing a collapse weigh heavily.',
    'Warunki materialne są zwyczajne. Rozmowa i pomoc bardzo cieszą, lecz odmowa, kradzież i widok czyjejś zapaści szczególnie bolą.'
  ],['Does sensitivity draw people together or push them apart?','Czy wrażliwość zbliży mieszkańców, czy ich rozdzieli?'],
  ['mood_refusal','shockPain','mood_company'],{
    mood_company:275,mood_support:245,mood_help:235,mood_safety:190,mood_refusal:295,
    mood_wary:250,mood_recalled:280,mood_conflict:250,theftPain:245,shockPain:280,
    attention:38,demoTrust:220,demoPain:42,demoRelief:28,demoWorry:18
  })
])

export const presetById=id=>worldPresets.find(p=>p.id===id)
export function activePreset(w){
  const current=overrides(w.parameters)
  const keys=Object.keys(current)
  return worldPresets.find(({values})=>keys.length===Object.keys(values).length &&
    keys.every(k=>values[k]===current[k]))
}

export function presetChanges(w,preset){
  return Object.entries(parameters).flatMap(([key,{base}])=>{
    const from=parameter(w,key),to=preset.values[key]??base
    return from===to?[]:[{key,from,to}]
  })
}

// Keep the first snapshot across a run of comparisons, even through reloads.
// Restoring only changes controls. None of the events since then are reversed.
export function applyPreset(w,id){
  const preset=presetById(id)
  if(!preset || !presetChanges(w,preset).length)return false
  w.beforePreset??=overrides(w.parameters)
  setParameters(w,preset.values)
  return true
}
export function restoreBeforePreset(w){
  if(!w.beforePreset)return false
  setParameters(w,w.beforePreset)
  delete w.beforePreset
  return true
}
