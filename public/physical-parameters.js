// Standalone metadata keeps the parameter registry independent of the engine.
const control=(base,min,max,step,label,help)=>Object.freeze({base,min,max,step,label,help})
export const physicalParameters=Object.freeze({
  rebirthHealth:control(100,1,100,1,['Health upon return','Zdrowie po odrodzeniu','/ 100'],[
    'Applied when a villager returns, even if the countdown has already begun.',
    'Wartość z chwili powrotu, także gdy odliczanie już trwa.']),
  strain:control(100,0,500,5,['Strain on village sources','Wyjałowienie źródeł we wsi','%'],[
    'Scales the slowdown added by each new unit. At zero, existing strain still fades while a source is full. Water and wild sources are exempt.',
    'Skaluje spowolnienie dodawane przy odnowie każdej sztuki. Przy zerze dotychczasowe wyjałowienie nadal maleje po napełnieniu źródła. Nie dotyczy wody i źródeł poza wsią.']),
  looseLifetime:control(90,1,600,1,['Dropped item lifetime','Trwałość rzeczy na ziemi','s'],[
    'New drops and additions to a pile set its expiry. Chests and bakery trays keep their contents.',
    'Czas do zniknięcia stosu od ostatniego upuszczenia przedmiotu. Zawartość skrzyń i tac z chlebem pozostaje.']),
  shelterMeal:control(25,0,100,1,['Meal bonus in shelter','Premia za posiłek w schronieniu','%'],[
    'Extra energy from food and drinks in a cottage with space or at a camp. Includes cooking and milling.',
    'Dodatkowa energia z jedzenia i napojów w chacie z miejscem lub w obozie. Obejmuje gotowanie i mielenie.']),
  webSeconds:control(5,0,30,1,['Spider slowdown','Spowolnienie przez pajęczynę','s'],[
    'New webs slow walking by 25% for this long. Energy loss is independent.',
    'Nowe pajęczyny spowalniają marsz o 25% na ten czas. Utrata energii jest niezależna.']),
  retreatCount:control(3,1,20,1,['Group that scares animals','Grupa płosząca zwierzęta','villagers','os.'],[
    'Animals retreat at this many visible, unsheltered villagers in their detection radius.',
    'Zwierzę ucieka, gdy w swoim zasięgu widzi co najmniej tylu mieszkańców poza schronieniem.'])
})
