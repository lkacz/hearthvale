import {put,take,packSize as load,CAPACITY as capacity} from './experience.js'
import {experience} from './personality.js'
import {canSee} from './distress.js'
import {heardEvent} from './meaning.js'
import {materialPairs,materialMeals} from './materials.js'
import {parameter} from './parameters.js'

// Only learned combinations appear in an avatar's observations. A lesson copies
// knowledge, never occupies a slot, and cannot be sold to the same pupil twice.
export const MEALS = {porridge:54, chowder:72, cordial:52, tart:66, balsam:15, ration:78, tonic:65, feast:100,...materialMeals}
export const STAPLES = {berries:22, wheat:15, fish:32, apple:26, bread:40, mushroom:18, water:8}
export const FOOD = {...STAPLES,...MEALS}

// FOOD identifies edible items even in discovery mode. Scale only the
// current world's energy yield, never other effects or prior observations.
export const nutritionEnergy=(w,amount)=>amount*parameter(w,'nutrition')/100
export const foodEnergy=(w,item)=>Object.hasOwn(FOOD,item)?nutritionEnergy(w,FOOD[item]):0
export const foodTable=w=>Object.fromEntries(Object.keys(FOOD).map(item=>[item,foodEnergy(w,item)]))
export const MINERALS=['ore','amber','pearl']
export const RECIPES = {
  porridge:['wheat','water'], chowder:['mushroom','fish'],
  cordial:['berries','water'], tart:['apple','wheat'],
  cart:['wood','fiber'], pump:['wood','ore'], mill:['stone','ore'],
  sword:['crystal','fiber'], axe:['crystal','wood'], shield:['fiber','stone'],
  basket:['fiber','wheat'], drill:['crystal','ore'], cloak:['fiber','amber'], balsam:['berries','pearl'],
  chariot:['sled','axe'], wagon:['cart','basket'], hoist:['cart','drill'], tent:['cloak','wood'],
  ration:['bread','berries'], feast:['tart','chowder'], tonic:['balsam','cordial'],
  greenhouse:['pump','mill'], bakery:['mill','basket'], clinic:['pump','balsam'],
  caravan:['wagon','chariot'], crane:['hoist','axe'], granary:['greenhouse','bakery'], pavilion:['tent','sled'],
  bicycle:['cart','ore'],
  ...materialPairs
}
// In older villages two basic crafts are already common knowledge and
// handled directly by the engine. A discovery village learns those too.
export const FORMULAS={...RECIPES,bread:['wood','wheat'],sled:['wood','stone']}
// Keep the original reference-mode assignments stable for earlier seeds.
const specialties = ['chowder','cordial','tart']
const starterGear=['cart','pump','mill','sword','axe','shield']
const equipment = Object.keys(RECIPES).filter(k=>!Object.hasOwn(MEALS,k))
const lesson = item => 'recipe:'+item
const teachable = (a,item) => Object.hasOwn(a.recipeSources?FORMULAS:RECIPES,item)
const knows = (a,item) => teachable(a,item) && a.recipes?.includes(item)
const owns = (a,item) => Object.hasOwn(a.inventory,item) && a.inventory[item]>0
// A sled is already attached to its owner in existing saves. It can be
// consumed as a part, but never appears as a second loose or tradable copy.
const hasPart=(a,item)=>owns(a,item) || (item==='sled' && a.sledRemaining>0)
export const canCraft=(a,item,installed)=>Object.hasOwn(FORMULAS,item) &&
  (!installed || FORMULAS[item].includes(installed)) && FORMULAS[item].every(k=>k===installed || hasPart(a,k))
export const recipeTier=item=>Object.hasOwn(FORMULAS,item)?1+Math.max(...FORMULAS[item].map(recipeTier)):0
export const formula = (item,discovery=false,w={}) => FORMULAS[item].join(' + ')+' = '+item+
  (!discovery && MEALS[item]?' (+'+foodEnergy(w,item)+' energy)':'')

export function initKnowledge(w,a) {
  if(w.discovery===true){
    a.recipes??=[]
    a.recipeSources??={}
  }else{
    const specialty = specialties[((w.seed ?? 0)+a.id)%specialties.length]
    a.recipes ??= ['porridge',specialty,...starterGear]
  }
  a.tips ??= []
}

