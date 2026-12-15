import test from 'node:test'
import assert from 'node:assert/strict'
import {measure,beginRun,endRun,restoreUsage,sent,received,applied,rateFor} from '../public/usage.js'
import {fastRates} from '../public/speed.js'
import {ratePreview,usageView} from '../public/usage-view.js'

const settings={model:'gpt-6-luna',limit:10,tokenTarget:Infinity}
const usage={inputTokens:1000,cachedInputTokens:500,outputTokens:100,reasoningOutputTokens:50,totalTokens:1100}
test('Standard credits exclude cached input from full-price input and count reasoning once',()=>{
  const cost=measure(settings.model,usage)
  assert.equal(cost.input,500)
  assert.equal(cost.cached,500)
  assert.equal(cost.output,100)
  assert.equal(cost.reasoning,50)
  assert.equal(cost.tokens,1100)
  assert.equal(cost.units/1e8,.002625)
  assert.equal(measure('gpt-6.3-astra',usage).units/1e8,.205)
})
test('unreported, inconsistent and unpriced responses never earn an invented price',()=>{
  assert.equal(measure(settings.model,null).reported,0)
  assert.equal(measure('other-model',usage).priced,0)
  assert.equal(measure(settings.model,{totalTokens:12}).unclassified,12)
  assert.equal(measure(settings.model,{...usage,cachedInputTokens:1001}).priced,0)
  assert.equal(measure(settings.model,{...usage,totalTokens:1200}).priced,0)
  assert.equal(measure(settings.model,{...usage,totalTokens:undefined}).tokens,1100)
})
test('run, model and villager totals survive reroutes, failures, interruption and old saves',()=>{
  const w={time:1,tokens:70,turns:1,agents:[{},{}]}
  const r=beginRun(w,settings)
  sent(w,r,0)
  sent(w,r,1)
  received(w,r,0,{usage})
  applied(w,r,0)
  received(w,r,1,{model:'gpt-6.3-astra',usage},true)
  assert.equal(r.total.failed,1)
  assert.equal(r.total.tokens,2200)
  assert.equal(w.usage.total.tokens,2270)
  assert.equal(w.tokens,2270)
  assert.equal(w.turns,2)
  assert.equal(w.usage.total.unclassified,70)
  assert.equal(w.usage.models.length,2)
  assert.equal(r.total.units/1e8,.207625)
  assert.equal(w.agents[1].usage.units/1e8,.205)
  assert.equal(w.agents[1].usage.applied,0)
  const restored=restoreUsage(JSON.parse(JSON.stringify(w)))
  assert.equal(restored.runs[0].state,'Interrupted')
  assert.deepEqual(restored.total,w.usage.total)
})
test('expired run summaries leave lifetime totals intact',()=>{
  const w={time:1,agents:[{}]}
  for(let i=0;i<24;i++){
    const run=beginRun(w,settings)
    sent(w,run,0)
    received(w,run,0,{usage})
    endRun(w,run,'Completed')
  }
  assert.equal(w.usage.runs.length,20)
  assert.equal(w.usage.total.tokens,24*1100)
  assert.equal(w.usage.runs[0].number,24)
  assert.equal(w.usage.models[0].units,24*262500)
})

test('Fast pricing distinguishes included usage from credits and leaves Standard as the default',()=>{
  for(const name of ['gpt-6.3-astra','gpt-6.2-astra','gpt-6.2-sol']){
    assert.deepEqual(fastRates(name,'plus'),{included:2,credits:2})
  }
  for(const name of ['gpt-6.1-sol','gpt-6.1-terra','gpt-6-astra','gpt-6-sol','gpt-6-luna']){
    assert.deepEqual(fastRates(name,'pro'),{included:2.5,credits:2})
  }
  assert.deepEqual(rateFor(settings.model,true,'plus'),[5,.5,25])
  assert.deepEqual(rateFor(settings.model),[2.5,.25,12.5])
  assert.match(ratePreview(settings.model),/Standard rates.*12\.5/)
  assert.match(ratePreview(settings.model,true,'plus'),/Fast rates.*Input <b>5.*Cached <b>0\.5.*Output <b>25.*2\.5×.*2×/)
  for(const name of ['gpt-6.2-sol-work','gpt-5.6-luna','unknown','constructor']){
    assert.equal(fastRates(name,'plus'),undefined)
    assert.equal(rateFor(name,true,'plus'),null)
    assert.match(ratePreview(name,true,'plus'),/No published Fast rate/)
  }
})

