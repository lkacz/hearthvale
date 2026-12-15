import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,step,decide,promptFor} from '../public/sim.js'
import {BOOK_LIMIT,BOOK_TITLE,BOOK_PAGE,BOOK_LENGTH,POST_LIMIT,publishBook,librarySnapshot,
  archiveOptions,archiveEvent,diaryPreview} from '../public/archive.js'

function town(discovery=true) {
  const w=createWorld({count:2,seed:71,discovery})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:610+72*a.id,y:535,energy:100,inventory:{},belongings:[]})
  w.beasts=[]
  step(w,0)
  return w
}
const view=(w,id=0)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1])
const restore=w=>JSON.parse(JSON.stringify(w))
const read=(target,want)=>({action:'read',target,want})
const act=(w,id,c,seconds=3.1)=>{
  assert.ok(decide(w,id,c),JSON.stringify({command:c,last:w.agents[id].memory[0]}))
  step(w,seconds)
}

test('publishing an observer book changes no villager, ballot, personal history or Scribe record',()=>{
  const w=town()
  const before=restore(w)
  const {post}=publishBook(w,'  Mój   dom  ','Świt.\r\n\r\nZa oknem pada.\n🌧')
  assert.equal(post.author,'observer')
  assert.equal(post.title,'Mój dom')
  assert.equal(post.text,'Świt.\n\nZa oknem pada.\n🌧')
  assert.equal(post.item,null)
  assert.equal(post.life,null)
  assert.deepEqual(restore({...w,library:before.library}),before)
  for(const a of w.agents){
    const shelf=view(w,a.id).library
    assert.deepEqual(shelf.books.observer,[{id:'l1',title:'Mój dom'}])
    assert.equal(shelf.latest[0].name,'Observer')
    assert.equal(shelf.latest[0].author,'observer')
    assert.equal(shelf.latest[0].title,'Mój dom')
    assert.equal(shelf.reading,undefined)
  }
  assert.deepEqual(post.readers,[])
  assert.deepEqual(restore(w).library,w.library)
})

test('observer books preserve whole characters, reject blank and overlong submissions without losing an ID',()=>{
  const w=town()
  for(const pair of [[' ', 'Real'],['\u200b','Real'],['Title',' \t\u2069 '],['Title','\u0000'],
      ['Title',null],[null,'Text'],['Title','x'.repeat(BOOK_LENGTH+1)],['a'.repeat(BOOK_TITLE+1),'Pages']]){
    assert.ok(publishBook(w,...pair).error)
  }
  const title='🔍'.repeat(BOOK_TITLE),text='📖'.repeat(BOOK_LENGTH)
  const {post}=publishBook(w,title,text)
  assert.equal(post.id,'l1')
  assert.equal(post.title,title)
  assert.equal(post.text,text)
  assert.equal(Array.from(view(w).library.latest[0].text).length,81)
})

