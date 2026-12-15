import test from 'node:test'
import assert from 'node:assert/strict'
import {addAgent,createWorld,decide,promptFor,step} from '../public/sim.js'
import {shelters} from '../public/map.js'
import {councilOptions} from '../public/constitution.js'
import {noteAffinity} from '../public/affinity.js'

// Keep the villagers independent of the local choice policy. A proposal,
// ballot or violation must go through the same interpreter as a model turn.
function village(count=3) {
  const w=createWorld({discovery:false,count,seed:71})
  for(const a of w.agents)Object.assign(a,{controlled:true,inventory:{},energy:100})
  w.beasts=[]
  return w
}
const reload=w=>JSON.parse(JSON.stringify(w))
const snapshot=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1]).constitution
const propose=(w,id,target,options={})=>decide(w,id,{action:'propose',target,text:'I want to conserve supplies.',...options})
const vote=(w,id,target,want='yes')=>decide(w,id,{action:'vote',target,want,
  text:want==='yes'?'I support this change to preserve our reserves.':'This could leave me without food.'})
const incidents=w=>w.events.filter(e=>e.type==='violation')

function localChoices(w,a) {
  const choices=[]
  const api={pick:(_,items)=>items[0],distance:()=>10,random:()=>.5}
  councilOptions(w,a,(weight,c)=>choices.push({weight,...c}),api)
  return choices
}

function ballot(w,a) {
  const votes=localChoices(w,a).filter(c=>c.action==='vote')
  const [yes,no]=votes
  assert.equal(yes.want,'yes')
  assert.equal(no.want,'no')
  return {yes,no,support:yes.weight/(yes.weight+no.weight)}
}

function enact(w,target,options={}) {
  assert.ok(propose(w,0,target,options))
  const id=w.constitution.pending.find(p=>p.author===0).id
  for(let i=1;i<=Math.floor(w.agents.length/2);i++)assert.ok(vote(w,i,id))
  assert.ok(w.constitution.active.some(p=>p.id===id))
  step(w,6)
  return id
}

test('a legacy ten-person village starts with no laws and needs six supporters even during a rebirth',()=>{
  const w=village(10)
  delete w.constitution
  Object.assign(w.agents[9],{energy:0,health:.1})
  step(w,.1)
  assert.equal(w.agents[9].alive,false)
  assert.deepEqual(w.constitution.active,[])
  assert.ok(propose(w,0,'steal'))
  const [p]=w.constitution.pending
  assert.equal(p.electorate,10)
  for(let id=1;id<=4;id++)assert.ok(vote(w,id,p.id))
  assert.equal(w.constitution.active.length,0)
  assert.equal(vote(w,9,p.id),false)
  assert.ok(vote(w,5,p.id))
  assert.equal(w.constitution.active.length,1)
})

test('a strict majority of all identities is required and a proposal carries only one automatic yes',()=>{
  const w=village(4)
  assert.deepEqual(w.constitution.active,[])
  assert.ok(propose(w,0,'steal',{text:'We worked for our supplies.'}))
  const [p]=w.constitution.pending
  assert.equal(p.electorate,4)
  assert.equal(p.reason,'We worked for our supplies.')
  assert.equal(p.reasons[0],p.reason)
  assert.equal(p.until-p.opened,120)
  assert.deepEqual(Object.entries(p.votes),[['0','yes']])
  assert.ok(vote(w,1,p.id))
  assert.equal(w.constitution.active.length,0)
  assert.equal(snapshot(w,3).pending.length,1)
  step(w,6)
  assert.equal(vote(w,0,p.id),false)
  assert.equal(vote(w,1,p.id,'no'),false)
  assert.equal(p.votes[1],'yes')
  assert.ok(vote(w,2,p.id,'no'))
  assert.equal(snapshot(w,2).pending[0].myReason,p.reasons[2])
  assert.equal(w.constitution.active.length,0)
  assert.ok(vote(w,3,p.id))
  assert.equal(w.constitution.pending.length,0)
  assert.equal(w.constitution.history[0].status,'passed')
  assert.equal(w.constitution.active[0].id,p.id)
  for(const a of w.agents)assert.equal(snapshot(w,a.id).active.length,1)
  step(w,6)
  assert.equal(vote(w,2,p.id,'yes'),false)
  assert.equal(w.constitution.history[0].votes[2],'no')
  assert.equal(w.constitution.history[0].reasons[2],'This could leave me without food.')
  assert.equal(Object.keys(w.constitution.history[0].reasons).length,4)
})

