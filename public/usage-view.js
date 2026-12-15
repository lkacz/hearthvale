import {$,esc,icon,face,stamp} from './ui.js'
import {rateFor} from './usage.js'
import {fastRates} from './speed.js'
import {clock} from './sim.js'
import {language} from './language.js'

// Only format the display. Prices, thresholds and API accounting remain numeric.
const fmt=(n,options)=>n.toLocaleString(language()==='pl'?'pl-PL':'en-US',options)
export const tokenCount=n=>fmt(n)+(n===1?' token':' tokens')
const priceKey='hearthvale.creditPrice'
const currencies=['USD','EUR','PLN','GBP','CAD','AUD','JPY','INR','CHF']
let price=0,currency='USD'
try {
  const saved=JSON.parse(localStorage.getItem(priceKey))
  if(saved?.price>0 && currencies.includes(saved.currency)){
    price=saved.price
    currency=saved.currency
  }
} catch {}
const units=n=>fmt(n,{maximumSignificantDigits:5,maximumFractionDigits:8})
const creditsFor=n=>units(n)+(n===1?' credit':' credits')
const partial=s=>s.tokens>s.priced || s.reported<s.received
function creditText(s,active=false) {
  if(!s.priced && (s.tokens || s.sent)) return active && s.received===0?'Pending':'Unavailable'
  const value=creditsFor(s.units/1e8)
  const incomplete=partial(s) || (!active && s.sent>s.received)
  return (s.units?'≈ ':'')+value+(incomplete?'*':'')
}
function money(s) {
  if(!price || (!s.priced && (s.sent || s.tokens)))return ''
  const value=s.units*price/1e8
  const digits=value>=1?2:6
  const formatted=value>0 && value<.000001?'&lt;'+fmt(.000001,{maximumFractionDigits:6}):fmt(value,{minimumFractionDigits:2,maximumFractionDigits:digits})
  return formatted+' '+currency
}
const row=(label,value)=>`<div class="cost-row"><span>${label}</span><b>${value}</b></div>`
const source='<a href="https://learn.chatgpt.com/docs/pricing#token-rates" target="_blank" rel="noopener noreferrer">Standard rates</a>'
const fastSource='<a href="https://learn.chatgpt.com/docs/pricing?codex-pricing-speed=fast#speed-multipliers" target="_blank" rel="noopener noreferrer">Fast rates</a>'
const account='<a href="https://chatgpt.com/codex/settings/usage" target="_blank" rel="noopener noreferrer">Account usage ↗</a>'
export function ratePreview(model,fast=false,plan) {
  const rate=rateFor(model,fast,plan)
  if(!rate)return 'No published '+(fast?'Fast ':'')+'rate saved for this model. Reported tokens will still be tracked.'
  const multiplier=fast && fastRates(model,plan)
  const detail=!multiplier?'':multiplier.credits===1?'Business uses Standard rates through 31 Dec 2026.':
    `Fast uses ${multiplier.included}× the included allowance or ${multiplier.credits}× the credits.`
  return `<span>${fast?fastSource:source} per 1M tokens in credits</span><div class="rate-list"><span>Input <b>${fmt(rate[0])}</b></span><span>Cached <b>${fmt(rate[1])}</b></span><span>Output <b>${fmt(rate[2])}</b></span></div>`+
    (detail?`<div>${detail}</div>`:'')
}
export function villagerCost(a) {
  if(!a.usage?.sent) return ''
  return row('Codex tokens',fmt(a.usage.tokens))+row('Estimated cost',creditText(a.usage,a.controlled))
}
function modelLabel(entry){
  if(!entry.models.length) return entry.model || (entry.legacyTokens?'Earlier usage':'Local')
  if(entry.models.length>1) return entry.models.length+' models'
  return entry.models[0].model
}
function report(w,entry) {
  const s=entry.total,run=!!entry.number,active=entry.state==='Running'||(!run&&w.usage.runs[0]?.state==='Running')
  const unreturned=s.sent-s.received
  const live=w.usage.runs[0]?.total
  const waiting=active?live.sent-live.received:0
  const unreported=s.sent-s.reported-waiting
  const unpriced=s.tokens-s.priced
  const summary=run?`<span>${entry.state} · Day ${clock({time:entry.started}).day} · ${stamp(entry.started)}</span>`:
    `<span>${w.usage.serial} Codex run${w.usage.serial===1?'':'s'} · this village</span>`
  const notices=[
    waiting?`${waiting} request${waiting===1?'':'s'} in progress.`:'',
    unreported?`Usage missing for ${fmt(unreported)} request${unreported===1?'':'s'}. Interrupted turns may still consume allowance.`:'',
    unpriced?`${tokenCount(unpriced)} excluded from cost because rates or the token breakdown are unavailable.`:'',
  ].filter(Boolean)
  const breakdown=entry.models.map(m=>
    `<div class="cost-row"><span><span translate="no">${esc(m.model)}</span><small>${tokenCount(m.tokens)}</small></span><b>${creditText(m)}</b></div>`).join('')
  const people=run?Object.entries(entry.villagers).map(([id,total])=>[w.agents[id],total]):
    w.agents.filter(a=>a.usage).map(a=>[a,a.usage])
  const peopleList=people.sort((a,b)=>b[1].tokens-a[1].tokens).map(([a,total])=>
    `<button class="cost-row" data-person="${a.id}"><span class="row">${face(a.id,25)}${esc(a.name)}</span><span>${tokenCount(total.tokens)}</span><b>${creditText(total,active)}</b></button>`).join('')
  return `<div class="usage-title"><b>${esc(modelLabel(entry))}</b>${summary}</div>
    <div class="usage-stats">
      <div><small>Reported tokens</small><strong>${s.sent&&!s.reported?'—':fmt(s.tokens)}</strong></div>
      <div><small>Estimated cost</small><strong>${creditText(s,active)}</strong>${money(s)?'<small>≈ '+money(s)+(unpriced||unreported?'*':'')+'</small>':''}</div>
    </div>
    ${!s.sent&&!s.tokens?'<div class="fine">Local decisions use no Codex tokens. Model usage appears here when you start a Codex run.</div>':''}
    ${notices.length?'<div class="notice">'+(s.priced&&(unpriced||unreported)?'* Partial estimate. ':'')+notices.map(n=>'<span>'+n+'</span>').join(' ')+'</div>':''}
    <div class="cost-details">
      ${row('Requests sent',fmt(s.sent)+(run?' / '+fmt(entry.limit):''))}
      ${run?row('Speed',entry.fast?'Fast':'Standard'):''}
      ${Number.isInteger(entry.parallel)?row('Parallel slots',fmt(entry.parallel)):''}
      ${Number.isInteger(entry.batches)?row('Batches sent',fmt(entry.batches)):''}
      ${s.received && Number.isFinite(entry.latencyMs)?row('Average response time',fmt(entry.latencyMs/1000/s.received,{maximumFractionDigits:2})+' s'):''}
      ${row('Actions applied',fmt(s.applied))}
      ${Number.isInteger(entry.rejected)?row('Rejected actions',fmt(entry.rejected)):''}
      ${entry.reflection?row('Reflection effort',entry.reflection==='default'?'Model default':'Economy'):''}
      ${entry.followups?row('Included follow-up actions',fmt(entry.followups)):''}
      ${s.received?row('Actions per response',units(s.applied/s.received)):''}
      ${s.failed?row('Failed requests',fmt(s.failed)):''}
      ${entry.tokenTarget?row('Token target',fmt(s.tokens)+' / '+fmt(entry.tokenTarget)):''}
      ${s.priced && s.priced===s.tokens && s.reported===s.received?row('Average per request','≈ '+creditsFor(s.units/1e8/s.reported)):''}
    </div>
    ${s.tokens?`<div class="cost-details"><h3>Token breakdown</h3>
      ${row('Uncached input',fmt(s.input))}${row('Cached input',fmt(s.cached))}${row('Output',fmt(s.output))}
      ${s.reasoning?row('Reasoning included in output',fmt(s.reasoning)):''}
      ${s.unclassified?row('Without a breakdown',fmt(s.unclassified)):''}
    </div>`:''}
    ${breakdown?`<div class="cost-details"><h3>By model</h3>${breakdown}${!run&&entry.legacyTokens?row('Earlier saves',tokenCount(entry.legacyTokens)):''}</div>`:''}
    ${peopleList?`<details id="byVillager"><summary>By villager · ${people.length}</summary>${peopleList}</details>`:''}`
}
export function usageView({getWorld,showDialog}) {
  const current=()=>{
    const book=getWorld().usage
    return book.runs.find(r=>r.number===Number($('costScope')?.value))||book
  }
  function paint() {
    const w=getWorld(),book=w.usage,last=book.runs[0]
    const entry=last||book
    const s=entry.total,running=last?.state==='Running'
    const local=w.decisionMode==='local'
    const context=running?'Live':local?'Local demo':last?'Last run':s.tokens?'Village':'Awaiting model'
    $('usage').dataset.waiting=String(!!(running && last.waiting))
    const name=last&&!local?' · '+modelLabel(last)+(last.fast?' · Fast':''):''
    const credits=creditText(s,running)
    const tokens=s.sent&&!s.reported?'— tokens':tokenCount(s.tokens)
    const cash=money(s)
    const badge=$('usage')
    badge.ariaLabel='Usage & cost'
    badge.classList.toggle('running',running)
    badge.innerHTML=`${icon('chart',17)}<span class="usage-label"><b>${context}${esc(name)}</b><span>${local&&last?'Last run · ':''}${tokens} · ${credits}${cash?' · '+cash:''}</span></span>${icon('right',14)}`
    if(running && last.waiting){
      const state=document.createElement('small')
      state.id='modelWait'
      state.textContent=last.waiting
      badge.querySelector('.usage-label').appendChild(state)
    }
    badge.title='Usage & cost · '+badge.innerText.replaceAll('\n',' · ')
    if($('modal').open && $('costReport')){
      const expanded=$('byVillager')?.open
      $('costReport').innerHTML=report(w,current())
      if(expanded && $('byVillager')) $('byVillager').open=true
      showPrice()
    }
    if($('modal').open && $('runTotal') && last){
      $('runTotal').textContent=(s.reported?tokenCount(s.tokens)+' reported':'Awaiting usage')+' · '+credits+(last.tokenTarget?' · Target '+fmt(last.tokenTarget):'')
    }
  }
  function showPrice(){
    const total=current().total
    const amount=money(total)
    $('money').innerHTML=amount?row('Value at your price','≈ '+amount+(total.priced<total.tokens||total.sent>total.reported?'*':'')):''
  }
  function open(){
    const w=getWorld(),book=w.usage
    const runs=book.runs.map(r=>`<option value="${r.number}">Run ${r.number} · ${esc(r.model)} · ${r.state}</option>`).join('')
    showDialog('Usage & cost',`<div class="body cost-body">
      <label class="split">Show<select id="costScope">${runs}<option value="0">Entire village</option></select></label>
      <div id="costReport"></div>
      <div class="fine">Estimates use OpenAI’s ${source} and ${fastSource} from 15 Dec 2026. Your plan may cover some or all of this usage. Check ${account} for plan limits.</div>
      <div class="cost-convert">
        <label for="price">Your price per credit <small>Optional</small></label>
        <div class="row"><input id="price" type="number" step="any" min="0" placeholder="Price per credit" value="${price||''}">
          <select id="currency" aria-label="Currency">${currencies.map(code=>`<option value="${code}" translate="no" ${currency===code?'selected':''}>${code}</option>`).join('')}</select>
        </div><div id="money"></div>
        <div class="fine">Use your pack price divided by its credits. This preference stays in this browser.</div>
      </div>
    </div>`)
    $('costScope').onchange=paint
    $('price').oninput=$('currency').onchange=()=>{
      price=Math.max(0,Number($('price').value)||0)
      currency=$('currency').value
      try{localStorage.setItem(priceKey,JSON.stringify({price,currency}))}catch{}
      paint()
    }
    paint()
  }
  $('usage').onclick=open
  paint()
  return {paint,open}
}
