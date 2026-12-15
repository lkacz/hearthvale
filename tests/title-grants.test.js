import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,addAgent,step,decide,sanitize,promptFor} from '../public/sim.js'
import {titleOf,grantStatus,supply,travelFactor} from '../public/titles.js'
import {diaryPreview} from '../public/archive.js'
import {possessions} from '../public/experience.js'

const nomination={action:'nominate',name:'Mayor',item:'apple',want:'travel',text:'My journeys to the orchards are long.'}
const recall={action:'repeal',target:'p1',text:'We can no longer spare the apples.'}
function village(){
  const w=createWorld({discovery:false,count:3,seed:71})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:780+22*a.id,y:251,energy:100,inventory:{},belongings:[]})
  w.beasts=[]
  return w
}
function approve(w,command=nomination){
  assert.ok(decide(w,0,command))
  const p=w.constitution.pending[0]
  assert.ok(decide(w,1,{action:'vote',target:p.id,want:'yes',text:'My own pack is full and I can support this.'}))
  assert.equal(p.status,'passed')
  return p
}
const orchards=w=>w.nodes.filter(n=>!n.zone && !n.dropped && n.type==='apple')
const reload=w=>JSON.parse(JSON.stringify(w))
const snapshot=(w,id)=>JSON.parse(promptFor(w,id).split('\nWorld data\n')[1]).constitution

test('a bridge limited to propose can still open a justified title vote, without changing ordinary laws',()=>{
  const w=village()
  const legacy={...nomination,action:'propose',target:'2'}
  assert.deepEqual(sanitize(legacy),{...nomination,target:'2'})
  assert.equal(sanitize(legacy,true),null)
  assert.equal(sanitize({...legacy,target:'give'}).action,'propose')
  assert.equal(sanitize({...legacy,target:null}).action,'nominate')
  assert.ok(!decide(w,2,{...legacy,text:null}))
  const p=approve(w,legacy)
  assert.equal(p.rule.holder,2)
  assert.equal(p.rule.name,'Mayor')
  assert.equal(w.agents[2].inventory.apple,1)
  assert.equal(w.constitution.active.length,0)
})

test('the fullest village patch supplies one real possession and an audit trail, distinct from laws and gifts',()=>{
  const w=village(),a=w.agents[0]
  const [small,large]=orchards(w)
  small.amount=2
  const p=approve(w)
  assert.deepEqual(p.lastGrant,{time:0,source:large.id})
  assert.deepEqual([small.amount,large.amount],[2,4])
  assert.deepEqual(possessions(a),[{item:'apple',source:'ration',time:0}])
  assert.equal(a.stats.counts.ration,1)
  assert.equal(a.stats.counts.gift,undefined)
  const diary=diaryPreview(w)
  assert.equal(diary.counts.elected,1)
  assert.equal(diary.counts.ration,1)
  assert.equal(diary.counts.adopted,undefined)
  assert.match(diary.society,/Rowan was elected “Mayor” by 2 votes to 0.*1 title ration/)
  assert.ok(addAgent(w).memory.some(m=>m.text.includes('Rowan as Mayor')))
  const info=snapshot(w,0)
  assert.equal(info.myTitle.reason,nomination.text)
  assert.equal(info.benefits.dailySurplus.apple,4)
  assert.equal(info.myTitle.deliveries,1)
})

test('no rations come from private packs, drops, frontier patches or the last units',()=>{
  const w=village(),a=w.agents[0]
  for(const n of orchards(w))n.amount=1
  const remote=w.nodes.find(n=>n.zone && n.type==='apple'),amount=remote.amount
  const dropped={...orchards(w)[0],id:'drop',amount:3,dropped:true,until:300}
  w.nodes.push(dropped)
  w.agents[1].inventory={apple:4}
  const p=approve(w)
  step(w,.2)
  assert.equal(supply(w,'apple').available,0)
  assert.match(grantStatus(w,p),/Waiting for village surplus/)
  assert.equal(remote.amount,amount)
  assert.equal(dropped.amount,3)
  assert.equal(w.agents[1].inventory.apple,4)
  assert.deepEqual(a.inventory,{})
  orchards(w)[1].amount=2
  step(w,.1)
  assert.equal(a.inventory.apple,1)
  assert.equal(supply(w,'apple').available,0)
})

