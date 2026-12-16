import test from 'node:test'
import assert from 'node:assert/strict'
import {socialReference} from '../public/social-reference.js'
import {createWorld,ACTIONS,PLAN_ACTIONS,TOOL_ACTIONS} from '../public/sim.js'
import {setParameters} from '../public/parameters.js'
import {startModel} from '../public/control.js'
import {setDecisionWait} from '../public/waiting.js'
import {publishBook} from '../public/archive.js'
import {salience} from '../public/learning.js'
import {VOTING_SECONDS} from '../public/constitution.js'

const index=(w,lang='en')=>Object.fromEntries(socialReference(w,lang).flatMap(g=>g.rows))

test('social reference is plain bilingual observer data with the exact current command sets',()=>{
  const w=createWorld({count:3,seed:65})
  const en=socialReference(w,'en'),pl=socialReference(w,'pl')
  assert.equal(en.length,pl.length)
  for(const [i,group] of en.entries()){
    assert.notEqual(group.title,pl[i].title)
    assert.equal(group.rows.length,pl[i].rows.length)
    for(const [j,[name,detail]] of group.rows.entries()){
      const [label,opis]=pl[i].rows[j]
      for(const field of [name,detail,label,opis]){
        assert.ok(typeof field==='string' && field.trim())
        assert.doesNotMatch(field,/undefined|NaN|\[object Object\]|<\w/)
      }
    }
  }
  const rows=index(w)
  assert.deepEqual(rows['Action identifiers'].split(', '),ACTIONS)
  assert.deepEqual(rows['Allowed plan steps'].split(', '),PLAN_ACTIONS)
  assert.deepEqual(rows['Allowed tool steps'].split(', '),TOOL_ACTIONS)
  assert.match(index(w,'pl')['Większość'],new RegExp(VOTING_SECONDS+' s'))
})

test('attention ranges use current traits, life state and selected decision settings without simulating',()=>{
  const w=createWorld({count:4,seed:617})
  startModel(w,[0,1])
  const [a,b,c,d]=w.agents
  c.alive=false
  d.departed=true
  setDecisionWait(a,'thinking')
  setParameters(w,{attention:99,demoHorizon:0,demoTrust:125})
  const before=structuredClone(w)
  const scores=[a,b].map(p=>salience(p.traits,'message',true))
  const rows=index(w)
  assert.match(rows['Control now'],/Codex · living 2\/3 .*held 1/)
  assert.match(rows['Attention threshold'],/^99\/100/)
  assert.match(rows['Message or lesson'],new RegExp(Math.min(...scores)+'–'+Math.max(...scores)+'.*0/2$'))
  assert.match(rows['Energy reaches zero'],/2\/2$/)
  assert.match(rows['Delayed effects'],/48 s · 0\./)
  assert.match(rows['Personal opinion in the demo'],/125%/)
  assert.deepEqual(w,before)
  setParameters(w,{attention:1})
  assert.match(index(w,'pl')['Wiadomość lub nauka'],/2\/2$/)
})

test('voting and archive summaries follow the village but never echo supplied text or private beliefs',()=>{
  const w=createWorld({count:10,seed:4})
  const secret='private-notice'
  w.agents[0].hypotheses=[secret]
  publishBook(w,secret,secret)
  const before=structuredClone(w)
  const rows=index(w)
  assert.match(rows.Majority,/6 of 10/)
  assert.match(rows['Collection now'],/Books 1 .*all entries 1/)
  assert.ok(!JSON.stringify(rows).includes(secret))
  assert.deepEqual(w,before)
  w.agents[0].departed=true
  assert.match(index(w).Majority,/5 of 9/)
})
