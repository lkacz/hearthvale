import test from 'node:test'
import assert from 'node:assert/strict'
import {civicChoices} from '../public/local-council.js'
import {learnChoice} from '../public/learner.js'
import {createWorld,decide,step} from '../public/sim.js'
import {discoveryView} from '../public/discovery.js'
import {selectLanguage} from '../public/language.js'
import {t} from '../public/i18n.js'

const procedures={
  propose:'Target gather/eat/steal/give/read/guard.',require:'Target read, give.',
  nominate:'Choose one of travel/rest/meals.',charter:'Choose a voluntary action.'
}
const common={id:2,health:90,energy:65,observations:[{kind:'council',procedures}]}
const read={action:'read',count:3,successes:3,meanEnergy:4,meanHealth:0,meanPleasure:12,meanSuffering:0}
const report={action:'read',author:1,count:2,energy:4,health:0,pleasure:12,suffering:0,trust:.9}
// Enumerate alternatives before competition with movement, food and all other
// actions. Only the integrated learner can choose a candidate for execution.
function options(records=[],rumors=[],view={},book={},draw=()=>.5){
  const result=[]
  const opinion=id=>view.opinions?.find(p=>p.id===id)?.score/100||0
  civicChoices({...common,...view},records,opinion,book,(score,command)=>{
    assert.ok(Number.isFinite(score))
    if(command.text)assert.ok(command.text.length<=160)
    result.push(command)
  },draw,{kindness:.65,care:.4,alarm:.1,rumors,costOf:()=>0,incentive:()=>({cost:0,gain:0})})
  return result
}

test('a pleasant reading is not itself a reason to compel everyone else to read',()=>{
  assert.deepEqual(options([read]),[])
  assert.deepEqual(options([read],[{...report,author:2}]),[])
  assert.deepEqual(options([read],[{...report,trust:0}]),[])
  assert.deepEqual(options([read],[report],{observations:[]}),[])
  const supported=options([read],[report,report])
  const obligation=supported.find(c=>c.action==='require')
  assert.equal(obligation.target,'read')
  assert.match(obligation.text,/gains ×1 and losses ×0/)
  assert.match(obligation.text,/\+12 pleasure/)
  assert.ok(supported.some(c=>c.target==='charter' && c.item==='read'))
  const mixed=options([read],[report,{...report,author:3,energy:-4,pleasure:-3}])
  assert.ok(mixed.some(c=>c.target==='charter'))
  assert.ok(mixed.every(c=>c.action!=='require'))
  const legacy={...read,count:25,moodCount:2,meanEnergy:0}
  assert.ok(options([legacy],[report]).every(c=>c.action!=='require'))
})

test('a generated proposal and dissenting vote are legal commands with localized personal evidence',()=>{
  const w=createWorld({count:3,seed:77,discovery:true})
  for(const a of w.agents)a.controlled=true
  step(w,0)
  const proposal=options([read],[report]).find(c=>c.action==='require')
  assert.ok(decide(w,2,proposal))
  const view=discoveryView(w,w.agents[0],false)
  view.learning.results=[{...read,meanEnergy:-20,meanPleasure:-5}]
  const choices={}
  learnChoice(view,choices)
  const vote=choices.constitution.command
  assert.equal(vote.want,'no')
  assert.match(vote.text,/-20 energy/)
  assert.ok(decide(w,0,vote))
  const voluntary=options([read],[report]).find(c=>c.target==='charter')
  selectLanguage('pl',false)
  try{
    assert.match(t('“'+proposal.text+'”'),/Czytanie w bibliotece \(3 próby\) · średnio \+4 energii/)
    assert.match(t(vote.text),/-20 energii/)
    assert.equal(t(voluntary.name),'Nagroda za czytanie w bibliotece')
    assert.ok(!t(proposal.text).includes('gains'))
  }finally{selectLanguage('en',false)}
})

test('only a matching account can persuade an undecided voter and testimony never overwrites their experience',()=>{
  const pending={id:'p1',myVote:'open',action:'read',required:true,author:1}
  const choice=(reason,records=[])=>options(records,[],{}, {pending:[{...pending,reason}]})[0]
  const negative=options([{...read,meanEnergy:-16,meanHealth:-8}]).find(c=>c.target==='read')
  assert.equal(choice(negative.text).want,'no')
  assert.equal(choice(negative.text,[read]).want,'yes')
  assert.equal(choice(negative.text.replace('reading','eating')).want,choice('vote no').want)
})

test('losses, cooperation and trust support different initiatives without disclosing another inventory',()=>{
  const relations={opinions:[{id:1,score:-65},{id:4,score:61}],exchanges:{
    1:{robbed:{count:1,item:'stone'}},4:{guarded:{count:2}}
  }}
  const candidates=options([],[],relations)
  assert.ok(candidates.some(c=>c.target==='steal'))
  assert.ok(candidates.some(c=>c.action==='nominate' && c.target==='4'))
  assert.ok(candidates.some(c=>c.target==='charter' && c.item==='guard'))
  const prior={id:'p2',holder:1,name:'Guide',author:4}
  const recall=options([],[],relations,{titles:[prior]})
  assert.ok(recall.some(c=>c.action==='repeal' && c.target==='p2'))
  const safe=options([],[],relations,{active:[{id:'p3',action:'guard',divine:true}]})
  assert.ok(!safe.some(c=>c.target==='p3'))
  selectLanguage('pl',false)
  try{
    for(const c of candidates)assert.doesNotMatch(t(c.text),/trust|contacts/)
    assert.match(t(candidates.find(c=>c.action==='nominate').name),/Przedstawiciel/)
  }finally{selectLanguage('en',false)}
})

test('ordinary carrying costs are not a basis for a blanket ban, while persistent damage can motivate a narrow proposal',()=>{
  const trip={action:'gather',item:'stone',count:5,successes:5,meanEnergy:-8}
  assert.ok(options([trip]).every(c=>c.action!=='propose'))
  const losses={...trip,meanHealth:-6}
  const narrow=options([losses]).find(c=>c.action==='propose')
  assert.equal(narrow.target,'gather')
  assert.equal(narrow.item,'stone')
  const duplicate=options([losses],[],{}, {pending:[{author:2}]})
  assert.deepEqual(duplicate,[])
})

test('one visible contribution can inspire distinct benefits, without a preset occupation for a villager',()=>{
  const view={witnessed:[{who:4,action:'publish'}],opinions:[{id:4,score:62}]}
  const variants=[0,.49,.99].map(value=>options([],[],view,{},()=>value).find(c=>c.action==='nominate'))
  assert.ok(variants.every(c=>c.target==='4' && c.name==='Delegate for writing' && c.name.length<=32))
  assert.equal(new Set(variants.map(c=>c.want)).size,3)
  const titles=[{holder:4,name:'Another office'}]
  assert.ok(!options([],[],view,{titles}).some(c=>c.action==='nominate'))
})