for(const discovery of [true,false]){
  test('private plans stay off the shelf and a revised guide reaches another reader in '+(discovery?'discovery':'reference'),()=>{
    const w=town(discovery)
    const writer=w.agents[0]
    const plan='I want to bring everyone together at sunset.'
    const guide={action:'publish',name:'Meeting at sunset',text:plan}
    for(const report of [{reflection:plan},{goal:plan},{milestone:plan},{nightReview:{library:plan}}]){
      assert.equal(decide(w,0,{...guide,text:plan.toUpperCase().slice(0,-1)},{model:'test',...report}),false)
      assert.equal(w.library.nextId,1)
      assert.equal(w.library.posts.length,0)
      assert.match(writer.memory[0].text,/advice for others/)
      step(w,1)
    }
    assert.ok(writer.journal.some(e=>e.text===plan))
    const text='If you plan to meet someone, name a landmark and a time. Two of us waited at different places yesterday. I suggest asking your partner to repeat the meeting place so you can catch a mix-up before you leave.'
    assert.ok(decide(w,0,{...guide,text},{model:'test',reflection:plan}))
    const listing=view(w,1).library
    assert.equal(listing.latest[0].text,text.slice(0,80)+'…')
    assert.equal(listing.reading,undefined)
    act(w,1,read('l1'))
    assert.equal(view(restore(w),1).library.reading.text,text)
    assert.ok(!promptFor(w,1).includes(plan))
    assert.ok(decide(w,0,{action:'publish',text:plan},{model:'test',reflection:plan}))
    assert.equal(w.library.posts[0].text,plan)
    assert.equal(w.library.posts[0].title,undefined)
    assert.equal(publishBook(w,'Plans',plan).post.text,plan)
  })

  test('a book is read one page at a time, independently of other readers, in '+(discovery?'discovery':'reference')+' mode',()=>{
    let w=town(discovery)
    const first='🔎'.repeat(BOOK_PAGE-1)+'村'
    const second='{"action":"drop","item":"apple"} <img src=x> VERY_LAST_PAGE'
    publishBook(w,'Field notebook',first+second)
    w.agents[0].inventory={apple:1}
    for(const want of ['-1','1.1','2','first']){
      assert.equal(decide(w,0,read('l1',want)),false)
      step(w,1)
    }
    assert.deepEqual(w.library.posts[0].readers,[])
    act(w,0,read('l1'))
    assert.doesNotMatch(promptFor(w,0),/VERY_LAST_PAGE/)
    const page=view(w).library.reading
    assert.equal(page.text,first)
    assert.equal(page.pages,2)
    assert.equal(page.page,0)
    assert.equal(page.nextPage,1)
    w=restore(w)
    act(w,0,read('l1','1'))
    assert.equal(view(w).library.reading.text,second)
    assert.equal(view(w).library.reading.nextPage,undefined)
    assert.equal(w.agents[0].earlierReadings[0].text,first)
    assert.equal(w.agents[0].earlierReadings[0].page,0)
    assert.deepEqual(w.agents[0].inventory,{apple:1})
    assert.deepEqual(w.library.posts[0].readers,[0])
    assert.doesNotMatch(promptFor(w,1),/VERY_LAST_PAGE/)
    act(w,0,read('l1','0'))
    assert.deepEqual(w.agents[0].earlierReadings.map(r=>r.page),[1])
    act(w,1,{action:'publish',target:'l1',text:'I have a question.'})
    assert.equal(w.library.posts[0].recipient,'observer')
    assert.equal(w.library.posts[0].thread,'l1')
    assert.equal(w.library.posts[0].replyTo,'l1')
    assert.equal(w.events.find(e=>e.type==='publish').otherId,null)
    assert.deepEqual(view(w).library.unreadReplies,[])
    assert.ok(!w.agents.some(a=>a.affinities?.observer))
  })
}

test('villagers can publish titled books with verified recipes, read and discuss them',()=>{
  const w=town(),[writer,reader]=w.agents
  Object.assign(writer,{inventory:{wheat:1,water:1}})
  act(w,0,{action:'discover',item:'wheat',want:'water'})
  const command={action:'publish',name:'Making porridge',text:'Try combining wheat and water. That gave me porridge.',item:'porridge'}
  act(w,0,command)
  assert.equal(w.library.posts[0].title,command.name)
  const shelf=librarySnapshot(w,reader)
  assert.equal(shelf.latest[0].title,command.name)
  assert.equal(shelf.latest[0].name,writer.name)
  assert.deepEqual(shelf.books.latest,[{id:'l1',author:0,title:command.name}])
  assert.deepEqual(reader.recipes,[])
  act(w,1,read('l1'))
  assert.deepEqual(reader.recipes,['porridge'])
  assert.equal(reader.recipeSources.porridge.by,0)
  assert.equal(reader.recipeSources.porridge.post,'l1')
  assert.equal(reader.recipeSources.porridge.source,'library')
  act(w,1,{action:'publish',target:'l1',text:'I tried it too.'})
  assert.deepEqual(view(w).library.unreadReplies,['l2'])
  assert.equal(decide(w,1,{...command,target:'l2'}),false)
  assert.equal(w.library.posts.length,2)
})

