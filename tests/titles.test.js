import test from 'node:test'
import assert from 'node:assert/strict'
import {ACTIONS,TOOL_ACTIONS,createWorld,addAgent,decide,step,promptFor} from '../public/sim.js'
import {councilOptions,ruleText,tally} from '../public/constitution.js'
import {noteAffinity} from '../public/affinity.js'

function village(count=3){
  const w=createWorld({discovery:false,count,seed:71})
  for(const a of w.agents){
    Object.assign(a,{controlled:true,inventory:{},belongings:[],energy:95})
    for(const k of Object.keys(a.traits))a.traits[k]=50
  }
  w.beasts=[]
  return w
}
const reload=w=>JSON.parse(JSON.stringify(w))
const view=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1]).constitution
const nomination={action:'nominate',name:'Keeper of Rain',item:'water',want:'travel',
  text:'Access to water would help with long journeys.'}
const recall={action:'repeal',target:'p1',text:'I want to keep more water in the well.'}
const vote=(w,id,proposal,want='yes')=>decide(w,id,{action:'vote',target:proposal,want,
  text:want==='yes'?'That would help my neighbors.':'I find the change too costly.'})
const well=w=>w.nodes.find(n=>n.type==='water')
const local=(w,a)=>{
  const options=[]
  const api={pick:(_,values)=>values[0],distance:()=>10,random:()=>.5}
  councilOptions(w,a,(weight,c)=>options.push({weight,...c}),api)
  return options
}
function ballot(w,a){
  const [yes,no]=local(w,a).filter(c=>c.action==='vote')
  assert.equal(yes.want,'yes')
  assert.equal(no.want,'no')
  for(const c of [yes,no])assert.ok(c.text.length>12 && c.text.length<=160)
  return {yes,no,support:yes.weight/(yes.weight+no.weight)}
}

test('nomination on a legacy world needs a majority of the original roster before any benefit',()=>{
  const w=village(4),stock=well(w).amount
  delete w.constitution.titles
  assert.ok(decide(w,0,{...nomination,target:2}))
  const [p]=w.constitution.pending
  assert.deepEqual(p.rule,{action:'title',holder:2,holderName:'Fern',name:nomination.name,item:'water',want:'travel'})
  assert.equal(p.reasons[0],nomination.text)
  assert.deepEqual(tally(p),{yes:1,no:0,needed:3})
  assert.match(ruleText(p.rule),/Fern as Keeper of Rain.*water.*travel/)
  const newcomer=addAgent(w)
  newcomer.controlled=true
  assert.equal(vote(w,newcomer.id,'p1'),false)
  assert.ok(vote(w,1,'p1'))
  assert.equal(well(w).amount,stock)
  assert.deepEqual(w.constitution.titles,[])
  assert.equal(view(w,2).myTitle,undefined)
  assert.deepEqual(view(w,2).pending[0].nomination,p.rule)
  assert.ok(vote(w,2,'p1','no'))
  assert.equal(view(w,2).pending[0].myVote,'no')
  assert.ok(vote(w,3,'p1'))
  assert.deepEqual(w.constitution.active,[])
  assert.deepEqual(w.constitution.pending,[])
  assert.deepEqual(w.constitution.violations,[])
  assert.deepEqual(w.constitution.titles,[p])
  assert.equal(w.constitution.history[0].status,'passed')
  assert.equal(w.constitution.history[0].reasons[2],'I find the change too costly.')
  assert.deepEqual(w.events.slice(0,2).map(e=>e.type),['ration','ruling'])
  assert.ok(w.agents.every(a=>a.memory.some(m=>/elected Fern as Keeper of Rain/.test(m.text))))
  assert.deepEqual(w.agents[2].inventory,{water:1})
  assert.equal(well(w).amount,stock-1)
  assert.equal(p.deliveries,1)
  assert.equal(p.nextGrant,w.time+480)
  assert.equal(view(w,2).myTitle.id,p.id)
  assert.equal(view(w,1).titles[0].holder,2)
})

