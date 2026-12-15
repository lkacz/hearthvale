import {roster} from './roster.js'
import {supplies} from './titles.js'
import {inReach} from './housing.js'
import {opinion} from './affinity.js'
import {packSize,CAPACITY} from './experience.js'
import {canSee} from './distress.js'
import {decisionWait} from './waiting.js'

export const DUTY_SECONDS=120
export const GRACE=15
export const duties={
  say:'Send a direct message',
  publish:'Write a library post, reply or book',
  read:'Read another author’s post or book',
  share:'Share a recipe or a sighting',
  give:'Give a villager one item',
  work:'Start a shift on an unfinished house'
}
export const dutyActions=Object.keys(duties)
// Only available by inspecting the council. Describe eligibility without
// identifying a particular recipient, their possessions or unseen resources.
export const discoveryDutyRules=`Target say (direct), publish (post, reply or book), read (another author's post or book), share (recipe or sighting), give (optional item) or work (start a house shift). Once per ${DUTY_SECONDS}s from adoption. A feasible choice before the final ${GRACE}s can change one duty from waiting to due. Both health and energy must exceed 25, with no visible pursuit. Give needs a spare unit and space in a nearby recipient's pack. Work needs an unfinished site in reach. A successful action counts as met. By default missed due duties cost 10 HP each at the deadline unless awaiting a decision. A law’s terms override this. Waiting, met and exempt incur no penalty. Repeal cancels the duty.`
export function dutyRule({target,item,want}){
  if(!Object.hasOwn(duties,target) || want)return
  if(item && (target!=='give' || !supplies.includes(item)))return
  const rule={action:target,required:true,interval:DUTY_SECONDS}
  if(item)rule.item=item
  return rule
}
export function dutyText({action,item,interval}){
  return (item?'Give a villager 1 '+item:duties[action])+' every '+interval+'s when able'
}

// A round belongs to the people and lives present at its start. Never charge
// a returning villager for another life, a new arrival or a turn in stasis.
export function openRound(w,p,start=w.time){
  const people=w.agents.map(a=>({life:a.lives,status:a.alive && !a.standby?'waiting':'exempt'}))
  p.round={start,until:Math.round((start+p.rule.interval)*1e9)/1e9,people}
}
export function dutyStatus(w,p,a){
  const row=p.round.people[a.id]
  if(!row || row.life!==a.lives || !a.alive)return 'exempt'
  if(row.status==='waiting' && p.round.until-w.time<=GRACE)return 'exempt'
  return row.status
}

// Return one concrete example of an immediately possible action. Never
// assume a walk will succeed, a recipient will agree, or a tool will run.
function available(w,a,rule){
  if(!a.alive || a.standby || a.energy<=25 || a.health<=25 ||
    w.beasts.some(b=>b.health>0 && b.targetId===a.id && (!w.discovery || canSee(w,a,b))))return
  const {action}=rule
  if(action==='publish')return {action}
  if(action==='read'){
    const post=w.library.posts.find(p=>p.author!==a.id)
    if(post)return {action,target:post.id}
    return
  }
  if(action==='work'){
    const site=w.houses.find(h=>!h.complete && inReach(w,a,h) && (!w.discovery || canSee(w,a,h)))
    if(site)return {action,target:site.id}
    return
  }
  const peers=w.agents.filter(b=>b!==a && b.alive && (!w.discovery || canSee(w,a,b)))
  if(!peers.length)return
  if(action==='give'){
    const item=rule.item || Object.keys(a.inventory).find(k=>a.inventory[k]>1)
    if(!item || !(a.inventory[item]>1))return
    const receiver=peers.find(b=>Math.hypot(a.x-b.x,a.y-b.y)<=85 && packSize(b)<CAPACITY)
    if(receiver)return {action,item,target:String(receiver.id)}
  }
  if(action==='say')return {action,target:String(peers[0].id)}
  if(action==='share'){
    const nearby=w.nodes.find(n=>n.amount>0 && (w.discovery?canSee(w,a,n):Math.hypot(n.x-a.x,n.y-a.y)<=240))
    if(nearby)return {action,item:nearby.id,target:String(peers[0].id)}
    // Undiscovered recipes and a neighbor's knowledge are private. Their
    // existence alone cannot create a duty to give someone a lesson.
    if(w.discovery)return
    for(const peer of peers){
      const recipe=a.recipes.find(k=>!peer.recipes.includes(k))
      if(recipe)return {action,item:recipe,target:String(peer.id)}
    }
  }
}

