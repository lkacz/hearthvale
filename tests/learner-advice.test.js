import test from 'node:test'
import assert from 'node:assert/strict'
import {learnChoice} from '../public/learner.js'

// Inspect the author's proposed text without requiring publication to be
// the winning choice. Only learned trials and recipes are provided.
function publication(recent,knownRecipes=[]){
  const options={}
  const view={id:3,life:1,energy:79,health:90,seconds:22,learning:{recent},knownRecipes}
  learnChoice(view,options)
  const {command}=options.library
  assert.equal(command.action,'publish')
  return command
}
const sample=(action,energy,extra={})=>({action,ok:true,item:'opal',health:0,energy,...extra})
const meal=sample('eat',19,{startEnergy:20,sheltered:true,want:'mint',secondConsumed:true})
const other={item:'ink',ingredients:['soot','oil']}

test('discovery books give a reader practical advice grounded in the writer’s circumstances',()=>{
  const guide=publication([meal,sample('gather',-4)],[other])
  assert.ok(guide.name)
  assert.match(guide.text,/try opal with mint under shelter/)
  assert.match(guide.text,/19 energy starting from 20/)
  assert.match(guide.text,/4 energy/)
  assert.doesNotMatch(guide.text,/I tried eat|I want|ink|soot/)
  assert.ok(guide.text.length<=480)
  assert.equal(guide.item,undefined)
})

test('costly trips and injuries change the advice instead of recommending a risky meal',()=>{
  const costly=publication([sample('gather',-21),meal])
  assert.match(costly.text,/Look nearby.*21 energy.*only 19/)
  const injury=publication([meal,sample('eat',2,{health:-3})])
  assert.match(injury.text,/Be careful.*lost 3 health.*unsure/)
  assert.doesNotMatch(injury.text,/19 energy|mint/)
  const unused=publication([{...meal,secondConsumed:false},sample('gather',-5)])
  assert.doesNotMatch(unused.text,/with mint/)
  assert.match(unused.text,/mint.*didn’t use it up/)
})

test('conflicting observations trigger caution and comparisons respect the recorded conditions',()=>{
  const twice=publication([meal,{...meal,energy:12}])
  assert.equal(twice.name,'Energy from opal')
  assert.match(twice.text,/smaller gain.*12.*19.*2 attempts/)
  const mixed=publication([meal,{...meal,energy:-2}])
  assert.equal(mixed.name,'Mixed results with opal')
  assert.match(mixed.text,/Keep a backup.*gained 19.*fell by 2/)
  const outdoors=publication([meal,{...meal,sheltered:false,energy:-2}])
  assert.doesNotMatch(outdoors.text,/fell by 2/)
})

test('book recipes are on topic and unsupported reports stay ordinary posts',()=>{
  const related={item:'glaze',ingredients:['opal','slate']}
  const trials=[sample('offer',0),sample('drop',0)]
  const guide=publication(trials,[other,related])
  assert.ok(guide.name)
  assert.equal(guide.item,'glaze')
  assert.match(guide.text,/To make glaze, combine opal and slate/)
  assert.equal(publication(trials).name,undefined)
  assert.equal(publication([meal]).name,undefined)
})
