import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,decide,step,promptFor} from '../public/sim.js'
import {BOOK_PAGE,BOOK_LENGTH,publishBook} from '../public/archive.js'
import {feelings} from '../public/experience.js'
import {applyTraits} from '../public/personality.js'

function town(discovery=true){
  const w=createWorld({count:2,seed:71,discovery})
  for(const a of w.agents){
    Object.assign(a,{controlled:true,x:610+72*a.id,y:535,energy:40,health:65,inventory:{},belongings:[]})
    Object.assign(a.traits,{extraversion:0,openness:100})
  }
  w.beasts=[]
  step(w,0)
  return w
}
const reload=w=>JSON.parse(JSON.stringify(w))
const read=(w,reader=0,page='0',target='l1')=>decide(w,reader,{action:'read',target,want:page})
const view=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])

for(const discovery of [true,false]){
  test((discovery?'discovery':'reference')+' book benefits reach the reader alone, including private trial evidence',()=>{
    const w=town(discovery),[a,b]=w.agents
    publishBook(w,'Journal of a traveler','Α'.repeat(BOOK_PAGE))
    const before=feelings(w,a)
    assert.ok(read(w))
    assert.equal(a.energy,50)
    assert.ok(feelings(w,a).pleasure>before.pleasure)
    assert.equal(a.until,2)
    assert.equal(b.energy,40)
    assert.equal(b.bookComfort,undefined)
    assert.match(w.events[0].text,/10 energy/)
    assert.match(a.journal[0].text,/pleasure/)
    assert.doesNotMatch(promptFor(w,1),/\+10 energy, \+18 pleasure bonus|pageMasks/)
    assert.equal(view(w,1).library.reading,undefined)
    step(w,2.1)
    if(discovery){
      const trial=a.learning.recent[0]
      assert.equal(trial.action,'read')
      assert.ok(trial.energy>0 && trial.energy<10)
      assert.ok(trial.pleasure>0)
    }
    const previous=structuredClone(a.bookComfort),energy=a.energy
    assert.ok(read(w))
    assert.equal(a.energy,energy)
    assert.deepEqual(a.bookComfort,previous)
    assert.doesNotMatch(w.events[0].text,/energy|pleasure/)
    const second=b.energy
    assert.ok(read(w,1))
    assert.ok(Math.abs(b.energy-second-10)<1e-7)
    assert.deepEqual(w.library.posts[0].readers,[0,1])
  })
}

test('only a new page counts even after reading out of order, reload, eviction from memory and rebirth',()=>{
  let w=town()
  publishBook(w,'Atlas','📚'.repeat(BOOK_LENGTH))
  assert.ok(read(w,0,'11'))
  assert.equal(w.agents[0].energy,50)
  step(w,2.1)
  for(let page=0;page<10;page++){
    w.agents[0].energy=40
    assert.ok(read(w,0,String(page)))
    assert.equal(w.agents[0].energy,50)
    step(w,2.1)
  }
  w=reload(w)
  const a=w.agents[0]
  assert.ok(a.earlierReadings.every(r=>r.page!==11))
  Object.assign(a,{energy:0,health:.1})
  step(w,11)
  assert.equal(a.lives,2)
  a.energy=40
  assert.ok(read(w,0,'011'))
  assert.equal(a.energy,40)
  step(w,2.1)
  a.energy=40
  assert.ok(read(w,0,'10'))
  assert.equal(a.energy,50)
})

test('search, invalid pages, posts and replies do not grant reading benefits',()=>{
  const w=town(),[a]=w.agents
  const {post}=publishBook(w,'Notes','A small pond.')
  assert.ok(decide(w,0,{action:'observe',target:'library',text:'Notes'}))
  assert.equal(a.energy,40)
  assert.ok(decide(w,1,{action:'publish',text:'A post.'}))
  step(w,4)
  assert.ok(decide(w,1,{action:'publish',text:'A reply.',target:post.id}))
  const energy=a.energy
  assert.equal(read(w,0,'1'),false)
  assert.equal(a.energy,energy)
  assert.deepEqual(post.readers,[])
  for(const target of ['l2','l3']){
    step(w,3)
    const before=a.energy
    assert.ok(read(w,0,'0',target))
    assert.equal(a.energy,before)
    assert.equal(a.bookComfort,undefined)
  }
  step(w,3)
  a.energy=40
  assert.ok(read(w))
  assert.equal(a.energy,50)
})

test('villager books count, current personality applies and editing traits cannot reward an old page',()=>{
  const w=town(),[a]=w.agents
  assert.ok(decide(w,1,{action:'publish',name:'A local account',text:'The air was cold.'}))
  assert.ok(applyTraits(w,a,{...a.traits,openness:50,extraversion:50}))
  assert.ok(read(w))
  assert.equal(a.energy,40)
  step(w,3)
  assert.ok(applyTraits(w,a,{...a.traits,extraversion:0}))
  a.energy=40
  assert.ok(read(w))
  assert.equal(a.energy,40)
  step(w,3)
  for(const [openness,extraversion] of [[50,0],[100,50]]){
    const {post}=publishBook(w,'Another perspective','Sharing my experience.')
    Object.assign(a.traits,{openness,extraversion})
    a.energy=40
    assert.ok(read(w,0,'0',post.id))
    assert.equal(a.energy,45)
    assert.ok(a.bookComfort.pleasure>0)
    step(w,3)
  }
})

test('old saves keep known pages and prior readers when granting the next chapter',()=>{
  const w=town(),[a,b]=w.agents
  const {post}=publishBook(w,'Earlier volume','x'.repeat(3000))
  post.readers.push(0,1)
  a.reading={id:post.id,author:'observer',title:post.title,page:1,pages:3,text:'x'.repeat(BOOK_PAGE)}
  assert.ok(read(w,0,'1'))
  assert.ok(read(w,1,'0'))
  assert.equal(a.energy,40)
  assert.equal(b.energy,40)
  step(w,3)
  a.energy=98
  assert.ok(read(w,0,'2'))
  assert.equal(a.energy,100)
  assert.match(w.events[0].text,/2 energy/)
})

test('a book can end exhaustion without waiting a tick or generating repeated relief events',()=>{
  const w=town(),[a]=w.agents
  publishBook(w,'Stories','An orchard.')
  a.energy=0
  step(w,.1)
  assert.ok(a.distress)
  assert.ok(read(w))
  assert.equal(a.energy,10)
  assert.equal(a.distress,undefined)
  assert.equal(a.stats.counts.relief,1)
  step(w,2.1)
  assert.equal(a.stats.counts.relief,1)
})