test('a tie rejects the rule and a pending proposal expires exactly on simulation time after reload',()=>{
  const w=village(4)
  assert.ok(propose(w,0,'drop'))
  const id=w.constitution.pending[0].id
  assert.ok(vote(w,1,id))
  assert.ok(vote(w,2,id,'no'))
  assert.ok(vote(w,3,id,'no'))
  assert.equal(w.constitution.history[0].status,'rejected')
  assert.equal(w.constitution.active.length,0)
  step(w,6)
  assert.ok(propose(w,3,'steal'))
  step(w,70)
  const copy=reload(w)
  step(copy,49.95)
  const [p]=copy.constitution.pending
  assert.equal(p.author,3)
  step(copy,.05)
  assert.equal(copy.constitution.pending.length,0)
  assert.equal(copy.constitution.history[0].status,'expired')
  assert.equal(copy.constitution.active.length,0)
  assert.equal(vote(copy,1,p.id),false)
})

test('independent proposals coexist, with only one open proposal per author',()=>{
  const w=village(5)
  assert.ok(propose(w,2,'steal'))
  assert.ok(propose(w,4,'drop',{item:'water'}))
  const [first,second]=[2,4].map(id=>w.constitution.pending.find(p=>p.author===id))
  assert.notEqual(first.id,second.id)
  step(w,6)
  assert.equal(propose(w,2,'give'),false)
  assert.ok(vote(w,0,first.id))
  assert.ok(vote(w,1,second.id))
  assert.ok(vote(w,3,second.id))
  assert.deepEqual(w.constitution.active.map(p=>p.id),[second.id])
  assert.deepEqual(w.constitution.pending.map(p=>p.id),[first.id])
})

test('invalid actions, conditions, goods, ballots and repeal targets cannot change the constitution',()=>{
  for(const command of [
    {action:'propose',target:'__proto__'},
    {action:'propose',target:'vote'},
    {action:'propose',target:'steal',want:'last'},
    {action:'propose',target:'gather',item:'imaginary'},
    {action:'propose',target:'gather',want:'imaginary'},
    {action:'repeal',target:'p1'},
    {action:'vote',target:'p1',want:'maybe'},
    {action:'vote',target:'p999',want:'yes'}
  ]){
    const w=village()
    assert.ok(propose(w,0,'drop'))
    const before=reload(w.constitution)
    assert.equal(decide(w,1,{text:'I want to protect my pack.',...command}),false,JSON.stringify(command))
    assert.deepEqual(w.constitution,before)
    assert.equal(w.agents[1].health,100)
  }
})

test('newcomers cannot change a vote in progress, but the result binds them, the author and dissenters',()=>{
  const w=village()
  assert.ok(propose(w,0,'drop'))
  const [p]=w.constitution.pending
  const newcomer=addAgent(w)
  newcomer.controlled=true
  assert.equal(vote(w,newcomer.id,p.id),false)
  assert.ok(vote(w,1,p.id,'no'))
  assert.ok(vote(w,2,p.id))
  assert.equal(w.constitution.active[0].electorate,3)
  step(w,6)
  for(const a of w.agents){
    a.inventory={wood:1}
    assert.ok(decide(w,a.id,{action:'drop',item:'wood'}))
    assert.equal(a.health,90)
    assert.deepEqual(a.inventory,{})
  }
  assert.equal(incidents(w).length,4)
  assert.equal(w.constitution.violations.length,4)
})

test('a villager between lives still counts and cannot vote a second time after rebirth',()=>{
  const w=village(4)
  const a=w.agents[1]
  assert.ok(propose(w,0,'steal'))
  const id=w.constitution.pending[0].id
  assert.ok(vote(w,1,id))
  Object.assign(a,{energy:0,health:.1})
  step(w,.1)
  assert.equal(a.alive,false)
  assert.equal(w.constitution.active.length,0)
  assert.equal(w.constitution.pending[0].electorate,4)
  step(w,11)
  assert.equal(a.lives,2)
  assert.ok(a.ready)
  assert.equal(vote(w,1,id),false)
  assert.ok(vote(w,2,id))
  assert.equal(w.constitution.active.length,1)
})

