import {goods} from './pl-economy.js'
import {t} from './i18n.js'

const actions={gather:'zbieranie',store:'odkładanie do skrzyni',withdraw:'wyjmowanie ze skrzyni',
  eat:'posiłek',craft:'wytwarzanie',drop:'odkładanie',give:'darowizna',read:'lektura',work:'budowa',
  guard:'warta',rest:'odpoczynek'}
const step=(action,item)=>actions[action]+(item?' ('+t(item)+')':'')
const decimal=n=>n.replace('.',',')

export const messages={
  'I could gather the rest of the materials and check for a plot when I arrive.':'Mogę zdobyć resztę materiałów i na miejscu rozejrzeć się za działką.'
}
export const patterns=[
  [/^I worked on (.+) before\. It still needs another shift\.$/,'Praca przy $1 wciąż czeka na dokończenie. Mogę wrócić na kolejną zmianę.'],
  [/^I can see (.+) is unfinished\. I could contribute a shift\.$/,'Widzę, że budowa $1 jeszcze trwa. Mogę pomóc przez jedną zmianę.'],
  [/^I have (\d+\/\d+) building supplies\. Is there room nearby\?$/,'Mam już $1 materiałów budowlanych. Czy w pobliżu znajdzie się miejsce na dom?'],
  [/^I still need (\w+) to build\. Is it still where I saw it\?$/,(_,item)=>'Do budowy brakuje mi materiału ('+t(item)+'). Czy nadal jest w tym samym miejscu?'],
  [/^I could get the missing parts to try making (\w+)\.$/,(_,item)=>'Mogę zdobyć brakujące składniki i wypróbować przepis ('+t(item)+').'],
  [/^I could bring the missing supplies to the plot I saw at (\(-?\d+, -?\d+\))\.$/,'Mogę donieść brakujące materiały na zauważoną działkę $1.'],
  [/^If I can get (\w+) in time, (.+) offers (\w+)\.$/,(_,want,name,item)=>
    name+' proponuje wymianę ('+t(want)+' → '+t(item)+'). Może zdążę zdobyć brakujący przedmiot.'],
  [/^([a-z]\w*) (route|run)$/,(_,item,kind)=>Object.hasOwn(goods,item)?
    (kind==='route'?'Ścieżka':'Sposób')+' · '+goods[item]:item+' '+kind],
  [/^I can try “(.+)” here and measure the result\.$/,(_,name)=>'Mogę tutaj wypróbować „'+t(name)+'” i sprawdzić wynik.'],
  [/^(?:(I could save this\. )|I could show (.+?) my routine\. )?([a-z]+)(?: (\w+))? → ([a-z]+)(?: (\w+))?\. (Measured together|Estimate from separate trials|Estimate for tested steps only) · energy ([-+.\d]+), health ([-+.\d]+), pleasure ([-+.\d]+), suffering ([-+.\d]+)\.$/,
    (_,save,peer,start,first,end,last,measure,e,h,p,s)=>
      (save?'Mogę to zapisać. ':peer?'Może '+peer+' też zechce wypróbować mój sposób. ':'')+
      step(start,first)+' → '+step(end,last)+'. '+
      (measure==='Measured together'?'Łączny wynik':measure==='Estimate for tested steps only'?'Szacunek dla sprawdzonych kroków':'Szacunek z osobnych prób')+
      ' · energia '+decimal(e)+', zdrowie '+decimal(h)+', przyjemność '+decimal(p)+', cierpienie '+decimal(s)+'.']
]
