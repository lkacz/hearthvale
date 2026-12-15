import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnBeast, wildlifeTick, wildlifeAction, wildlifeOptions, wildlifePrompt} from '../public/wildlife.js'
import {drawBeast,drawExtraIcon} from '../public/beasts.js'
import {setDecisionWait} from '../public/waiting.js'
import {createWorld,step} from '../public/sim.js'
import {perceive} from '../public/perception.js'

function field(type='wolf') {
  const b=spawnBeast('b-1,4:2',type,-30,0)
  const a={id:0,name:'Pip',x:0,y:0,alive:true,health:100,energy:40,inventory:{},
    traits:{agreeableness:75,neuroticism:35}}
  const peer={...a,id:1,name:'Gale',x:72,inventory:{}}
  const w={time:0,beasts:[b],agents:[a,peer],loot:[]}
  const api={
    walkable:()=>true,
    sheltered:(w,p)=>p.safe,
    other:(w,a,id)=>w.agents.find(p=>String(p.id)===id && p.alive && p!==a),
    execute:(w,p,c)=>{p.next=c;return true},
    leaveLoot:(w,x,y,item)=>w.loot.push({x,y,item}),
    event(){},observation(){},
    activity:()=>true,reject:()=>false
  }
  function tick(time){w.time=time;wildlifeTick(w,.1,api)}
  function act(action,target){return wildlifeAction(w,a,{action,target},api)}
  return {w,a,b,peer,api,act,tick}
}

test('a wolf switches focus by lowest health, then energy, then distance',()=>{
  const {a,b,peer,tick}=field()
  tick(0)
  assert.equal(b.targetId,a.id)
  peer.health=20
  tick(.1)
  assert.equal(b.targetId,peer.id)
  a.health=30
  a.energy=5
  tick(.2)
  assert.equal(b.targetId,peer.id)
  peer.health=a.health
  tick(.3)
  assert.equal(b.targetId,a.id)
  peer.energy=2
  tick(.4)
  assert.equal(b.targetId,peer.id)
  peer.energy=a.energy
  tick(.5)
  assert.equal(b.targetId,a.id)
})

test('a wolf ignores hidden, absent, sheltered and waiting targets, even when they are weaker',()=>{
  const {b,a,peer,tick,api}=field()
  peer.health=1
  peer.safe=true
  tick(0)
  assert.equal(b.targetId,a.id)
  peer.safe=false
  api.visible=(_,v)=>v!==peer
  tick(.1)
  assert.equal(b.targetId,a.id)
  api.visible=()=>true
  peer.alive=false
  tick(.2)
  assert.equal(b.targetId,a.id)
  Object.assign(peer,{alive:true,controlled:true,ready:true})
  setDecisionWait(peer,'queued')
  tick(.3)
  assert.equal(b.targetId,a.id)
  setDecisionWait(peer)
  tick(.4)
  assert.equal(b.targetId,peer.id)
})

for(const type of ['wolf','spider']){
  test(type+' breaks off an imminent encounter and flees three visible villagers, including a waiter',()=>{
    const {w,a,b,peer,tick,api}=field(type)
    const third={...peer,id:2,x:45,controlled:true,ready:true}
    w.agents.push(third)
    setDecisionWait(third,'thinking')
    api.visible=(_,p)=>p!==third
    tick(0)
    assert.equal(b.targetId,a.id)
    assert.equal(b.retreat,undefined)
    api.visible=()=>true
    const before=b.x
    tick(3)
    assert.equal(b.targetId,null)
    assert.equal(b.alert,false)
    assert.equal(b.moving,true)
    assert.ok(b.x<before)
    assert.match(wildlifePrompt(w,a),/Fleeing/)
    assert.equal(a.health,100)
    assert.equal(a.energy,40)
    assert.equal(a.webbedUntil,undefined)
    third.x=600
    const x=b.x
    tick(4)
    assert.ok(b.x<x)
    assert.equal(b.targetId,null)
    tick(6)
    assert.equal(b.retreat,undefined)
    assert.equal(b.targetId,a.id)
    assert.equal(a.health,100)
    assert.ok(b.nextHit>w.time)
  })
}

test('a cornered beast runs along the obstacle and cannot cross it',()=>{
  const {w,b,peer,tick,api}=field()
  w.agents.push({...peer,id:2,x:40})
  api.walkable=(_,x)=>x>=-30
  tick(0)
  assert.ok(b.x>=-30)
  assert.ok(Math.abs(b.y)>2)
  assert.equal(b.targetId,null)
})

test('a nearby observer sees a retreat without learning the group threshold or escape route',()=>{
  const w=createWorld({count:4,seed:71})
  for(const a of w.agents)Object.assign(a,{controlled:true,x:600+15*a.id,y:550})
  w.agents[3].x=1100
  const b=spawnBeast('pack','wolf',670,550)
  w.beasts=[b]
  step(w,.1)
  assert.ok(b.x>670)
  const near=perceive(w,w.agents[0])
  assert.deepEqual(near.threats,[{id:'pack',type:'wolf',x:Math.round(b.x),y:550,fleeing:true}])
  assert.deepEqual(perceive(w,w.agents[3]).threats,[])
  const saved=JSON.parse(JSON.stringify(w))
  for(const v of [w,saved]){
    v.agents[2].x=1100
    step(v,.5)
  }
  assert.deepEqual(saved.beasts,w.beasts)
  assert.ok(b.x>680)
})