function matches(w,a,rule,c){
  if(rule.action!==c.action || (rule.item && rule.item!==c.item))return false
  if(rule.action==='say')return !!c.target
  if(rule.action==='read')return w.library.posts.some(p=>p.id===c.target && p.author!==a.id)
  return true
}

// Capture only the eligible rounds at the moment this villager is asked.
// The world and its laws continue to change while a model is thinking.
// No example actions, other people's belongings or world data leave here.
export function dutyOpportunities(w,a){
  const rounds={}
  for(const p of w.constitution.active){
    if(p.rule.required && dutyStatus(w,p,a)==='waiting' && available(w,a,p.rule))
      rounds[p.id]=p.round.start
  }
  return rounds
}

// One real decision can establish at most one new obligation. An action
// attending to another duty gets priority. Looking at a prompt does nothing.
export function noteDutyChoice(w,a,command,atDispatch){
  let opportunity
  for(const p of w.constitution.active){
    if(!p.rule.required)continue
    const status=dutyStatus(w,p,a)
    if(status==='met' || status==='exempt')continue
    const chosen=command && matches(w,a,p.rule,command)
    if(chosen && status==='due')return
    if(status!=='waiting' || (atDispatch && atDispatch[p.id]!==p.round.start) || !available(w,a,p.rule))continue
    if(!opportunity || chosen)opportunity=p
    if(chosen)break
  }
  if(opportunity){
    const row=opportunity.round.people[a.id]
    row.status='due'
    row.offered=w.time
  }
}

export function fulfillDuty(w,a,command,api){
  for(const p of w.constitution.active){
    if(!p.rule.required || !matches(w,a,p.rule,command))continue
    const status=dutyStatus(w,p,a)
    if(status!=='waiting' && status!=='due')continue
    const row=p.round.people[a.id]
    row.status='met'
    row.completed=w.time
    api.record(w,a,'I fulfilled '+p.id+' for this round. '+dutyText(p.rule)+'.')
    return p
  }
}

export function advanceDuties(w,miss){
  for(const p of w.constitution.active){
    if(!p.rule.required)continue
    for(const a of roster(w)){
      const row=p.round.people[a.id]
      if(row && row.status!=='met' && a.standby)row.status='exempt'
    }
    if(w.time<p.round.until)continue
    // The deadline is public, but the villager cannot choose a response
    // while their next decision is queued or in flight.
    for(const a of roster(w))if(!decisionWait(a) && dutyStatus(w,p,a)==='due')miss(a,p)
    const start=p.round.until+Math.floor((w.time-p.round.until)/p.rule.interval)*p.rule.interval
    openRound(w,p,start)
  }
}

export function dutySnapshot(w,p,a){
  const status=dutyStatus(w,p,a)
  const opportunity=status==='waiting'||status==='due'?available(w,a,p.rule):undefined
  return {status,secondsLeft:Math.ceil(p.round.until-w.time),opportunity}
}