test('a later delivery changes only the active office and replays identically from a save',()=>{
  const w=village(1)
  w.agents[0].inventory={wood:6}
  assert.ok(decide(w,0,nomination))
  const saved=reload(w)
  const record=reload(w.constitution.history[0])
  for(const world of [w,saved]){
    const [seat]=world.constitution.titles
    assert.equal(seat.deliveries,0)
    step(world,3)
    assert.ok(decide(world,0,{action:'drop',item:'wood'}))
    step(world,.1)
    assert.equal(seat.deliveries,1)
    assert.deepEqual(world.constitution.history[0],record)
  }
  assert.deepEqual(w.constitution,saved.constitution)
})

test('a self-nomination needs a reason, an eligible benefit and an available title',()=>{
  assert.ok(ACTIONS.includes('nominate'))
  assert.ok(!TOOL_ACTIONS.includes('nominate'))
  for(const command of [
    {...nomination,text:undefined},{...nomination,text:'yes'},{...nomination,name:'   '},
    {...nomination,target:'987'},{...nomination,item:'bread'},{...nomination,want:'authority'},
    {...nomination,item:null,want:null},{action:'invent',name:'Run for office',steps:[nomination]},
  ]){
    const w=village(),before=reload(w.constitution)
    assert.equal(decide(w,0,command),false,JSON.stringify(command))
    assert.deepEqual(w.constitution,before)
  }
  const w=village()
  assert.ok(decide(w,0,nomination))
  assert.equal(w.constitution.pending[0].rule.holder,0)
  for(const active of [false,true]){
    if(active)assert.ok(vote(w,1,'p1'))
    step(w,3)
    assert.equal(decide(w,1,{...nomination,name:'keeper  of RAIN'}),false)
    assert.equal(decide(w,2,{...nomination,target:'0',name:'River Guide'}),false)
    step(w,2)
  }
  assert.equal(w.constitution.titles.length,1)
  assert.equal(w.constitution.pending.length,0)
})

test('a tied election or expired nomination awards nothing and releases the name and nominee',()=>{
  const w=village(4)
  assert.ok(decide(w,0,nomination))
  assert.ok(vote(w,1,'p1','no'))
  assert.ok(vote(w,2,'p1','no'))
  assert.equal(w.constitution.history[0].status,'rejected')
  step(w,3)
  assert.ok(decide(w,0,nomination))
  const copy=reload(w)
  step(copy,120)
  assert.equal(copy.constitution.history[0].status,'expired')
  assert.deepEqual(copy.constitution.titles,[])
  assert.ok(!copy.events.some(e=>e.type==='ration'))
  assert.ok(decide(copy,0,nomination))
  assert.equal(copy.constitution.pending[0].id,'p3')
})

test('a majority recall removes the benefit independently of laws and leaves both voting records intact',()=>{
  const w=village()
  assert.ok(decide(w,0,nomination))
  assert.ok(decide(w,2,{action:'propose',target:'steal',text:'I want my supplies protected.'}))
  assert.ok(vote(w,1,'p1'))
  step(w,3)
  assert.ok(vote(w,1,'p2'))
  assert.equal(decide(w,2,{...recall,text:''}),false)
  step(w,2)
  assert.ok(decide(w,2,recall))
  assert.equal(decide(w,1,recall),false)
  const copy=reload(w)
  assert.equal(view(copy,0).myTitle.id,'p1')
  assert.match(view(copy,0).pending[0].rule,/Recall p1.*Keeper of Rain/)
  assert.equal(view(copy,0).pending[0].reason,recall.text)
  assert.ok(vote(copy,0,'p3','no'))
  assert.equal(copy.constitution.titles.length,1)
  step(copy,2)
  assert.ok(vote(copy,1,'p3'))
  const {active,history,titles}=copy.constitution
  assert.deepEqual(titles,[])
  assert.equal(view(copy,0).myTitle,undefined)
  assert.deepEqual(active.map(p=>p.id),['p2'])
  assert.equal(history[0].repeal,'p1')
  assert.equal(history[0].reasons[2],recall.text)
  assert.equal(history[0].reasons[0],'I find the change too costly.')
  assert.equal(history[2].reason,nomination.text)
  assert.equal(copy.agents[0].inventory.water,1)
  step(copy,3)
  assert.ok(decide(copy,0,nomination))
  assert.ok(vote(copy,1,'p4'))
  assert.equal(copy.constitution.titles[0].deliveries,0)
  assert.equal(copy.agents[0].inventory.water,1)
})

