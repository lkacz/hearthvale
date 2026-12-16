import {parameter} from './parameters.js'
import {packSize as pack} from './experience.js'

// The journal is separate from conversations and action selection. Descriptions
// of local choices use no random draws, and never enter a model's observation.
const place = p => '('+Math.round(p.x)+', '+Math.round(p.y)+')'
const amount = n => Number(n.toFixed(2))
const plural = (n,word) => n+' '+word+(n===1?'':'s')
const clip=(text,n)=>typeof text==='string'?Array.from(text.trim()).slice(0,n).join('').replace(/\p{Cs}/gu,''):''

function write(w,a,kind,source,text,model) {
  const message=clip(text,240)
  if(!message)return
  const journal=a.journal??=[]
  const entry={time:w.time,life:a.lives,kind,source,text:message}
  if(model)entry.model=model
  journal.unshift(entry)
  if(journal.length>48)journal.pop()
}
export function observation(w,a,text) {
  write(w,a,'insight','Observed',text)
}
export function recollection(w,a,text) {
  write(w,a,'thought','Memory',text)
}
export function intention(w,a,text,source) {
  write(w,a,'plan',source,text)
}
export function trialThought(w,a,text) {
  write(w,a,'thought','Local',text)
}
// Store only the author's submitted ideas and forecasts. A journal entry
// may be for observers, from a demonstration or a quote by somebody else.
function personalRecord(w,a,key,text,limit){
  const entry={time:w.time,life:a.lives,text}
  a[key]=[entry,...(a[key]||[]).filter(e=>e.text!==text)].slice(0,limit)
}
export function modelJournal(w,a,{reflection,insight,model,forecast}) {
  write(w,a,'thought','Codex',reflection,model)
  write(w,a,'insight','Codex',insight,model)
  // Carry the villager's own recent hypotheses forward, even past respawn.
  const belief=clip(insight,200),prediction=clip(forecast,180)
  if(belief){
    a.beliefHistory??=(a.hypotheses||[]).map(text=>({text}))
    personalRecord(w,a,'beliefHistory',belief,24)
    a.hypotheses=[belief,...(a.hypotheses||[]).filter(old=>old!==belief)].slice(0,3)
  }
  if(prediction)personalRecord(w,a,'forecastHistory',prediction,12)
}

export function localThought(w,a,c,inside,night,risk) {
  const {action,item,target,name}=c
  const peer=w.agents[Number(target)]
  const offer=w.offers.find(o=>o.to===a.id && o.from===peer?.id)
  const energy=Math.round(a.energy)
  let line
  switch(action) {
    case 'build':line='I’ll use wood and stone to start a house near '+place(c)+'.';break
    case 'work':line='I’ll put another shift into house '+target+'.';break
    case 'publish':line=target?'I’ll reply to this library post.':'I’ll leave a post in the library.';break
    case 'read':line='I’ll read the library entry '+target+'.';break
    case 'gather': {
      const n=w.nodes.find(n=>n.id===target)
      if(!n)return
      const past=a.learned[n.id]||0
      const history=past>0?'I’ve found '+n.type+' here before. ':past<0?'I’ve missed out here before. ':
        n.amount===1?'There’s only one left. ':''
      const distance=Math.round(Math.hypot(n.x-a.x,n.y-a.y))
      const purpose=n.type==='wood'?'I can use wood for cooking or crafting. ':
        n.type==='stone'?'A stone can help me mill wheat. ':
        n.type==='water'?'Water can make the next walk easier. ':
        energy<35?'I’m down to '+energy+' energy. ':''
      line=(history||purpose)+'I’ll '+(n.dropped?'pick up ':'gather ')+n.type+
        (distance<=9?' here.':' at '+place(n)+'.')
      break
    }
    case 'move':
      line=(peer?'I’ll visit '+peer.name+'. ':'I’ll explore around '+place(c)+'. ')+(pack(a)?'I’m carrying '+plural(pack(a),'item')+' on this walk.':'My pack is empty.')
      break
    case 'rest':
      line=a.energy<=0?(parameter(w,'exhaustion')?'I can’t get up. I need food or water before my health runs out.':
        'I can’t get up. I need food or water.'):
        c.want==='home'?'I’ll see if I can make this cottage my home.':
        target==='shelter'?'I’ll head for shelter and rest there.':
        (night?'It’s dark. ':inside?'I’m sheltered here. ':'I have '+energy+' energy left. ')+'I’ll stop here for a short rest.'
      break
    case 'eat':
      line=(inside?'I’m sheltered here. ':'I have '+energy+' energy. ')+
        (item==='water'?'I’ll drink some water.':'I’ll '+(c.want==='wood'?'cook and eat ':'eat ')+item+'.')
      break
    case 'craft':
      line=item==='sled'?'I’ll use my wood and stone to build a sled for the road.':item==='bread'?'I’ll use some wood to turn my wheat into bread.':
        'I have the ingredients for '+item+'. I’ll put them together.'
      break
    case 'discover': line='I wonder what these ingredients will make together.';break
    case 'share': line='I’ll pass along what I know about '+(a.recipes.includes(item)?item:'the area')+(peer?' to '+peer.name:'')+'.';break
    case 'assault':line='I feel angry with '+peer.name+'.';break
    case 'fight': line='I’ll confront the '+(w.beasts.find(b=>b.id===target)?.type||'creature')+' here.';break
    case 'flee': line='There’s danger close by. I’ll try to get clear.';break
    case 'guard': line=peer?'I’ll watch over '+peer.name+' for a while.':'I’ll keep my guard up.';break
    case 'store':line='I’ll leave '+item+(c.want==='public'?' for whoever needs it.':' in the chest for later.');break
    case 'withdraw':line='I’ll pick up the '+item+' from storage.';break
    case 'drop':
      line='My pack has '+pack(a)+' of its six slots filled. I’ll leave some '+item+' here.'
      break
    case 'offer':
      line='I wonder if '+peer.name+' would take my '+item+' in exchange for '+c.want+'.'
      break
    case 'accept':
      if(offer)line='I’ll meet '+peer.name+' and swap my '+offer.want+' for '+offer.item+'.'
      break
    case 'decline':
      if(offer)line='I’ll pass on '+peer.name+'’s offer of '+offer.item+' for '+offer.want+'.'
      break
    case 'give':
      line='I’ll bring '+item+' to '+peer.name+'. '+(peer.energy<=0?'They’ve collapsed.':a.ties[peer.id]?.trades?'We’ve traded before.':'')
      break
    case 'steal':
      line='I’m going to take '+item+' from '+peer.name+' without asking.'
      break
    case 'vote':
      line='I’ll vote '+c.want+' on '+target+'.'
      break
    case 'nominate':
      line='I’ll nominate '+(peer && peer!==a?peer.name:'myself')+' as '+name+'. '+c.text
      break
    case 'require':case 'propose':
      line=c.text || 'I’d like everyone to vote on a new rule.'
      break
    case 'repeal':
      line='I want a vote on removing '+target+'.'
      break
    case 'say': line='I’d like to talk to '+peer.name+'.';break
    case 'invent': line='I’ll put these steps together as “'+name+'” so I can use them again.';break
    case 'teach': line='I’ll show '+peer.name+' how to use “'+name+'”.';break
    case 'use': line='I’ll try my “'+name+'” routine here.';break
  }
  if(line && risk?.critical){
    const fear=a.lastDeath?'I remember dying. I’m afraid to go through that again. ':
      risk.threat?'I’m afraid the '+risk.threat.type+' could kill me. ':
      a.energy<=10?'I’m afraid I’ll starve. ':'I’m scared I might die here. '
    line=fear+line
  }
  write(w,a,'thought','Local',line?.replace(/recipe:(\w+)/g,'$1 recipe'))
}

