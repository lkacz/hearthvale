import {roster} from './roster.js'
import {$,face,cap,tint} from './ui.js'
import {statsFor} from './sim.js'

const options=object=>Object.entries(object).map(([id,label])=>`<option value="${id}">${label}</option>`).join('')
const actions={say:'Messages sent',gift:'Gifts given',trade:'Trades accepted',theft:'Items stolen from others',robbed:'Items lost to theft',gather:'Harvests',invent:'Tools invented',teach:'Tools taught',craft:'Items crafted',share:'Reports and lessons',discover:'Recipes discovered',explore:'Region crossings',fight:'Fight actions',flee:'Escapes',guard:'Guard actions',distress:'Exhaustion episodes',shock:'Witness shocks',death:'Deaths',distance:'Distance walked (px)'}

Object.assign(actions,{ration:'Title rations',recall:'Memories revisited',proposal:'Proposals',vote:'Ballots cast on others’ proposals',violation:'Constitutional violations'})
Object.assign(actions,{reward:'Constitutional rewards',sanction:'Daily penalties'})

export function lifetime(world,a) {
  const {distance,seconds,counts,lives,born,held=0}=statsFor(world,a)
  const rows=[
    ['Current life',a.alive?Math.floor(world.time-born-held+1e-9)+'s':'Returning'],
    ['Time alive',Math.round(seconds)+'s'],
    ['Distance walked',Math.round(distance).toLocaleString()+' px'],
    ['Harvests',counts.gather||0],
    ['Reports and lessons',counts.share||0],
    ['Discoveries',counts.discover||0],
    ['Regions crossed',counts.explore||0],
    ['Fights / escapes / guards',[counts.fight||0,counts.flee||0,counts.guard||0].join(' / ')],
    ['Meals & drinks',counts.eat||0],
    [actions.theft,counts.theft||0],
    [actions.robbed,counts.robbed||0],
    [actions.proposal,counts.proposal||0],
    [actions.vote,counts.vote||0],
    [actions.violation,counts.violation||0],
    [actions.reward,counts.reward||0],
    [actions.sanction,counts.sanction||0],
    [actions.ration,counts.ration||0],
    ['Exhaustion episodes',counts.distress||0],
    ['Witness shocks',counts.shock||0],
    [actions.recall,a.psyche?.recalls||0],
    ['Tools invented',counts.invent||0],
    ['Codex actions',a.modelActions||0],
  ]
  return rows.map(([key,value])=>`<div class="row split data">${key}<b>${value}</b></div>`).join('')+
    (lives.length?`<details data-key="lifetimes"><summary>Past lives</summary>${lives.map(l=>`<div class="row split data">Life ${l.number}<b>${Math.round(l.seconds)}s</b></div>`).join('')}</details>`:'')
}

export function compare(world,showDialog){
  const traits=Object.fromEntries(Object.keys(roster(world)[0].traits).map(t=>[t,cap(t)]))
  showDialog('Traits & behavior',`<div class="body">
    <label class="split">Current trait<select id="trait">${options(traits)}</select></label>
    <label class="split">Behavior<select id="measure">${options(actions)}</select></label>
    <div class="fine">Sorted by current score. Bars include activity per minute alive across all lives, including time before edits. Select a villager to inspect their history.</div>
    <div id="results"></div>
    <div class="fine">Traits affect feelings and memory for everyone. They change the odds of local choices. Codex sees the same tendencies and chooses its own response.</div>
  </div>`)
  function update(){
    const trait=$('trait').value,measure=$('measure').value
    const sorted=roster(world).map(a=>{
      const stats=statsFor(world,a)
      const total=measure==='distance'?stats.distance:measure==='recall'?a.psyche?.recalls||0:stats.counts[measure]||0
      return {a,score:a.traits[trait],rate:stats.seconds?total*60/stats.seconds:0}
    }).sort((p,q)=>q.score-p.score)
    const peak=Math.max(1,...sorted.map(s=>s.rate))
    $('results').innerHTML=`<div class="comparison small"><span>Villager</span><span>Trait</span><span></span><span>Per min</span></div>`+
      sorted.map(({a,score,rate})=>`<button data-person="${a.id}" class="comparison">
        <span class="row">${face(a.id,26)}${a.name}</span><b>${score}</b>
        <span class="meter"><span style="background:${tint(a.id)};width:${rate/peak*100}%"></span></span>
        <b>${rate.toFixed(1)}</b></button>`).join('')
  }
  $('trait').onchange=$('measure').onchange=update
  update()
}

export function interactionCount(t,kind='all') {
  if(!t)return 0
  const theft=(t.stole||0)+(t.lost||0)
  if(kind==='theft')return theft
  return kind==='all'?t.talks+t.gifts+t.trades+theft:t[kind]
}

export function network(world,showDialog) {
  showDialog('Social network',`<div class="body">
    <label class="split">Links<select id="linkKind">${options({all:'All interactions',talks:'Direct messages',gifts:'Gifts',trades:'Trades',theft:'Thefts'})}</select></label>
    <div class="web" id="web"></div>
    <div id="key" class="fine"></div>
    <div class="fine">Thicker lines show more interactions between a pair. Select a portrait to see the villager’s connections and memories.</div>
  </div>`)
  function update(){
    const kind=$('linkKind').value
    const count=t=>interactionCount(t,kind)
    let agents=roster(world)
    if(agents.length>16){
      const degree=a=>Object.values(a.ties).reduce((s,t)=>s+count(t),0)
      agents=[...agents].sort((a,b)=>degree(b)-degree(a)).slice(0,16)
    }
    const coords=agents.map((a,i)=>{
      const theta=2*Math.PI*i/agents.length
      return {a,x:50+40*Math.sin(theta),y:50-40*Math.cos(theta)}
    })
    let lines='',pairs=0
    const nodes=[]
    for(const {a,x,y} of coords){
      for(const p of coords){
        if(p.a.id>=a.id) continue
        const n=count(a.ties[p.a.id])
        if(!n)continue
        pairs++
        lines+=`<line x1="${x}" y1="${y}" x2="${p.x}" y2="${p.y}" stroke="${kind==='theft'?'var(--red)':'#87dbbc'}" stroke-opacity="${Math.min(.83,.23+n*.15)}" stroke-width="${Math.min(2.6,.26+Math.sqrt(n)*.32)}"><title>${a.name} ↔ ${p.a.name} · ${n}</title></line>`
      }
      nodes.push(`<button data-person="${a.id}" style="left:${x}%;top:${y}%">${face(a.id,32)}${a.name}</button>`)
    }
    $('web').innerHTML=`<svg viewBox="0 0 100 100">${lines}</svg>${nodes.join('')}`
    $('key').textContent=pairs+' linked pairs · '+(roster(world).length>16?'16 most active villagers shown':agents.length+' villagers')
  }
  $('linkKind').onchange=update
  update()
}
