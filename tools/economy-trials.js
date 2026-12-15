// Reproduce a local village at the browser's 50 ms step, without model
// requests, changing anyone's choices or reading the observer's save.
import assert from 'node:assert/strict'
import {createWorld,step} from '../public/sim.js'
import {startDemo} from '../public/control.js'
import {home} from '../public/land.js'
import {CAPACITY,packSize} from '../public/experience.js'

const runs=Number(process.argv[2]??10),seconds=Number(process.argv[3]??1650)
assert.ok(Number.isSafeInteger(runs) && runs>0 && Number.isSafeInteger(seconds) && seconds>0)
const totals={villagers:0,explorers:0,localHarvests:0,remoteHarvests:0,houses:0,
  mills:0,pumps:0,extraBread:0,irrigatedGrowth:0,cartMakers:0,offerings:0,deaths:0}
for(let seed=1;seed<=runs;seed++){
  const w=createWorld({count:10,seed,discovery:true})
  startDemo(w)
  let last
  const explorers=new Set()
  for(let second=0;second<seconds;second++){
    for(let i=0;i<20;i++)step(w,.05)
    for(const a of w.agents){
      assert.ok(packSize(a)<=CAPACITY)
      if(a.alive && !home(a.x,a.y))explorers.add(a.id)
    }
    for(const e of w.events){
      if(e===last)break
      // Loose items can be picked up repeatedly. Count natural harvest
      // actions once, even if they yield two units.
      if(e.type==='gather' && e.text.includes(' gathered '))
        totals[home(e.x,e.y)?'localHarvests':'remoteHarvests']++
    }
    last=w.events[0]
  }
  totals.villagers+=w.agents.length
  totals.explorers+=explorers.size
  totals.houses+=w.houses.filter(h=>h.complete).length
  totals.offerings+=w.altar?.count||0
  for(const a of w.agents){
    totals.deaths+=a.stats.counts.death||0
    if(a.recipeSources?.cart?.source==='discovered')totals.cartMakers++
  }
  for(const slot of Object.values(w.workshops||{})){
    assert.equal(Object.keys(slot).length,1)
    if(slot.mill){totals.mills++;totals.extraBread+=slot.mill.uses}
    if(slot.pump){totals.pumps++;totals.irrigatedGrowth+=slot.pump.uses}
  }
}
const harvests=totals.localHarvests+totals.remoteHarvests
console.log(JSON.stringify({runs,seconds,...totals,
  remotePercent:harvests?+(100*totals.remoteHarvests/harvests).toFixed(2):null},null,2))