export function mealInsight(w,a,{item,gain,potential,base,cooked,milled,inside,title}) {
  const methods=[milled?'milling':'',cooked?'cooking':'',inside?'shelter':'',title?'my title':''].filter(Boolean)
  const result='I gained '+amount(gain)+' energy from '+item+'.'
  let effect=''
  if(methods.length)effect=' With '+methods.join(' and ')+', I could gain up to '+amount(potential)+' instead of '+base+'.'
  if(item==='water')effect+=' Water halves my travel cost for 35 seconds.'
  if(potential-gain>.01)effect+=' I hit the limit of 100, leaving '+amount(potential-gain)+' unused.'
  else if(!effect)effect=' That brought me to '+amount(a.energy)+' energy.'
  observation(w,a,result+effect)
}
export function harvestInsight(w,a,node,success) {
  if(!node || node.dropped)return
  const patch='the '+node.type+' near '+place(node)
  a.harvests??={}
  const h=a.harvests[node.id]??={taken:0,missed:0}
  const keys=Object.keys(a.harvests)
  if(keys.length>64)delete a.harvests[keys[0]]
  if(!success) {
    h.missed++
    h.emptyAt=w.time
    observation(w,a,'I missed out on '+patch+'. It was empty when I tried to gather. I’ve missed here '+plural(h.missed,'time')+'.')
    return
  }
  h.taken++
  let line
  if(h.emptyAt!=null)line='I found '+node.type+' at '+place(node)+' again, '+amount(w.time-h.emptyAt)+' seconds after I last saw it empty.'
  else if(!node.amount)line='I took the last of '+patch+'. I can’t count on finding more here right away.'
  else if(h.taken===1)line='I found '+node.type+' at '+place(node)+'. There '+(node.amount===1?'is one unit':'are '+node.amount+' units')+' left here.'
  else if(h.taken%3===0)line='I’ve gathered from '+patch+' on '+h.taken+' visits and missed '+plural(h.missed,'time')+'.'
  if(line)observation(w,a,line)
  if(!node.amount) h.emptyAt=w.time
  else delete h.emptyAt
}
export function tripInsight(w,a,start) {
  if(!start)return
  const distance=a.stats.distance-start.distance
  if(distance<40)return
  const energy=amount(start.energy-a.energy)
  const condition=start.bicycle?'on my bicycle':start.sled?'with my sled':start.hydrated?'after drinking water':start.load?'carrying '+plural(start.load,'item'):'with an empty pack'
  const cost='I set out '+condition+'. Over '+Math.round(distance)+' px, '+
    (start.energy>0?'my energy fell from '+amount(start.energy)+' to '+amount(a.energy)+'.':'my energy stayed at zero.')
  if(!a.lastTrip || a.energy<20 || start.hydrated || start.sled || start.bicycle || distance>=220) {
    let comparison=''
    if(a.energy>0 && a.lastTrip && Math.abs(energy/distance-a.lastTrip.rate)>.001) {
      comparison=' That’s '+amount(energy/distance*100)+' per 100 px, compared with '+amount(a.lastTrip.rate*100)+' on my last long walk.'
    }
    observation(w,a,cost+comparison)
  }
  if(a.energy>0)a.lastTrip={rate:energy/distance}
}
