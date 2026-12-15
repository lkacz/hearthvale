// Compare counterfactual choices at frozen states without letting a probe act.
// This measures dependence on evidence, not the value of the decisions.
import assert from 'node:assert/strict'
import {createWorld,step,sanitize,ACTIONS,promptFor} from '../public/sim.js'
import {startDemo} from '../public/control.js'
import {discoveryView} from '../public/discovery.js'
import {learnChoice} from '../public/learner.js'

const seeds=process.argv.length>2?process.argv.slice(2).map(Number):[11,71,216]
const choice=v=>sanitize(learnChoice(v))
const meter=()=>({pairs:0,changed:0,verbChanged:0})
function check(metric,base,alternative){
  const next=choice(alternative)
  metric.pairs++
  if(JSON.stringify(next)!==JSON.stringify(base))metric.changed++
  if(next.action!==base.action)metric.verbChanged++
}
for(const seed of seeds){
  assert.ok(Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff)
  const w=createWorld({count:10,seed})
  for(const a of w.agents){
    const [instructions,body]=promptFor(w,a.id).split('\nWorld data\n')
    for(const action of ACTIONS)assert.match(instructions,new RegExp('\\b'+action+'\\b'))
    const v=JSON.parse(body)
    assert.deepEqual(v.knownRecipes,[])
    assert.equal(v.learning.trials,0)
    assert.ok(!('seed' in v) && !('diary' in v) && !('events' in v))
    assert.ok(v.peers.every(p=>!('inventory' in p)))
  }
  startDemo(w)
  const trials=meter(),opinions=meter(),recipes=meter(),verbs=new Set()
  const sum=type=>w.agents.reduce((n,a)=>n+(a.stats.counts[type]||0),0)
  const offers=new Set(),rulings=new Set(),posts=new Set()
  const exchange={visibleAfterTick:0,recipientHadPayment:0,declined:0}
  const society={replies:0,bans:0,duties:0,elections:0,repeals:0,recalls:0,rejected:0,expired:0}
  for(let i=1;i<=48000;i++){
    const last=w.events[0]
    step(w,.05)
    if(last!==w.events[0]){
      for(const event of w.events){
        if(event===last)break
        if(event.type==='offer' && event.text.includes(' declined '))exchange.declined++
      }
      // Only count deals still open after the tick, when a payment
      // check is possible. Never relay this information to a villager.
      for(const o of w.offers){
        if(offers.has(o))continue
        offers.add(o)
        const recipient=w.agents[o.to]
        exchange.visibleAfterTick++
        if(o.want.startsWith('recipe:')?recipient.recipes.includes(o.want.slice(7)):recipient.inventory[o.want]>0)
          exchange.recipientHadPayment++
      }
      for(const p of w.library.posts){
        if(posts.has(p.id))break
        posts.add(p.id)
        if(p.replyTo)society.replies++
      }
      for(const p of w.constitution.history){
        if(rulings.has(p.id))break
        rulings.add(p.id)
        if(p.status!=='passed')society[p.status]++
        else if(p.rule.action==='title')society[p.repeal?'recalls':'elections']++
        else if(p.repeal)society.repeals++
        else society[p.rule.required?'duties':'bans']++
      }
    }
    if(i%400)continue
    for(const a of w.agents){
      if(!a.alive || !a.learning.trials)continue
      const v=discoveryView(w,a,false),baseline=choice(v)
      assert.ok(baseline)
      verbs.add(baseline.action)
      assert.deepEqual(choice(v),baseline)
      // The sampler uses id, life, seconds, trial COUNT and personality.
      // All of those stay fixed, including in the no-outcomes condition.
      check(trials,baseline,{...v,learning:{...v.learning,results:[],recent:[]}})
      if(v.opinions.some(o=>o.score))check(opinions,baseline,{...v,opinions:[]})
      if(v.knownRecipes.length)check(recipes,baseline,{...v,knownRecipes:[]})
    }
  }
  assert.ok(trials.verbChanged>0)
  const counts=Object.fromEntries(['offer','trade','publish','read','share','teach','build','work','store','withdraw',
    'proposal','vote','ruling','violation','death'].map(type=>[type,sum(type)]))
  assert.equal(posts.size,counts.publish)
  assert.equal(rulings.size,counts.ruling)
  assert.equal(Object.entries(society).reduce((n,[k,v])=>k==='replies'?n:n+v,0),counts.ruling)
  console.log(JSON.stringify({seed,actions:ACTIONS.length,trials,opinions,recipes,probeVerbs:[...verbs].sort(),counts,exchange,society}))
}
