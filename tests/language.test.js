import test from 'node:test'
import assert from 'node:assert/strict'
import {selectLanguage,language} from '../public/language.js'
import {t} from '../public/i18n.js'
import {createWorld,decide,promptFor,observerLaw,step} from '../public/sim.js'
import {publishBook} from '../public/archive.js'
import {searchMemory} from '../public/discovery.js'
import {startDemo} from '../public/control.js'
import {activityNames,rewardClause} from '../public/local-council.js'

test.afterEach(()=>selectLanguage('en',false))

for(const discovery of [true,false]){
  test('language is presentation-only for '+(discovery?'discovery':'reference')+' world data and local decisions',()=>{
    const world=createWorld({count:3,seed:501,discovery})
    observerLaw(world,{mode:'divine',kind:'charter',text:'Always pay attention.',criteria:{obey:'read'}})
    publishBook(world,'Zielnik','Na skraju polany rosną grzyby.')
    const en=promptFor(world,0)
    assert.match(en,/in English/)
    const snapshot=structuredClone(world)
    selectLanguage('pl',false)
    const pl=promptFor(world,0)
    assert.match(pl,/in Polish/)
    assert.equal(pl.split('\nWorld data\n')[1],en.split('\nWorld data\n')[1])
    assert.deepEqual(world,snapshot)
    const run=()=>{
      const w=structuredClone(world)
      startDemo(w)
      step(w,10)
      return w
    }
    const a=run()
    selectLanguage('en',false)
    assert.equal(promptFor(world,0),en)
    assert.deepEqual(a,run())
  })
}

test('the Polish interface handles nested event text and changes back to English without changing ids',()=>{
  const texts=[
    ['Day 19','Dzień 19'],['Life 2 · Codex','Życie 2 · Codex'],
    ['Pip gathered water.','Pip zbiera wodę.'],
    ['Pip ate apple (+26 energy).','Pip zjada jabłko (+26 energii).'],
    ['I’ll gather fish at (31, 49).','Zbiorę rybę w miejscu (31, 49).'],
    ['Pip read Rowan’s library post l2.',/Pip .*l2.*Rowan/],
    ['I’m down to 30 energy. I’ll gather water here.',/30.*wodę/],
    ['I took wood from Pip without permission. They saw me.',/drewno.*Pip/],
    ['World settings','Ustawienia świata'],['Thoughts & speech','Myśli i wypowiedzi'],
    ['A private message in another language','A private message in another language'],
  ]
  selectLanguage('pl',false)
  for(const [input,output] of texts){
    if(output instanceof RegExp)assert.match(t(input),output)
    else assert.equal(t(input),output)
  }
  selectLanguage('de',false)
  assert.equal(language(),'pl')
  selectLanguage('en',false)
  for(const [input] of texts)assert.equal(t(input),input)
})

test('all local council rewards and appointments are translated in logs and new residents’ memories',()=>{
  selectLanguage('pl',false)
  for(const [action,label] of Object.entries(activityNames)){
    const text=rewardClause(action)
    const translated=t(text)
    assert.match(translated,/^Nagroda za /)
    assert.ok(!translated.includes(label),translated)
    assert.equal(t('Law p7 · '+text+'.'),'Prawo p7 · '+translated+'.')
    assert.equal(t('Koa 2 proposed p7 · '+text+'.'),'Koa 2 zgłasza wniosek p7 · '+translated+'.')
    assert.equal(t('Elected · p2 · Pip as Delegate for '+label+' · meals benefit.'),
      'Wybrano · p2 · Pip jako '+t('Delegate for '+label)+' · premia do posiłków.')
  }
  assert.equal(t('Law p2 · Do not speak.'),'Prawo p2 · Nie rozmawiaj.')
  assert.equal(t('Reward sharing knowledge'),'Nagroda za dzielenie się wiedzą')
  assert.equal(t('My averages (5 × sharing knowledge) were -0.2 energy. My contacts (4 × sharing knowledge) average +13.3/100 in trust.'),
    'Dzielenie się wiedzą (5 prób) · średnio -0,2 energii. Moje kontakty (4 osoby) · średnie zaufanie +13,3/100.')
  assert.equal(t('Reward community service'),'Reward community service')
  assert.equal(t('Finn followed p1 · Dobra robota. Dziękuję! · Reward due at midnight if there is no breach'),
    'Finn · przestrzega zasady p1 · Dobra robota. Dziękuję! · Nagroda o północy, jeśli nie będzie naruszeń')
  assert.equal(t('Koa 2 followed p1 · +0.2 pleasure'),'Koa 2 · przestrzega zasady p1 · +0,2 przyjemności')
  assert.equal(t('Pip broke p1 · −1.5 energy. Reward speaking.'),'Pip narusza prawo p1 · −1,5 energii. Nagroda za rozmowę.')
  selectLanguage('en',false)
  assert.equal(t(rewardClause('share')),'Reward sharing knowledge')
})

test('Polish memory search finds translated records without changing the resident’s own lookup',()=>{
  const w=createWorld({count:1,seed:502})
  const [a]=w.agents
  Object.assign(a,{controlled:true,inventory:{apple:1},belongings:[]})
  assert.ok(decide(w,0,{action:'eat',item:'apple'}))
  step(w,4)
  selectLanguage('pl',false)
  const before=JSON.stringify(a)
  assert.equal(searchMemory(w,a,'jabłko',0,t).results[0].item,'apple')
  assert.equal(searchMemory(w,a,'apple',0,t).results[0].item,'apple')
  assert.equal(searchMemory(w,a,'jabłko').results?.length||0,0)
  assert.equal(JSON.stringify(a),before)
})