test('a successful theft costs the thief health once, while a failed theft has no penalty',()=>{
  const w=village()
  const id=enact(w,'steal',{item:'apple'})
  const [owner,thief]=w.agents
  Object.assign(owner,{x:560,y:535})
  Object.assign(thief,{x:640,y:535})
  const command={action:'steal',item:'apple',target:'0'}
  assert.equal(decide(w,1,command),false)
  assert.equal(thief.health,100)
  assert.equal(incidents(w).length,0)
  step(w,1)
  owner.inventory={apple:1}
  assert.ok(decide(w,1,command))
  assert.deepEqual(thief.inventory,{apple:1})
  assert.equal(thief.health,90)
  assert.equal(owner.health,100)
  assert.equal(incidents(w).length,1)
  const [v]=w.constitution.violations
  assert.equal(v.agentId,thief.id)
  assert.equal(v.life,1)
  assert.equal(v.loss,10)
  assert.equal(v.item,'apple')
  assert.deepEqual(v.rules,[id])
  assert.ok(v.description.length)
})

test('a distant harvest is evaluated at arrival using the actual item and stock before gathering',()=>{
  const w=village()
  const id=enact(w,'gather',{item:'water',want:'last'})
  const a=w.agents[2]
  Object.assign(a,{energy:30,x:569,y:537})
  const well=w.nodes.find(n=>n.type==='water')
  well.amount=2
  // The target resolves to water even when an inconsistent item is supplied.
  const gather={action:'gather',target:well.id,item:'apple'}
  assert.ok(decide(w,a.id,gather))
  assert.equal(a.moving,true)
  assert.equal(a.health,100)
  step(w,7)
  assert.equal(well.amount,1)
  assert.equal(a.health,100)
  assert.ok(decide(w,a.id,gather))
  assert.equal(well.amount,0)
  assert.equal(a.inventory.water,2)
  assert.equal(a.health,90)
  assert.deepEqual(w.constitution.violations[0].rules,[id])
  assert.equal(w.constitution.violations[0].item,'water')
  assert.equal(incidents(w).length,1)
})

test('an active rule applies when a journey finishes, even if adopted after departure',()=>{
  const w=village()
  const a=w.agents[2]
  Object.assign(a,{energy:30,x:569,y:537})
  const well=w.nodes.find(n=>n.type==='water')
  assert.ok(propose(w,0,'gather',{item:'water'}))
  assert.ok(decide(w,2,{action:'gather',target:well.id}))
  step(w,1)
  assert.ok(a.moving)
  assert.ok(vote(w,1,w.constitution.pending[0].id))
  assert.equal(a.health,100)
  step(w,6)
  assert.equal(a.inventory.water,1)
  assert.equal(a.health,90)
  assert.equal(incidents(w).length,1)
})

test('proposals, repeal motions and every vote require a brief nonempty reason',()=>{
  for(const text of [undefined,'','    ','\u200b','yes','No.','??',42]){
    const w=village()
    const law=enact(w,'drop')
    const before=reload(w.constitution)
    assert.equal(decide(w,0,{action:'propose',target:'steal',text}),false)
    assert.equal(decide(w,1,{action:'repeal',target:law,text}),false)
    assert.deepEqual(w.constitution,before)
    assert.ok(propose(w,2,'give'))
    step(w,1)
    const p=w.constitution.pending[0]
    assert.equal(decide(w,1,{action:'vote',target:p.id,want:'no',text}),false)
    assert.deepEqual(p.votes,{2:'yes'})
    assert.deepEqual(p.reasons,{2:p.reason})
  }
})

test('personal experience changes deliberation and appears to the model without a suggested vote',()=>{
  const w=village(),a=w.agents[2]
  for(const k of Object.keys(a.traits))a.traits[k]=50
  assert.ok(propose(w,0,'steal',{item:'apple'}))
  const original=ballot(w,a)
  a.losses=[{item:'apple',life:1,source:'carried',thief:1,impact:30,time:0}]
  const hurt=ballot(w,a)
  assert.ok(hurt.support>original.support)
  assert.match(hurt.yes.text,/lost my apple to theft/)
  const [view]=snapshot(w,2).pending
  assert.ok(view.myExperience.includes('Lost apple to theft'))
  assert.equal(view.reason,w.constitution.pending[0].reason)
  assert.equal(view.myVote,'open')
  for(const key of ['support','recommendation','yesWeight'])assert.equal(view[key],undefined)
  assert.equal(snapshot(w,1).pending[0].myExperience.length,0)
})

