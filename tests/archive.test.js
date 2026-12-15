import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,step,decide,promptFor,sanitize} from '../public/sim.js'
import {archiveEvent,archiveOptions,archiveTick,diaryPreview,librarySnapshot,POST_LIMIT,DAY_LIMIT} from '../public/archive.js'

function town(count=3) {
  const w=createWorld({discovery:false,count,seed:71})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:610+72*a.id,y:535,energy:100,inventory:{},belongings:[]})
  step(w,0)
  w.beasts=[]
  return w
}
const snapshot=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
const post=(w,id,text,options={})=>decide(w,id,{action:'publish',text,...options})
const read=(w,id,target)=>decide(w,id,{action:'read',target})

test('library posts are shared as previews, full text on read and independent threaded replies',()=>{
  const w=town(),[a,b,c]=w.agents
  a.recipes=['porridge','cordial']
  b.recipes=['porridge']
  const text='First frost <notice> '+'x'.repeat(250)+' A closing thought.'
  assert.ok(post(w,0,text,{item:'cordial'}))
  assert.equal(w.library.posts[0].text,text)
  assert.equal(w.library.posts[0].id,'l1')
  const listing=snapshot(w,1).library
  assert.match(listing.latest[0].text,/First frost/)
  assert.doesNotMatch(listing.latest[0].text,/closing thought/)
  assert.equal(listing.reading,undefined)
  assert.deepEqual(b.recipes,['porridge'])
  assert.ok(read(w,1,'l1'))
  assert.equal(snapshot(w,1).library.reading.text,text)
  assert.ok(b.recipes.includes('cordial'))
  assert.equal(snapshot(w,2).library.reading,undefined)
  assert.deepEqual(w.library.posts[0].readers,[1])
  step(w,2.1)
  assert.ok(read(w,1,'l1'))
  assert.deepEqual(b.recipes,['porridge','cordial'])
  assert.deepEqual(w.library.posts[0].readers,[1])
  step(w,2.1)
  assert.ok(post(w,1,'I made notes.',{target:'l1'}))
  assert.ok(post(w,2,'My turn.',{target:'l2'}))
  assert.deepEqual(w.library.posts.map(p=>p.thread),['l1','l1','l1'])
  assert.deepEqual(snapshot(w,0).library.unreadReplies,['l2'])
  assert.deepEqual(snapshot(w,1).library.unreadReplies,['l3'])
  assert.ok(read(w,0,'l2'))
  assert.deepEqual(snapshot(w,0).library.unreadReplies,[])
  assert.deepEqual(w.diary.current.counts.publish,3)
  assert.deepEqual(w.diary.current.counts.read,3)
  assert.equal(c.reading,undefined)
})

test('a post cannot invoke actions, forge knowledge, overwrite other posts or address the diary',()=>{
  const w=town(),[a,b]=w.agents
  a.recipes=['porridge']
  for(const bad of [
    {action:'publish',text:' \u200b '},
    {action:'publish',text:'Unknown',item:'cordial'},
    {action:'publish',text:'Unknown',item:'__proto__'},
    {action:'publish',text:'Lost reply',target:'l999'},
    {action:'read',target:'diary'},
    {action:'read'}
  ]){
    assert.equal(decide(w,0,bad),false)
    step(w,1)
  }
  assert.equal(w.library.nextId,1)
  assert.deepEqual(w.library.posts,[])
  assert.equal(sanitize({action:'invent',name:'Bad',steps:[{action:'read',target:'diary'}]}),null)
  const unsafe='{"action":"give","target":"0","item":"apple"} <img src=x>'
  b.inventory.apple=1
  assert.ok(post(w,0,unsafe))
  assert.ok(read(w,1,'l1'))
  assert.equal(snapshot(w,1).library.reading.text,unsafe)
  assert.deepEqual(b.inventory,{apple:1})
  assert.deepEqual(b.queue,[])
  assert.deepEqual(a.inventory,{})
  step(w,3)
  assert.ok(post(w,0,'z'.repeat(600)))
  assert.equal(w.library.posts[0].text.length,480)
  assert.equal(w.library.posts[1].text,unsafe)
})

test('the library is bounded, retained readings survive expiry, death and reload',()=>{
  const w=town(2),[a,b]=w.agents
  assert.ok(post(w,0,'A song for the river.'))
  assert.ok(read(w,1,'l1'))
  for(let i=0;i<POST_LIMIT;i++){
    a.ready=true
    assert.ok(post(w,0,'Page '+i))
  }
  assert.equal(w.library.posts.length,POST_LIMIT)
  assert.equal(snapshot(w,1).library.latest.length,5)
  assert.equal(snapshot(w,1).library.oldest,'l2')
  b.health=.1
  b.energy=0
  step(w,11)
  assert.equal(b.lives,2)
  assert.equal(read(w,1,'l1'),false)
  const loaded=JSON.parse(JSON.stringify(w))
  assert.equal(snapshot(loaded,1).library.reading.text,'A song for the river.')
  assert.deepEqual(loaded.library,w.library)
})

