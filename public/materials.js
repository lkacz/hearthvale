// The engine and the observer read this table. A discovery villager only
// sees the recipes they personally made, read, or learned from another.
// Each product has a single unordered pair. Polish forms are nominative,
// genitive and (when different) accusative.
const meal=(energy,health=0,wet=0)=>({energy,health,wet})
const harvest=resource=>({harvest:resource})
const rows=[
  ['salad','apple','berries',meal(64),'bowl','sałatka','sałatki','sałatkę'],
  ['ceviche','apple','fish',meal(76),'bowl','ceviche owocowe','ceviche owocowego'],
  ['stuffing','apple','mushroom',meal(63),'bowl','farsz','farszu'],
  ['compote','apple','water',meal(45,0,42),'drink','kompot','kompotu'],
  ['cider','apple','wood',meal(46,0,24),'drink','cydr','cydru'],
  ['puree','apple','stone',meal(43,6),'bowl','mus jabłkowy','musu jabłkowego'],
  ['sorbet','apple','crystal',meal(50,10),'bowl','sorbet jabłkowy','sorbetu jabłkowego'],
  ['picker','apple','fiber',harvest('apple'),'net','zbierak do jabłek','zbieraka do jabłek'],
  ['preserves','apple','ore',meal(56),'jar','konfitury','konfitur'],
  ['caramel','apple','amber',meal(60,4),'cake','jabłko w karmelu','jabłka w karmelu'],
  ['nectar','apple','pearl',meal(42,25,30),'drink','nektar','nektaru'],

  ['marinade','berries','fish',meal(74,5),'jar','ryba w zalewie','ryby w zalewie','rybę w zalewie'],
  ['muffin','berries','wheat',meal(58),'cake','babeczka','babeczki','babeczkę'],
  ['relish','berries','mushroom',meal(55,8),'jar','sos leśny','sosu leśnego'],
  ['syrup','berries','wood',meal(40,8),'drink','syrop','syropu'],
  ['jam','berries','stone',meal(44),'jar','dżem','dżemu'],
  ['jelly','berries','crystal',meal(48,12),'jar','galaretka','galaretki','galaretkę'],
  ['comb','berries','fiber',harvest('berries'),'rake','grzebień do jagód','grzebienia do jagód'],
  ['flask','berries','ore',meal(35,0,65),'drink','manierka soku','manierki soku','manierkę soku'],
  ['candy','berries','amber',meal(54,5),'cake','cukierki','cukierków'],

  ['fishcake','fish','wheat',meal(70),'cake','kotlet rybny','kotleta rybnego'],
  ['broth','fish','water',meal(59,0,36),'bowl','bulion','bulionu'],
  ['kipper','fish','wood',meal(58),'fish','ryba wędzona','ryby wędzonej','rybę wędzoną'],
  ['fillet','fish','stone',meal(52,5),'fish','filet','filetu'],
  ['sashimi','fish','crystal',meal(62,12),'fish','mroźny filet','mroźnego filetu'],
  ['net','fish','fiber',harvest('fish'),'net','sieć rybacka','sieci rybackiej'],
  ['pate','fish','ore',meal(65),'jar','pasztet rybny','pasztetu rybnego'],
  ['glaze','fish','amber',meal(68,6),'fish','ryba w glazurze','ryby w glazurze','rybę w glazurze'],
  ['bisque','fish','pearl',meal(56,24,18),'bowl','zupa perłowa','zupy perłowej','zupę perłową'],

  ['dumplings','wheat','mushroom',meal(56),'bowl','pierogi','pierogów'],
  ['flour','wheat','stone',meal(34),'sack','mąka','mąki','mąkę'],
  ['wafer','wheat','crystal',meal(42,10),'cake','wafel','wafla'],
  ['thresher','wheat','ore',harvest('wheat'),'rake','młocarnia','młocarni','młocarnię'],
  ['biscuit','wheat','amber',meal(52,4),'cake','herbatnik','herbatnika'],
  ['pudding','wheat','pearl',meal(44,24),'bowl','budyń','budyniu'],

  ['soup','mushroom','water',meal(43,0,38),'bowl','zupa grzybowa','zupy grzybowej','zupę grzybową'],
  ['skewer','mushroom','wood',meal(40),'cake','szaszłyk','szaszłyka'],
  ['paste','mushroom','stone',meal(36,8),'jar','pasta grzybowa','pasty grzybowej','pastę grzybową'],
  ['extract','mushroom','crystal',meal(30,28),'drink','ekstrakt','ekstraktu'],
  ['satchel','mushroom','fiber',harvest('mushroom'),'sack','torba grzybiarza','torby grzybiarza','torbę grzybiarza'],
  ['stew','mushroom','ore',meal(49),'bowl','gulasz','gulaszu'],
  ['salve','mushroom','amber',meal(24,36),'jar','maść','maści'],
  ['remedy','mushroom','pearl',meal(22,46),'drink','lekarstwo','lekarstwa'],

  ['bucket','water','wood',harvest('water'),'jar','wiadro','wiadra'],
  ['spring','water','stone',meal(18,6,56),'drink','woda źródlana','wody źródlanej','wodę źródlaną'],
  ['frost','water','crystal',meal(25,12,65),'drink','lodowy napój','lodowego napoju'],
  ['waterskin','water','fiber',meal(19,0,85),'sack','bukłak wody','bukłaka wody'],
  ['thermos','water','ore',meal(25,0,95),'drink','termos','termosu'],
  ['infusion','water','amber',meal(30,14,55),'drink','napar','naparu'],
  ['elixir','water','pearl',meal(28,32,55),'drink','eliksir','eliksiru'],

  ['lantern','wood','amber',{night:30},'light','latarnia','latarni','latarnię'],
  ['staff','wood','pearl',{travel:20},'staff','kostur','kostura'],
  ['lens','stone','crystal',harvest('crystal'),'lens','soczewka','soczewki','soczewkę'],
  ['warmer','stone','amber',{rest:45},'light','ogrzewacz','ogrzewacza'],
  ['sieve','stone','pearl',harvest('pearl'),'net','sito','sita'],
  ['loupe','crystal','amber',harvest('amber'),'lens','lupa','lupy','lupę'],
  ['prism','crystal','pearl',{night:50},'light','pryzmat','pryzmatu'],
  ['loom','fiber','ore',harvest('fiber'),'rake','krosno','krosna'],
  ['hammock','fiber','pearl',{rest:70},'sack','hamak','hamaka'],
  ['toolbox','ore','amber',{work:1.5},'case','skrzynka narzędziowa','skrzynki narzędziowej','skrzynkę narzędziową'],
  ['magnet','ore','pearl',harvest('ore'),'magnet','magnes','magnesu'],
  ['pendant','amber','pearl',{travel:30},'lens','wisior','wisiora']
]

