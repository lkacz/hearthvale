import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,addAgent,step,decide,promptFor,observerLaw,revokeDivine,sanitize} from '../public/sim.js'
import {councilOptions,ruleText,tally,canVote} from '../public/constitution.js'
import {dutyOpportunities,dutyStatus} from '../public/duties.js'
import {publishBook} from '../public/archive.js'

function village(discovery=true,count=3){
  const w=createWorld({seed:71,discovery,count})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:610+20*a.id,y:535,inventory:{},belongings:[],energy:95})
  step(w,0)
  w.beasts=[]
  return w
}
const restore=w=>JSON.parse(JSON.stringify(w))
const view=(w,id=0)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1]).constitution
const charter={kind:'charter',text:'Anyone may describe a custom, in any language. 🌿',reason:'I want a common record of our experiments.'}
const vote=(w,id,target,want='yes')=>decide(w,id,{action:'vote',target,want,
  text:want==='yes'?'This would improve life here.':'I have other priorities.'})
const repeal=(w,id,target)=>decide(w,id,{action:'repeal',target,text:'Our experiences call for a change.'})
function pass(w,proposal){
  for(let id=0;id<tally(proposal).needed;id++)assert.ok(vote(w,id,proposal.id))
  step(w,3)
  assert.ok(w.constitution.active.some(p=>p.id===proposal.id))
}
function choices(w,a){
  const options=[]
  councilOptions(w,a,(_,c)=>options.push(c),{random:()=>.5,pick:(_,list)=>list[0],distance:()=>10})
  return options
}

for(const discovery of [true,false]){
  const mode=discovery?'discovery':'reference'
  test(mode+' observer proposal has no free vote, majority notice reaches all and the result can be repealed',()=>{
    let w=village(discovery)
    const {entry:p}=observerLaw(w,{mode:'vote',...charter})
    assert.equal(w.events[0].agentId,null)
    assert.equal(w.events[0].type,'proposal')
    assert.deepEqual(tally(p),{yes:0,no:0,needed:2})
    assert.deepEqual(p.reasons,{})
    assert.equal(canVote(p,{id:'observer'}),false)
    for(const a of w.agents){
      const seen=view(w,a.id).pending[0]
      assert.equal(seen.author,'observer')
      assert.equal(seen.rule,charter.text)
      assert.equal(seen.reason,charter.reason)
      assert.equal(seen.myVote,'open')
      assert.equal(seen.opinionOfAuthor,undefined)
      assert.equal(a.stats.counts.proposal,undefined)
    }
    const votes=choices(w,w.agents[0]).filter(c=>c.action==='vote')
    assert.deepEqual(votes.map(c=>c.want),['yes','no'])
    assert.ok(votes.every(c=>c.text && !c.text.includes('undefined')))
    assert.ok(vote(w,1,p.id))
    assert.equal(w.constitution.active.length,0)
    w=restore(w)
    const joined=addAgent(w)
    joined.controlled=true
    assert.equal(view(w,joined.id).pending[0].myVote,'ineligible')
    assert.equal(vote(w,joined.id,p.id),false)
    assert.ok(vote(w,0,p.id))
    assert.equal(w.events[0].type,'ruling')
    assert.equal(w.events[0].agentId,null)
    assert.deepEqual(w.constitution.history[0].votes,{0:'yes',1:'yes'})
    assert.equal(w.constitution.history[0].reasons[1],'This would improve life here.')
    for(const a of w.agents){
      assert.equal(view(w,a.id).active[0].text,charter.text)
      assert.equal(a.stats.counts.ruling,undefined)
      assert.equal(a.memory.filter(e=>e.text.includes('became law')).length,1)
    }
    assert.ok(revokeDivine(w,p.id).error)
    assert.ok(observerLaw(w,{mode:'divine',...charter,replace:p.id}).error)
    step(w,3)
    assert.ok(repeal(w,2,p.id))
    const [opening]=w.constitution.pending
    assert.ok(vote(w,0,opening.id))
    assert.ok(vote(w,1,opening.id))
    assert.equal(w.constitution.active.length,0)
    assert.equal(w.constitution.history[0].repeal,p.id)
  })

  test(mode+' divine clauses survive reload and cannot be changed through any villager action',()=>{
    let w=village(discovery)
    const {entry:p}=observerLaw(w,{mode:'divine',...charter})
    assert.equal(p.status,'enacted')
    assert.deepEqual(tally(p),{yes:0,no:0,needed:0})
    assert.deepEqual(p.votes,{})
    assert.deepEqual(w.constitution.pending,[])
    w=restore(w)
    const rule=view(w).active[0]
    assert.equal(rule.divine,true)
    assert.equal(rule.repealable,false)
    assert.equal(rule.text,charter.text)
    assert.equal(choices(w,w.agents[0]).some(c=>c.action==='repeal' && c.target===p.id),false)
    assert.equal(repeal(w,0,p.id),false)
    assert.equal(vote(w,1,p.id),false)
    assert.equal(sanitize({action:'observerLaw',mode:'divine'}),null)
    assert.equal(sanitize({action:'revokeDivine',target:p.id}),null)
    assert.deepEqual(w.constitution.pending,[])
    assert.ok(decide(w,2,{action:'say',text:'I am free to speak.'}))
    assert.equal(w.constitution.violations.length,0)
    const {entry:revision}=observerLaw(w,{mode:'divine',...charter,text:'A changed custom.',replace:p.id})
    assert.equal(revision.status,'revised')
    assert.equal(revision.replaces,p.id)
    assert.notEqual(revision.id,p.id)
    assert.deepEqual(w.constitution.active.map(a=>a.id),[revision.id])
    assert.equal(view(w).active[0].text,'A changed custom.')
    assert.ok(revokeDivine(w,p.id).error)
    assert.equal(w.constitution.history[1].rule.text,charter.text)
    assert.equal(revokeDivine(w,revision.id).entry.status,'revoked')
    assert.equal(view(w).active.length,0)
    assert.deepEqual(w.constitution.history.map(h=>h.status),['revoked','revised','enacted'])
  })
}