test('a full pack defers delivery without accruing a backlog and each subsequent ration needs a full day',()=>{
  const w=village(),a=w.agents[0]
  a.inventory={wood:6}
  const p=approve(w)
  assert.match(grantStatus(w,p),/Waiting for pack space/)
  w.time=1200
  a.inventory.wood=2
  step(w,.1)
  assert.equal(p.deliveries,1)
  assert.equal(a.inventory.apple,1)
  const saved=reload(w),seat=saved.constitution.titles[0]
  saved.time=seat.nextGrant-.1
  step(saved,.05)
  assert.equal(seat.deliveries,1)
  step(saved,.05)
  assert.equal(seat.deliveries,2)
  assert.equal(saved.agents[0].inventory.apple,2)
  assert.equal(seat.nextGrant,saved.time+480)
})

test('a nominated villager between lives receives a single ration on returning',()=>{
  const w=village(),a=w.agents[2]
  Object.assign(a,{alive:false,respawnAt:1,health:0,energy:0})
  const p=approve(w,{...nomination,target:2})
  assert.equal(titleOf(w,a),p)
  assert.match(grantStatus(w,p),/Waiting for rebirth/)
  assert.deepEqual(a.inventory,{})
  step(w,1.2)
  assert.ok(a.alive)
  assert.equal(a.inventory.apple,1)
  assert.equal(p.deliveries,1)
})

for(const [what,change] of [['identity',{name:'Steward'}],['title',{name:'ＭＡＹＯＲ',target:'2'}]]){
  test('recall ends benefits, but a new election for the same '+what+' cannot bypass the ration interval',()=>{
    const w=village()
    approve(w)
    step(w,3)
    approve(w,recall)
    assert.equal(travelFactor(w,w.agents[0]),1)
    const diary=diaryPreview(w)
    assert.equal(diary.counts.recalled,1)
    assert.equal(diary.counts.repealed,undefined)
    assert.match(diary.society,/Rowan lost the title/)
    const saved=reload(w)
    step(saved,3)
    const p=approve(saved,{...nomination,...change})
    assert.equal(p.nextGrant,480)
    assert.equal(p.deliveries,0)
    assert.equal(travelFactor(saved,saved.agents[p.rule.holder]),.8)
    saved.time=479.95
    step(saved,.1)
    assert.equal(p.deliveries,1)
    assert.equal(saved.agents.reduce((n,a)=>n+(a.inventory.apple||0),0),2)
  })
}

test('recall cancels even a deferred ration and a services-only ballot consumes no stock',()=>{
  const w=village(),a=w.agents[0]
  a.inventory={wood:6}
  approve(w)
  step(w,3)
  approve(w,recall)
  a.inventory={}
  step(w,3)
  const p=approve(w,{...nomination,want:'rest',item:null})
  assert.equal(grantStatus(w,p),'')
  assert.equal(supply(w,'apple').available,8)
  assert.deepEqual(a.inventory,{})
  assert.equal(w.constitution.recentGrants,undefined)
})

test('zero is a valid nominee, Unicode names are intact, invalid targets never become self-nominations',()=>{
  const w=village()
  assert.ok(decide(w,1,{...nomination,target:0,name:'Strażnik źródła'}))
  assert.equal(w.constitution.pending[0].rule.holder,0)
  for(const target of [-.5,{},false,'  ','1'.repeat(33)])assert.equal(sanitize({...nomination,target}),null)
  assert.equal(sanitize({...nomination,name:'A'.repeat(33)}),null)
  assert.equal(sanitize({...nomination,item:3}),null)
  assert.equal(sanitize({...nomination,name:'𐐀'.repeat(32)}).name,'𐐀'.repeat(32))
  assert.equal(sanitize(nomination,true),null)
})
