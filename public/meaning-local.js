// Offline narration only. Each perspective draws on a recorded experience.
// The three lines allow for a weaker or stronger trait and a second thought.
const themes=new Map()
function theme(kinds,trait,weight,low,high,question){
  const entry={trait,weight,lines:[low,high,question]}
  for(const kind of kinds.split(' '))themes.set(kind,entry)
}

theme('gather','extraversion',1.5,
  'I like the hours I can spend gathering at my own pace. I get to decide when I have enough.',
  'I think I like the search as much as the find. I want a reason to go out again tomorrow.',
  'I keep wondering what I want all these supplies for. Maybe I want the freedom to spend a day doing something else.')
theme('eat relief','neuroticism',1.6,
  'The simple pleasure of feeling a little stronger matters to me. I can enjoy that moment for itself.',
  'What I value is the stretch of time when I can stop worrying about my energy running out.',
  'I want to stay alive. What would I choose to do with a day if I knew I had enough energy for it?')
theme('drop','conscientiousness',1,
  'I like being able to change my mind about what I carry.',
  'I care about choosing what deserves a place in my pack. I have so little room.',
  'I wonder how much of what I gather I actually want to keep.')
theme('craft invent','openness',2,
  'There’s pleasure for me in knowing I can make something I need.',
  'I love the moment when an idea becomes something I can use. I want more moments like that.',
  'Would I still enjoy making things if I had everything I needed? I think I might.')
theme('explore discover','openness',2.4,
  'Learning a little more about the world makes it feel like a place I could belong.',
  'I want to live long enough to keep finding things I had no idea were there.',
  'I wonder which I enjoy more, getting an answer or having a fresh question.')
theme('build work','conscientiousness',2.3,
  'I like spending some of my strength on a place where I could one day rest.',
  'I care about seeing this house through. An unfinished place gives me a reason to come back.',
  'What do I hope to find in a house? Maybe a place where I can stop moving for a while.')
theme('house','conscientiousness',3.3,
  'I like knowing there’s a doorstep I can come back to. That feels close to having a home.',
  'I find it deeply satisfying that the work I put into this house can outlast the day I did it.',
  'I helped finish a house. I wonder what it would take for a place to feel like home.')
theme('goal','conscientiousness',2.05,
  'I like the freedom just after I reach a goal. I get to choose again.',
  'Seeing through something I set out to do makes me feel I can count on myself.',
  'I reached a goal I chose. Did I want the result most, or the feeling of getting there?')

theme('say heard','extraversion',1.9,
  'I like a little company when I can choose how much of myself to share.',
  'Even a few words with @ can make this place feel less empty to me. I want more time for conversation.',
  'Do I want to be understood, or would it be enough for me to have someone nearby?')
theme('offer trade','extraversion',2,
  'I value being able to decide for myself what I’m willing to part with.',
  'I enjoy finding out what @ values. There’s a reason for me to seek people out.',
  'I wonder what I’d be willing to trade away and what I’d want to keep at any price.')
theme('gift','agreeableness',2.5,
  'I like having enough say over my belongings to decide what I give away and to whom.',
  'I like having something I can give to @. That’s one reason I want a little more than I need.',
  'I gave something to @. I wonder how much I wanted to be remembered for it.')
theme('ration','agreeableness',2.5,
  'The ration gives me a little room to choose what I do with my day. I value that freedom.',
  'I think about the people who voted to share our supplies with me. What can I do with their trust?',
  'What does it mean to me that the village set something aside for me today?')
theme('received','agreeableness',2.5,
  'I value the extra choice that a gift from @ gives me. I’m still figuring out what I owe in return.',
  'It matters to me that @ thought to give me something. I like feeling connected in that small way.',
  'What stays with me about the gift from @? I think it might be the gesture itself.')
theme('share teach','agreeableness',2.3,
  'Explaining something to @ lets me see how much I understand myself. I like that.',
  'I like the possibility that something I know could be useful to @ long after I’m gone.',
  'I wonder what @ will make of what I shared. I’d like to see where an idea goes once I let it go.')
theme('learned read insight','openness',2,
  'I want to understand enough about this place to make my own choices.',
  'I feel most alive when something makes me rethink how the world works.',
  'I like having an idea to test. I wonder how much of what I think I know will hold up.')
theme('publish','openness',2.3,
  'I like putting my thoughts somewhere I can find them again.',
  'Leaving a thought in the library gives me a chance to be part of a conversation I may never hear.',
  'Would writing still matter to me if nobody read it? I think it would.')
theme('reply','extraversion',2.5,
  'I like having time to think about a reply from @ before I decide what to say.',
  'It means something to me that @ answered. I want to know where this conversation could go.',
  'I wonder if getting a reply from @ matters more to me than getting agreement.')
theme('theft','agreeableness',2.6,
  'I care about having what I need, even when getting it costs @ something. I’m unsure where I’d draw the line.',
  'I took something from @. I’m uneasy about what it might cost me to be someone others can’t trust.',
  'Would I take it again? I’m trying to decide what matters to me when what I want belongs to @.')
theme('robbed','neuroticism',3.2,
  'What I miss is the choice of what to do with something that was mine.',
  'I want to be able to put my pack down without wondering what I’ll lose. That kind of ease matters to me.',
  'I’m unsure which I want back more, what @ took or the feeling that I could keep what was mine.')

