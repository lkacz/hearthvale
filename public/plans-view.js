import {roster} from './roster.js'
import {$,esc,face,icon,pixel,stamp} from './ui.js'
import {clock} from './sim.js'
import {expressionFor} from './experience.js'
import {outlook} from './plans.js'

const when=time=>'Day '+clock({time}).day+' · '+stamp(time)
const amount=n=>n>0 && n<1?'&lt;1':Math.round(n)
const flag='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4C10 0 14 8 20 4v10c-6 4-10-4-15 0"/></svg>'

const planName=(a,s)=>(s.habit?'Habit':s.tool?'Routine · '+esc(s.tool):a.controlled?'Codex plan':'Local plan')+(s.cycles>1?' · Pass '+s.round+'/'+s.cycles:'')
export function mindControls(a) {
  const goal=a?.planning?.goal
  return `<div class="mind-controls">
    <button class="outline" id="inspectTraits">${icon('thought',17)}Personality</button>
    <button class="outline" id="inspectPlans">${flag}Goals &amp; outlook</button>
  </div>${a?`<div id="goalPreview"><b>Goal</b> <span${goal?.source==='Codex'?' translate="no"':''}>${goal?esc(goal.text):'None set'}</span></div>`:''}
  ${a?.sequence?`<div class="sequence-preview">${planName(a,a.sequence)} · Action ${Math.max(1,a.sequence.index+1)} of ${a.sequence.steps.length}</div>`:''}`
}

function sequenceView(a){
  const s=a.sequence||a.lastSequence
  if(!s)return ''
  const title=a.sequence?'Action '+Math.max(1,s.index+1)+' of '+s.steps.length:s.status
  return `<div id="actionSteps"><b>${planName(a,s)} · ${esc(title)}</b>
    ${s.watch?`<small>Stop on · ${esc(s.watch)}</small>`:''}
    <ol>${s.steps.map((c,i)=>{
      const state=i<s.index||s.status==='Completed'?'class="done"':i===s.index?'aria-current="step"':''
      const point=c.x!=null && c.y!=null?'('+c.x+', '+c.y+')':''
      const text=[c.action,c.item,c.target,point,c.want,c.text].filter(Boolean).join(' · ')
      return '<li '+state+'>'+esc(text)+'</li>'
    }).join('')}</ol>
    ${s.reason?`<small>${esc(s.reason)}</small>`:''}</div>`
}

function currentGoal(w,goal) {
  if(!goal)return '<small id="planGoal">No active goal.</small>'
  const remaining=goal.deadline==null?'':' · '+Math.max(0,Math.ceil(goal.deadline-w.time))+'s left'
  const steps=goal.steps.map((step,i)=>{
    const done=i<goal.index,active=i===goal.index
    return `<li ${active?'aria-current="step"':''} class="${done?'done':''}">
      <span>${done?icon('tick',14):i+1}</span>
      <div${goal.source==='Codex'?' translate="no"':''}>${esc(step)}</div></li>`
  }).join('')
  return `<p id="planGoal"${goal.source==='Codex'?' translate="no"':''}>${esc(goal.text)}</p>
    <small>${esc(goal.source)} · ${when(goal.time)}${remaining}</small>
    ${steps?`<ol id="planSteps" aria-label="Planned steps">${steps}</ol>`:''}`
}

function comparison(label,image,start,end) {
  return `<div class="plan-comparison">
    <div class="row split"><span class="row">${pixel(image,16)}${label}</span>
      <span class="row">${amount(start)}${icon('right',13)}<b>${amount(end)}</b></span></div>
    <div class="meter" aria-hidden="true"><span style="width:${Math.min(100,Math.max(0,end))}%"></span></div>
  </div>`
}

function baseline(w,a,f) {
  if(!a.alive)return '<small>Forecasts resume after rebirth.</small>'
  return `<small>After ${esc(f.seconds)}s · ${when(w.time+f.seconds)} · ${f.night?'Night':'Daylight'}</small>
    ${comparison('Energy','energy',a.energy,f.energy)}
    ${comparison('Health','heart',a.health,f.health)}
    ${f.warning?`<div class="notice">${esc(f.warning)}</div>`:''}
    <small>Assumes I stay here without new actions, help or attacks.${a.construction?' Includes my remaining work this shift.':''}</small>`
}

function historyRows(history) {
  if(!history.length)return '<small>No past goals yet.</small>'
  return history.map(entry=>`<article>
    <div class="plan-meta">
      <b data-status="${esc(entry.status)}">${esc(entry.status)}</b>
      <small>${esc(entry.source)} · Life ${esc(entry.life)} · ${when(entry.time)}</small>
    </div>
    <div${entry.source==='Codex'?' translate="no"':''}>${esc(entry.text)}</div>
    ${entry.prediction?`<small>Earlier forecast · <span${entry.source==='Codex'?' translate="no"':''}>${esc(entry.prediction)}</span></small>`:''}
    ${entry.detail?`<small>${esc(entry.detail)}</small>`:''}
  </article>`).join('')
}

export function plansView(w,a,showDialog) {
  showDialog('Goals & outlook',`<div class="body numeric" id="plans">
    <div class="row plan-person">
      <span id="planFace"></span>
      <div>
        <select id="planPerson" aria-label="Villager">
          ${roster(w).map(b=>`<option value="${esc(b.id)}" ${a.id===b.id?'selected':''}>${esc(b.name)}</option>`).join('')}
        </select>
        <small id="planMoment"></small>
      </div>
    </div>
    <div id="planDetails" aria-live="polite"></div>
  </div>`)

  function update() {
    const current=w.agents.find(b=>b.id===Number($('planPerson').value))
    const {goal,prediction,forecast,evidence,history}=outlook(w,current)
    $('planFace').innerHTML=face(current.id,48,expressionFor(w,current))
    $('planMoment').textContent='Life '+current.lives+' · '+when(w.time)
    $('planDetails').innerHTML=`<div class="plan-columns">
        <section>
          <h3 class="row">${flag}Current goal</h3>
          ${currentGoal(w,goal)}
          ${sequenceView(current)}
          ${prediction?`<div id="planPrediction"><b>Expected outcome</b><span${goal?.source==='Codex'?' translate="no"':''}>${esc(prediction)}</span></div>`:''}
        </section>
        <section id="planForecast">
          <h3 class="row">${icon('chart',17)}If I wait</h3>
          ${w.discovery?'<small>Observer forecast · Hidden from the villager</small>':''}
          ${baseline(w,current,forecast)}
        </section>
      </div>
      <section id="planEvidence">
        <h3 class="row">${icon('thought',17)}What I remember</h3>
        ${evidence.length?`<ul>${evidence.map(text=>`<li>${esc(text)}</li>`).join('')}</ul>`:'<small>No relevant memories yet.</small>'}
      </section>
      <section id="planHistory">
        <h3 class="row">${icon('scroll',17)}Goal history</h3>
        ${historyRows(history)}
      </section>`
  }
  $('planPerson').onchange=update
  update()
}
