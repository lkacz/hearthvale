// node tools/trait-trials.js [pairs per comparison] [--json]
// One fresh local decision per trial. These are scenario-specific rates,
// not estimates of population frequencies or human personality effects.
import assert from 'node:assert/strict'
import {createWorld, step, sheltered} from '../public/sim.js'
import {spawnBeast} from '../public/wildlife.js'
import {canSee} from '../public/distress.js'

const pairs = Number(process.argv[2] ?? 1000)
const results = process.argv[3] === '--json' ? [] : null
assert(Number.isSafeInteger(pairs) && pairs > 0 && pairs <= 2 ** 32, 'Expected 1 to 2^32 pairs')
const traits = {openness:50, conscientiousness:50, extraversion:50, agreeableness:50, neuroticism:50}
const x = 690, y = 535
const source = (id, type, dx, dy=0) => ({id, type, x:x+dx, y:y+dy, amount:4, max:4, growth:0})

// Keep the layout fixed. Mix consecutive indices with the MurmurHash3
// finalizer (a permutation of 32-bit words) to spread out initial RNG states.
function state(i) {
  let z = i + 1
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b)
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35)
  return (z ^ (z >>> 16)) >>> 0
}

function fixture({nodes=[], beasts=[], energy=85, pack={}, peer, familiar=false}) {
  const w = createWorld({discovery:false,seed:71, count:peer ? 2 : 1})
  const [a,b] = w.agents
  for (const agent of w.agents) {
    Object.assign(agent, {x, y, traits:{...traits}, energy:85, inventory:{}, belongings:[]})
  }
  Object.assign(a, {inventory:pack, energy, recipes:['porridge','cordial']})
  if (b) {
    Object.assign(b, {y:y+66, controlled:true, inventory:peer, recipes:['porridge','tart']})
    if (familiar) {
      for (const [from,to] of [[a,b],[b,a]]) from.ties[to.id] = {talks:4, trades:3, gifts:2}
    }
    assert(canSee(w,a,b))
  }
  step(w,0) // Load terrain for these positions before replacing its stock.
  Object.assign(w, {nodes, beasts, camps:[], events:[]})
  for (const p of [...nodes,...beasts]) assert(canSee(w,a,p) && !sheltered(w,p))
  return w
}

function firstChoice(template, rng, trait, score) {
  const w = structuredClone(template)
  w.rng = rng
  const a = w.agents[0]
  a.traits[trait] = score
  step(w,.05)
  assert(w.beasts.every(b => !b.alert && b.targetId == null), 'Unexpected pursuit')
  // Count a journey at departure. Instant actions instead emit events.
  const c = a.pending?.command
  if (c?.action === 'move') return c.target === '1' ? 'visit' : 'explore'
  if (c?.action === 'gather') return c.target
  return c?.action ?? w.events.find(e => e.agentId === a.id)?.type ?? a.action
}

const pct = n => (100*n/pairs).toFixed(1)
function compare(scenario, templates, traitsToVary, outcomes) {
  for (const trait of traitsToVary) {
    const rows = Object.entries(outcomes).map(([label,choices]) => ({label,choices,low:0,high:0,delta:0}))
    for (let i=0; i<pairs; i++) {
      const template = templates[i % templates.length]
      const rng = state(i)
      const low = firstChoice(template,rng,trait,10)
      const high = firstChoice(template,rng,trait,90)
      for (const row of rows) {
        const l = Number(row.choices.includes(low)), h = Number(row.choices.includes(high))
        row.low += l
        row.high += h
        row.delta += h-l
      }
    }
    for (const row of rows) {
      if (results) {
        results.push({scenario,trait,choice:row.label.trim(),low:row.low,high:row.high})
        continue
      }
      console.log(scenario.padEnd(19), trait.padEnd(18), row.label.padEnd(21),
        pct(row.low).padStart(6), pct(row.high).padStart(6),
        ((row.delta>0?'+':'')+pct(row.delta)).padStart(8))
    }
  }
}

if (!results) {
  console.log(pairs+' matched RNG pairs per row. First choices as % of all trials at each score.')
  console.log('Other traits 50. Delta is the mean paired change (90 minus 10) in percentage points.')
  console.log('Scenario'.padEnd(19),'Trait'.padEnd(18),'Choice'.padEnd(21),'    10','    90','   Delta')
}
const approachTraits = ['extraversion','neuroticism']
const food = [source('n1','berries',-100),source('n2','fish',100)]
const supplies = [...food,source('n3','wood',0,-120)]
compare('Safe, stranger', [fixture({nodes:supplies, peer:{}})], approachTraits, {
  'Gather food or wood':['n1','n2','n3']
})

// Alternate which side of the road has the wolf. The two sources have
// identical yields, visibility, walking distances and levels of depletion.
const risk = [-1,1].map(side => fixture({
  nodes:[source('n1','berries',170*side),source('n2','berries',-170*side)],
  beasts:[spawnBeast('wolf1','wolf',x+190*side,y)]
}))
compare('Two berry patches', risk, approachTraits, {'Gather near wolf':['n1'], 'Gather in safety':['n2']})
compare('Unknown recipe', [fixture({nodes:food, pack:{mushroom:1,fish:1}})], ['openness'], {
  'Explore/find/invent':['explore','discover','invent'],
  '  Explore':['explore'], '  Discover recipe':['discover'], '  Invent tool':['invent']
})
compare('Complementary goods', [fixture({pack:{wheat:2},peer:{water:1}})], ['agreeableness'], {
  'Gift or share':['gift','share','teach'], 'Steal':['theft']
})
for (const familiar of [false,true]) {
  compare(familiar?'Past trades & gifts':'Stranger', [fixture({peer:{},familiar})], approachTraits, {
    'Talk or exchange':['say','offer','share','teach','gift','visit']
  })
}
compare('Empty, 37 energy', [fixture({energy:37,nodes:supplies})], ['conscientiousness','neuroticism'], {
  'Gather food':['n1','n2']
})
if (results) console.log(JSON.stringify({pairs,results}))