// Keep the first evidence even if the same formula is heard again later.
export function learnFormula(a,item,source,time,by,post) {
  if(!teachable(a,item) || knows(a,item))return false
  a.recipes??=[]
  a.recipes.push(item)
  if(a.recipeSources)a.recipeSources[item]={source,time,life:a.lives,
    ...(by!=null?{by}:{}),...(post?{post}:{})}
  return true
}

export function knownFormulas(a) {
  return (a.recipes||[]).filter(item=>Object.hasOwn(FORMULAS,item)).map(item=>({
    item,ingredients:[...FORMULAS[item]],...a.recipeSources?.[item]
  }))
}

export function canOffer(a,item) {
  if (typeof item!=='string') return false
  if (item.startsWith('recipe:')) return !!knows(a,item.slice(7))
  return owns(a,item)
}

export function canReceive(a,item) {
  if (typeof item!=='string' || !item || item in Object.prototype) return false
  if (!item.startsWith('recipe:')) return !item.includes(':')
  const key = item.slice(7)
  return teachable(a,key) && !knows(a,key)
}

// Proximity, pack capacity after the swap, and both sides of the deal are
// checked together by the simulation before either leg of a trade is applied.
export function transfer(a,b,item,time,source='trade') {
  if (a===b || !canOffer(a,item) || !canReceive(b,item)) return false
  if (item.startsWith('recipe:')) {
    learnFormula(b,item.slice(7),source,time,a.id)
    if(time!=null)experience({time},b,'insight',a.name+' taught me to make '+item.slice(7)+'.')
  }
  else {
    take(a,item)
    put(b,item,'trade',time,a.id)
  }
  return true
}

function sighting(w,a,id,{distance,visible=canSee}) {
  let best, range=240
  const consider=(obj,kind)=>{
    if (id!=='tip' && id!==String(obj.id)) return
    const d=distance(a,obj)
    if (d>range || (w.discovery===true && !visible(w,a,obj))) return
    range=d
    best={id:obj.id,kind,type:obj.type,x:Math.round(obj.x),y:Math.round(obj.y),from:a.id,time:w.time}
  }
  for (const n of w.nodes) if (n.amount>0) consider(n,'resource')
  for (const b of w.beasts ?? []) if (b.health>0) consider(b,'threat')
  return best
}

function share(w,a,{item,target},api) {
  const fail=text=>api.reject(w,a,'Share failed. '+text)
  const visible=api.visible||canSee
  const peer=target && api.other(w,a,target)
  if (target && (!peer || (w.discovery===true && !visible(w,a,peer)))) return fail('Recipient unavailable.')
  const listeners=peer ? [peer] : w.agents.filter(b=>b!==a && b.alive &&
    (w.discovery===true?visible(w,a,b):api.distance(a,b)<240))
  if (!listeners.length) return fail('Nobody in earshot.')
  const recipe=item?.startsWith('recipe:') ? item.slice(7) : item
  const teaching=knows(a,recipe)
  const tip=!teaching && item && sighting(w,a,item,api)
  if (!teaching && !tip) return fail('Unknown recipe or no current sighting nearby.')
  const report=teaching ? formula(recipe,w.discovery===true,w) :
    'I saw '+tip.type+' at ('+tip.x+', '+tip.y+').'
  const text=a.name+(peer?' told '+peer.name:' announced')+' “'+report+'”'
  const recipients=[]
  for (const b of listeners) {
    initKnowledge(w,b)
    if (teaching) {
      if (!transfer(a,b,lesson(recipe),w.time,'shared')) continue
    } else {
      b.tips=[{...tip},...b.tips.filter(t=>t.id!==tip.id)].slice(0,8)
    }
    recipients.push(b.id)
    api.tie(a,b).talks++
    api.tie(b,a).talks++
    if (!peer) {
      api.record(w,b,text)
      heardEvent(w,b,'share',text,a)
    }
    api.observation(w,b,'From '+a.name+' · '+report)
  }
  if(peer && teaching && a.learning?.open)a.learning.open.finding='listener'
  if (!recipients.length) return fail('Already known to everyone listening.')
  api.speak(w,a,report)
  api.event(w,a,'share',text,peer,undefined,{recipients,knowledge:teaching?'recipe':tip.kind})
  return api.activity(w,a,teaching?'Sharing '+recipe:'Reporting '+tip.type,2.6)
}

