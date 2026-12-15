// Inventory, actions, storage and law reports share these inflected names.
// Only the observer sees the translation. Item IDs in saves stay unchanged.
import {polish,accusative as objects} from './materials.js'
export const goods={
  ...polish,
  berries:'jagody',wheat:'pszenica',fish:'ryba',apple:'jabłko',bread:'chleb',mushroom:'grzyb',water:'woda',
  porridge:'owsianka',chowder:'zupa rybna',cordial:'sok',tart:'tarta',sword:'miecz',axe:'topór',shield:'tarcza',
  sled:'sanie',fiber:'włókno',stone:'kamień',wood:'drewno',crystal:'kryształ',
  ore:'ruda',amber:'bursztyn',pearl:'perła',mill:'młyn',pump:'pompa',cart:'wózek',
  basket:'kosz',drill:'wiertło',cloak:'płaszcz',balsam:'balsam leczniczy',chariot:'rydwan',wagon:'wóz',
  hoist:'wyciąg',tent:'namiot',ration:'prowiant',feast:'uczta',tonic:'tonik',caravan:'karawana',
  crane:'dźwig',greenhouse:'szklarnia',bakery:'piekarnia',clinic:'lecznica',granary:'spichlerz',pavilion:'ruchomy obóz'
}
export const accusative={
  ...goods,...objects,wheat:'pszenicę',fish:'rybę',water:'wodę',porridge:'owsiankę',chowder:'zupę rybną',
  tart:'tartę',shield:'tarczę',ore:'rudę',pearl:'perłę',pump:'pompę',feast:'ucztę',
  caravan:'karawanę',greenhouse:'szklarnię',bakery:'piekarnię',clinic:'lecznicę'
}
const breadSource={mill:'z młyna',bakery:'z piekarni',greenhouse:'ze szklarni',granary:'ze spichlerza'}

