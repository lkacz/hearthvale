import test from 'node:test'
import assert from 'node:assert/strict'
import {selectLanguage} from '../public/language.js'
import {t} from '../public/i18n.js'
import {FORMULAS,MINERALS} from '../public/exchange.js'
import {gatherText} from '../public/gather-rule.js'

test.beforeEach(()=>selectLanguage('pl',false))
test.afterEach(()=>selectLanguage('en',false))

test('Polish item forms agree in recipes, inventories, storage, trades and gathering criteria',()=>{
  for(const name of [...MINERALS,...Object.keys(FORMULAS)]){
    assert.notEqual(t(name),name)
    assert.equal(t('2 '+name),'2 × '+t(name))
  }
  assert.equal(t('wood + ore = pump'),'drewno + ruda = pompa')
  assert.equal(t('stone + ore = mill'),'kamień + ruda = młyn')
  assert.equal(t('wood + fiber = cart'),'drewno + włókno = wózek')
  assert.equal(t('Pip gathered ore.'),'Pip zbiera rudę.')
  assert.equal(t('Pip gathered 2 fish.'),'Pip zbiera 2 × ryba.')
  assert.equal(t('Pip stored pearl in Market chest (c1) for later.'),'Pip odkłada na później perłę · Skrzynia na targu (c1).')
  assert.equal(t('Pip offered Fern pearl for pump.'),'Pip oferuje Fern perłę w zamian za pompę.')
  const obey=gatherText({period:'day',item:'pearl',count:1,store:true})
  const breach=gatherText({period:'each',item:'amber'})
  assert.match(t('Followed · '+obey+'. Broken · '+breach+'.'),/jednostki perły.*schowku.*zebranie bursztynu/)
})

test('Polish observer text distinguishes attempts from outcomes and preserves the source language',()=>{
  const cases=[
    ['I can follow this path and see where it leads.',/ścieżką.*prowadzi/],
    ['Landmark altar · Day 1 · 09:00',/Punkt orientacyjny.*ołtarz.*Dzień 1/],
    ['I wonder what happens if I leave water at altar.',/jeśli zostawię na ołtarzu wodę/],
    ['I wonder what happens if I leave pearl at altar.',/jeśli zostawię na ołtarzu perłę/],
    ['I could fit a pump at h12 and see what changes.',/zamontować pompę w chacie h12/],
    ['Carrying pearl',/^Niesie perłę$/],
    ['Installing pump',/^Montuje pompę$/],
    ['Rowan fitted a pump at h12.',/^Rowan montuje pompę w chacie h12\.$/],
    ['I fitted a mill at s1.',/^Montuję młyn w chacie s1\.$/],
    ['Pip received bread from the mill at s1.',/^Pip dostaje chleb z młyna w chacie s1\.$/],
    ['Bread from the mill · +40 energy',/^Chleb z młyna · \+40 energii$/],
    ['I ate wheat at s1 and the mill gave me bread.',/pszenicy.*s1.*młyna chleb/],
    ['Drop failed. That item does not fit the workshop.',/Niepowodzenie.*warsztacie/],
    ['This cottage already has a device.',/zamontowane urządzenie/],
    ['placed amber on the altar.',/^kładzie na ołtarzu bursztyn\.$/],
    ['Fern placed crystal on the altar.',/^Fern kładzie na ołtarzu kryształ\.$/],
    ['I placed pearl on the altar. My health and energy reached 100. My pack filled with food.',/ołtarzu perłę.*energia.*100.*jedzeniem/]
  ]
  for(const [text,pattern] of cases)assert.match(t(text),pattern)
  selectLanguage('en',false)
  for(const [text] of cases)assert.equal(t(text),text)
})
