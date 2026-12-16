import {t} from './i18n.js'

export const messages={
  'Observer adjustment':'Korekta obserwatora',
  'Without points for examples and reports':'Bez punktów za obserwacje i relacje',
  'Without points for own experience and later effects':'Bez punktów za własne doświadczenie i dalsze skutki',
  'Same options and draw. Only the indicated points are removed.':'Te same możliwości i losowanie. Pomijamy tylko wskazane punkty.',
  'Local choice':'Decyzja w demie','Options considered':'Rozważone możliwości',
  'Compare alternatives':'Porównaj możliwości','Selected':'Wybór',
  'Similar trials':'Podobne próby','Starting score':'Ocena wstępna','Own experience':'Własne doświadczenie',
  'Later effects':'Dalsze skutki','Examples and reports':'Obserwacje i relacje',
  'Constraints':'Ograniczenia','Exploration draw':'Losowanie','Final score':'Wynik',
  'Scores compare options for this decision only. Higher scores win.':'Punkty służą do porównania możliwości w tej konkretnej decyzji. Wygrywa najwyższy wynik.',
  'Starting scores include needs, traits and the situation. Similar trials and later outcomes adjust them. Reports and examples can influence a choice without becoming personal evidence.':
    'Ocena wstępna uwzględnia potrzeby, cechy i sytuację. Korygują ją wyniki podobnych prób i późniejsze skutki. Cudze relacje i zachowania mogą zmienić wybór, ale nie stają się własnymi doświadczeniami.',
  'Constraints include recent repeats, danger and laws. The draw varies choices and balances groups of similar actions. Values are rounded.':
    'Ograniczenia obejmują powtórzenia, zagrożenia i prawa. Losowanie różnicuje wybory i wyrównuje szanse grup podobnych działań. Wartości są zaokrąglone.',
  'Local simulation · Choices are scored in your browser. The comments use sentence patterns and measured results. No AI tokens are used.':
    'Symulacja lokalna · Przeglądarka ocenia możliwości działania. Komentarze powstają z szablonów zdań i wyników prób. Demo nie zużywa tokenów AI.'
}
const term=k=>k.startsWith('recipe:')?'przepis na '+t(k.slice(7)):t(k)
const measures={energy:'energii',health:'zdrowia',pleasure:'przyjemności',suffering:'cierpienia'}
export const patterns=[
  [/^My (energy|health|pleasure|suffering) change for (\w+)(?: \((\w+)\))? averaged ([-+\d.]+) over (\d+) attempts\. Last time I recorded ([-+\d.]+)\.$/,
    (_,key,action,item,mean,count,last)=>'Moje próby · '+t(action)+(item?' ('+t(item)+')':'')+' × '+count+
      '. Średnia zmiana '+measures[key]+' '+mean.replace('.',',')+', ostatnio '+last.replace('.',',')+'.'],
  [/^I can compare my result with what (.+) told me\.$/,(_,who)=>'Mogę porównać swój wynik z tym, o czym mówi '+who+'.'],
  [/^I can check a report about (\S+)\.$/,(_,k)=>'Mogę sprawdzić, czy ten zasób wciąż tam jest. Chodzi o '+t(k)+'.'],
  [/^I could get closer to (.+)\.$/,(_,who)=>'Mogę podejść bliżej. W pobliżu jest '+who+'.'],
  [/^I could keep watch near (.+)\.$/,(_,who)=>'Mogę stanąć na straży. W pobliżu jest '+who+'.'],
  [/^I might take (\S+) from (.+) without asking\.$/,(_,k,who)=>'Mogę zabrać coś bez pytania. '+who+' ma chyba '+t(k)+'.'],
  [/^I could trade (\S+) for (\S+)\.$/,(_,give,get)=>'Mogę zaproponować wymianę. Oferuję '+term(give)+', w zamian chcę '+term(get)+'.'],
  [/^I could withdraw my offer to (.+)\.$/,(_,who)=>'Mogę wycofać ofertę. Jej adresatem jest '+who+'.'],
  [/^I could leave (\S+) in the chest for anyone\.$/,(_,k)=>'Mogę zostawić coś dla wszystkich w skrzyni. Może '+t(k)+'?'],
  [/^mean (pleasure|suffering) ([-+−\d.]+)$/,(_,k,n)=>'średnia zmiana '+(k==='pleasure'?'przyjemności':'cierpienia')+' '+n.replace('.',',')]
]
