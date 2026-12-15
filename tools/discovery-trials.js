// Replays a browser-paced offline village. No transport, login or model use.
import {createWorld,step,promptFor} from '../public/sim.js'
import {startDemo} from '../public/control.js'
import {COTTAGE_CAPACITY,atDoor,cottages} from '../public/map.js'
import assert from 'node:assert/strict'

const supplied=process.argv.slice(2).map(Number)
const seeds=supplied.length?supplied:[11,71,216]
const count=10
const meanSize=w=>Math.round(w.agents.reduce((n,a)=>n+promptFor(w,a.id).length,0)/count)
for(const seed of seeds){
  assert.ok(Number.isInteger(seed) && seed>=0 && seed<=0xffffffff,'Expected unsigned 32-bit seeds')
  const w=createWorld({count,seed})
  const reference=createWorld({count,seed,discovery:false})
  const openingChars={discovery:meanSize(w),reference:meanSize(reference)}
  for(const a of w.agents){
    assert.equal(a.recipes.length,0)
    assert.deepEqual(a.inventory,reference.agents[a.id].inventory)
    assert.deepEqual(a.traits,reference.agents[a.id].traits)
  }
  startDemo(w)
  const sum=f=>w.agents.reduce((s,a)=>s+(f(a)||0),0)
  const events=k=>sum(a=>a.stats.counts[k])
  const progress=[]
  let lastDay=0
  for(let i=0;i<48000;i++){
    step(w,.05)
    if(i%20===0){
      assert.ok(w.stores.every(s=>s.slots.length<=s.capacity))
      for(const h of cottages(w))assert.ok(w.agents.filter(a=>a.alive && atDoor(h,a)).length<=COTTAGE_CAPACITY)
    }
    if(lastDay===w.diary.entries.length)continue
    lastDay=w.diary.entries.length
    const sources=w.agents.flatMap(a=>Object.values(a.recipeSources))
    progress.push({day:lastDay,trials:sum(a=>a.learning.trials),decisions:sum(a=>a.learning.decisions),
      recipes:sources.length,ownDiscoveries:sources.filter(r=>r.source==='discovered').length,
      completedHouses:w.houses.filter(h=>h.complete).length,deaths:events('death'),penalties:events('violation')})
  }
  assert.equal(lastDay,5)
  for(const a of w.agents){
    assert.deepEqual(a.nights.pending,[])
    assert.deepEqual(a.nights.entries.map(e=>e.night),[5,4,3,2,1])
    for(const entry of a.nights.entries){
      const dusk=220+(entry.night-1)*480
      assert.ok(entry.at>=dusk && entry.at<dusk+200 && entry.constitution && entry.library)
    }
  }
  for(const p of [...w.constitution.pending,...w.constitution.history]){
    assert.ok(p.reason)
    for(const id of Object.keys(p.votes))assert.ok(p.reasons[id])
  }
  console.log(JSON.stringify({seed,openingChars,progress,at2400s:{
    meanPromptChars:meanSize(w),observations:events('observe'),trades:events('trade'),read:events('read'),
    published:events('publish'),votes:events('vote'),
    repeals:[...w.diary.entries,w.diary.current].reduce((n,d)=>n+(d.counts.repealed||0),0),
    nightReviews:sum(a=>a.nights.entries.length),bytes:Buffer.byteLength(JSON.stringify(w))
  }}))
}