test('a hungry voter worries about losing access to meals and repeal can address a personal penalty',()=>{
  const w=village(),a=w.agents[2]
  for(const k of Object.keys(a.traits))a.traits[k]=50
  assert.ok(propose(w,0,'eat'))
  const healthy=ballot(w,a)
  a.energy=26
  const hungry=ballot(w,a)
  assert.ok(hungry.support<healthy.support)
  assert.match(hungry.no.text,/energy is low/)
  assert.ok(vote(w,1,'p1'))
  step(w,4)
  a.inventory.apple=1
  assert.ok(decide(w,2,{action:'eat',item:'apple'}))
  assert.equal(a.health,90)
  const repeal=localChoices(w,a).find(c=>c.action==='repeal')
  assert.match(repeal.text,/lost health/)
  assert.ok(decide(w,1,{action:'repeal',target:'p1',text:'I need meals to survive.'}))
  const affected=ballot(w,a)
  const [view]=snapshot(w,2).pending
  assert.ok(view.myExperience.some(t=>t.includes('Lost 10 health under p1')))
  assert.match(affected.yes.text,/lost health/)
  delete a.lastViolation
  assert.ok(ballot(w,a).support<affected.support)
})

test('liking the author favors their motion in either direction and agreeableness changes the strength',()=>{
  const w=village(),a=w.agents[2],author=w.agents[0]
  assert.ok(propose(w,0,'drop'))
  for(const k of Object.keys(a.traits))a.traits[k]=50
  function exercise(world) {
    const [peer,,voter]=world.agents
    function effect(score) {
      voter.traits.agreeableness=score
      delete voter.affinities
      const neutral=ballot(world,voter).support
      noteAffinity(world,peer,'gift',voter)
      noteAffinity(world,peer,'teach',voter)
      const like=ballot(world,voter)
      assert.ok(like.support>neutral)
      delete voter.affinities
      noteAffinity(world,peer,'theft',voter)
      const dislike=ballot(world,voter)
      assert.ok(dislike.support<neutral)
      const [view]=snapshot(world,voter.id).pending
      assert.ok(view.opinionOfAuthor.score<0)
      assert.match(view.opinionOfAuthor.reasons[0],/stole/)
      return like.support-neutral
    }
    assert.ok(effect(90)>effect(10))
  }
  exercise(reload(w))
  assert.ok(vote(w,1,'p1'))
  step(w,4)
  assert.ok(decide(w,author.id,{action:'repeal',target:'p1',text:'Freeing pack space matters.'}))
  exercise(reload(w))
})

test('offline civic choices include their own reasons and legacy ballots can still be resolved',()=>{
  const w=village(),a=w.agents[0]
  const motion=localChoices(w,a).find(c=>c.action==='propose')
  assert.ok(motion.text.length>12 && motion.text.length<=160)
  assert.ok(decide(w,0,motion))
  const p=w.constitution.pending[0]
  delete p.reasons
  delete p.reason
  const {yes,no}=ballot(w,w.agents[1])
  assert.ok(yes.text && no.text && yes.text!==no.text)
  assert.ok(decide(w,1,yes))
  assert.equal(w.constitution.active[0].reasons[1],yes.text)
  assert.equal(p.reasons[0],undefined)
})

test('new village activities can be regulated without attaching arbitrary items',()=>{
  for(const action of ['build','work','publish']){
    const w=village()
    assert.equal(propose(w,0,action,{item:'wheat'}),false)
    step(w,2)
    enact(w,action)
    const [law]=snapshot(w,1).active
    assert.equal(law.action,action)
    assert.equal(law.reason,'I want to conserve supplies.')
  }
})

test('overlapping laws apply a single penalty, including when a tool performs the action',()=>{
  const w=village()
  const first=enact(w,'drop',{item:'apple'})
  const second=enact(w,'drop',{want:'day'})
  const a=w.agents[2]
  Object.assign(a,{energy:30,inventory:{apple:1}})
  assert.ok(decide(w,a.id,{action:'invent',name:'Leave fruit',steps:[{action:'drop',item:'apple'}]}))
  step(w,5)
  assert.ok(decide(w,a.id,{action:'use',name:'Leave fruit'}))
  assert.equal(a.health,100)
  step(w,3)
  assert.equal(a.health,90)
  assert.equal(incidents(w).length,1)
  assert.deepEqual(new Set(w.constitution.violations[0].rules),new Set([first,second]))
})

test('location and time qualifications restrict enforcement to matching circumstances',()=>{
  for(const [when,time,inside,matches] of [
    ['night',0,false,false],['night',220,false,true],
    ['day',220,false,false],['day',0,false,true],
    ['outside',0,true,false],['outside',0,false,true],
    ['sheltered',0,false,false],['sheltered',0,true,true]
  ]){
    const w=village()
    enact(w,'drop',{want:when})
    w.time+=time
    const a=Object.assign(w.agents[2],inside?shelters[0]:{x:560,y:535},{inventory:{wood:1}})
    assert.ok(decide(w,a.id,{action:'drop',item:'wood'}))
    assert.equal(a.health,matches?90:100,JSON.stringify({when,time,inside}))
  }
})

