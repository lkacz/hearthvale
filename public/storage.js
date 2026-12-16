import {take,put,packSize,fitsPack,CAPACITY} from './experience.js'
import {FOOD,MINERALS} from './exchange.js'
import {passable} from './land.js'
import {visible,knownPlace} from './visibility.js'
import {advancesGather} from './gather-rule.js'
import {tripCost} from './foresight.js'

const homeStores=[['Market chest',588,550],['East chest',1046,460],['Riverside chest',386,715]]
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const STORAGE_REACH=32
const withdrawalSeconds=1.3

// Earlier saves retain the person, time and owner on each deposited unit.
// Reconstruct only that person's own recorded private transactions once.
function migrateReceipts(w){
  for(const s of w.stores||[]){
    const deposits=new Map()
    for(const unit of s.slots||[]){
      const a=w.agents[unit.owner]
      if(!a || a.id!==unit.owner || unit.by!==a.id || !Number.isFinite(unit.stored) ||
          unit.stored<0 || unit.stored>w.time)continue
      if(!deposits.has(a))deposits.set(a,[])
      deposits.get(a).push(unit)
    }
    for(const [a,goods] of deposits){
      const records=a.receipts??=[]
      if(records.some(r=>r.id===s.id))continue
      records.push({id:s.id,x:s.x,y:s.y,mine:counts(goods),at:Math.max(...goods.map(u=>u.stored))})
    }
  }
  for(const a of w.agents)a.receipts?.sort((l,r)=>r.at-l.at)
  w.receiptVersion=1
}

export function prepareStorage(w){
  if(w.discovery && !w.receiptVersion)migrateReceipts(w)
  if(w.stores)return
  w.stores=homeStores.map(([name,x,y],i)=>{
    // A house in a pre-storage save might cover a new chest.
    for(let r=0;r<=300;r+=16)for(let k=0;k<16;k++){
      const dx=Math.round(x+r*Math.cos(k*Math.PI/8)),dy=Math.round(y+r*Math.sin(k*Math.PI/8))
      if(passable(w,dx,dy) && !w.houses.some(h=>Math.hypot(h.x-dx,h.y-dy)<95))
        return {id:'c'+(i+1),name,x:dx,y:dy,capacity:24,slots:[]}
    }
    return {id:'c'+(i+1),name,x,y,capacity:24,slots:[]}
  })
}

// Visiting a map tile or asking for an observation cannot create save data.
// Remote chests persist independently of loaded terrain once used.
export function chests(w,camps=w.camps){
  const list=[...w.stores]
  for(const p of camps){
    const id='c'+p.x+','+p.y
    if(!list.some(s=>s.id===id))
      list.push({id,x:p.x,y:p.y,name:'Camp chest',capacity:12,slots:[]})
  }
  return list
}
const allowed=(unit,a)=>unit.owner===a.id || unit.owner===null
function indexFor(s,a,item){
  const mine=s.slots.findIndex(u=>u.owner===a.id && u.item===item)
  return mine<0?s.slots.findIndex(u=>u.owner===null && u.item===item):mine
}

// After migration, only private transfers at the chest update the receipt.
// Observations never consult remote stock or availability of public gifts.
function keepReceipt(w,a,s){
  if(!w.discovery)return
  const mine=counts(s.slots.filter(unit=>unit.owner===a.id))
  const rest=(a.receipts||[]).filter(r=>r.id!==s.id)
  if(Object.keys(mine).length)rest.unshift({id:s.id,x:s.x,y:s.y,mine,at:w.time})
  if(rest.length)a.receipts=rest
  else delete a.receipts
}
export function storageReceipts(a,limit){
  return (a.receipts||[]).slice(0,limit).map(r=>({...r,mine:{...r.mine}}))
}

function knownChests(w,a){
  const known=chests(w).filter(s=>knownPlace(w,a,s,'storage'))
  // Empty camp chests unload with the terrain. Their remembered location
  // is still usable as a waypoint. Transfers always need a live chest.
  const places=a.learning?.places||[]
  const observations=(a.learning?.observations||[]).filter(o=>o.kind==='storage')
  for(const {id,x,y} of [...places,...observations]){
    if(id==='c'+x+','+y && !known.some(s=>s.id===id) && dist(a,{x,y})>STORAGE_REACH)
      known.push({id,x,y})
  }
  return known
}
export function storageTarget(w,a,c){
  const depositing=c.action==='store'
  if(!c.item || (depositing && (!Object.hasOwn(a.inventory,c.item) || a.inventory[c.item]<1)))
    return {error:'Choose an item in '+(depositing?'my pack.':'storage.')}
  if(!depositing && !fitsPack(a,c.item))return {error:'My pack is full.'}
  if(c.want && !(depositing && c.want==='public'))return {error:'Only deposits may use public sharing.'}
  const all=w.discovery?knownChests(w,a):chests(w)
  const possible=s=>depositing?s.slots.length<s.capacity:indexFor(s,a,c.item)>=0
  const s=c.target?all.find(s=>s.id===c.target):(w.discovery?all:all.filter(possible)).sort((p,q)=>dist(a,p)-dist(a,q))[0]
  if(!s || dist(a,s)>2400)return {error:'No eligible chest in travel range.'}
  // Knowing where a chest is gives no indication that a public donation
  // still exists or that someone else has filled the last slot.
  if(w.discovery){
    if(dist(a,s)>STORAGE_REACH)return {id:s.id,x:s.x,y:s.y}
    if(!visible(w,a,s))return {error:'I need to reach the chest.'}
  }
  if(!possible(s))return {error:depositing?'This chest is full.':'No accessible '+c.item+' here.'}
  return s
}