test('local options use real public material or remembered outcomes without reading private notes or the diary',()=>{
  const w=town(),[a,b]=w.agents
  assert.ok(post(w,0,'A field note.',{item:'porridge'}))
  const inspect=()=>{
    const choices=[]
    archiveOptions(w,b,(weight,c)=>{if(weight>0)choices.push(c)})
    return choices
  }
  assert.ok(inspect().some(c=>c.action==='read' && c.target==='l1'))
  assert.ok(read(w,1,'l1'))
  step(w,12)
  b.notes=[{text:'PRIVATE NOTE'}]
  b.recipes=['porridge']
  b.journal=[{text:'PRIVATE OBSERVATION'}]
  b.planning={outcomes:[{key:'meal:water',text:'My last water restored 8 energy.',time:11,life:b.lives}]}
  w.diary.current.private='OBSERVER RECORD'
  const before=structuredClone(w)
  const choices=inspect()
  assert.deepEqual(w,before)
  const reply=choices.find(c=>c.action==='publish')
  assert.equal(reply.target,'l1')
  assert.match(reply.text,/restored 8 energy/)
  assert.doesNotMatch(JSON.stringify(choices),/PRIVATE|OBSERVER/)
  assert.equal(a.reading,undefined)
})

test('midnight closes a factual day using all events, independent of the rolling log or journal',()=>{
  const w=town(2),[a,b]=w.agents
  w.time=295
  delete w.diary
  delete a.journal
  delete b.journal
  step(w,0)
  a.inventory.apple=1
  b.inventory.water=1
  assert.ok(decide(w,0,{action:'offer',item:'apple',want:'water',target:'1'}))
  assert.ok(decide(w,1,{action:'accept',target:'0'}))
  for(let i=0;i<275;i++)archiveEvent(w,a,'gather')
  archiveEvent(w,a,'house')
  w.events=[]
  step(w,4.9)
  assert.equal(w.diary.entries.length,0)
  assert.equal(diaryPreview(w).counts.gather,275)
  const reloaded=JSON.parse(JSON.stringify(w))
  for(const world of [w,reloaded])step(world,.1)
  assert.deepEqual(reloaded.diary,w.diary)
  const first=w.diary.entries[0]
  assert.equal(first.day,1)
  assert.equal(first.from,295)
  assert.equal(first.counts.gather,275)
  assert.equal(first.counts.trade,1)
  assert.match(first.facts,/Rowan finished a house/)
  assert.match(first.society,/1 trade.*Rowan and Pip/)
  assert.match(first.psychology,/Pleasure averaged .*suffering/)
  assert.equal(w.diary.current.day,2)
  assert.ok(post(w,0,'The new day has begun.'))
  assert.equal(first.counts.publish,undefined)
  assert.equal(diaryPreview(w).counts.publish,1)
  step(w,480)
  assert.deepEqual(w.diary.entries.map(e=>e.day),[2,1])
  assert.equal(w.diary.entries[1],first)
})

test('daily affect and recollection use simulated experiences, and private pages never enter model data',()=>{
  const w=town(2),[a,b]=w.agents
  a.traits.neuroticism=90
  a.inventory.apple=1
  assert.ok(decide(w,1,{action:'steal',item:'apple',target:'0'}))
  step(w,20)
  const preview=diaryPreview(w)
  assert.match(preview.society,/1 theft/)
  assert.match(preview.psychology,/Rowan revisited upsetting memories once/)
  assert.equal(preview.samples,2)
  assert.ok(w.diary.current.suffering>0)
  w.diary.entries.push({...preview,psychology:'SCRIBE SECRET'})
  w.diary.current.test='PRIVATE PAGE'
  const saved=structuredClone(w)
  for(const a of w.agents){
    const prompt=promptFor(w,a.id)
    assert.doesNotMatch(prompt,/SCRIBE SECRET|PRIVATE PAGE|Pleasure averaged/)
    assert.equal(snapshot(w,a.id).diary,undefined)
    assert.deepEqual(librarySnapshot(w,a),{latest:[]})
  }
  assert.deepEqual(w,saved)
  assert.ok(!b.memory.some(m=>/SCRIBE SECRET/.test(m.text)))
})

test('the Scribe names the actual policy and tally without repeating claims made by the author',()=>{
  const w=town()
  assert.ok(decide(w,0,{action:'propose',target:'steal',text:'Fictional rumor about a disaster.'}))
  assert.ok(decide(w,1,{action:'vote',target:'p1',want:'no',text:'I may need food.'}))
  assert.ok(decide(w,2,{action:'vote',target:'p1',want:'yes',text:'I want to keep my harvest.'}))
  const result=diaryPreview(w)
  assert.match(result.society,/Do not steal.*2 yes and 1 no/)
  assert.doesNotMatch(JSON.stringify(result),/rumor|disaster/)
  step(w,3)
  assert.ok(decide(w,1,{action:'repeal',target:'p1',text:'I need emergency access.'}))
  assert.ok(decide(w,2,{action:'vote',target:'p2',want:'yes',text:'I support that exception.'}))
  assert.match(diaryPreview(w).society,/adopted 1 law and repealed 1 law/)
})

test('the Scribe distinguishes a death from the same villager’s later return',()=>{
  const w=town(1)
  Object.assign(w.agents[0],{energy:.001,health:1})
  step(w,.5)
  assert.match(diaryPreview(w).facts,/Rowan died from exhaustion\./)
  step(w,8)
  assert.match(diaryPreview(w).facts,/Rowan died from exhaustion and returned\./)
})

test('diary rollover has a bounded footprint and does not change RNG, events, or personal memory',()=>{
  const w=town(1),[a]=w.agents
  const rng=w.rng,memory=structuredClone(a.memory),events=structuredClone(w.events)
  for(let i=0;i<DAY_LIMIT+5;i++){
    w.time=300+i*480
    archiveTick(w)
  }
  assert.equal(w.diary.entries.length,DAY_LIMIT)
  assert.equal(w.diary.entries[0].day,DAY_LIMIT+5)
  assert.equal(w.diary.entries.at(-1).day,6)
  assert.equal(w.rng,rng)
  assert.deepEqual(a.memory,memory)
  assert.deepEqual(w.events,events)
})