export function exchangeAction(w,a,c,api) {
  if (c.action==='share') return share(w,a,c,api)
  const discover=c.action==='discover'
  const learning=w.discovery===true
  if (!discover && (c.action!=='craft' || (!learning && !Object.hasOwn(RECIPES,c.item)))) return null
  const fail=text=>api.reject(w,a,(discover?'Discovery':'Craft')+' failed. '+text)
  const book=learning?FORMULAS:RECIPES
  const installed=c.target && api.installedPart?.(w,a,c.target)
  if(c.target && !installed)return fail('I need to reach a fitted workshop.')
  const available=k=>!!k && (k===installed || hasPart(a,k))
  let item=c.item
  if(discover && (learning || c.want)){
    // Validate possession before the lookup. Guessing a product or missing
    // an ingredient must never tell the villager whether that recipe exists.
    if(installed && ![c.item,c.want].includes(installed))return fail('Missing ingredients.')
    if((learning || installed) && (c.item===c.want || !available(c.item) || !available(c.want)))
      return fail('Choose two different items in my pack.')
    const candidates=Object.keys(book)
    item=candidates.find(k=>c.item!==c.want && book[k].includes(c.item) && book[k].includes(c.want))
  }
  if(!discover && !knows(a,item))return fail('Recipe unknown.')
  if (!Object.hasOwn(book,item)) {
    if(learning){
      const evidence='I tried '+c.item+' + '+c.want+'. Nothing combined. I kept both items.'
      if(a.learning?.open)a.learning.open.finding='pair'
      experience(w,a,'blocked',evidence)
      return fail(evidence)
    }
    if(discover && c.item!==c.want && hasPart(a,c.item) && hasPart(a,c.want))
      experience(w,a,'blocked','I tried a combination but learned no recipe.')
    return fail('No such combination.')
  }
  if (discover && knows(a,item)) return fail('Recipe already known.')
  if (!canCraft(a,item,installed)) return fail('Missing ingredients.')
  if(installed && !api.upgradeWorkshop(w,a,c.target,installed,item))return fail('I need to reach a fitted workshop.')
  for (const k of book[item]){
    if(k===installed)continue
    if(k==='sled' && !owns(a,k)){
      a.sledRemaining=0
      if(a.preferredVehicle==='sled')delete a.preferredVehicle
    }
    else take(a,k)
  }
  if (discover) learnFormula(a,item,'discovered',w.time)
  if(installed)api.observation(w,a,'I fitted a '+item+' at '+c.target+'.')
  else if(item==='sled')a.sledRemaining=3000
  else put(a,item,'crafted',w.time)
  api.observation(w,a,(discover?'I discovered ':'I made ')+formula(item,learning,w)+'.')
  api.event(w,a,c.action,a.name+(discover?' discovered ':' made ')+item+'.')
  return api.activity(w,a,(discover?'Discovering ':'Making ')+item,3)
}

// A trade can complete a combination immediately, teach a missing specialty,
// or do both. Prefer a spare item to the only remaining half of a recipe.
function needs(a) {
  const wanted=new Set()
  for (const item of a.recipes) {
    if (equipment.includes(item) && owns(a,item)) continue
    const [x,y]=FORMULAS[item]
    if (hasPart(a,x)!==hasPart(a,y)) wanted.add(hasPart(a,x)?y:x)
  }
  return wanted
}

function bargain(w,a,peers,wanted,api) {
  const deals=[]
  for (const b of peers) {
    if (w.offers.some(o=>o.from===a.id && o.to===b.id || o.from===b.id && o.to===a.id)) continue
    const theirNeeds=needs(b)
    const goods=Object.keys(a.inventory), theirs=Object.keys(b.inventory)
    const toTeach=specialties.filter(k=>knows(a,k) && !knows(b,k)).map(lesson)
    const toLearn=specialties.filter(k=>knows(b,k) && !knows(a,k)).map(lesson)
    const target=String(b.id)
    const propose=(item,want)=>deals.push({action:'offer',item,want,target})
    for (const want of theirs.filter(k=>wanted.has(k))) {
      const keep=a.recipes.filter(k=>FORMULAS[k].includes(want)).flatMap(k=>FORMULAS[k])
      const spare=goods.filter(k=>a.inventory[k]>1 || !keep.includes(k))
      const pay=spare.filter(k=>theirNeeds.has(k))
      if (pay.length || spare.length) propose(api.pick(w,pay.length?pay:spare),want)
      if (toTeach.length && load(a)<capacity) propose(api.pick(w,toTeach),want)
    }
    if (toLearn.length) {
      const want=api.pick(w,toLearn)
      const pay=goods.filter(k=>theirNeeds.has(k))
      if (goods.length && load(b)<capacity) propose(api.pick(w,pay.length?pay:goods),want)
      if (toTeach.length) propose(api.pick(w,toTeach),want)
    }
  }
  if (deals.length) return api.pick(w,deals)
}

