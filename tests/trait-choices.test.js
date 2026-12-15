import {before, test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

// Use the same fixed RNG pairs and actual first decisions as the CLI report.
// The margins check substantial shifts, leaving room to retune the weights.
const pairs = 250
let results
before(() => {
  const tool = fileURLToPath(new URL('../tools/trait-trials.js', import.meta.url))
  const output = execFileSync(process.execPath, [tool, String(pairs), '--json'], {encoding:'utf8'})
  const report = JSON.parse(output)
  assert.equal(report.pairs, pairs)
  results = report.results
})

// Signed percentage-point change as the specified trait rises from 10 to 90.
function change(trait, scenario, choice) {
  const row = results.find(r => r.scenario === scenario && r.trait === trait && r.choice === choice)
  assert.ok(row, 'Missing trial for '+[trait, scenario, choice].join(' / '))
  return 100 * (row.high - row.low) / pairs
}

test('extraversion increases social approach and gathering with or without a wolf nearby', () => {
  assert.ok(change('extraversion','Stranger','Talk or exchange') > 8)
  assert.ok(change('extraversion','Safe, stranger','Gather food or wood') > 4)
  assert.ok(change('extraversion','Two berry patches','Gather near wolf') > 4)
})

test('neuroticism reduces risky gathering more than safe gathering and favors familiar company', () => {
  const risky = change('neuroticism','Two berry patches','Gather near wolf')
  const safe = change('neuroticism','Two berry patches','Gather in safety')
  assert.ok(risky < -4 && safe - risky > 5)
  const stranger = change('neuroticism','Stranger','Talk or exchange')
  const familiar = change('neuroticism','Past trades & gifts','Talk or exchange')
  assert.ok(stranger < -8 && familiar - stranger > 5)
})

test('openness increases exploration, discovery and invention taken together', () => {
  assert.ok(change('openness','Unknown recipe','Explore/find/invent') > 10)
})

test('agreeableness increases generosity and reduces theft given complementary goods', () => {
  assert.ok(change('agreeableness','Complementary goods','Gift or share') > 5)
  assert.ok(change('agreeableness','Complementary goods','Steal') < -5)
})

test('conscientiousness and neuroticism each advance food gathering with an empty pack', () => {
  for (const trait of ['conscientiousness','neuroticism']) {
    assert.ok(change(trait,'Empty, 37 energy','Gather food') > 5, trait)
  }
})