test('spiders give warning, slow travel and drain energy only at the encounter interval',()=>{
  const {w,a,b,tick}=field('spider')
  tick(0)
  assert.equal(b.targetId,a.id)
  assert.equal(a.health,100)
  tick(2)
  assert.equal(a.energy,40)
  tick(3)
  assert.equal(a.health,92)
  assert.equal(a.energy,37)
  assert.equal(a.webbedUntil,8)
  assert.match(wildlifePrompt(w,a),/Webbed for 5s/)
  tick(6.9)
  assert.equal(a.health,92)
  tick(7)
  assert.equal(a.health,84)
})

test('a guard and shield can overlap, expire, and cannot protect through blocked terrain',()=>{
  const {a,b,peer,act,api,tick}=field()
  a.inventory.shield=1
  assert.ok(act('guard','self'))
  tick(0)
  tick(3)
  assert.equal(a.health,97)
  tick(12)
  assert.equal(a.health,91)
  peer.guardUntil=20
  peer.guardTarget=a.id
  api.walkable=(_,x)=>x<=10
  assert.equal(act('guard','1'),false)
  tick(16)
  assert.equal(a.health,85)
  peer.safe=a.safe=true
  tick(20)
  assert.equal(a.health,85)
  assert.equal(b.alert,false)
  assert.equal(b.targetId,null)
})

test('exhaustion, range and terrain prevent invalid actions without consuming energy',()=>{
  const {a,b,api,act}=field()
  assert.equal(act('move'),null)
  assert.equal(act('guard','999'),false)
  assert.equal(act('fight','imaginary'),false)
  a.energy=1
  assert.equal(act('guard'),false)
  assert.equal(act('fight'),false)
  assert.equal(a.energy,1)
  a.energy=30
  b.x=400
  assert.equal(act('flee'),false)
  assert.equal(act('fight'),false)
  b.x=40
  api.walkable=()=>false
  assert.equal(act('flee'),false)
  assert.equal(act('fight'),false)
  assert.equal(b.health,100)
  assert.equal(a.energy,30)
  api.walkable=()=>true
  assert.ok(act('flee'))
  assert.equal(a.next.action,'move')
  assert.ok(a.next.x<a.x)
})

test('encounter score varies with inventory, loot appears once, and lair state survives return',()=>{
  const {w,a,b,act,tick}=field('spider')
  b.zone='-1,4'
  assert.ok(act('fight',b.id))
  assert.equal(b.health,80)
  a.inventory.axe=1
  assert.ok(act('fight',b.id))
  assert.equal(b.health,44)
  a.inventory.sword=1
  assert.ok(act('fight',b.id))
  assert.equal(b.health,0)
  assert.equal(act('fight',b.id),false)
  assert.deepEqual(w.loot,[{x:-30,y:0,item:'fiber'}])
  assert.ok(!wildlifePrompt(w,a).includes(b.id))
  tick(b.returnAt-1)
  assert.equal(b.health,0)
  tick(b.returnAt)
  assert.equal(b.health,100)
  assert.equal(b.alert,false)
  assert.equal(b.zone,'-1,4')
  assert.ok(b.calmUntil>w.time)
})

test('offline options expose positive weights without choosing for the villager',()=>{
  const {w,a,peer,b,api,tick}=field()
  tick(0)
  peer.x=42
  const actions=[]
  const option=(weight,c)=>{
    assert.ok(Number.isFinite(weight) && weight>0)
    actions.push(c)
  }
  const before=structuredClone(w)
  wildlifeOptions(w,peer,option,api)
  assert.deepEqual(w,before)
  assert.ok(actions.some(c=>c.action==='fight' && c.target===b.id))
  assert.ok(actions.some(c=>c.action==='flee' && c.target===b.id))
  assert.ok(actions.some(c=>c.action==='guard' && c.target===String(a.id)))
  peer.safe=true
  wildlifeOptions(w,peer,()=>assert.fail('Sheltered observers are safe'),api)
})

test('pixel art uses defined colors, caches repeated frames and animates each creature',t=>{
  const original=globalThis.document
  t.after(()=>{
    if(original===undefined)delete globalThis.document
    else globalThis.document=original
  })
  globalThis.document={createElement(type){
    assert.equal(type,'canvas')
    return {pixels:[],getContext(){return this},fillRect(x,y){
      assert.match(this.fillStyle,/^#[a-f0-9]{6}$/i)
      assert.ok(x>=0 && y>=0 && x<this.width && y<this.height)
      this.pixels.push([x,y,this.fillStyle])
    }}
  }}
  const frames=[]
  const ctx={imageSmoothingEnabled:true,save(){},restore(){},ellipse(){},fill(){},beginPath(){},fillRect(){},
    drawImage(bitmap,...bounds){
      assert.equal(this.imageSmoothingEnabled,false)
      assert.ok(bounds.every(Number.isFinite))
      assert.ok(bitmap.pixels.length>40)
      frames.push(bitmap)
    }}
  for(const item of ['sword','axe','shield','crystal','fiber','porridge','chowder','cordial','tart','wolf','spider'])
    assert.ok(drawExtraIcon(ctx,item,2,4,36))
  assert.equal(drawExtraIcon(ctx,'unknown',0,0,20),false)
  for(const type of ['wolf','spider']){
    const b={...spawnBeast('frame',type,0,0),moving:true,phase:0}
    for(const time of [0,0,.13])drawBeast(ctx,b,64,80,2,time)
    assert.strictEqual(frames.at(-3),frames.at(-2))
    assert.notDeepEqual(frames.at(-1).pixels,frames.at(-2).pixels)
    const count=frames.length
    b.health=0
    drawBeast(ctx,b,64,80,2,.26)
    assert.equal(frames.length,count)
    assert.equal(ctx.imageSmoothingEnabled,true)
  }
})
