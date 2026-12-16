import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld} from '../public/sim.js'
import {discoveryView} from '../public/discovery.js'
import {archiveAction,publishBook} from '../public/archive.js'
import {cultureChoices,readReports,reportWeight,hearReport,report} from '../public/local-culture.js'
import {selectLanguage} from '../public/language.js'
import {t} from '../public/i18n.js'

const api={observation(){},event(){},activity(){return true}}
const sample={action:'read',count:5,successes:4,meanEnergy:1.75,meanHealth:0,meanPleasure:12,meanSuffering:-2}
function notes(view,records=[sample]){
  const choices=[]
  cultureChoices(view,records,readReports(view),(weight,command)=>choices.push(command),()=>.4)
  return choices.find(c=>c.action==='publish')
}
function share(w,a,record){
  a.learning.results=[record]
  a.learning.calls=[{source:'Local trial'}]
  const c=notes(discoveryView(w,a,false),[record])
  assert.ok(archiveAction(w,a,c,api))
  return w.library.posts[0]
}
function read(w,a,p){
  assert.ok(archiveAction(w,a,{action:'read',target:p.id},api))
  return readReports(discoveryView(w,a,false))
}

test('only an intentional read makes an independently measured local note available as a report',()=>{
  const w=createWorld({count:3,seed:77}),[a,b,c]=w.agents
  const post=share(w,a,sample)
  assert.equal(post.sample.pleasure,12)
  assert.equal(post.title,'Field notes on reading')
  assert.equal(discoveryView(w,b,false).library.latest[0].sample,undefined)
  assert.deepEqual(readReports(discoveryView(w,b,false)),[])
  const [report]=read(w,b,post)
  assert.equal(report.author,a.id)
  assert.equal(report.energy,1.75)
  assert.deepEqual(b.learning.results,[])
  assert.equal(discoveryView(w,b,true).readings,undefined)
  assert.equal(discoveryView(w,b,true).library.reading.sample,undefined)
  assert.deepEqual(read(w,a,post),[])
  assert.deepEqual(readReports(discoveryView(w,c,false)),[])
  const observer=publishBook(w,post.title,post.text).post
  assert.deepEqual(read(w,c,observer),[])
  assert.deepEqual(read(w,b,observer),[report])
  const saved=JSON.parse(JSON.stringify(w))
  assert.deepEqual(readReports(discoveryView(saved,saved.agents[1],false)),[report])
})

test('spoken measurements are private to the listener, bounded by the actual sentence and never a library thread',()=>{
  const w=createWorld({count:3,seed:77,discovery:true}),[a,b,c]=w.agents
  const row={action:'eat',item:'fruit',ok:true,energy:12.345,health:-1.45,pleasure:90,suffering:34}
  const text=report(row)
  a.learning.recent=[row]
  a.learning.calls=[{source:'Local trial'}]
  hearReport(w,a,b,text.replace('12.3','90'))
  assert.equal(b.learning.heard,undefined)
  hearReport(w,a,b,text)
  hearReport(w,a,b,text)
  const view=discoveryView(w,b,false)
  assert.equal(view.heard.length,1)
  assert.equal(view.heard[0].sample.energy,12.3)
  assert.equal(view.heard[0].sample.pleasure,undefined)
  assert.ok(reportWeight(readReports(view),row)>0)
  assert.equal(notes(view,[{...sample,action:'eat',item:'fruit'}]).target,undefined)
  assert.deepEqual(readReports(discoveryView(w,c,false)),[])
  assert.equal(discoveryView(w,b,true).heard,undefined)
  assert.deepEqual(b.learning.results,[])
  b.learning.calls=[{source:'Local trial'}]
  hearReport(w,b,c,text)
  assert.equal(c.learning.heard,undefined)
})

test('a divergent result generates an attributed reply bearing only the responder’s measurements',()=>{
  const w=createWorld({count:3,seed:36}),[a,b,c]=w.agents
  const book=share(w,a,sample)
  read(w,b,book)
  const reply=share(w,b,{...sample,meanPleasure:-5})
  assert.equal(reply.replyTo,book.id)
  assert.equal(reply.title,undefined)
  assert.match(reply.text,/recorded -5 compared with your \+12/)
  const [result]=read(w,c,reply)
  assert.equal(result.author,b.id)
  assert.equal(result.pleasure,-5)
  selectLanguage('pl',false)
  try{
    assert.match(t(book.title),/czytanie/)
    assert.match(t(reply.text),/przyjemność -5/)
    assert.match(t(reply.text),/u Ciebie \+12/)
    assert.doesNotMatch(t('published “'+book.title+'” · l1 · “'+book.text.slice(0,80)+'…”'),/Measure |Field notes/)
  }finally{selectLanguage('en',false)}
})

test('reports do not authenticate private claims, unobserved values, invented attachments or partial histories',()=>{
  const w=createWorld({count:2,seed:13}),[a]=w.agents
  a.learning.results=[sample]
  a.learning.calls=[{source:'Local trial'}]
  const c=notes({id:0})
  assert.equal(notes({id:0},[{...sample,moodCount:2}]),undefined)
  assert.equal(notes({id:0},[{...sample,meanPleasure:undefined}]),undefined)
  assert.ok(archiveAction(w,a,{...c,text:c.text.replace('+12','+98'),sample:{...sample}},api))
  assert.equal(w.library.posts[0].sample,undefined)
  a.learning.calls[0].source='Codex'
  assert.ok(archiveAction(w,a,c,api))
  assert.equal(w.library.posts[0].sample,undefined)
})

test('an author counts once per topic, trust affects influence and personal evidence can outweigh it',()=>{
  const command={action:'eat',item:'plum'}
  const sample={...command,count:4,energy:22,health:0,pleasure:1,suffering:0}
  const readings=[{id:'l2',author:1,sample},{id:'l1',author:1,sample}]
  const from=score=>readReports({id:0,readings,opinions:[{id:1,score}]})
  assert.equal(from(20).length,1)
  const weak=reportWeight(from(-75),command),strong=reportWeight(from(75),command)
  assert.ok(strong>weak && weak>0)
  assert.ok(reportWeight(from(75),command,{count:5})<weak)
  assert.equal(reportWeight(from(75),{...command,want:'mint'}),0)
  assert.equal(reportWeight(from(75),{...command,item:'nectar'}),0)
  assert.equal(reportWeight(from(75),{action:'gather',item:'plum'}),0)
  const contradiction={...from(75)[0],author:2,energy:-22,pleasure:-1}
  assert.equal(reportWeight([...from(75),contradiction],command),0)
})
