// Compare the same starting cohort under different rules. No save files,
// connections or model turns. Each line is a complete JSON result.
import {parseArgs} from 'node:util'
import {createWorld,step} from '../public/sim.js'
import {startDemo} from '../public/control.js'
import {feelings} from '../public/experience.js'
import {worldPresets,presetMatrix} from '../public/world-presets.js'
import {socialStats} from '../public/social.js'

const usage='node tools/preset-trials.js [seed=77] [count=10] [seconds=480] [step=0.05]\n'+
  'Options: --seed N --count N --seconds N --step N --preset ID (repeatable) or --matrix (2 × 2)'
const {values,positionals}=parseArgs({allowPositionals:true,options:{
  seed:{type:'string'},count:{type:'string'},seconds:{type:'string'},step:{type:'string'},
  preset:{type:'string',multiple:true},matrix:{type:'boolean'},help:{type:'boolean',short:'h'}
}})
if(values.help){console.log(usage);process.exit(0)}
const seed=Number(values.seed??positionals[0]??77)
const count=Number(values.count??positionals[1]??10)
const seconds=Number(values.seconds??positionals[2]??480)
const increment=Number(values.step??positionals[3]??.05)
const ticks=Math.ceil(seconds/increment)
if(positionals.length>4 || !Number.isInteger(seed) || seed<0 || seed>0xffffffff ||
   !Number.isSafeInteger(count) || count<1 || !Number.isFinite(seconds) || seconds<=0 ||
   !Number.isFinite(increment) || increment<=0 || !Number.isSafeInteger(ticks) || ticks<1)
  throw new Error(usage)
for(const id of values.preset||[])if(!worldPresets.some(p=>p.id===id))
  throw new Error('Unknown preset '+id+'. Choose from '+worldPresets.map(p=>p.id).join(', '))

if(values.matrix && values.preset)throw new Error('Choose --matrix or --preset.\n'+usage)
for(const preset of values.matrix?presetMatrix.flat():worldPresets){
  if(values.preset && !values.preset.includes(preset.id))continue
  const w=createWorld({seed,count,discovery:true,parameters:preset.values})
  startDemo(w)
  let suffering=0,pleasure=0,energy=0
  // Like the Scribe, include everyone, even between lives. Weight samples
  // by elapsed simulation time so a shorter final tick counts proportionally.
  for(let i=0;i<ticks;i++){
    const dt=Math.min(increment,seconds-i*increment)
    if(dt<=0)break
    step(w,dt)
    for(const a of w.agents){
      const mood=feelings(w,a)
      suffering+=dt*mood.suffering
      pleasure+=dt*mood.pleasure
      energy+=dt*a.energy
    }
  }
  const mean=total=>Number((total/(count*seconds)).toFixed(2))
  const events=k=>w.agents.reduce((n,a)=>n+(a.stats.counts[k]||0),0)
  // Personal distance records advance only by walking farther from the
  // well. Rebirths, crowd displacement and repeat visits add no distance.
  const explorationPx=Math.round(w.agents.reduce((n,a)=>n+(a.exploration?.extension||0),0))
  const {personHours,all,pro,coop,anti,other}=socialStats(w.social.total)
  console.log(JSON.stringify({preset:preset.id,seed,count,seconds,step:increment,
    avgSuffering:mean(suffering),avgPleasure:mean(pleasure),avgEnergy:mean(energy),
    deaths:events('death'),explorationPx,reads:events('read'),publications:events('publish'),
    discoveries:events('discover'),gifts:events('gift'),trades:events('trade'),
    thefts:events('theft'),votes:events('vote'),houses:events('house'),
    social:{personHours,all,pro,coop,anti,other}}))
}
