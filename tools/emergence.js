// Observe public outcomes and private choices offline. Never feed an
// observer statistic back to an agent, issue a model call or open a save.
import assert from 'node:assert/strict'
import {createWorld,step} from '../public/sim.js'
import {startDemo} from '../public/control.js'

const args=process.argv.slice(2).map(Number)
const days=Number(process.env.DAYS||5)
assert.ok(Number.isInteger(days)&&days>0)
const increment=(entries,k)=>entries[k]=(entries[k]||0)+1
for(const seed of args.length?args:[11,71,216]){
  assert.ok(Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff)
  const w=createWorld({count:10,seed,discovery:true})
  startDemo(w)
  const decisions={},errors={},laws={},history=new Map(),reports=new Map(),patterns=new Set()
  const prior=w.agents.map(()=>({trials:0,decisions:0}))
  let draws=0,experience=0,testimony=0,publicDeposits=0,trials=0
  for(let n=0;n<days*9600;n++){
    step(w,.05)
    for(const a of w.agents){
      const m=a.learning,p=prior[a.id]
      if(m.decisions!==p.decisions){
        p.decisions=m.decisions
        const action=m.calls[0].action
        increment(decisions,action)
        const ranked=m.localChoice?.ranked||[]
        if(m.localChoice?.without?.social)testimony++
        if(m.localChoice?.without?.experience)experience++
        if(ranked.some(c=>c.score-c.draw>ranked[0].score-ranked[0].draw+.02))draws++
      }
      if(m.trials!==p.trials){
        trials+=m.trials-p.trials
        for(const row of m.recent.slice(0,m.trials-p.trials)){
          if(!row.ok)increment(errors,row.action)
          if(row.ok && row.action==='store' && row.want==='public')publicDeposits++
        }
        p.trials=m.trials
      }
    }
    if(n%20!==19)continue
    for(const a of w.agents)for(const tool of a.tools)patterns.add(tool.steps.map(s=>s.action).join(' → '))
    for(const p of w.library.posts)if(p.sample)reports.set(p.id,p)
    for(const p of w.constitution.history)history.set(p.id,p)
  }
  for(const p of history.values()){
    const k=p.repeal?'repeal':p.rule.holder!=null?'title':p.rule.required?'duty':p.rule.action==='charter'?'principle':'limit'
    increment(laws,k+' '+p.status)
    assert.ok(p.reason && Object.keys(p.votes).every(id=>p.reasons[id]))
  }
  const count=type=>w.agents.reduce((s,a)=>s+(a.stats.counts[type]||0),0)
  assert.ok(w.agents.every(a=>a.learning.calls.every(c=>c.source==='Local trial')))
  assert.equal(w.houses.filter(h=>h.complete).length,count('house'))
  console.log(JSON.stringify({seed,days,trials,decisions,errors,draws,experience,testimony,publicDeposits,
    measures:reports.size,readers:[...reports.values()].reduce((s,p)=>s+p.readers.length,0),
    comparisons:[...reports.values()].filter(p=>p.replyTo).length,
    laws,patterns:[...patterns].sort(),outcomes:Object.fromEntries(
      ['trade','gift','theft','read','publish','vote','teach','death','violation','house'].map(k=>[k,count(k)])),
    recipes:w.agents.reduce((s,a)=>s+a.recipes.length,0),saveBytes:Buffer.byteLength(JSON.stringify(w))}))
}
