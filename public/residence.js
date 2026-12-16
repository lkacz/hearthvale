import {shelters,COTTAGE_CAPACITY} from './map.js'
import {inCompany} from './benefits.js'
import {gear} from './materials.js'
import {parameter} from './parameters.js'

export const HOME_PLEASURE=parameter(null,'homePleasure')
export const HOME_NIGHT_SAVING=parameter(null,'homeSaving')
const starter=Object.freeze({id:'s1',...shelters[0],complete:true})

// The starter cottage is shared map geometry. Store an address on each
// villager so a transfer is atomic and never affects another saved world.
function finished(w,id){
  if(id==='s1')return starter
  if(typeof id!=='string' || !/^h[1-9]\d*$/.test(id))return
  const indexed=w.houses?.[Number(id.slice(1))-1]
  const h=indexed?.id===id?indexed:w.houses?.find(h=>h.id===id)
  return h?.complete?h:undefined
}

export const homeOf=(w,a)=>a.homeId?finished(w,a.homeId):undefined
export const homeAddress=(w,a)=>{
  const h=homeOf(w,a)
  if(h)return {id:h.id,x:h.x,y:h.y}
}
export const homeLabel=id=>id==='s1'?'First cottage':'House '+id
export const residents=(w,id)=>w.agents.filter(a=>a.homeId===id)
export const vacancies=(w,id)=>finished(w,id)?Math.max(0,COTTAGE_CAPACITY-residents(w,id).length):0
export const homeRequest=c=>c.action==='rest' && (c.want==='home' || c.want==='leave')

// A place of residence lasts through journeys and rebirth. Three people
// can also shelter at a time, independently of who lives here.
export function assignHome(w,agentId,id){
  const a=Number.isSafeInteger(agentId) && w.agents[agentId]
  if(!a || a.id!==agentId || a.departed)return {error:'Choose a villager.'}
  if(id===null){
    if(!a.homeId)return {error:'This villager has no home.'}
  }else{
    if(!finished(w,id))return {error:'Choose a finished cottage.'}
    if(a.homeId===id)return {error:'This villager already lives here.'}
    if(!vacancies(w,id))return {error:'All resident places here are taken.'}
  }
  const previous=a.homeId
  if(id===null)delete a.homeId
  else a.homeId=id
  a.homeVersion=(a.homeVersion||0)+1
  return {ok:true,previous}
}

// Changing a home in the inspector costs no villager action. Commit the
// address and both records together, including when browser storage is full.
export function observerHome(w,agentId,id,save){
  const a=w.agents[agentId],version=a?.homeVersion
  const result=assignHome(w,agentId,id)
  if(result.error)return result
  const {previous}=result,events=w.events,memory=a.memory
  const text=id?a.name+' was assigned to '+homeLabel(id)+(previous?' from '+homeLabel(previous):'')+'.':
    a.name+' no longer lives in '+homeLabel(previous)+'.'
  w.events=[{time:w.time,agentId:null,type:'home',text},...events].slice(0,240)
  a.memory=[{time:w.time,text},...memory].slice(0,80)
  if(save?.()===false){
    if(previous)a.homeId=previous
    else delete a.homeId
    if(version)a.homeVersion=version
    else delete a.homeVersion
    w.events=events
    a.memory=memory
    return {error:'Could not save this change. The previous home assignment is unchanged.'}
  }
  return {ok:true,text}
}

export function passiveDrain(w,a,night,rest,inside){
  let base=parameter(w,'drain')
  if(rest)base*=parameter(w,'rest')/100
  if(inside)base*=parameter(w,'shelter')/100
  if(night)base*=parameter(w,'night')
  const camp=(night || rest) && (a.inventory?.tent || a.inventory?.pavilion ||
    w.agents?.some(b=>b.inventory?.pavilion>0 && inCompany(w,a,b)))
  const bag=a.inventory
  // Only the strongest aid in each category applies. Home savings are separate.
  if(night){
    const saving=Math.max(bag?.cloak || camp ? 40 : 0,
      bag?.prism ? gear.prism.night : 0,bag?.lantern ? gear.lantern.night : 0)
    base*=1-saving/100
  }
  if(rest){
    const saving=Math.max(camp ? 60 : 0,
      bag?.hammock ? gear.hammock.rest : 0,bag?.warmer ? gear.warmer.rest : 0)
    base*=1-saving/100
  }
  return night && homeOf(w,a)?base*(1-parameter(w,'homeSaving')/100):base
}