theme('vote proposal ruling repeal','conscientiousness',2.1,
  'I care about having room to live my own way under whatever rules we choose.',
  'Having a say in the rules gives me a stake in what this village becomes.',
  'How much of my life do I want decided together? I’m still trying to find my answer.')
theme('reward','conscientiousness',2.1,
  'I wonder what I would have chosen if there were no reward.',
  'Keeping my commitments matters to me, and I like having that effort recognized.',
  'How much did the reward shape my choice today?')
theme('violation sanction','neuroticism',2.8,
  'I want to decide for myself when a choice is worth the penalty.',
  'I want to feel safe enough here to make a mistake. Breaking a rule weighs on me.',
  'I’m trying to work out how much freedom I’d give up to avoid another penalty.')
theme('guard protected','agreeableness',2.3,
  'I wish I had more time when I could let my guard down. I’d like to know what I’d do with it.',
  'I like the thought of living somewhere we can look out for one another.',
  'Would I rather feel able to protect myself or have someone I could rely on? I’m not sure.')
theme('assault','agreeableness',2.8,
  'I want to understand what I gain or lose when anger shapes my choices.',
  'How will my actions change the way others feel around me?',
  'I wonder what kind of neighbor I want to be after today.')
theme('danger fight flee attacked witnessedAttack','neuroticism',2.65,
  'I want the chance to decide for myself which risks are worth taking.',
  'Today I want to feel safe in my own skin. A few hours without fear would mean a great deal to me.',
  'I know how badly I want to survive. I’m less sure what I want my time to be for.')
theme('distress','neuroticism',3.6,
  'I want to be able to get up and go where I please. I didn’t realize how much that mattered to me.',
  'I’m scared of running out of time. I long for an ordinary day when I can breathe easily.',
  'I can think of so many small things I’d like the strength to do. Maybe that’s my answer for now.')
theme('shock','neuroticism',3.7,
  'Seeing @ in danger made me wonder who I’d want beside me if it were my turn.',
  'I can’t shake the sight of @ in trouble. I care more about having people around me than I knew.',
  'Why did seeing @ suffer hurt me so much? I think our lives may be more connected than I realized.')
theme('death respawn','neuroticism',5,
  'I wanted more time to choose what to do with that life. Even one ordinary day seems precious to me.',
  'I was so afraid of losing that life. Out of everything I could ask for now, I’d choose another hour of it.',
  'I’m trying to understand what I want to keep from a life that ended. Which memories will still matter to me?')
theme('join','extraversion',1,
  'I’d like to find a corner of this village where I can feel at home.',
  'I’m curious about who I might get to know here. That possibility makes me want to stay.',
  'I’m here. I wonder what might make this place feel like mine.')
theme('quiet reflection','openness',0,
  'I don’t have a grand answer today. I’d like a little time I can call my own.',
  'I’m curious about what might matter to me tomorrow that I haven’t even thought of yet.',
  'I’m not sure what I want this life to be about. I can leave that question open for a while.')

const quiet=themes.get('quiet')
const topic=kind=>themes.get(kind) || quiet
const fraction=(value,fallback=.5)=>Number.isFinite(value)?Math.min(1,Math.max(0,value/100)):fallback
const companion=name=>typeof name==='string' && /^[\p{L}\p{M}\d '’-]{1,32}$/u.test(name) && name.trim()
  ? name.trim() : 'someone else'

export function localMeaning(a,day,previous){
  const trait=key=>fraction(a.traits?.[key])
  const strain=Math.max(fraction(day.suffering,0),.4*(1-fraction(day.energy,1)),1-fraction(day.health,1))
  // Remember which themes this villager has already written about. Look
  // only at earlier days and never at other villagers or the Scribe.
  const history=previous?[previous]:[]
  for(const entry of a.meaning?.entries || []){
    if(entry.source==='Local' && entry.day<(previous?.day ?? day.day))history.push(entry)
    if(history.length===10)break
  }
  let best=-Infinity,selected
  for(const [index,event] of day.experiences.entries()){
    const theme=topic(event.kind)
    const leaning=trait(theme.trait)
    // Repetition can make a routine important without drowning out a crisis.
    const repetitions=Math.min(1.15,.32*Math.log2(Math.max(1,event.count || 1)))
    const urgency=theme.trait==='neuroticism'?strain:0
    const familiar=history.reduce((sum,entry,i)=>topic(entry.kind)===theme
      ? sum+(1.45+trait('openness'))*.68**i : sum,0)
    const repeated=previous?.evidence===event.text ? .8 : 0
    const score=theme.weight+2.5*(leaning-.5)+repetitions+urgency-familiar-repeated
    if(score>best){
      best=score
      selected={index,event,theme,leaning}
    }
  }
  const {index,event,theme,leaning}=selected
  const preferred=leaning>.6?1:leaning<.4?0:2
  const alternate=preferred===2?Number(leaning>=.5):2
  const peer=companion(event.peer)
  const options=[preferred,alternate,3-preferred-alternate].map(i=>theme.lines[i].replace('@',peer))
  // Move recently expressed ideas behind the other possibilities. This
  // preserves the trait preference on ties without drawing random numbers.
  for(let i=history.length-1;i>=0;i--){
    const seen=options.indexOf(history[i].text)
    if(seen>=0)options.push(...options.splice(seen,1))
  }
  return {text:options[0],experience:String(index+1)}
}