export const materialPairs={},materialMeals={},gear={},polish={},genitive={},accusative={},shapes={}
export const harvestTools={}
for(const [item,left,right,effect,shape,name,of,object=name] of rows){
  materialPairs[item]=[left,right]
  if(effect.energy)materialMeals[item]=effect.energy
  if(effect.harvest)harvestTools[effect.harvest]=item
  gear[item]=effect
  polish[item]=name
  genitive[item]=of
  accusative[item]=object
  shapes[item]=shape
}

const resourceNames={apple:'jabłka',berries:'jagody',mushroom:'grzyby',wheat:'pszenica',fish:'ryby',water:'woda',
  amber:'bursztyn',ore:'ruda',pearl:'perły',fiber:'włókno',crystal:'kryształy'}
export function extraEffect(item,pl=false,energy=gear[item]?.energy){
  if(!Object.hasOwn(gear,item))return ''
  const {health,wet,harvest,night,rest,travel,work}=gear[item]
  const parts=[]
  if(energy)parts.push(pl?'Energia podstawowa +'+String(energy).replace('.',',')+'.':'Base energy +'+energy+'.')
  if(health)parts.push(pl?'Przywraca '+health+' pkt zdrowia.':'Restores '+health+' health.')
  if(wet)parts.push(pl?'Przez '+wet+' s nawodnienie zmniejsza koszt marszu o połowę.':
    'Hydrates for '+wet+' seconds, halving walking cost.')
  if(harvest)parts.push(pl?'Pozwala zebrać do 2 dodatkowych porcji z naturalnego źródła ('+resourceNames[harvest]+').':
    'Gathers up to 2 extra units from a natural source of '+harvest+'.')
  if(night)parts.push(pl?'Zmniejsza bierną utratę energii w nocy o '+night+'%.':'Reduces passive energy loss at night by '+night+'%.')
  if(rest)parts.push(pl?'Zmniejsza zużycie energii podczas odpoczynku o '+rest+'%.':'Reduces resting energy loss by '+rest+'%.')
  if(travel)parts.push(pl?'Marsz kosztuje o '+travel+'% mniej energii, niezależnie od obciążenia.':
    'Walking costs '+travel+'% less energy with no load surcharge.')
  if(work)parts.push(pl?'Budowa przebiega o 50% szybciej.':'Increases building speed by 50%.')
  return parts.join(' ')
}