test('observer ballots reject a tie and expire on schedule after a reload',()=>{
  let w=village(true,4)
  const {entry:p}=observerLaw(w,{mode:'vote',...charter})
  assert.ok(vote(w,0,p.id,'no'))
  assert.ok(vote(w,1,p.id,'no'))
  assert.equal(w.constitution.history[0].status,'rejected')
  const {entry:q}=observerLaw(w,{mode:'vote',...charter})
  assert.ok(vote(w,2,q.id))
  step(w,119)
  w=restore(w)
  step(w,1)
  assert.equal(w.constitution.history[0].status,'expired')
  assert.deepEqual(w.constitution.history[0].votes,{2:'yes'})
  assert.equal(w.constitution.active.length,0)
  assert.equal(w.constitution.pending.length,0)
})

test('observer bans use the same action, time and item checks with or without a ballot',()=>{
  for(const mode of ['divine','vote']){
    const w=village()
    const {entry}=observerLaw(w,{mode,kind:'ban',target:'drop',item:'wood',want:'day',
      text:'Wood is precious.',reason:'We need wood for construction.'})
    if(mode==='vote')pass(w,entry)
    assert.equal(ruleText(entry.rule),'Wood is precious. · Do not drop wood by day')
    const [a]=w.agents
    a.inventory={wood:1,stone:1}
    assert.ok(decide(w,0,{action:'drop',item:'stone'}))
    assert.equal(w.constitution.violations.length,0)
    step(w,3)
    assert.ok(decide(w,0,{action:'drop',item:'wood'}))
    assert.equal(a.health,90)
    assert.deepEqual(a.lastViolation.rules,[entry.id])
    step(w,3)
    assert.equal(decide(w,0,{action:'drop',item:'wood'}),false)
    assert.equal(w.constitution.violations.length,1)
  }
})

