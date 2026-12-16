import {setting} from './decision-parameters.js'

// Build programs from one resident's measurements and current senses. There
// is no link to the world, recipe catalogue, food table or other minds here.
const cap=(x,limit=1)=>Math.max(0,Math.min(limit,x))
const succeeded=row=>row?.successes??Number(!!row && row.ok!==false)
const id=(a,b)=>a!=null && b!=null && String(a)===String(b)
const find=(list,key)=>list?.find(x=>id(x.id,key))
const key=c=>[c.action,c.item,c.want,c.action!=='gather'?c.target:''].join('|')
const pathKey=steps=>steps.map(key).join('/')
const change=(row,k)=>row?.['mean'+k]??row?.[k.toLowerCase()]??0
const fields=['Energy','Health','Pleasure','Suffering']
const deltas=rows=>fields.map(k=>rows.reduce((n,r)=>n+change(r,k),0))
const signed=n=>(Math.round(n*10)>0?'+':'')+Math.round(n*10)/10
const label=step=>step.action+(step.item?' '+step.item:'')
const describe=(steps,delta,observed,partial=false)=>{
  const path=label(steps[0])+' → '+label(steps.at(-1))
  const [e,h,p,s]=delta.map(signed)
  return path+'. '+(observed?'Measured together':partial?'Estimate for tested steps only':'Estimate from separate trials')+
    ' · energy '+e+', health '+h+', pleasure '+p+', suffering '+s+'.'
}

// Only abstract a harvest to an item after it really succeeded. Gifts and
// other coincidental gains in the same interval are not harvest evidence.
function abstraction(row){
  const {action,item,target,want}=row
  switch(action){
    case 'gather':if(item)return {action,item};break
    case 'craft':if(item && !target)return {action,item};break
    case 'eat':if(item)return {action,item,...(want?{want}:{})};break
    case 'rest':if(!want)return {action,...(target?{target}:{})};break
    case 'guard':if(!target)return {action};break
    case 'work':case 'read':if(target && !want)return {action,target};break
    case 'store':case 'withdraw':case 'drop':case 'give':
      if(item && target!=null)return {action,item,target,...(want?{want}:{})}
  }
}

// A remembered chain may have been interrupted or have crossed a rebirth.
// Only compare uninterrupted runs. Repeated context effects need no recipe
// or a priori assumption about which action enabled the improvement.
function episodes(rows){
  const runs=new Map()
  const steps=rows.map(r=>r.ok!==false && abstraction(r))
  for(let end=0;end<rows.length;end++){
    if(!steps[end])continue
    let path=key(steps[end])
    for(let i=end+1;i<Math.min(end+5,rows.length);i++){
      const gap=rows[i-1].time-(rows[i-1].seconds||0)-rows[i].time
      if(!steps[i] || rows[i].life!==rows[end].life || gap>1)break
      path=key(steps[i])+'/'+path
      const prior=runs.get(path)
      if(!prior){
        runs.set(path,{steps:steps.slice(end,i+1).reverse(),rows:rows.slice(end,i+1).reverse(),count:1,end:i})
      }else if(end>prior.end){
        // Blend complete episodes. A single windfall or injury should not
        // erase the earlier outcomes of the same chain.
        prior.rows=prior.rows.map((r,j)=>{
          const sample=rows[i-j],averages={}
          for(const k of fields)averages['mean'+k]=(prior.count*change(r,k)+change(sample,k))/(prior.count+1)
          return averages
        })
        prior.count++
        prior.end=i
      }
    }
  }
  return runs
}