test('office survives rebirth and a failed recall, with no second vote in the next life',()=>{
  const w=village(4)
  assert.ok(decide(w,0,{...nomination,item:null,want:'rest'}))
  assert.ok(vote(w,1,'p1'))
  assert.ok(vote(w,2,'p1'))
  assert.ok(decide(w,3,recall))
  step(w,3)
  assert.ok(vote(w,0,'p2','no'))
  Object.assign(w.agents[0],{energy:0,health:.1})
  step(w,11)
  assert.equal(w.agents[0].lives,2)
  assert.equal(vote(w,0,'p2','yes'),false)
  assert.ok(vote(w,2,'p2','no'))
  assert.equal(w.constitution.history[0].status,'rejected')
  assert.equal(view(w,0).myTitle.id,'p1')
  assert.equal(view(w,0).myTitle.want,'rest')
  assert.ok(!w.events.some(e=>e.type==='ration'))
})

test('trust in the nominee and in the sponsor have distinct effects on elections and recalls',()=>{
  const w=village()
  assert.ok(decide(w,0,{...nomination,target:'1',item:null}))
  function exercise(world,recalling){
    const [sponsor,candidate,voter]=world.agents
    const neutral=ballot(world,voter).support
    noteAffinity(world,candidate,'gift',voter)
    const friend=ballot(world,voter).support
    assert.ok(recalling?friend<neutral:friend>neutral)
    const [pending]=view(world,2).pending
    assert.ok(pending.opinionOfNominee.score>0)
    assert.equal(pending.opinionOfAuthor.score,0)
    assert.ok(!('support' in pending))
    delete voter.affinities
    noteAffinity(world,candidate,'theft',voter)
    const disliked=ballot(world,voter).support
    assert.ok(recalling?disliked>neutral:disliked<neutral)
    noteAffinity(world,sponsor,'gift',voter)
    assert.ok(ballot(world,voter).support>disliked)
    assert.ok(view(world,2).pending[0].opinionOfAuthor.score>0)
  }
  exercise(reload(w),false)
  assert.ok(vote(w,1,'p1'))
  step(w,3)
  assert.ok(decide(w,0,recall))
  exercise(reload(w),true)
})

test('voters weigh their own welfare, past experiences and the surplus available for a title',()=>{
  const w=village(),[,voter,candidate]=w.agents
  assert.ok(decide(w,0,{...nomination,target:'2',want:null}))
  const healthy=ballot(w,voter)
  voter.energy=30
  const hungry=ballot(w,voter)
  assert.ok(hungry.support<healthy.support)
  assert.match(hungry.no.text,/energy is low/)
  voter.lastDeath={life:1,cause:'exhaustion'}
  const worried=ballot(w,voter)
  assert.ok(worried.support<hungry.support)
  well(w).amount=1
  assert.ok(ballot(w,voter).support<worried.support)
  assert.match(ballot(w,voter).no.text,/surplus/)
  assert.equal(view(w,1).benefits.dailySurplus.water,0)
  assert.ok(view(w,1).pending[0].myExperience.some(text=>text.includes('30 energy')))
  const self=ballot(w,candidate).support
  candidate.energy=30
  assert.ok(ballot(w,candidate).support>self)
})

test('offline nominations and recalls are optional, justified, delayed and sensitive to personality',()=>{
  const w=village(),[a,b]=w.agents
  const nominate=()=>local(w,a).find(c=>c.action==='nominate')
  assert.equal(nominate(),undefined)
  step(w,31)
  assert.equal(nominate().target,'0')
  noteAffinity(w,b,'gift',a)
  a.traits.agreeableness=0
  assert.equal(nominate().target,'0')
  a.traits.agreeableness=100
  const candidate=nominate()
  assert.equal(candidate.target,'1')
  assert.ok(candidate.text.length>12 && candidate.weight>0)
  assert.ok(local(w,a).some(c=>c.action==='propose'))
  assert.ok(decide(w,0,candidate))
  assert.ok(vote(w,1,'p1'))
  step(w,3)
  const revoke=local(w,a).find(c=>c.action==='repeal')
  assert.equal(revoke.target,'p1')
  assert.ok(revoke.text.length>12 && revoke.weight>0)
  assert.ok(decide(w,0,revoke))
})
