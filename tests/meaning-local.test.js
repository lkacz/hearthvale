import test from 'node:test'
import assert from 'node:assert/strict'
import {localMeaning} from '../public/meaning-local.js'

const person=(traits={})=>({traits:{openness:50,conscientiousness:50,extraversion:50,
  agreeableness:50,neuroticism:50,...traits}})
const event=(kind,text,count=1,peer)=>({kind,text,count,peer})
const day=(...experiences)=>({day:3,time:1260,life:1,experiences})
const gather=event('gather','Iris gathered water.')
const vote=event('vote','Iris voted yes on P1.')

test('one-based references follow personal priorities on the same day',()=>{
  const today=day(gather,vote,event('learned','Pip taught Iris a routine.',1,'Pip'),
    event('say','Iris spoke to Fern.',1,'Fern'),event('gift','Iris gave berries to Rowan.',1,'Rowan'))
  for(const [trait,ref] of [['conscientiousness','2'],['openness','3'],['extraversion','4'],['agreeableness','5']])
    assert.equal(localMeaning(person({[trait]:100}),today).experience,ref)

  const danger=day(event('danger','Iris spotted a wolf nearby.'),vote)
  assert.equal(localMeaning(person({neuroticism:0}),danger).experience,'2')
  assert.equal(localMeaning(person({neuroticism:100}),danger).experience,'1')
  assert.equal(localMeaning(person({neuroticism:0}),{...danger,suffering:88}).experience,'1')
})

test('repetition can give ordinary work meaning while a death can still dominate the day',()=>{
  const a=person()
  assert.equal(localMeaning(a,day(gather,vote)).experience,'2')
  const repeated={...gather,count:12}
  assert.equal(localMeaning(a,day(repeated,vote)).experience,'1')
  const loss=day({...repeated,count:900},vote,event('death','Iris died of exhaustion in life 1.'))
  assert.equal(localMeaning(a,loss).experience,'3')
})

test('a prior entry can shift the focus or provoke a different thought about the same event',()=>{
  const a=person()
  const yesterday={...localMeaning(a,day(vote)),evidence:vote.text,kind:vote.kind}
  assert.equal(localMeaning(a,day(vote,gather),yesterday).experience,'2')
  const reconsidered=localMeaning(a,day(vote),yesterday)
  assert.equal(reconsidered.experience,'1')
  assert.notEqual(reconsidered.text,yesterday.text)
  assert.notEqual(localMeaning(person({conscientiousness:0}),day(vote)).text,
    localMeaning(person({conscientiousness:100}),day(vote)).text)
})

test('recurring alerts and goals leave room for other memories across consecutive days',()=>{
  const a=person({conscientiousness:70,neuroticism:70})
  a.meaning={entries:[]}
  const events=[{...gather,count:23},vote,event('danger','Iris spotted a spider.',12),
    event('goal','Iris reached a goal.',19),event('craft','Iris made bread.',8)]
  for(let n=1;n<=5;n++){
    const previous=a.meaning.entries[0]
    const {text,experience}=localMeaning(a,{...day(...events),day:n},previous)
    const chosen=events[Number(experience)-1]
    a.meaning.entries.unshift({source:'Local',day:n,text,kind:chosen.kind,evidence:chosen.text})
  }
  assert.ok(new Set(a.meaning.entries.map(e=>e.kind)).size>=3)
  assert.equal(new Set(a.meaning.entries.map(e=>e.text)).size,5)
})

test('the same event reads differently for the giver, recipient, taker and owner',()=>{
  const a=person()
  const gift='Iris gave berries to Pip.'
  const loss='Iris stole water from Pip.'
  const reflect=(kind,text,peer)=>localMeaning(a,day(event(kind,text,1,peer))).text
  assert.match(reflect('gift',gift,'Pip'),/I gave something to Pip/)
  assert.match(reflect('received',gift,'Iris'),/gift from Iris/)
  assert.match(reflect('theft',loss,'Pip'),/belongs to Pip/)
  assert.match(reflect('robbed',loss,'Iris'),/what Iris took/)
})

test('replay is pure and ties the answer to an existing event even at the last slot',()=>{
  const a=person(),d=day(gather,vote,event('rest','Iris rested.'),event('quiet','Iris ended the day.'),
    event('drop','Iris dropped water.'),event('eat','Iris ate an apple.'),
    event('offer','Iris made an offer.'),event('death','Iris died in life 1.'))
  const previous={text:'PRIVATE OLD WORDS',kind:'trade',evidence:'Iris traded water.'}
  const before=structuredClone([a,d,previous])
  const first=localMeaning(a,d,previous)
  assert.deepEqual(Object.keys(first).sort(),['experience','text'])
  assert.equal(first.experience,'8')
  assert.doesNotMatch(first.text,/PRIVATE OLD WORDS/)
  assert.deepEqual(localMeaning(...structuredClone(before)),first)
  assert.deepEqual([a,d,previous],before)
})

test('every perspective is short, personal, and keeps quoted or unknown evidence out of the prose',()=>{
  const kinds=('gather eat relief drop craft invent explore discover build work house goal say heard offer trade '+
    'gift received share teach learned read insight publish reply theft robbed vote proposal ruling repeal violation '+
    'guard protected danger fight flee distress shock death respawn join quiet reflection unknown __proto__').split(' ')
  for(const level of [0,50,100]){
    const a=person(Object.fromEntries(Object.keys(person().traits).map(k=>[k,level])))
    for(const kind of kinds)for(const peer of [undefined,'S'.repeat(32),'<b>UNTRUSTED</b>']){
      const {text,experience}=localMeaning(a,day(event(kind,'“UNTRUSTED”',1,peer)))
      assert.equal(experience,'1')
      assert.ok(text.length<=240,kind)
      assert.match(text,/\b(I|my|me|myself)\b/i,kind)
      assert.doesNotMatch(text,/UNTRUSTED|undefined|NaN|@|[“”]/,kind)
    }
  }
})
