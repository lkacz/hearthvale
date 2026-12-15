import {fastRates} from './speed.js'

// Codex Standard credit rates, checked 2026-12-15.
// https://learn.chatgpt.com/docs/pricing#token-rates
// Credits per million [uncached input, cached input, output].
export const rates = {
  'gpt-6.3-astra':[200,10,1000],
  'gpt-6.2-astra':[200,10,1000],
  'gpt-6-astra':[250,25,1250],
  'gpt-6.2-sol':[50,2.5,250],
  'gpt-6.2-sol-work':[50,2.5,250],
  'gpt-6.1-sol':[50,2.5,250],
  'gpt-6.1-terra':[25,1.25,125],
  'gpt-6-sol':[50,5,250],
  'gpt-6-luna':[2.5,.25,12.5],
  'gpt-5.6-sol':[125,12.5,750],
  'gpt-5.6-terra':[50,5,300],
  'gpt-5.6-luna':[5,.5,30],
  'daybreak-blue':[125,12.5,750],
  'daybreak-red':[312.5,31.25,1875],
  'gpt-6-rosalind-research':[250,25,1250],
  'gpt-5.5-rosalind-research':[125,12.5,625],
  'gpt-5.5-rosalind-discovery':[125,12.5,625],
}

export function rateFor(model,fast=false,plan) {
  if(!Object.hasOwn(rates,model))return null
  if(!fast)return rates[model]
  const multiplier=fastRates(model,plan)
  return multiplier?rates[model].map(rate=>rate*multiplier.credits):null
}

const valid = n=>Number.isSafeInteger(n) && n>=0
export function measure(model,usage,fast=false,plan) {
  const {inputTokens:input,cachedInputTokens:cache,outputTokens:output,
    reasoningOutputTokens:reason,totalTokens}=usage || {}
  const counts=valid(input) && valid(output)
  const total=valid(totalTokens)?totalTokens:counts?input+output:0
  const result={tokens:total,reported:total>0?1:0,priced:0,units:0,
    input:0,cached:0,output:0,reasoning:0,unclassified:total}
  // Older saves and some clients have only a total. Preserve the count but
  // never infer the input/output split or pretend we know the price.
  if(!counts || !valid(cache) || cache>input || input+output!==total) return result
  result.input=input-cache
  result.cached=cache
  result.output=output
  result.reasoning=valid(reason)&&reason<=output?reason:0
  result.unclassified=0
  const rate=rateFor(model,fast,plan)
  if(rate){
    // Store hundred-millionths of a credit, deferring rounding to display.
    result.units=Math.round((result.input*rate[0]+cache*rate[1]+output*rate[2])*100)
    result.priced=total
  }
  return result
}
function blank(){return {...measure(null,null),sent:0,received:0,failed:0,applied:0}}
function add(dest,values) {
  for(const key of Object.keys(values)) dest[key]+=values[key]
}
function bookFor(w) {
  if(!w.usage){
    const total=blank()
    total.tokens=total.unclassified=w.tokens||0
    total.applied=w.turns||0
    w.usage={total,models:[],runs:[],serial:0,legacyTokens:total.tokens}
  }
  return w.usage
}
export function restoreUsage(w) {
  const book=bookFor(w)
  const last=book.runs[0]
  if(last?.state==='Running') endRun(w,last,'Interrupted')
  return book
}
export function beginRun(w,{model,limit,tokenTarget,fast=false,plan,parallel}) {
  const book=bookFor(w)
  const record={number:++book.serial,model,limit,fast,...(plan?{plan}:{}),...(parallel?{parallel}:{}),
    tokenTarget:Number.isFinite(tokenTarget)?tokenTarget:null,
    started:w.time,state:'Running',total:blank(),models:[],villagers:{}}
  book.runs.unshift(record)
  if(book.runs.length>20) book.runs.pop()
  return record
}
export function endRun(w,record,state) {
  delete record.waiting
  record.state=state
  record.ended=w.time
}
function targets(w,record,id) {
  return [bookFor(w).total,record.total,record.villagers[id]??=blank(),w.agents[id].usage??=blank()]
}
export function sent(w,record,id) {
  for(const dest of targets(w,record,id)) dest.sent++
}
export function received(w,record,id,result,failed=false) {
  const model=result.model??record.model
  // A reroute may use a model with a different price or no published Fast
  // rate. Save the credit amount now so promotions never reprice old runs.
  const measured=measure(model,result.usage,record.fast,record.plan)
  const values={...measured,received:1,failed:Number(failed)}
  for(const dest of targets(w,record,id)) add(dest,values)
  for(const entry of [w.usage,record]){
    let row=entry.models.find(m=>m.model===model)
    if(!row){
      row={model,...measure(null,null),received:0,failed:0}
      entry.models.push(row)
    }
    add(row,values)
  }
  w.tokens=w.usage.total.tokens
  return {model,amount:measured.tokens}
}
export function applied(w,record,id) {
  for(const dest of targets(w,record,id)) dest.applied++
  w.turns=w.usage.total.applied
}
