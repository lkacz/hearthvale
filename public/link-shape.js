// The local helper accepts only the game's decision format. This checks the
// envelope and rule text, not the truth of observations. All world data,
// including books and speech, still enters an isolated, tool-free turn.
import {createWorld,promptFor} from './sim.js'
import {overrides} from './parameters.js'
import {formula,FORMULAS} from './exchange.js'
import {shelters} from './map.js'
import {nightInstructions} from './night.js'
import {meaningRules} from './meaning.js'
import {habitRules} from './sequences.js'
import {legacyConflict} from './bridge-format.js'

const marker='\nWorld data\n'
const templates=new Map()
const english=s=>s.replace(' in Polish.',' in English.')
const split=s=>english(s).split('\n')
// Fetch the fixed text from the installed engine once per mode. No visitor
// save or model call is involved. Include every conditional discovery hint.
function template(discovery,settings){
  // Rebuild only from validated numeric coefficients. Never accept arbitrary
  // rule text from a paired site or cache every intermediate slider value.
  const key=JSON.stringify(settings)
  const previous=templates.get(discovery)
  if(previous?.key===key)return previous
  const world=createWorld({count:1,seed:71,discovery,parameters:settings}),a=world.agents[0]
  const recipes=new Set(Object.keys(FORMULAS).map(item=>formula(item,false,world)))
  const rules=()=>split(promptFor(world,0,{habits:false}).split(marker)[0])
  a.recipes=[]
  world.beasts=[]
  const fixed=rules(),optional=new Set([habitRules])
  if(discovery){
    Object.assign(a,shelters[0],{recipes:['porridge'],sledRemaining:1,inventory:{mill:1}})
    a.learning.places.push({type:'landmark'})
    world.workshops={s1:{mill:true}}
    for(const hint of rules().slice(fixed.length))optional.add(hint)
  }
  const result={key,fixed,optional,recipes}
  templates.set(discovery,result)
  return result
}

// In reference mode two rule lines interpolate learned recipes, typed
// sighting/teacher tuples, creature and guard IDs and time remaining.
function stripFacts(line,recipes){
  return line.replace(/^(craft: item from known recipes, costs both inputs\. )(.+?)(?=\. discover: )/,
    (original,prefix,list)=>list.split(', ').every(value=>recipes.has(value))?prefix:original)
    .replace(/ Teachers \[id,meal\] \[[\w\[\]",-]+\]\./,'')
    .replace(/ Reports \[peer,kind,id,type,x,y,secondsAgo\] \[[\w\[\]",:-]+\]\./,'')
    .replace(/\. Fleeing \[[\w",:-]+\]/,'')
    .replace(/\. Webbed for \d+s \(25% slower\)/,'')
    .replace(/(\[id,type,x,y,hp,pursuing\]|\[id,protecting,seconds\]) \[[\w\[\]",:-]*\]/g,'$1 []')
}
const record=v=>v!==null && typeof v==='object' && !Array.isArray(v)
export function validVillageTurn(turn,format){
  try{
    if(!record(turn) || Object.keys(turn).some(k=>!['prompt','meaningOptions','nightReview'].includes(k)))return false
    const {prompt,meaningOptions,nightReview=false}=turn
    if(typeof prompt!=='string' || prompt.length>262144)return false
    const [head,json,...extra]=prompt.split(marker)
    if(!json || extra.length)return false
    const v=JSON.parse(json)
    if(!record(v) || !Number.isSafeInteger(v.id) || v.id<0 || typeof v.name!=='string' ||
      !Number.isSafeInteger(v.life) || !Number.isFinite(v.health) || !Number.isFinite(v.energy) ||
      !Array.isArray(v.xy) || v.xy.length!==2 || !v.xy.every(Number.isFinite) ||
      ![v.inventory,v.constitution,v.library,v.feelings,v.pack].every(record) || !Array.isArray(v.tools))return false
    const discovery=record(v.traits)
    if(discovery ? !record(v.clock) || !Array.isArray(v.knownRecipes) :
      !record(v.inheritedPercentiles) || !Array.isArray(v.nodes_id_type_x_y_qty))return false
    if(nightReview!==!!v.nightReview || meaningOptions!==v.meaning?.due?.experiences?.length)return false
    if(meaningOptions!==undefined && (!Number.isInteger(meaningOptions) || meaningOptions<1 || meaningOptions>8))return false
    const lines=split(head)
    const night=nightReview?nightInstructions({nights:{pending:[v.nightReview.night],entries:[]}},
      {clock:v.clock??v}):[]
    const meaning=meaningOptions?[meaningRules]:[]
    const suffix=discovery?[...night,...meaning]:[...meaning,...night]
    if(format===4)suffix.push(legacyConflict)
    while(suffix.length)if(lines.pop()!==suffix.pop())return false
    const settings=overrides(v.parameters)
    if(v.parameters!==undefined && (discovery || !record(v.parameters) ||
        Object.keys(v.parameters).some(k=>!Object.hasOwn(settings,k) || v.parameters[k]!==settings[k])))return false
    const {fixed,optional,recipes}=template(discovery,settings)
    const remaining=new Set(optional)
    const required=lines.filter(line=>!remaining.delete(line))
    return required.length===fixed.length && required.every((line,i)=>
      (discovery || i<fixed.length-2?line:stripFacts(line,recipes))===fixed[i])
  }catch{return false}
}
