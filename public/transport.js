// A fitted vehicle is still its owner's property. A count in inventory
// remains usable for gifts, deposits, theft and crafting; never copy it.
export const transport=Object.freeze({caravan:.3,bicycle:.35,wagon:.4,cart:.5,hoist:.5,crane:.5,chariot:.6,pavilion:.6})
export const bicycleSpeed=1.5
const priority=Object.keys(transport).sort((a,b)=>transport[a]-transport[b])
export const bestRig=a=>priority.find(k=>a.inventory?.[k]>0)
export function availableVehicles(a){
  const options=priority.filter(k=>a.inventory?.[k]>0)
  if(a.sledRemaining>0)options.push('sled')
  return options
}
export function vehicle(a){
  const chosen=a.preferredVehicle
  if(chosen==='sled'?a.sledRemaining>0:chosen && Object.hasOwn(transport,chosen) && a.inventory?.[chosen]>0)return chosen
  return bestRig(a) || (a.sledRemaining>0?'sled':undefined)
}
// Only a visible mount is public. Do not expose spare goods or remaining
// sled range to other villagers.
export const mountedVehicle=a=>a.energy>0 && !a.action?.startsWith('Rest')?vehicle(a):undefined
export function preferVehicle(a,id){
  if(id===undefined)delete a.preferredVehicle
  else if(availableVehicles(a).includes(id))a.preferredVehicle=id
  else return false
  return true
}
export function useSled(a,distance){
  if(a.sledRemaining>0 && vehicle(a)==='sled'){
    a.sledRemaining=Math.max(0,a.sledRemaining-distance)
    if(!a.sledRemaining && a.preferredVehicle==='sled')delete a.preferredVehicle
  }
}

// A manually chosen sled may wear out halfway through a tick. The rest
// of that tick uses the next vehicle, including the bicycle's speed.
export function cyclingAfter(a){
  if(!a?.inventory?.bicycle)return Infinity
  const rig=vehicle(a)
  if(rig==='bicycle')return 0
  return rig==='sled' && bestRig(a)==='bicycle'?a.sledRemaining:Infinity
}