test('a Fast reroute is priced by actual model, preserving unknown-rate tokens and standard totals',()=>{
  const w={time:1,agents:[{},{}]}
  const r=beginRun(w,{...settings,fast:true,plan:'plus',parallel:5})
  for(const id of [0,1,1])sent(w,r,id)
  received(w,r,0,{usage})
  received(w,r,1,{model:'gpt-6.3-astra',usage},true)
  received(w,r,1,{model:'gpt-5.6-luna',usage})
  assert.equal(w.agents[0].usage.units,525000)
  assert.equal(w.agents[1].usage.units,41000000)
  assert.equal(r.total.priced,2200)
  assert.equal(r.total.tokens,3300)
  assert.equal(r.total.failed,1)
  assert.equal(r.total.units,41525000)
  assert.equal(r.models[2].priced,0)
  assert.equal(r.models[2].unclassified,0)
  endRun(w,r,'Completed')
  const standard=beginRun(w,settings)
  sent(w,standard,0)
  received(w,standard,0,{usage})
  assert.equal(standard.total.units,262500)
  assert.equal(w.usage.models[0].units,787500)
  assert.equal(w.usage.total.units,41787500)
  assert.equal(w.usage.total.tokens,4400)
})

test('the Business Fast promotion expires without changing saved estimates',t=>{
  let date=Date.UTC(2026,11,31,23,59,59)
  t.mock.method(Date,'now',()=>date)
  for(const plan of ['business','Business','team']){
    assert.deepEqual(fastRates(settings.model,plan),{included:1,credits:1})
    assert.deepEqual(rateFor(settings.model,true,plan),rateFor(settings.model))
    assert.match(ratePreview(settings.model,true,plan),/31 Dec 2026/)
  }
  assert.equal(fastRates('unknown','business'),undefined)
  assert.equal(fastRates(settings.model,'enterprise').credits,2)
  const w={time:10,agents:[{}]}
  const run=beginRun(w,{...settings,fast:true,plan:'business'})
  sent(w,run,0)
  received(w,run,0,{usage})
  date=Date.UTC(2027,0,1)
  assert.deepEqual(fastRates(settings.model,'business'),{included:2.5,credits:2})
  assert.equal(restoreUsage(JSON.parse(JSON.stringify(w))).total.units,262500)
  assert.equal(measure(settings.model,usage,true,'business').units,525000)
})

test('run report displays tier, batch counts, slots and real elapsed time per response, including rejected actions',t=>{
  const w={time:1,agents:[]}
  const run=beginRun(w,{...settings,fast:true,plan:'plus',parallel:5})
  Object.assign(run,{rejected:1,latencyMs:4500,batches:1})
  Object.assign(run.total,{sent:5,received:2,applied:1})
  const elements={usage:{dataset:{},innerText:'',classList:{toggle(){}}},modal:{open:true},
    costScope:{value:'1'},costReport:{},money:{}}
  const old=globalThis.document
  t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old})
  globalThis.document={getElementById:id=>elements[id]}
  const ui=usageView({getWorld:()=>w})
  const rows=()=>elements.costReport.innerHTML.replace(/<[^>]*>/g,'')
  assert.match(rows(),/SpeedFast/)
  assert.match(rows(),/Parallel slots5/)
  assert.match(rows(),/Batches sent1/)
  assert.match(rows(),/Average response time2[.,]25 s/)
  assert.match(rows(),/Rejected actions1/)
  assert.match(elements.usage.innerHTML,/gpt-6-luna · Fast/)
  for(const key of ['fast','parallel','rejected','latencyMs','batches'])delete run[key]
  ui.paint()
  assert.match(rows(),/SpeedStandard/)
  assert.doesNotMatch(rows(),/Parallel slots|Batches sent|Average response time|Rejected actions|undefined|NaN/)
})
