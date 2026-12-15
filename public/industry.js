import {ALTAR,shelters,cottageAt,roomFor} from './map.js'
import {take,put,packSize,CAPACITY} from './experience.js'
import {FOOD} from './exchange.js'
import {visible,knownPlace} from './visibility.js'
import {chunk} from './frontier.js'

export const fittings=['mill','pump']
export const altarReach=32
export const pumpRadius=430
const millRadius=430,bakeInterval=60
const offerings=new Set(['crystal','amber','pearl'])
const meals=Object.keys(FOOD).filter(k=>k!=='water')
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const starter={id:'s1',...shelters[0],complete:true}
const building=(w,id)=>id==='s1'?starter:w.houses.find(h=>h.id===id)
export const deviceAt=(w,id)=>fittings.find(k=>w.workshops?.[id]?.[k])

// The streaming buffer includes unseen terrain. Keep the old table for
// places people have actually visited, remembered or harvested. Upgrade
// unobserved, pristine tiles in place without moving a single node.
export function prepareEconomy(w){
  if(w.economyVersion===2)return
  const legacy=new Set(Object.keys(w.sleeping||{}))
  const preserve=id=>{
    const zone=/^r(-?\d+,-?\d+):/.exec(id)?.[1]
    if(zone)legacy.add(zone)
  }
  for(const a of w.agents){
    for(const p of [...(a.learning?.places||[]),...(a.tips||[]),...(a.learning?.observations||[])])preserve(p.id)
    for(const id of Object.keys(a.learned||{}))preserve(id)
    preserve(a.pending?.command?.target)
    if(w.live){
      const key=Math.floor(a.x/512)+','+Math.floor(a.y/512)
      if(w.live.includes(key))legacy.add(key)
    }
  }
  const buffered=w.nodes.filter(n=>n.zone && !n.dropped)
  for(const n of buffered)if(n.amount<n.max || w.agents.some(a=>visible(w,a,n)))legacy.add(n.zone)
  for(const n of buffered)if(!legacy.has(n.zone)){
    const tile=chunk(w.seed,...n.zone.split(',').map(Number))
    const next=tile.resources[n.id.split(':')[1]]
    if(next && next.x===n.x && next.y===n.y)n.type=next.type
  }
  if(legacy.size)w.legacyRegions=Object.fromEntries([...legacy].map(key=>[key,true]))
  w.economyVersion=2
}

// Only visible objects or personally remembered locations can be targeted.
// The existence of a private recipe or the contents of the altar never
// influence which actions are available to a villager.
export function placement(w,a,target){
  const site=target===ALTAR.id?ALTAR:building(w,target)
  if(!site || (w.discovery && !knownPlace(w,a,site,site===ALTAR?'landmark':'cottage')))return
  return site
}

export function placeItem(w,a,c,api){
  const {item,target}=c
  if(target && target!==ALTAR.id){
    const house=building(w,target)
    if(!house || !house.complete || !roomFor(w,house,a) || distance(a,house)>40 ||
      !visible(w,a,house))return api.reject(w,a,'I need to reach a finished cottage.')
    if(!fittings.includes(item))return api.reject(w,a,'That item does not fit the workshop.')
    if(deviceAt(w,target))return api.reject(w,a,'This cottage already has a device.')
    take(a,item)
    w.workshops??={}
    w.workshops[target]={[item]:{builder:a.id,time:w.time,uses:0}}
    api.event(w,a,'drop',a.name+' fitted a '+item+' at '+target+'.',null,item)
    api.observation(w,a,'I fitted a '+item+' at '+target+'.')
    return api.activity(w,a,'Installing '+item,4)
  }
  const near=distance(a,ALTAR)<=altarReach && visible(w,a,ALTAR)
  if(target && !near)return api.reject(w,a,'I need to reach the landmark.')
  if(!near || !offerings.has(item))return
  take(a,item)
  a.health=a.energy=100
  api.recovered(w,a,api)
  const empty=CAPACITY-packSize(a)
  for(let i=0;i<empty;i++)put(a,api.pick(w,meals),'altar',w.time)
  w.altar={count:(w.altar?.count||0)+1,lastAt:w.time}
  if(a.learning?.open)a.learning.open.trial.target=ALTAR.id
  api.event(w,a,'drop',a.name+' placed '+item+' on the altar.',null,item)
  api.observation(w,a,'I placed '+item+' on the altar. My health and energy reached 100. My pack filled with food.')
  return api.activity(w,a,'At the altar',2)
}

export function millGrain(w,a,api){
  const house=cottageAt(w,a)
  if(!house)return
  const id=house.id||'s1'
  const mill=w.workshops?.[id]?.mill
  if(!mill || !roomFor(w,house,a) || packSize(a)>=CAPACITY)return
  put(a,'bread','mill',w.time)
  mill.uses++
  api.event(w,a,'mill',a.name+' received bread from the mill at '+id+'.',null,'bread')
  api.observation(w,a,'I ate wheat at '+id+' and the mill gave me bread.')
}

// Each mill has one public tray at its door. Process a real unit of local
// grain only when the tray is empty. Competing mills see the new field
// stock immediately, and cannot use the last unit or a villager's goods.
export function bakeSurplus(w){
  if(!w.workshops)return
  for(const [id,{mill}] of Object.entries(w.workshops)){
    if(!mill || w.time-(mill.lastBake??mill.time)<bakeInterval)continue
    const house=building(w,id)
    if(!house?.complete || w.nodes.some(n=>n.millId===id && n.amount))continue
    let field
    for(const n of w.nodes){
      if(n.dropped || n.type!=='wheat' || n.amount<2 || distance(house,n)>millRadius)continue
      if(!field || n.amount>field.amount)field=n
    }
    if(!field)continue
    field.amount--
    mill.lastBake=w.time
    mill.uses++
    w.nodes.push({id:'d'+(++w.serial),x:house.x,y:house.y,type:'bread',amount:1,max:1,
      dropped:true,millId:id})
  }
}

// Installed machines do not stack. Look them up once per batch of growth,
// never once per resource per villager.
export function activePumps(w){
  if(!w.workshops)return []
  const list=[]
  for(const [id,slot] of Object.entries(w.workshops)){
    if(!slot.pump)continue
    const house=building(w,id)
    if(house?.complete)list.push({house,pump:slot.pump})
  }
  return list
}

export function pumpFor(pumps,n){
  if(!pumps.length || n.type==='water' || !Object.hasOwn(FOOD,n.type))return
  return pumps.find(({house})=>(house.x-n.x)**2+(house.y-n.y)**2<=pumpRadius**2)?.pump
}
