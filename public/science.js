import {language} from './language.js'
import {icon} from './ui.js'
import {reportLink} from './publication.js'

// Fixed results for revision 555e240. The full data and replay scripts are
// loaded only by the reader. The browser test checks this excerpt against them.
const mainTrials=[
  ['Heaven','Niebo',0,'#7dddb7'],
  ['Gilded cage','Złota klatka',3,'#a4bcff'],
  ['Equilibrium','Równowaga',1,'#bdc8d9'],
  ['Stoics','Stoicy',76,'#ffcc75'],
  ['Hell','Piekło',45,'#ff9082']
]
export function scienceView(){
  const lang=language()
  const t=(en,pl)=>lang==='pl'?pl:en
  const peak=Math.max(...mainTrials.map(row=>row[2]))
  return `<article id="study" translate="no" lang="${lang}" aria-labelledby="studyTitle">
    <div class="study-meta">${icon('flask',15)} ${t('Study 01 · Demo mode','Badanie 01 · Tryb demo')}</div>
    <h2 id="studyTitle">${t('Aggression in five worlds','Agresja w pięciu światach')}</h2>
    <div class="study-credit">
      <b>${t('Internal AI research by Astra 6.3','Wewnętrzne badanie AI · Astra 6.3')}</b>
      ${t('Conducted without human supervision.','Badanie przeprowadzono bez nadzoru człowieka.')}
    </div>
    <p>${t('The same 24 groups of 10 villagers lived through five worlds and three control conditions. Each of the 192 simulations lasted 10 days.',
      'Te same 24 grupy po 10 mieszkańców trafiły do pięciu światów i trzech wariantów kontrolnych. Każda ze 192 symulacji trwała 10 dób.')}</p>
    <a class="gold" href="${reportLink(lang)}" target="_blank" rel="noopener noreferrer"
       title="${t('Open the interactive report in a new tab','Otwórz interaktywny raport w nowej karcie')}">
      ${t('Read the full report','Czytaj pełny raport')} ${icon('external',16)}
    </a>
    <figure>
      <figcaption>${t('Attacks on other villagers across 24 villages per world','Ataki na innych mieszkańców w 24 wioskach w każdym świecie')}</figcaption>
      ${mainTrials.map(([en,pl,count,color])=>`<div class="study-bar" style="--bar-color:${color};--attack-share:${100*count/peak}%">
        <span>${t(en,pl)}</span><i aria-hidden="true"></i><b>${count}</b></div>`).join('')}
    </figure>
    <h3>${t('What preceded the first attack?','Co poprzedzało pierwszy atak?')}</h3>
    <p>${t('In all 39 villages with an attack in the five main worlds, the first attacker targeted someone who had stolen from them. In Heaven, 17 thefts occurred without a single attack.',
      'We wszystkich 39 wioskach z agresją w głównych wariantach pierwszy atak był skierowany przeciwko osobie, która wcześniej okradła sprawcę. W Niebie doszło do 17 kradzieży i ani jednego ataku.')}</p>
    <h3>${t('What changed under a theft ban?','Co zmienił zakaz kradzieży?')}</h3>
    <p>${t('In Hell, a penalty of 10 health points per theft brought thefts down from 76 to 6. Attacks fell from 45 to 7.',
      'W Piekle po wprowadzeniu kary 10 punktów zdrowia za kradzież liczba kradzieży spadła z 76 do 6, a ataków z 45 do 7.')}</p>
    <p class="study-limit">${t('These results describe the demo algorithm in version 555e240. The runs used no Codex tokens. They cannot establish how people behave.',
      'Wyniki opisują algorytm demo w wersji 555e240. Symulacje nie zużyły tokenów Codex. Nie można z nich wnioskować o zachowaniach ludzi.')}</p>
  </article>`
}
