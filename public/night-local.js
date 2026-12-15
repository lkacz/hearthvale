// Only the two local policies use this notebook. Keep the highest ranked
// alternative in each domain from the actual decision, without rerolling
// personality, changing the winner or treating a review as a public act.
function domain({action,target}){
  if(['vote','propose','require','nominate','repeal'].includes(action))return 'constitution'
  if(action==='read' || action==='publish')return 'library'
  if(action==='observe'){
    if(target==='library')return 'library'
    if(target==='council' || /^p\d+$/.test(target))return 'constitution'
  }
}

export function noteNightOption(alternatives,command,score){
  const key=domain(command)
  if(key && (!alternatives[key] || score>alternatives[key].score))alternatives[key]={command,score}
}

function council(view,c,selected){
  const {pending=[],active=[],titles=[],lastViolation}=view.constitution||{}
  if(c){
    const {action,target,want,name,text}=c
    const idea={
      vote:'vote '+want+' on '+target,
      propose:target==='charter'?'propose a written principle':'propose a limit on “'+target+'”',
      require:'propose making “'+target+'” a duty',
      nominate:'put “'+name+'” to a vote',
      repeal:'ask for a vote to remove '+target,
      observe:target==='council'?'check how the council works':'look up ballot '+target
    }[action]
    const intent=selected?'I’ll '+idea+'.':action==='vote'?
      'I lean '+want+' on '+target+'. I’ll hold off on voting.':'I could '+idea+', but I’ll hold off.'
    return intent+(text?' '+text:'')
  }
  const open=pending.find(p=>p.myVote==='open')
  if(open)return 'I’ll leave my vote on '+open.id+' open for now.'
  const mine=pending.find(p=>p.author===view.id)
  if(mine)return 'My proposal '+mine.id+' is still open. I’ll wait for the outcome.'
  const duty=active.find(p=>p.duty?.status==='due')
  if(duty)return 'My duty under '+duty.id+' is due. I’ll leave the rule in place for now.'
  const costly=active.find(p=>!p.divine && lastViolation?.rules.includes(p.id))
  if(costly)return (lastViolation.loss?'I lost health under ':'I broke ')+costly.id+'. I’ll hold off on asking for a repeal.'
  if(active.length || titles.length)return 'I see no vote left for me. I’ll leave the constitution as it stands.'
  return 'I have no vote waiting. I’ll hold off on making a proposal.'
}

function library(view,c,selected){
  const {latest=[],unreadReplies=[],reading}=view.library||{}
  if(c){
    const {action,target,item}=c
    const post=latest.find(p=>p.id===target)
    if(action==='read'){
      const about=unreadReplies.includes(target)?'the reply '+target:post?post.name+'’s post '+target:target
      return selected?'I’ll read '+about+'.':'I’ll leave '+about+' for later.'
    }
    if(action==='observe')return selected?'I’ll search the library.':'I’ll put off searching the library.'
    const piece=c.name?'a book called “'+c.name+'”':item?'my recipe for '+item:target?'a reply to '+target:'a note on my experience'
    return selected?'I’ll post '+piece+'.':'I considered posting '+piece+'. I’ll hold off for now.'
  }
  if(unreadReplies.length)return 'I have an unread reply, '+unreadReplies[0]+'. I’ll leave it for later.'
  if(reading)return 'I last read '+reading.id+'. I’ll skip another visit for now.'
  if(latest.length)return 'I see '+latest[0].id+' at the top of the library. I’ll pass on reading or writing for now.'
  return 'The shelves are empty. I’ll wait before writing the first post.'
}

export function localNightReview(view,choice,alternatives={}){
  const selected=domain(choice)
  // Mention an immediate concern once, alongside the deferred choice.
  const defer=selected==='constitution' || alternatives.constitution?.command.text?'library':'constitution'
  const assess=(key,describe)=>{
    const acting=key===selected
    const candidate=acting?choice:alternatives[key]?.command
    let line=describe(view,candidate,acting)
    if(!acting && key===defer){
      if(view.threats?.some(p=>p.pursuingMe))line='I’m being chased. '+line
      else if(view.energy<25 || view.health<25)
        line='I have '+Math.ceil(view.energy)+' energy and '+Math.ceil(view.health)+' health. '+line
    }
    return line.length<=200?line:line.slice(0,199).trimEnd()+'…'
  }
  return {choice,constitution:assess('constitution',council),library:assess('library',library)}
}