test('changing a divine duty clears outstanding opportunities and starts a fresh term',()=>{
  const w=village(),[a,b]=w.agents
  const draft={mode:'divine',kind:'duty',text:'Share discoveries.',target:'publish'}
  const {entry:p}=observerLaw(w,draft)
  const duties=dutyOpportunities(w,b)
  assert.ok(decide(w,0,{action:'rest'}))
  assert.equal(dutyStatus(w,p,a),'due')
  const {entry:q}=observerLaw(w,{...draft,text:'Share a weekly report.',replace:p.id})
  assert.equal(q.round.start,p.round.start)
  assert.ok(decide(w,1,{action:'rest'},{dueAtDispatch:{duties}}))
  assert.equal(dutyStatus(w,q,b),'waiting')
  assert.equal(dutyStatus(w,q,a),'waiting')
  assert.ok(w.constitution.history.every(h=>!h.round))
  step(w,120)
  assert.equal(w.constitution.violations.length,0)
  assert.ok(decide(w,0,{action:'rest'}))
  assert.ok(decide(w,1,{action:'publish',text:'First report.'}))
  step(w,120)
  assert.equal(w.constitution.violations.length,1)
  assert.equal(a.lastViolation.loss,10)
  assert.deepEqual(a.lastViolation.rules,[q.id])
  assert.ok(revokeDivine(w,q.id).entry)
  step(w,120)
  assert.equal(w.constitution.violations.length,1)
})

test('books count towards reading and writing duties without crediting the observer as a villager',()=>{
  const w=village(),[a,b]=w.agents
  const {post}=publishBook(w,'Journal','The river was quiet at dawn.')
  const {entry:reading}=observerLaw(w,{mode:'divine',kind:'duty',text:'Learn from others.',target:'read'})
  const {entry:writing}=observerLaw(w,{mode:'divine',kind:'duty',text:'Describe something new.',target:'publish'})
  assert.ok(decide(w,0,{action:'read',target:post.id}))
  assert.equal(dutyStatus(w,reading,a),'met')
  assert.equal(dutyStatus(w,writing,a),'waiting')
  assert.ok(decide(w,1,{action:'publish',name:'A new leaf',text:'There are flowers by the well.'}))
  assert.equal(w.library.posts[0].title,'A new leaf')
  assert.equal(dutyStatus(w,writing,b),'met')
  assert.equal(dutyStatus(w,reading,b),'waiting')
})

test('invalid inputs never consume IDs or invalidate an existing divine right',()=>{
  const w=village()
  const draft={mode:'divine',kind:'ban',text:'Support free exchange.',target:'steal'}
  const {entry:p}=observerLaw(w,draft)
  const before=restore(w.constitution)
  for(const changes of [{mode:'instant'}, {text:''}, {text:'\u200B'}, {text:'🌳'.repeat(481)}, {kind:'unknown'},
    {mode:'vote',reason:'yes'}, {mode:'vote',reason:''}, {mode:'vote',reason:'Why?'.repeat(41)},
    {replace:p.id,target:'__proto__'}, {replace:p.id,kind:'duty'}, {replace:'p999',target:'gather'},
    {target:'vote'}, {target:'say',want:'last'}, {target:'give',item:[]}, {target:'say',want:false},{}]){
    assert.ok(observerLaw(w,{...draft,...changes}).error,JSON.stringify(changes))
    assert.deepEqual(w.constitution,before)
  }
  assert.ok(observerLaw(w,{...charter,mode:'divine',text:'🌳'.repeat(480)}).entry)
})

test('villagers can author free clauses, never confer divine status and must justify them',()=>{
  const w=village()
  const text='Zależy mi na wzajemnej pomocy.'
  const name='Każdy ze wsi może podzielić się obserwacjami o swoich doświadczeniach.'
  const c={action:'propose',target:'charter',name,text,author:'observer',mode:'divine',divine:true}
  assert.ok(decide(w,0,c))
  const [p]=w.constitution.pending
  assert.equal(p.author,0)
  assert.equal(p.rule.text,name)
  assert.equal(p.reason,text)
  assert.equal(p.divine,undefined)
  assert.deepEqual(p.votes,{0:'yes'})
  assert.equal(decide(w,2,{...c,name:name.toUpperCase()}),false)
  assert.ok(vote(w,1,p.id))
  assert.equal(w.constitution.active[0].rule.text,name)
  step(w,3)
  assert.equal(decide(w,0,{...c,name:'Our village is one.',text:''}),false)
  assert.equal(decide(w,1,{...c,name:'',text}),false)
  assert.equal(decide(w,1,{...c,name:'a'.repeat(161)}),false)
  assert.ok(decide(w,2,{...c,name:'A separate custom.'}))
  assert.equal(w.constitution.pending.length,1)
})