export function storageAction(w,a,c,api,receipt){
  const s=storageTarget(w,a,c)
  if(s.error || dist(a,s)>STORAGE_REACH)return api.reject(w,a,s.error||'I need to reach the chest.')
  const {item}=c
  if(c.action==='store'){
    const shared=c.want==='public'
    const {gatherFor,...unit}=take(a,item)
    if(receipt && gatherFor)receipt.gatherFor=gatherFor
    if(!w.stores.includes(s))w.stores.push(s)
    s.slots.push({...unit,owner:shared?null:a.id,by:a.id,stored:w.time})
    if(!shared)keepReceipt(w,a,s)
    // A public deposit is voluntary. A withdrawal might be from one's own
    // stock or from private supplies released when a villager left.
    api.event(w,a,'store',a.name+' stored '+item+' in '+s.name+' ('+s.id+')'+(shared?' for anyone.':' for later.'),
      undefined,undefined,{shared})
    return api.activity(w,a,'Storing '+item,1.3)
  }
  const [unit]=s.slots.splice(indexFor(s,a,item),1)
  if(unit.owner===null)put(a,item,'shared',w.time,unit.by)
  else {
    put(a,item,unit.source,unit.time,unit.from)
    keepReceipt(w,a,s)
  }
  if(!s.slots.length && s.id.includes(','))w.stores=w.stores.filter(x=>x!==s)
  api.event(w,a,'withdraw',a.name+' withdrew '+item+' from '+s.name+' ('+s.id+').')
  return api.activity(w,a,'Withdrawing '+item,withdrawalSeconds)
}

export function counts(slots){
  const result={}
  for(const u of slots)result[u.item]=(result[u.item]||0)+1
  return result
}

export function storageSnapshot(w,a){
  const all=chests(w).sort((p,q)=>dist(a,p)-dist(a,q))
  if(w.discovery)return all.filter(s=>visible(w,a,s)).map(({id,x,y})=>({id,xy:[x,y]}))
  return all.filter((s,i)=>i<4 || s.slots.some(u=>u.owner===a.id)).map(s=>({
    id:s.id,xy:[s.x,s.y],free:s.capacity-s.slots.length,
    mine:counts(s.slots.filter(u=>u.owner===a.id)),public:counts(s.slots.filter(u=>u.owner===null))
  }))
}

export function storedMeal(w,a,night,api,score){
  if(w.discovery || packSize(a)>=CAPACITY)return
  const near=chests(w).filter(s=>dist(s,a)<180).sort((p,q)=>dist(a,p)-dist(a,q))
  for(const s of near){
    const meal=s.slots.filter(u=>allowed(u,a) && FOOD[u.item]).map(u=>({item:u.item,score:score(s,u.item)}))
      .filter(u=>Number.isFinite(u.score)).sort((p,q)=>q.score-p.score)[0]
    if(!meal)continue
    // At arm's reach even a collapsed villager can retrieve a meal.
    if(dist(s,a)>STORAGE_REACH){
      const path=api.route(w,a,s)
      if(!path || a.energy<=tripCost(w,a,path,night,api,withdrawalSeconds).cost)continue
    }
    return {action:'withdraw',item:meal.item,target:s.id}
  }
}

export function storageOptions(w,a,option){
  if(w.discovery)return
  const size=packSize(a),care=a.traits.conscientiousness/100
  if(!size && !w.stores.some(s=>s.slots.length))return
  const deliveries=w.constitution.active.filter(p=>p.rule.criteria?.gather?.store)
  const pending=deliveries.length?Object.keys(a.inventory).filter(item=>
    deliveries.some(p=>advancesGather(p,a,{action:'store',item}))):[]
  for(const s of chests(w)){
    const d=dist(s,a)
    if(d>290 && (!pending.length || d>900))continue
    const weight=Math.exp(-d/175)
    if(s.slots.length<s.capacity)for(const item of pending)
      option(weight*(2+care),{action:'store',target:s.id,item},s)
    if(d>290)continue
    if(s.slots.length<s.capacity && size>=3){
      const bag=Object.keys(a.inventory).sort((p,q)=>a.inventory[q]-a.inventory[p])
      const item=bag.find(k=>a.inventory[k]>1) || bag.find(k=>!FOOD[k] && ['wood','stone','fiber','crystal',...MINERALS].includes(k))
      if(item){
        if(!pending.includes(item))option(weight*(size===CAPACITY?5:1.2)*(.6+care),{action:'store',target:s.id,item},s)
        if(a.inventory[item]>1)option(weight*.6*a.traits.agreeableness/100,{action:'store',target:s.id,item,want:'public'},s)
      }
    }
    if(size>=CAPACITY || size>3)continue
    for(const item of new Set(s.slots.filter(u=>allowed(u,a)).map(u=>u.item))){
      if(a.inventory[item])continue
      const need=FOOD[item]?a.energy<68:((item==='wood' && a.inventory.stone) || (item==='stone' && a.inventory.wood))
      option(weight*(need?2.5:.14),{action:'withdraw',target:s.id,item},s)
    }
  }
}

export const storageRules='store or withdraw: item, target=chest ID (omit for nearest eligible). Walk there and transfer 1 physical unit. Storage is private across lives. Optional want=public on store lets anyone take that item. See storage for space and accessible stock. Village chests hold 24 units, camp chests 12.'
