import test from 'node:test'
import assert from 'node:assert/strict'
import {learnChoice} from '../public/learner.js'
import {localNightReview,noteNightOption} from '../public/night-local.js'

const view={
  id:0,life:1,energy:100,health:90,seconds:220,
  constitution:{pending:[{id:'p1',author:1,action:'eat',myVote:'open',reason:'UNTRUSTED CLAIM'}]},
  library:{latest:[{id:'l1',name:'Iris',author:1,recipe:'ink',text:'UNTRUSTED CLAIM'}]}
}

test('local nights compare both alternatives from the same decision and allow either or neither',()=>{
  const winners=new Set()
  for(let seconds=220;seconds<300;seconds++){
    const sample={...view,seconds},options={}
    const ordinary=learnChoice(sample)
    const review=localNightReview(sample,learnChoice(sample,options),options)
    assert.deepEqual(review.choice,ordinary)
    assert.equal(options.constitution.command.action,'vote')
    assert.equal(options.library.command.action,'read')
    assert.match(review.constitution,/p1/)
    assert.match(review.library,/l1/)
    assert.doesNotMatch(review.constitution+review.library,/UNTRUSTED/)
    assert.equal(review.constitution.startsWith('I’ll vote'),ordinary.action==='vote')
    assert.equal(review.library.startsWith('I’ll read'),ordinary.action==='read')
    winners.add(['vote','read'].includes(ordinary.action)?ordinary.action:'neither')
  }
  assert.deepEqual(winners,new Set(['vote','read','neither']))
})

test('a vote under consideration uses personal experience and preserves the actual public reason',()=>{
  const ballot={...view.constitution.pending[0],item:'opal'}
  for(const [meanEnergy,want] of [[30,'no'],[-30,'yes']]){
    const result={action:'eat',item:'opal',count:3,successes:3,meanEnergy,meanHealth:0}
    const sample={...view,constitution:{pending:[ballot]},learning:{results:[result]}}
    const options={}
    const review=localNightReview(sample,learnChoice(sample,options),options)
    const c=options.constitution.command
    assert.equal(c.want,want)
    assert.ok(review.constitution.includes(c.text))
    assert.ok(review.constitution.includes(String(meanEnergy)))
  }
})

test('scored alternatives work for both policies, even if a lower-weight command wins',()=>{
  const options={}
  const read={action:'read',target:'l1'}
  noteNightOption(options,{action:'publish',item:'ink'},1)
  noteNightOption(options,{action:'observe',target:'council'},-2)
  noteNightOption(options,{action:'repeal',target:'p2'},-1)
  noteNightOption(options,read,.5)
  noteNightOption(options,{action:'rest'},3)
  assert.equal(options.library.command.action,'publish')
  const review=localNightReview(view,read,options)
  assert.match(review.constitution,/remove p2/)
  assert.match(review.library,/read Iris’s post l1/)
})

test('an urgent decision stays intact and a review creates no public acts or imaginary posts',()=>{
  const empty={id:1,health:20,energy:3,constitution:{pending:[]},library:{latest:[]}}
  const before=structuredClone(empty)
  const meal={action:'eat',item:'opal',reflection:'I’m hungry.'}
  const review=localNightReview(empty,meal)
  assert.equal(review.choice,meal)
  assert.match(review.constitution,/3 energy and 20 health/)
  assert.match(review.library,/empty/)
  assert.deepEqual(empty,before)
  const pending={...empty,library:{unreadReplies:['l9']},constitution:{pending:[{author:1,id:'p7',myVote:'yes'}]}}
  const later=localNightReview(pending,meal)
  assert.match(later.constitution,/p7/)
  assert.match(later.library,/l9/)
})

test('both private assessments stay brief for all available local civic choices and library actions',()=>{
  for(const action of ['vote','propose','require','nominate','repeal','publish','read']){
    const choice={action,want:'no',target:'p1',name:'Chair',text:'A long reason. '.repeat(30)}
    const {constitution,library}=localNightReview(view,choice)
    for(const text of [constitution,library]){
      assert.match(text,/\bI\b/)
      assert.doesNotMatch(text,/undefined/)
      assert.ok(text.length<=200)
    }
  }
})