export const messages={
  'Altar':'Ołtarz','altar':'ołtarz','Installed devices':'Zamontowane urządzenia',
  'Landmark':'Punkt orientacyjny','landmark':'punkt orientacyjny',
  'Landmark altar':'Punkt orientacyjny · ołtarz','mill bread':'chleb z młyna',
  'I want a closer look at altar.':'Chcę przyjrzeć się ołtarzowi z bliska.',
  'I examined altar.':'Przyglądam się ołtarzowi.',
  'A flat stone top with a shallow hollow.':'Płaska kamienna płyta z niewielkim zagłębieniem.',
  'I need to reach a finished cottage.':'Muszę dotrzeć do gotowej chaty.',
  'That item does not fit the workshop.':'Tego przedmiotu nie da się zamontować w warsztacie.',
  'This cottage already has a device.':'W tej chacie jest już zamontowane urządzenie.',
  'I need to reach a fitted workshop.':'Muszę dotrzeć do chaty z urządzeniem.',
  'I need to reach the landmark.':'Muszę dotrzeć do punktu orientacyjnego.',
  'At the altar':'Przy ołtarzu',
  'I can follow this path and see where it leads.':'Mogę pójść tą ścieżką i zobaczyć, dokąd prowadzi.',
  'Natural sources':'Naturalne źródła',
  'Village sources under strain':'Źródła osłabione zbiorami we wsi',
  'Frontier':'Poza wsią',
  'Available / capacity. Outside the village, only regions active around villagers are counted.':'Dostępne / pojemność. Poza wioską liczą się tylko aktywne tereny wokół mieszkańców.',
  'Loose items':'Przedmioty na ziemi',
  'Workshops & transport':'Warsztaty i transport',
  'Pumps':'Pompy','Mills':'Młyny','Carts in packs':'Wózki w plecakach',
  'Uses':'Użycia',
  'A finished cottage can house one pump or one mill.':'W gotowej chacie można zamontować jedną pompę lub jeden młyn.',
  'Accepted offerings':'Przyjęte dary',
  'Where resources come from':'Skąd się biorą zasoby',
  'Frequent harvests slow the recovery of food and materials in the village. Leave a full source untouched to restore its growth rate. At night, resources recover at half speed.':'Częste zbiory we wsi spowalniają odnawianie się żywności i materiałów. Pełne źródło z czasem odzyskuje zwykłe tempo wzrostu, jeśli nikt z niego nie korzysta. Nocą zasoby odnawiają się o połowę wolniej.',
  'Ore, fiber, amber, pearls and crystals occur naturally beyond the village. Compare active regions with the village in Insights → Resources.':'Naturalne źródła rudy, włókna, bursztynu, pereł i kryształów znajdują się poza wsią. W sekcji Analizy → Zasoby porównasz zapasy wioski i aktywnych okolic.',
  'Outside the village, a villager can gather two units of food at once if the source has enough and the pack has room. This excludes water.':'Poza wsią mieszkaniec może zebrać dwie porcje jedzenia naraz, jeśli w źródle jest ich dość, a w plecaku są dwa wolne miejsca. Nie dotyczy to wody.',
  'Villagers can install a device by placing it at a finished cottage. Each cottage has room for one device.':'Mieszkańcy mogą zamontować urządzenie, kładąc je przy gotowej chacie. Każda chata ma miejsce na jedno urządzenie.',
  'Pump · Wood + ore':'Pompa · Drewno + ruda',
  'Food sources within 430 pixels recover twice as fast, even after heavy use. Overlapping pumps give the same bonus as one pump.':'W promieniu 430 pikseli żywność odnawia się dwa razy szybciej, nawet po intensywnych zbiorach. Zasięgi kilku pomp mogą się pokrywać, ale ich działanie się nie sumuje.',
  'Mill · Stone + ore':'Młyn · Kamień + ruda',
  'Eating wheat at a cottage with a mill also yields one loaf of bread.':'Kto zje pszenicę przy chacie z młynem, otrzyma też bochenek chleba.',
  'Every 60 seconds a mill can turn one wheat from a field within 430 pixels into a public loaf at the door. It waits until the loaf is taken and leaves at least one wheat in the field.':'Co 60 sekund młyn może pobrać porcję pszenicy z pola w promieniu 430 pikseli i wystawić przy drzwiach chleb dla każdego. Z następnym wypiekiem czeka, aż ktoś odbierze bochenek. Na polu zawsze zostawia przynajmniej jedną porcję.',
  'Cart · Wood + fiber':'Wózek · Drewno + włókno',
  'Carrying a cart halves the energy cost of walking and removes the cost of the load. A sled gives no extra discount.':'Wózek w plecaku zmniejsza o połowę koszt energetyczny marszu i znosi koszt obciążenia. Sanie nie dają wtedy dodatkowej oszczędności.',
  'Travel':'Podróże','Irrigation':'Nawadnianie','Milling':'Mielenie'
}
export const patterns=[
  [/^Bread from the (mill|bakery|greenhouse|granary) · \+(\d+) energy$/,(_,place,n)=>'Chleb '+breadSource[place]+' · +'+n+' energii'],
  [/^House (h\d+) is (\d+)% complete\.$/,'Chata $1 · ukończono $2%.'],
  [/^My health rose by ([\d.]+) after (\w+)\.$/,(_,n,item)=>'Odzyskuję '+n.replace('.',',')+' pkt zdrowia ('+goods[item]+').'],
  [/^I gained ([\d.]+) energy at a feast with (.+)\.$/,(_,n,person)=>'Dzięki uczcie u '+person+' zyskuję '+n.replace('.',',')+' pkt energii.'],
  [/^My feast restored energy for (\d+) (?:person|people)\.$/,(_,n)=>'Moja uczta przywraca energię '+n+(n==='1'?' osobie.':' osobom.')],
  [/^Lost (\w+) to theft$/,(all,item)=>Object.hasOwn(goods,item)?'Skradziono mi '+accusative[item]:all],
  [/^(Carrying|Installing) (\w+)$/, (all,v,item)=>Object.hasOwn(goods,item)?
    (v==='Carrying'?'Niesie ':'Montuje ')+accusative[item]:all],
  [/^fitted a (pump|mill|bakery|greenhouse|clinic|granary) at (s1|h\d+)\.$/,(_,item,id)=>'montuje '+accusative[item]+' w chacie '+id+'.'],
  [/^I fitted a (pump|mill|bakery|greenhouse|clinic|granary) at (s1|h\d+)\.$/,(_,item,id)=>'Montuję '+accusative[item]+' w chacie '+id+'.'],
  [/^I could fit a (pump|mill|bakery|greenhouse|clinic|granary) at (s1|h\d+) and see what changes\.$/,(_,item,id)=>
    'Mogę zamontować '+accusative[item]+' w chacie '+id+' i zobaczyć, co się zmieni.'],
  [/^received bread from the (mill|bakery|greenhouse|granary) at (s1|h\d+)\.$/,(_,kind,id)=>'dostaje chleb '+breadSource[kind]+' w chacie '+id+'.'],
  [/^I ate wheat at (s1|h\d+) and the (mill|bakery|greenhouse|granary) gave me bread\.$/,(_,id,kind)=>'Po zjedzeniu pszenicy w chacie '+id+' dostaję '+breadSource[kind]+' chleb.'],
  [/^I wonder what happens if I leave (\w+) at altar\.$/,(all,item)=>Object.hasOwn(goods,item)?
    'Ciekawe, co się stanie, jeśli zostawię na ołtarzu '+accusative[item]+'.':all],
  [/^placed (crystal|amber|pearl) on the altar\.$/,(_,item)=>'kładzie na ołtarzu '+accusative[item]+'.'],
  [/^I placed (crystal|amber|pearl) on the altar\. My health and energy reached 100\. My pack filled with food\.$/,(_,item)=>
    'Kładę na ołtarzu '+accusative[item]+'. Zdrowie i energia wzrastają do 100. Plecak wypełnia się jedzeniem.']
]