test('a majority repeal ends enforcement only after it passes, including after a save',()=>{
  const w=village()
  const id=enact(w,'drop')
  assert.ok(decide(w,2,{action:'repeal',target:id,text:'I need to make space in my pack.'}))
  w.agents[0].inventory={wood:2}
  assert.ok(decide(w,0,{action:'drop',item:'wood'}))
  assert.equal(w.agents[0].health,90)
  const copy=reload(w)
  const [p]=copy.constitution.pending
  assert.equal(p.repeal,id)
  assert.equal(p.reason,'I need to make space in my pack.')
  assert.equal(p.reasons[2],p.reason)
  assert.equal(snapshot(copy,1).pending[0].repeal,id)
  assert.ok(vote(copy,1,p.id))
  assert.equal(copy.constitution.active.length,0)
  assert.equal(copy.constitution.history[0].status,'passed')
  step(copy,6)
  const before=copy.agents[0].health
  assert.ok(decide(copy,0,{action:'drop',item:'wood'}))
  assert.equal(copy.agents[0].health,before)
  assert.equal(copy.constitution.violations.length,1)
  assert.equal(incidents(copy).length,1)
  assert.equal(copy.constitution.history[0].reasons[1],'I support this change to preserve our reserves.')
  assert.equal(copy.constitution.history[1].reason,'I want to conserve supplies.')
})

test('a lethal penalty follows normal death and rebirth rules and does not repeal the law',()=>{
  const w=village()
  enact(w,'drop')
  const a=Object.assign(w.agents[0],{inventory:{wood:1,stone:1},health:4})
  assert.ok(decide(w,a.id,{action:'drop',item:'wood'}))
  assert.equal(a.alive,false)
  assert.equal(a.health,0)
  assert.equal(a.lastDeath.cause,'constitution')
  assert.equal(w.constitution.violations[0].loss,4)
  assert.equal(incidents(w).length,1)
  assert.ok(w.nodes.some(n=>n.type==='stone' && n.dropped))
  step(w,11)
  assert.equal(a.lives,2)
  assert.equal(w.constitution.active.length,1)
  a.inventory={apple:1}
  assert.ok(decide(w,a.id,{action:'drop',item:'apple'}))
  assert.equal(a.health,90)
  assert.equal(w.constitution.violations[0].life,2)
})

test('a starving local chooses an allowed drink over a meal carrying a lethal penalty',()=>{
  const w=village()
  enact(w,'eat',{item:'chowder'})
  const a=Object.assign(w.agents[2],{controlled:false,energy:0,health:5,inventory:{chowder:1,water:1}})
  step(w,.1)
  assert.ok(a.alive && a.energy>0)
  assert.deepEqual(a.inventory,{chowder:1})
  assert.equal(incidents(w).length,0)
})

test('a ballot cannot be embedded in a routine or opened twice under the same restriction',()=>{
  const w=village()
  assert.ok(propose(w,0,'give',{item:'fish'}))
  assert.equal(propose(w,1,'give',{item:'fish',text:'Different reason.'}),false)
  assert.equal(decide(w,2,{action:'invent',name:'Automatic',steps:[{action:'vote',target:'p1',want:'yes',text:'I rely on these supplies.'}]}),false)
  assert.equal(w.constitution.pending.length,1)
  assert.deepEqual(w.constitution.pending[0].votes,{'0':'yes'})
})

test('a law against emptying a source covers multiple units but leaves loose supplies free',()=>{
  const w=village()
  enact(w,'gather',{want:'last'})
  const tree=w.nodes.find(n=>n.type==='wood')
  tree.amount=2
  const a=Object.assign(w.agents[0],{x:tree.x,y:tree.y,inventory:{axe:1},energy:25})
  assert.ok(decide(w,a.id,{action:'gather',target:tree.id}))
  assert.equal(a.inventory.wood,2)
  assert.equal(a.health,90)
  step(w,2)
  assert.ok(decide(w,a.id,{action:'drop',item:'wood'}))
  step(w,2)
  assert.ok(decide(w,a.id,{action:'gather',target:w.nodes.find(n=>n.dropped).id}))
  assert.equal(a.health,90)
  assert.equal(incidents(w).length,1)
})
