import test from 'node:test'
import assert from 'node:assert/strict'
import {selectLanguage} from '../public/language.js'
import {t} from '../public/i18n.js'
import {ratePreview,villagerCost} from '../public/usage-view.js'
import {measure} from '../public/usage.js'

test.afterEach(()=>selectLanguage('en',false))

test('Polish usage labels handle singular, teens, plurals and fractional credits',()=>{
  selectLanguage('pl',false)
  assert.equal(t('1 token'),'1 token')
  assert.equal(t('2 tokens'),'2 tokeny')
  assert.equal(t('12 tokens'),'12 tokenów')
  assert.equal(t('102 tokens'),'102 tokeny')
  assert.equal(t('≈ 0,00525 credits*'),'≈ 0,00525 kredytu*')
  assert.equal(t('Run 3 · gpt-6-luna · Completed'),'Sesja 3 · gpt-6-luna · Zakończona')
  assert.equal(t('Run finished · 21 actions · 24 tokens reported. World paused.'),
    'Sesja zakończona · 21 działań · Zgłoszono 24 tokeny. Symulacja wstrzymana.')
  assert.equal(t('Codex stopped. Sign in with ChatGPT first. World paused.'),
    'Zatrzymano Codex. Najpierw zaloguj się przez ChatGPT. Symulacja wstrzymana.')
})

test('switching languages reformats usage and rates without changing billing records',()=>{
  const usage=measure('gpt-6-luna',{inputTokens:1000,cachedInputTokens:500,outputTokens:100})
  const a={usage:{...usage,sent:1,received:1}}
  const saved=structuredClone(a)
  const en=villagerCost(a)
  assert.match(en,/0\.002625 credits/)
  selectLanguage('pl',false)
  assert.match(ratePreview('gpt-6-luna'),/>12,5</)
  assert.match(villagerCost(a),/0,002625 credits/)
  selectLanguage('en',false)
  assert.match(ratePreview('gpt-6-luna'),/>12\.5</)
  assert.equal(villagerCost(a),en)
  assert.deepEqual(a,saved)
})

test('housing and storage events translate names of places and keep the original IDs',()=>{
  const move='Pip was assigned to House h1 from First cottage.'
  const saved='Pip stored water in Camp chest (c-42,731) for later.'
  selectLanguage('pl',false)
  assert.equal(t(move),'Pip przeprowadza się z pierwszej chaty do chaty h1.')
  assert.equal(t(saved),'Pip odkłada na później wodę · Skrzynia w obozie (c-42,731).')
  assert.equal(t('1 place free'),'1 wolne miejsce')
  assert.equal(t('2 places free'),'2 wolne miejsca')
  assert.equal(t('18 / 18s worked · Finished Day 1 · 09:54'),'Czas pracy · 18 / 18 s · Ukończono · Dzień 1 · 09:54')
  selectLanguage('en',false)
  assert.equal(t(move),move)
  assert.equal(t(saved),saved)
})