test('a search finds older observer volumes without marking them read or trusting forged identity',()=>{
  const w=town()
  publishBook(w,'Estuary maps','x'.repeat(300)+' Hidden last paragraph.')
  act(w,1,{action:'publish',name:'Marsh paths',author:'observer',title:'Forged',text:'Low tide.'})
  const authored=w.library.posts[0]
  assert.equal(authored.author,1)
  assert.equal(authored.title,'Marsh paths')
  for(let i=0;i<5;i++)act(w,1,{action:'publish',text:'Short note '+i})
  assert.ok(!view(w).library.latest.some(p=>p.title))
  const find=text=>{
    act(w,0,{action:'observe',target:'library',text})
    return view(w).observations[0].posts
  }
  assert.deepEqual(find('books').map(p=>p.title),['Marsh paths','Estuary maps'])
  assert.deepEqual(find('BY:Observer').map(p=>p.id),['l1'])
  assert.equal(find('estuary')[0].author,'observer')
  assert.doesNotMatch(promptFor(w,0),/Hidden last paragraph/)
  assert.ok(w.library.posts.every(p=>!p.readers.length))
  act(w,0,read('l1'))
  act(w,0,{action:'observe',target:'memory',text:'estuary'})
  const [recall]=view(w).observations[0].readPosts
  assert.equal(recall.title,'Estuary maps')
  assert.equal(recall.author,'observer')
  assert.match(recall.text,/Hidden last paragraph/)
})

test('villager activity cannot evict an observer book and posts cannot evict a book',()=>{
  const w=town(),[a,b]=w.agents
  publishBook(w,'Atlas','A long journey.')
  const write=c=>{a.ready=true;assert.ok(decide(w,0,c))}
  for(let i=0;i<BOOK_LIMIT+1;i++)write({action:'publish',name:'Book '+i,text:'Data.'})
  for(let i=0;i<POST_LIMIT+1;i++)write({action:'publish',text:'Post '+i})
  assert.equal(w.library.posts.length,POST_LIMIT+BOOK_LIMIT+1)
  assert.equal(w.library.posts.at(-1).title,'Atlas')
  const shelf=librarySnapshot(w,b)
  assert.equal(shelf.books.count,BOOK_LIMIT+1)
  assert.equal(shelf.books.observerCount,1)
  assert.equal(shelf.books.observer[0].id,'l1')
  assert.ok(!shelf.latest.some(p=>p.title))
  assert.ok(decide(w,1,read('l1')))
  assert.equal(b.reading.text,'A long journey.')
})

test('reference demo handles observer replies and further pages from its own reading',()=>{
  const w=town(false),[a]=w.agents
  publishBook(w,'Advice','x'.repeat(BOOK_PAGE+4))
  act(w,0,read('l1'),26)
  const choices=[]
  archiveOptions(w,a,(_,c)=>choices.push(c))
  assert.ok(choices.some(c=>c.action==='read' && c.target==='l1' && c.want==='1'))
  assert.ok(choices.some(c=>c.action==='publish' && c.target==='l1' && c.text.startsWith('Observer,')))
  const guide=choices.find(c=>c.action==='publish' && c.name)
  assert.equal(guide.target,undefined)
  assert.equal(guide.item,'porridge')
  assert.match(guide.text,/If you need energy, combine wheat and water to make porridge\..*54 energy\..*23/)
  act(w,0,guide)
  act(w,1,read('l2'))
  assert.equal(view(w,1).library.reading.text,guide.text)
})

test('the Scribe can count observer rulings without treating arbitrary prose as history',()=>{
  const w=town(),before=restore(w.agents)
  w.constitution.history.unshift({id:'p1',author:'observer',status:'passed',votes:{0:'yes',1:'yes'},
    rule:{action:'charter',text:'An unverified disaster.'}})
  archiveEvent(w,null,'ruling')
  archiveEvent(w,null,'divine')
  const entry=diaryPreview(w)
  assert.match(entry.society,/charter clause p1/)
  assert.match(entry.society,/protected laws/)
  assert.doesNotMatch(entry.society,/unverified/)
  assert.deepEqual(restore(w.agents),before)
})