export function routineChoices(view,records,option,draw,toolRisk=()=>0){
  const {health,energy,tools=[],learning={},traits={},inventory={},resources=[],knownRecipes=[]}=view
  if(!(energy>0 && health>=1) || view.threats?.some(b=>b.pursuingMe))return
  const recent=learning.recent||[]
  const history=learning.episodes?.length?learning.episodes:recent
  const care=(traits.conscientiousness??50)/100
  const worry=(traits.neuroticism??50)/100
  const open=(traits.openness??50)/100
  const stress=cap((setting(view,'demoHunger')-energy)/65)
  const recipes=new Map(knownRecipes.filter(r=>r.ingredients?.length===2).map(r=>[r.item,r.ingredients]))
  const matches=new Map(records.map(row=>[key(row),row]))
  const tested=c=>matches.get(key(c))
  const failures=recent.slice(0,6).filter(r=>r.ok===false)
  const blocked=(c,item)=>failures.some(r=>r.action===c.action && (!r.item || r.item===item) &&
    (!r.target || id(r.target,c.target)) && (!r.name || r.name===c.name))
  const distance=p=>view.xy && p.x!=null?Math.hypot(p.x-view.xy[0],p.y-view.xy[1]):0
  const near=resources.slice().sort((a,b)=>distance(a)-distance(b))
  const opinion=p=>(find(view.opinions,p.id)?.score||0)/100
  const spareSlots=view.pack?.free??Infinity
  const laws=view.constitution?.active||[]
  const survey=view.observations?.find(o=>o.materials && o.plots)
  const demand=survey?.materials || view.cottagePlan?.needs || {}
  const materials=Object.entries(demand).flatMap(([k,n])=>Array(n).fill(k))
  const source=(item,used)=>near.find(p=>p.type===item && !used.has(p.id) &&
    !blocked({action:'gather',target:p.id},item))
  const storageInfo=chest=>view.observations?.find(o=>o.kind==='storage' && id(o.id,chest))
  const stored=(chest,item)=>{
    const info=storageInfo(chest)
    return (info?.mine?.[item]||0)+(info?.public?.[item]||0)
  }

  // Verify a complete route in a scratch inventory. Nothing here changes the
  // world. Real arrivals and all action preconditions are still rechecked.
  function inspect(steps,rows,tool=false){
    const bag={...inventory},used=new Set(),withdrawn=new Map(),fixed=[]
    let free=spareSlots,hp=health,fuel=energy,effort=0,penalty=0
    const take=item=>{if(!bag[item])return false;bag[item]--;free++;return true}
    const put=item=>{if(free<=0)return false;bag[item]=(bag[item]||0)+1;free--;return true}
    for(const [index,c] of steps.entries()){
      const {action,item,target,want}=c
      let place,step=c,subject=item
      switch(action){
        case 'gather':
          place=target?find(near,target):source(item,used)
          if(!place || used.has(place.id) || !put(place.type))return
          subject=place.type
          step={action,target:String(place.id)}
          used.add(place.id)
          break
        case 'withdraw': {
          place=find(view.storage,target)
          const n=withdrawn.get(key(c))||0
          if(!place || n>=stored(target,item) || !put(item))return
          withdrawn.set(key(c),n+1)
          break
        }
        case 'craft':
          if(target || !recipes.get(item)?.every(take) || !put(item))return
          break
        case 'eat':
          if(!take(item) || want && !take(want))return
          break
        case 'drop':
          place=find(view.landmarks,target)
          if(!place || !take(item))return
          break
        case 'store':
          place=find(view.storage,target)
          if(!place || storageInfo(target)?.free===0 || !take(item))return
          break
        case 'give':
          place=find(view.peers,target)
          if(!place || opinion(place)<0 || !take(item))return
          break
        case 'build':
          if(tool || !survey?.plots.some(([x,y])=>x===c.x && y===c.y) || !materials.every(take))return
          place=c
          break
        case 'observe':
          if(tool || target!=='plot' || index!==steps.length-1)return
          break
        case 'accept':{
          const offer=view.offers?.find(o=>id(o.from,target))
          place=find(view.peers,target)
          if(tool || !place || !offer || !take(offer.want) || !put(offer.item))return
          break
        }
        case 'work':case 'rest':
          if(action==='rest' && !target && !want)break
          place=find(view.cottages,target)
          if(!place || want || place.complete!==(action==='rest'))return
          break
        case 'read': {
          const lib=view.library||{}
          const post=find([...(lib.latest||[]),...(lib.books?.latest||[])],target)
          if(!post || post.author===view.id || lib.reading?.id===target || want)return
          break
        }
        case 'guard':if(target)return;break
        default:return
      }
      if(blocked(step,subject))return
      if(place)effort+=distance(place)
      for(const law of laws){
        if(law.required || law.criteria?.gather || law.item && law.item!==subject)continue
        if(action!==(law.criteria?.break||law.action))continue
        const loss=law.consequences?.penalty
        if(loss?.timing==='each' && loss.health>=hp)return
        penalty+=1+care+worry
      }
      hp=Math.min(100,hp+change(rows[index],'Health'))
      fuel=Math.min(100,fuel+change(rows[index],'Energy'))
      if(hp<=0 || fuel<=0)return
      fixed.push(step)
    }
    // A plan pins each source. A tool finds the nearest source at execution
    // and may visit the same node twice, so evaluate its generic steps too.
    const risk=tool?Math.max(toolRisk(fixed),toolRisk(steps)):toolRisk(fixed)
    const cost=penalty+risk+effort*(.001+stress*.002)
    if(Number.isFinite(cost))return {fixed,cost}
  }

  // Backward chaining. A loss-making trip may be the missing input for a
  // useful action several steps away. Only actual receipts, personal trial
  // records and formulas already learned can connect these transitions.
  const produce=new Map()
  for(const row of records){
    if(!row.item || !succeeded(row))continue
    if(row.action==='gather' && source(row.item,new Set()))produce.set(row.item,abstraction(row))
    if(row.action==='withdraw' && !produce.has(row.item) && find(view.storage,row.target) && stored(row.target,row.item))
      produce.set(row.item,abstraction(row))
  }
  function assemble(last,needs){
    const bag={...inventory},stack=new Set(),steps=[]
    function supply(item){
      if(bag[item]>0){bag[item]--;return true}
      if(steps.length>=4 || stack.has(item))return false
      const get=produce.get(item)
      if(get){steps.push(get);return true}
      stack.add(item)
      if(!recipes.get(item)?.every(supply) || steps.length>=4)return false
      stack.delete(item)
      steps.push({action:'craft',item})
      return true
    }
    needs??=last.action==='craft'?recipes.get(last.item):
      last.action==='eat' && last.want?[last.item,last.want]:[last.item]
    if(!needs?.every(supply) || !steps.length)return
    return [...steps,last]
  }

  // Favor the *whole* outcome for the current body. A past gain at low
  // energy has little utility near capacity. Net losses and conflicts can
  // displace even a previously repeated route.
  const value=([e,h,p,s])=>
    Math.min(100-energy,e)/28+Math.min(100-health,h)*(1+worry)/12+
    (Math.min(100-(view.feelings?.pleasure||0),p)-Math.max(-(view.feelings?.suffering??100),s)*(1+worry))/34
  const runs=episodes(history.slice(0,28))
  const paths=new Map()
  for(const row of records){
    if(!succeeded(row) || !['eat','store','give','drop','craft'].includes(row.action))continue
    const last=abstraction(row)
    if(!last || value(deltas([row]))<=0)continue
    const steps=assemble(last)
    if(steps)paths.set(pathKey(steps),steps)
  }
  for(const [path,r] of runs){
    if(r.count<2 || r.steps.every(c=>key(c)===key(r.steps[0])))continue
    // Repeated joint gains can reveal a useful context even without an item
    // transfer. Resist turning a single lucky coincidence into a habit.
    if(value(deltas(r.rows))>.2)paths.set(path,r.steps)
  }

  const known=new Map(tools.filter(t=>t.steps?.length).map(t=>[pathKey(t.steps),t]))
  const options=[]
  // An unfilled request, a learned formula and an inspected plot are also
  // possible endpoints. No forecast of a payoff until actually tried. A
  // one-time bargain or site never becomes a transferable program.
  function project(steps,interest,thought,deadline=Infinity){
    if(!steps || paths.has(pathKey(steps)) || known.has(pathKey(steps)))return
    const rows=steps.map(tested)
    if(rows.reduce((t,r)=>t+(r?.seconds||3),0)>=deadline)return
    const viable=inspect(steps,rows)
    if(!viable)return
    const score=interest-viable.cost-.2*steps.length
    options.push({score,command:{action:'plan',steps:viable.fixed},thought,item:steps[0].item})
  }
  for(const [item,needs] of recipes){
    if(inventory[item] || tested({action:'craft',item}) || !needs.some(k=>inventory[k]))continue
    project(assemble({action:'craft',item},needs),1+care+open-stress*3,
      'I could get the missing parts to try making '+item+'.')
  }
  // Reconstruct unfinished projects at each decision. A supply run may
  // end in a fresh survey instead of committing to a now distant site.
  // Visible work can also be taken up by someone other than the builder.
  const strain=stress*4+(1-health/100)*(1+worry)
  const workshop=view.mountable?.length && !view.cottages?.some(h=>h.complete && !h.device)
  const purpose=(view.home?0:1)+(workshop?1:0)+care+open*.5-strain
  for(const h of view.cottages||[]){
    if(h.complete!==false)continue
    const target=String(h.id),work={action:'work',target}
    if(blocked(work))continue
    const invested=history.some(r=>r.ok && (r.action==='work' && id(r.target,target) ||
      r.action==='build' && r.x===h.x && r.y===h.y))
    const effort=distance(h)*(.003+stress*.003)
    option(1+purpose+(invested?2+care:(traits.agreeableness??50)/100)-effort,work,
      invested?'I worked on '+target+' before. It still needs another shift.':
        'I can see '+target+' is unfinished. I could contribute a shift.')
  }
  const missing=Object.entries(demand).flatMap(([k,n])=>Array(Math.max(0,n-(inventory[k]||0))).fill(k))
  const held=materials.length-missing.length
  if(held>0){
    const progress=held/materials.length
    const interest=purpose+progress*(3+care)
    const check={action:'observe',target:'plot'}
    const fresh=survey && distance(survey)<90 && !failures.some(r=>r.action==='build')
    const surveyed=recent.slice(0,4).some(r=>r.action==='observe' && r.target==='plot')
    if(!fresh && !surveyed)
      option(interest-.8,check,'I have '+held+'/'+materials.length+' building supplies. Is there room nearby?')
    const horizon=Math.max(0,...near.map(distance),...(view.terrain?.openXY||[]).map(([x,y])=>distance({x,y})))
    const supply=missing.length?assemble(check,materials)?.slice(0,-1):[]
    const route=supply && inspect(supply,supply.map(tested))
    if(route){
      const last=route.fixed.findLast(c=>c.action==='gather' || c.action==='withdraw')
      const from=last && find(last.action==='withdraw'?view.storage:near,last.target)
      const plots=(survey?.plots||[]).filter(([x,y])=>{
        if(failures.some(r=>r.action==='build' && r.x===x && r.y===y))return false
        if(view.cottages?.some(h=>h.x===x && h.y===y))return false
        const d=from?Math.hypot(x-from.x,y-from.y):distance({x,y})
        return d<=Math.max(90,horizon) || (!from && fresh)
      })
      if(plots.length){
        const [x,y]=plots[Math.floor(draw()*plots.length)]
        const build={action:'build',x,y}
        if(!missing.length)
          option(interest-distance(build)*.003,build,'I have the supplies and saw a clear spot. I want to try building.')
        else project([...supply,build],interest+1+progress,
          'I could bring the missing supplies to the plot I saw at ('+x+', '+y+').')
      }else if(supply.length)
        project([...supply,check],interest+progress,
          'I could gather the rest of the materials and check for a plot when I arrive.')
    }else if(missing.length<=spareSlots){
      // Out of sight means unknown stock. Revisit a remembered source
      // before deciding whether a harvest is still possible.
      const p=learning.places?.filter(p=>missing.includes(p.type) && !near.some(n=>n.type===p.type) &&
        distance(p)>horizon && !recent.some(r=>id(r.target,p.id)))
        .sort((a,b)=>distance(a)-distance(b))[0]
      if(p)option(interest-distance(p)*.003-Math.log1p(Math.max(0,view.seconds-p.seen||0)/100),
        {action:'move',target:String(p.id)},'I still need '+p.type+' to build. Is it still where I saw it?')
    }
  }
  for(const offer of view.offers||[]){
    const {from,item,want,secondsLeft}=offer
    const peer=find(view.peers,from)
    if(!peer || inventory[want] || item.includes(':') || want.includes(':'))continue
    const meal=tested({action:'eat',item})
    project(assemble({action:'accept',target:String(from)},[want]),
      1+care+open-stress*3+opinion(peer)+(meal?value(deltas([meal])):0),
      'If I can get '+want+' in time, '+peer.name+' offers '+item+'.',secondsLeft)
  }
  let invention
  for(const [path,steps] of paths){
    if(known.has(path))continue
    const run=runs.get(path)
    const rows=run?.rows || steps.map(tested)
    const delta=deltas(rows),benefit=value(delta)
    const last=steps.at(-1),proof=succeeded(tested(last))
    const viable=inspect(steps,rows)
    if(!viable || benefit<=.04)continue
    const {fixed,cost}=viable
    const repeat=run?.count||0
    const interest=cap(benefit,1.5)*(2+7.4*stress)+care+(repeat?.5:open*.35)-.18*(steps.length-2)-cost
    const thought=describe(steps,delta,repeat,rows.some(r=>!r))
    const floor=Math.max(1,Math.floor(health*(.55+.25*worry)))
    options.push({score:interest,command:{action:'plan',steps:fixed,target:'health<'+floor},thought,item:steps[0].item})
    if(tools.length>=12 || proof<2 && repeat<2 || last.item==null || steps.some(c=>
      ['work','read','give'].includes(c.action)) || recent.slice(0,4).some(r=>r.action==='invent'))continue
    const name=([last.item+' route',last.item+' run']).find(n=>n.length<=32 && !tools.some(t=>t.name===n))
    if(!name)continue
    const score=.4+care+open+Math.min(repeat,3)*.35-3*stress-cost
    if(!invention || score>invention.score)
      invention={score,command:{action:'invent',name,steps},thought:'I could save this. '+thought}
  }

  // A learned tool can be tried before we have personal outcome data. Never
  // inherit its author's estimates or treat a successful 'use' as proof.
  let lesson
  for(const tool of tools){
    if(!tool.steps?.length || blocked({action:'use',name:tool.name}))continue
    const run=runs.get(pathKey(tool.steps))
    const rows=run?.rows||tool.steps.map(tested)
    const viable=inspect(tool.steps,rows,true)
    if(!viable)continue
    const delta=deltas(rows)
    const gain=value(delta)
    const score=.5+care+cap(gain,1.5)*(2+6*stress)-viable.cost
    if(gain<-.12)continue
    const thought=run?describe(tool.steps,delta,true):'I can try “'+tool.name+'” here and measure the result.'
    options.push({score,command:{action:'use',name:tool.name},thought})
    if(!run || gain<=0 || recent.slice(0,5).some(r=>r.action==='teach'))continue
    for(const peer of view.peers||[]){
      const target=String(peer.id)
      if(peer.dying || peer.collapsed || history.some(r=>r.action==='teach' && id(r.target,target) && r.name===tool.name))continue
      const last=learning.lessons?.find(r=>id(r.target,target) && r.name===tool.name)
      if(last && (last.ok || view.seconds-last.time<180))continue
      const trust=opinion(peer),kind=(traits.agreeableness??50)/100
      const score=kind+(traits.extraversion??50)/100+trust*(1+kind)-stress*3+draw()*.25
      if(!lesson || score>lesson.score)
        lesson={score,command:{action:'teach',name:tool.name,target},
          thought:'I could show '+peer.name+' my routine. '+describe(tool.steps,delta,true)}
    }
  }
  for(const pick of [...options.sort((a,b)=>b.score-a.score).slice(0,2),invention,lesson])
    if(pick)option(pick.score,pick.command,pick.thought,pick.item)
}
