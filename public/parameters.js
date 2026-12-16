import {decisionParameters,actionParameters} from './decision-parameters.js'
import {moodParameters} from './mood-parameters.js'
import {physicalParameters} from './physical-parameters.js'
import {bondParameters,conflictParameters} from './bond-parameters.js'

// Per-village coefficients. Missing keys retain the original physics, including
// worlds saved before the controls were introduced. A zero is a valid override.
const range=(base,min,max,step=1)=>Object.freeze({base,min,max,step})
export const parameters=Object.freeze({
  travel:range(3.2,0,20,.1),
  load:range(8,0,50),
  speed:range(46,10,100),
  drain:range(.32,0,3,.01),
  night:range(1.6,0,5,.1),
  rest:range(30,0,100),
  shelter:range(45,0,100),
  work:range(1,0,8,.1),
  exhaustion:range(4,0,20,.1),
  healing:range(1,0,10,.1),
  restHealing:range(2,0,15,.1),
  threshold:range(35,0,100),
  shock:range(8,0,50),
  shockSeconds:range(6,0,30),
  respawn:range(8,0,120),
  rebirth:range(66,1,100),
  nutrition:range(100,10,300,5),
  growth:range(100,0,500,5),
  nightGrowth:range(50,0,300,5),
  wildlife:range(100,0,300,5),
  web:range(3,0,25),
  ...decisionParameters,...actionParameters,...moodParameters,...physicalParameters,
  ...bondParameters,...conflictParameters
})
export function parameter(w,key){
  const rule=parameters[key]
  const value=w?.parameters?.[key]
  return Number.isFinite(value) && value>=rule.min && value<=rule.max ? value : rule.base
}
export function normalizeValue(key,value){
  if(!Object.hasOwn(parameters,key)||!Number.isFinite(value))return
  const {min,max,step}=parameters[key]
  return Number((Math.round(Math.max(min,Math.min(max,value))/step)*step).toFixed(2))
}
export function overrides(values){
  const out={}
  for(const [key,rule] of Object.entries(parameters)){
    const value=normalizeValue(key,values?.[key])
    if(value!=null && value!==rule.base)out[key]=value
  }
  return out
}
export function setParameters(w,values){
  const updated=overrides(values)
  if(Object.keys(updated).length)w.parameters=updated
  else delete w.parameters
}