const reasons={
  say:['A message could tell a neighbor where to find me.','I want to choose when to approach someone.'],
  publish:['I want a regular exchange of observations.','I want to choose what I make public and when.'],
  read:['I could learn from another villager’s experience.','I want to spend my time on other tasks.'],
  share:['Reports can help me avoid wasted journeys.','I want to decide who hears about the supplies I find.'],
  give:['A spare item could help someone through a shortage.','I want a reserve for myself.'],
  work:['More hands could finish the shelter sooner.','I want to save my energy for travel.']
}
export function dutyInterests(w,a,p){
  const {action,item}=p.rule
  const stakes=[]
  const add=(weight,fact,reason)=>stakes.push({weight,fact,reason})
  if(a.lastViolation?.rules.includes(p.repeal)){
    if(a.lastViolation.summary)add(-.42,'Missed duty · '+a.lastViolation.summary,'I missed this duty and want to end it.')
    else add(-.42,'I missed this duty and lost health.','Missing this duty cost me health. I want to end it.')
  }
  if(a.energy<45 || a.health<50)
    add(-.19,'Energy '+Math.ceil(a.energy)+' · health '+Math.ceil(a.health),'I need time to recover before taking on obligations.')
  if(action==='work' && w.houses.some(h=>!h.complete && (h.builder===a.id || h.contributors[a.id])))
    add(.23,'I invested in an unfinished house.','I want help finishing a house I worked on.')
  if(action==='give' && a.losses?.some(l=>!item || l.item===item))
    add(-.18,'I have lost supplies to theft.','I have already lost supplies to theft. I need my reserves.')
  if(action==='give' && Object.values(a.affinities||{}).some(r=>r.received))
    add(.16,'I have received a gift.','A neighbor gave me supplies. I want others to get that chance.')
  if(['publish','read'].includes(action) && a.reading)
    add(.1,'I read a library post.','I used the library myself and want others to take part.')
  if(action==='share' && a.tips.length)
    add(.12,'Someone shared a sighting with me.','I received a report about the area and want the exchange to continue.')
  return stakes.sort((a,b)=>Math.abs(b.weight)-Math.abs(a.weight))
}

export function dutyAssessment(w,a,p){
  const {action}=p.rule,t=a.traits
  const stakes=dutyInterests(w,a,p)
  let support=.27+t.conscientiousness*.0014+t.agreeableness*.0012-t.neuroticism*.001
  if(action==='give' || action==='work')support+=t.agreeableness*.002
  else support+=(action==='read'?t.openness:t.extraversion)*.002
  for(const entry of stakes)support+=entry.weight
  return {support,explain:keep=>stakes.find(entry=>(entry.weight>0)===keep)?.reason || reasons[action][keep?0:1]}
}

// Offline villagers can comply or spend their turn elsewhere. Only a
// successful action can clear the obligation, even for an invented tool.
export function complianceChoices(w,a,option){
  for(const p of w.constitution.active){
    if(!p.rule.required)continue
    const {status,secondsLeft,opportunity}=dutySnapshot(w,p,a)
    if(!opportunity)continue
    const c=opportunity
    if(c.action==='say')c.text='I am at ('+Math.round(a.x)+', '+Math.round(a.y)+'). How are you?'
    if(c.action==='publish')c.text='At ('+Math.round(a.x)+', '+Math.round(a.y)+') I have '+Math.ceil(a.energy)+' energy.'
    const social=['share','give','say'].includes(c.action)
    const trust=social?1+opinion(w,a,w.agents[c.target]).score/150:1
    const urgency=status==='waiting'?1:secondsLeft<25?16:4
    option(urgency*(.75+a.traits.conscientiousness*.025)*trust,c)
  }
}

export const dutyRules=`require: target=say (direct message), publish (post, reply or book), read (another author's post or book), share (recipe or sighting), give (optional item=${supplies.join('/')}), or work (start a house shift). No want. Once each ${DUTY_SECONDS}s from adoption. No overlapping bans or second duty on that action. Active duty status: waiting for an opportunity, due, met, exempt. Unless the law sets different consequences, a missed duty costs 10 HP at the deadline only after a feasible choice before the last ${GRACE}s, with health and energy above 25 and no pursuit. Give requires a spare and nearby recipient with space. Work requires a reachable site in range. One choice can start one obligation. Newcomers, reborn and standby villagers wait for next round. duty.opportunity shows an available example, add your own text for say or publish. Successful actions including tool steps count. Repeal cancels future penalties.`