export function exchangeOptions(w,a,option,api) {
  // The discovery policy picks trials from its own observations. Do not
  // recommend guaranteed matches or silently look up nearby teachers.
  if(w.discovery===true)return
  const {openness,conscientiousness,extraversion,agreeableness}=a.traits
  for (const [item,parts] of Object.entries(RECIPES)) {
    if (equipment.includes(item) && owns(a,item)) continue
    if (!canCraft(a,item)) continue
    if (knows(a,item)) option(5+conscientiousness*.04,{action:'craft',item})
    else option(.6+openness*.035,{action:'discover',item:parts[0],want:parts[1]})
  }
  const wanted=needs(a)
  if (load(a)<capacity && wanted.size) {
    let best, range=360
    for (const n of w.nodes) {
      if (!n.amount || !wanted.has(n.type)) continue
      const d=api.distance(a,n)
      if (d<range) { best=n; range=d }
    }
    if (best) option((2+conscientiousness*.02)*Math.exp(-range/240),{action:'gather',target:best.id})
  }
  if (load(a)<capacity) {
    // Reports are snapshots. A picked-over or expired site won't attract a
    // villager forever, even if an old location remains in their notebook.
    const report=a.tips.find(t=>t.kind==='resource' && w.time-t.time<50 &&
      api.distance(a,t)<500 && w.nodes.some(n=>n.id===t.id && n.amount))
    if (report) option((.3+openness*.006)*Math.exp(-api.distance(a,report)/240),
      {action:'gather',target:report.id})
  }
  const peers=w.agents.filter(b=>b!==a && b.alive && api.distance(a,b)<380)
  if (!peers.length) return
  const deal=bargain(w,a,peers,wanted,api)
  if (deal) option(.6+extraversion*.013+(wanted.has(deal.want)?1.5:0),deal)
  if (a.speech) return
  const b=api.pick(w,peers)
  const target=api.distance(a,b)>=240 || api.random(w)<.6 ? String(b.id) : undefined
  const teach=specialties.filter(k=>knows(a,k) && !knows(b,k))
  if (teach.length) option(.15+agreeableness*.008,{action:'share',item:api.pick(w,teach),target})
  const tip=sighting(w,a,'tip',api)
  if (tip && !b.tips.some(t=>t.id===tip.id && w.time-t.time<45))
    option(.07+extraversion*.004,{action:'share',item:String(tip.id),target})
}

export function exchangePrompt(w,a) {
  if(w.discovery===true)return 'discover: item and want are two distinct goods in your pack. craft: item is an output from knownRecipes. share: item is a learned recipe or a sighting ID. You may offer a known lesson as recipe:<item>.'
  const known=a.recipes.map(item=>formula(item,false,w)).join(', ')
  const distance=b=>Math.hypot(a.x-b.x,a.y-b.y)
  const sellers=[]
  for (const meal of specialties) {
    if (knows(a,meal)) continue
    const b=w.agents.filter(p=>p.alive && p!==a && knows(p,meal))
      .sort((x,y)=>distance(x)-distance(y))[0]
    if (b) sellers.push([b.id,meal])
  }
  const tips=a.tips.slice(0,3).map(t=>[t.from,t.kind,t.id,t.type,t.x,t.y,Math.round(w.time-t.time)])
  return 'craft: item from known recipes, costs both inputs. '+known+'. '+
    'discover: item,want=held ingredients. Products and an active sled are valid ingredients. '+
    'share: item=known recipe or ID of source/live beast within 240, optional target (else heard within 240). '+
    'Either side of barter may use recipe:<product> (copy to new learner, no load).'+
    (sellers.length?' Teachers [id,meal] '+JSON.stringify(sellers)+'.':'')+
    (tips.length?' Reports [peer,kind,id,type,x,y,secondsAgo] '+JSON.stringify(tips)+'.':'')
}
