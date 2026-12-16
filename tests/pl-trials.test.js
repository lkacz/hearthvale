import test from 'node:test'
import assert from 'node:assert/strict'
import {selectLanguage} from '../public/language.js'
import {t} from '../public/i18n.js'
import {report} from '../public/local-culture.js'

test.beforeEach(()=>selectLanguage('pl',false))
test.afterEach(()=>selectLanguage('en',false))

test('Polish trial reports translate both ingredients even in clipped library entries',()=>{
  const text=report({action:'discover',item:'pearl',want:'apple',energy:-1.5,health:-1.2})
  const clipped=text.slice(0,80)+'…'
  const log='Iris wrote in the library · l36 · “'+clipped+'”'
  assert.match(t(text),/perła \+ jabłko.*energii -1,5, zmiana zdrowia -1,2/)
  assert.match(t(log),/Iris pisze w bibliotece · l36 · „.*perła \+ jabłko.*energii -1,5…”/)
  assert.doesNotMatch(t(log),/health|zdrowia|I tried|pearl|apple/)
  assert.match(t(report({action:'rest',energy:2,health:0})),/odpoczynek.*energii \+2, zmiana zdrowia 0/)
  assert.equal(t('I tried something new.'),'I tried something new.')
  selectLanguage('en',false)
  assert.equal(t(text),text)
  assert.equal(t(log),log)
})

test('Polish reports and trade responses translate recipe names without changing the saved ID',()=>{
  const trial={action:'offer',item:'recipe:chowder',energy:-1.2,health:0}
  for(const sentence of [report(trial),'I don’t have recipe:chowder to trade.',
    'I don’t want to part with recipe:chowder on these terms.','I could trade recipe:chowder for recipe:bread.']){
    assert.match(t(sentence),/przepis na zupę rybną/)
    assert.doesNotMatch(t(sentence),/recipe:|chowder|bread/)
  }
  assert.equal(t('recipe:custom'),'recipe:custom')
  assert.equal(trial.item,'recipe:chowder')
})

test('Polish interruption notices also translate the nested reason',()=>{
  assert.match(t('Action stopped · Share failed. Already known to everyone listening.'),/Przerwano działanie .*Niepowodzenie .*Wszyscy w zasięgu głosu już o tym wiedzą\./)
  assert.match(t('Action stopped · Lost sight of Koa 2.'),/Przerwano działanie .*Koa 2\./)
  for(const reason of ['I collapsed.','My life ended.','That cottage is full.','Inventory full.',
    'Offer changed. Review the current terms.','Path blocked.','I cannot see that here.']){
    assert.notEqual(t(reason),reason)
  }
  assert.equal(t('Could not reach Codex.'),'Nie udało się połączyć z Codex.')
})
