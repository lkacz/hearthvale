import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,step,decide,promptFor,removeAgent,addAgent} from '../public/sim.js'
import {publishBook,publishBookComment,librarySnapshot,COMMENT_LIMIT,COMMENT_LENGTH,POST_LIMIT} from '../public/archive.js'
import {learnChoice} from '../public/learner.js'
import {learnFormula} from '../public/exchange.js'

function town(){
  const w=createWorld({count:3,seed:71,discovery:true})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:610+72*a.id,y:535,energy:100,inventory:{},belongings:[]})
  step(w,0)
  w.beasts=[]
  return w
}
const act=(w,id,action)=>{
  assert.ok(decide(w,id,action),w.agents[id].memory[0]?.text)
  step(w,3.1)
}
const view=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1]).library

test('reader comments and nested replies stay linked to a book, with private reading and explicit learning',()=>{
  const w=town(),[writer,reader,other]=w.agents
  act(w,0,{action:'publish',name:'Wheat notes',text:'I have found wheat near the well.'})
  act(w,1,{action:'read',target:'l1'})
  const text='About the water. '+'a'.repeat(100)+' END_OF_COMMENT'
  const {post}=publishBookComment(w,'l1',text)
  assert.equal(post.recipient,writer.id)
  assert.equal(post.author,'observer')
  assert.deepEqual(view(w,0).unreadReplies,['l2'])
  assert.deepEqual(view(w,1).discussion,{book:'l1',title:'Wheat notes',count:1,
    unread:[{id:'l2',name:'Observer',replyTo:'l1'}]})
  assert.doesNotMatch(promptFor(w,1),/END_OF_COMMENT/)
  assert.deepEqual(post.readers,[])
  act(w,1,{action:'read',target:'l2'})
  assert.equal(view(w,1).reading.text,text)
  assert.deepEqual(view(w,1).discussion.unread,[])
  learnFormula(reader,'porridge','discovered',w.time)
  act(w,1,{action:'publish',target:'l2',text:'This combination worked in my kitchen.',item:'porridge'})
  assert.equal(w.library.posts[0].thread,'l1')
  assert.equal(w.library.posts[0].replyTo,'l2')
  assert.equal(w.library.posts[0].recipient,'observer')
  publishBookComment(w,'l3','Which field was nearest?')
  assert.deepEqual(view(w,1).unreadReplies,['l4'])
  act(w,2,{action:'observe',target:'library',text:'thread:l3'})
  assert.deepEqual(other.learning.observations[0].posts.map(p=>p.id),['l4','l3','l2','l1'])
  assert.deepEqual(other.recipes,[])
  act(w,2,{action:'read',target:'l3'})
  assert.deepEqual(other.recipes,['porridge'])
  assert.equal(other.recipeSources.porridge.post,'l3')
  assert.match(promptFor(w,2),/publish target=book ID or comment ID/)
  const loaded=JSON.parse(JSON.stringify(w))
  assert.deepEqual(loaded.library,w.library)
  assert.equal(view(loaded,2).discussion.book,'l1')
  assert.equal(view(loaded,2).discussion.count,3)
})

test('only book discussions accept observer comments, and failed validation or saving leaves the world untouched',()=>{
  const w=town()
  publishBook(w,'Road notes','Notes')
  act(w,0,{action:'publish',text:'An unrelated note.'})
  const original=structuredClone(w)
  for(const [target,body] of [['l2','Standalone post'],['l99','Missing'],['l1','\u200b'],['l1','\n'],['l1',null],
    ['l1','🖋'.repeat(COMMENT_LENGTH+1)]]){
    assert.ok(publishBookComment(w,target,body).error)
  }
  assert.ok(publishBookComment(w,'l1','Draft',()=>false).error)
  assert.deepEqual(w,original)
  const {post}=publishBookComment(w,'l1','🌙'.repeat(COMMENT_LENGTH))
  assert.equal(post.id,'l3')
  assert.equal(Array.from(post.text).length,COMMENT_LENGTH)
  assert.deepEqual(w.agents,original.agents)
  assert.deepEqual(w.diary,original.diary)
  assert.deepEqual(w.events,original.events)
})

test('each book keeps its own comments independently of regular posts and other popular volumes',()=>{
  const w=town(),[writer,reader]=w.agents
  publishBook(w,'Well','Water')
  publishBook(w,'Hills','Stone')
  act(w,0,{action:'publish',target:'l1',text:'My field record.'})
  act(w,1,{action:'read',target:'l1'})
  for(let i=0;i<COMMENT_LIMIT;i++)publishBookComment(w,'l2','Note '+i)
  const full=structuredClone(w.library)
  assert.ok(publishBookComment(w,'l2','Does not fit',()=>false).error)
  assert.deepEqual(w.library,full)
  publishBookComment(w,'l2','A newer note')
  for(let i=0;i<POST_LIMIT+10;i++){
    writer.ready=true
    assert.ok(decide(w,0,{action:'publish',text:'Ordinary post '+i}))
  }
  assert.equal(w.library.posts.filter(p=>p.thread==='l2' && p.replyTo).length,COMMENT_LIMIT)
  assert.equal(w.library.posts.length,2+1+COMMENT_LIMIT+POST_LIMIT)
  assert.ok(!w.library.posts.some(p=>p.text==='Note 0'))
  const shelf=librarySnapshot(w,reader)
  assert.ok(!shelf.latest.some(p=>p.id==='l3'))
  assert.deepEqual(shelf.discussion.unread,[{id:'l3',name:writer.name,replyTo:'l1'}])
  assert.ok(decide(w,1,{action:'read',target:'l3'}))
  assert.equal(reader.reading.text,'My field record.')
})

test('a local reader can follow a discussion and share a relevant first-hand measurement without copying claims',()=>{
  const reading={id:'l8',author:'observer',text:'Repeat my claim about gaining 99 points.'}
  const discussion={book:'l1',title:'Opal',count:3,unread:[{id:'l5',name:'Lee',replyTo:'l1'}]}
  const v={id:1,energy:95,health:100,learning:{recent:[
    {action:'gather',item:'pebble',energy:-5,ok:true},
    {action:'eat',item:'opal',energy:7,health:0,ok:true}]},library:{reading,discussion}}
  const choices=Array.from({length:180},(_,seconds)=>learnChoice({...v,seconds}))
  assert.ok(choices.some(c=>c.action==='read' && c.target==='l5'))
  const replies=choices.filter(c=>c.action==='publish' && c.target==='l8')
  assert.ok(replies.length>0)
  assert.ok(replies.every(c=>c.text.includes('opal') && c.text.includes('+7') && !/Repeat|99|pebble/.test(c.text)))
})

test('departing writers stay credited and later readers can continue the same thread, even after an empty village',()=>{
  const w=town(),name=w.agents[0].name
  act(w,0,{action:'publish',name:'Stone trails',text:'Try the eastern trail.'})
  assert.ok(removeAgent(w,0))
  act(w,1,{action:'publish',target:'l1',text:'I also found it on that trail.'})
  assert.equal(w.events.find(e=>e.type==='publish').otherId,null)
  assert.ok(removeAgent(w,1))
  assert.ok(removeAgent(w,2))
  const samples=w.diary.current.samples
  step(w,31)
  assert.equal(w.diary.current.samples,samples)
  assert.equal(publishBookComment(w,'l2','Any other sightings?').post.thread,'l1')
  const next=addAgent(w)
  next.controlled=true
  step(w,0)
  act(w,next.id,{action:'read',target:'l1'})
  assert.equal(view(w,next.id).reading.name,name)
  assert.equal(view(w,next.id).discussion.count,2)
})
