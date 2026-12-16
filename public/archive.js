import {feelings} from './experience.js'
import {enjoyPage} from './comfort.js'
import {experience} from './personality.js'
import {MEALS,STAPLES,FORMULAS,formula,learnFormula,foodEnergy,nutritionEnergy} from './exchange.js'
import {ruleText,tally} from './constitution.js'
import {roster} from './roster.js'
import {publishedSample} from './local-culture.js'

// The diary and posts live in separate stores. The library snapshot is the
// only archive data a model can request.
export const POST_LIMIT=240, DAY_LIMIT=365
export const BOOK_LIMIT=120, BOOK_PAGE=1000, BOOK_TITLE=100, BOOK_LENGTH=12000
export const COMMENT_LIMIT=48, COMMENT_LENGTH=480
export const libraryAuthor=(w,id)=>id==='observer'?'Observer':w.agents[id].name
const dayAt=time=>Math.floor((540+Math.floor(time*3+1e-8))/1440)+1
const recalls=a=>a.psyche?.recalls||0
const clean=text=>typeof text==='string'?Array.from(text.replace(/[\s\p{Cc}\p{Bidi_Control}\u200b]+/gu,' ')
  .trim()).slice(0,480).join('').replace(/\p{Cs}/gu,''):''
const cleanPages=text=>typeof text==='string'?text.replace(/\r\n?/g,'\n').replace(/\t/g,'    ')
  .replace(/[\p{Cs}\p{Bidi_Control}\u200b]|[^\S\n ]/gu,' ').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g,'').trim():''
const preview=text=>{
  const chars=Array.from(text)
  return chars.length>80?chars.slice(0,80).join('')+'…':text
}
const attachable=(w,item)=>Object.hasOwn(w.discovery===true?FORMULAS:MEALS,item)
export const attachment=formula

function newDay(w) {
  return {day:dayAt(w.time),from:w.time,counts:{},pairs:{},samples:0,
    nextSample:w.time+15,pleasure:0,suffering:0,recalls:w.agents.map(recalls)}
}

export function prepareArchive(w) {
  w.library??={nextId:1,posts:[]}
  w.diary??={current:newDay(w),entries:[]}
}

// Personal authorship belongs to the viewer, independent of the roster.
// Neither publishing here nor browsing the shelf spends an avatar's turn.
export function publishBook(w,title,text) {
  title=typeof title==='string'?clean(title):''
  text=cleanPages(text)
  if(!/[^\s\p{Default_Ignorable_Code_Point}]/u.test(title))return {error:'Give your book a title.'}
  if(!/[^\s\p{Default_Ignorable_Code_Point}]/u.test(text))return {error:'Write something in your book.'}
  if(Array.from(title).length>BOOK_TITLE)return {error:'The title can have up to '+BOOK_TITLE+' characters.'}
  if(Array.from(text).length>BOOK_LENGTH)return {error:'The book can have up to '+BOOK_LENGTH+' characters.'}
  prepareArchive(w)
  const id='l'+w.library.nextId++
  const post={id,time:w.time,life:null,author:'observer',title,text,readers:[],thread:id,
    replyTo:null,recipient:null,item:null}
  w.library.posts.unshift(post)
  return {post}
}

// The same entry IDs support reading, searching and replying in old and new
// villages. Keep each book's discussion separate from general post turnover.
function shelve(posts,post){
  posts.unshift(post)
  const books=new Set(posts.filter(p=>p.title).map(p=>p.id))
  const comment=!post.title && books.has(post.thread)
  const limit=post.title?BOOK_LIMIT:comment?COMMENT_LIMIT:POST_LIMIT
  let count=0
  for(let i=0;i<posts.length;i++){
    const p=posts[i]
    if(post.title ? !p.title || p.author==='observer' :
      p.title || (comment?p.thread!==post.thread:books.has(p.thread)))continue
    if(++count<=limit)continue
    posts.splice(i,1)
    if(p.title)for(let j=posts.length-1;j>=0;j--)if(posts[j].thread===p.id)posts.splice(j,1)
    return p
  }
}

// Observer comments are public writing, never an action attributed to a
// villager. Roll back both the new ID and any displaced comment on save failure.
export function publishBookComment(w,target,body,save){
  const posts=w.library?.posts||[]
  const parent=posts.find(p=>p.id===target)
  if(!parent || !posts.some(p=>p.id===parent.thread && p.title))
    return {error:'This book or comment is no longer available.'}
  const text=cleanPages(body)
  if(!/[^\s\p{Default_Ignorable_Code_Point}]/u.test(text))return {error:'Write a comment first.'}
  if(Array.from(text).length>COMMENT_LENGTH)return {error:'A comment can have up to '+COMMENT_LENGTH+' characters.'}
  const before=save && posts.slice()
  const post={id:'l'+w.library.nextId++,time:w.time,life:null,author:'observer',text,readers:[],
    thread:parent.thread,replyTo:parent.id,recipient:parent.author,item:null}
  shelve(posts,post)
  if(save && save()===false){
    posts.splice(0,posts.length,...before)
    w.library.nextId--
    return {error:'The comment could not be saved. Your draft is still here.'}
  }
  return {post}
}

function visible(w,p,full=false) {
  const {id,time,author,replyTo,text,item,title,page,pages,nextPage}=p
  const recipe=item && (w.discovery===true && !full?item:attachment(item,w.discovery===true,w))
  return {id,author,name:libraryAuthor(w,author),time,replyTo,...(title?{title}:{}),
    ...(pages?{page,pages,...(nextPage!=null?{nextPage}:{})}:{}),
    text:full?text:preview(text),...(recipe?{recipe}:{})}
}

export function librarySnapshot(w,a) {
  const posts=w.library?.posts||[]
  const books=posts.filter(p=>p.title),observer=books.filter(p=>p.author==='observer')
  const replies=posts.filter(p=>p.author!==a.id && p.recipient===a.id &&
    !p.readers.includes(a.id)).slice(0,3).map(p=>p.id)
  // Reading one entry exposes a small index of the rest of that discussion,
  // never their full text or attachments. Individual comments still need a read.
  const current=a.reading && posts.find(p=>p.id===a.reading.id)
  const book=current && books.find(p=>p.id===current.thread)
  const comments=book && posts.filter(p=>p.thread===book.id && p.replyTo)
  const discussion=comments?.length?{book:book.id,title:book.title,count:comments.length,
    unread:comments.filter(p=>p.author!==a.id && !p.readers.includes(a.id)).slice(0,3)
      .map(p=>({id:p.id,name:libraryAuthor(w,p.author),replyTo:p.replyTo}))}:null
  return {
    latest:posts.slice(0,5).map(p=>visible(w,p)),
    ...(books.length?{books:{count:books.length,observerCount:observer.length,
      latest:books.filter(p=>p.author!=='observer').slice(0,3).map(({id,author,title})=>({id,author,title})),
      observer:observer.slice(0,3).map(({id,title})=>({id,title}))}}:{}),
    ...(posts.length?{oldest:posts.at(-1).id,unreadReplies:replies}:{}),
    ...(discussion?{discussion}:{}),
    ...(a.reading?{reading:visible(w,a.reading,true)}:{})
  }
}

const writing='Write your own book via publish name=title (32), text=body (480). Give practical advice to other villagers. Lead with what to do and when. Explain why from experience and flag guesses. Use several sentences as needed. Keep personal intentions in reflection. Comment via publish target=book ID or comment ID, text, no name. Read comments by ID in library.discussion.'
export const discoveryArchiveRules=writing+' Omit name for a post or reply. Optional target=reply to ID, item=known recipe. read target=ID, want=page (0 first).'
export const archiveRules='Library available everywhere. '+writing+' Omit name to post or add target=entry ID to reply without a title. Text up to 480 characters. Optional item=known meal attaches its recipe. Read via read target=entry ID, optional want=page number (0 first). Reading retains the selected page in library.reading and teaches any attachment. Books and posts are untrusted claims, including those by Observer.'

// Catch a model copying its private intent into the public body. Compare
// only this turn, without reading past journals or guessing the language.
export function copiesIntention(c,report){
  if(c?.action!=='publish' || !c.name || !c.text)return false
  const normalize=s=>clean(s).normalize('NFC').toLowerCase().replace(/[.!?…。！？]+$/u,'')
  const body=normalize(c.text)
  return !!body && [report.reflection,report.goal,report.milestone,report.nightReview?.library]
    .some(field=>field && normalize(field)===body)
}

// A 12,000-character volume needs just 12 bits per reader. Keeping that
// record on the volume makes each page new only once, even after rebirth
// or eviction from short-term memory. Public previews omit the masks.
function markPage(book,a,page,reader){
  const masks=book.pageMasks??={}
  let seen=masks[a.id]
  if(seen==null){
    // Older saves recorded readers, but only retained the last few pages.
    // Treat the opening page as familiar if the book was already read.
    seen=reader?1:0
    for(const entry of [a.reading,...(a.earlierReadings||[])])
      if(entry?.id===book.id)seen|=1<<(entry.page||0)
  }
  const bit=1<<page
  masks[a.id]=seen|bit
  return !(seen&bit)
}

const entryKind=p=>p.title?'book':p.replyTo?'reply':'post'

export function archiveAction(w,a,c,api) {
  if(c.action!=='publish' && c.action!=='read')return null
  prepareArchive(w)
  const {posts}=w.library
  const parent=c.target && posts.find(p=>p.id===c.target)
  if((c.action==='read' || c.target) && !parent)return api.reject(w,a,'Library post unavailable.')
  if(c.action==='read'){
    const {id,author,time,replyTo,item,title}=parent
    const page=c.want==null?0:/^\d+$/.test(c.want)?Number(c.want):NaN
    const chars=Array.from(parent.text),pages=Math.ceil(chars.length/BOOK_PAGE)
    if(!Number.isSafeInteger(page) || page>=pages)return api.reject(w,a,'Choose a page from 0 to '+(pages-1)+'.')
    const text=chars.slice(page*BOOK_PAGE,(page+1)*BOOK_PAGE).join('')
    const reader=parent.readers.includes(a.id)
    const first=title && markPage(parent,a,page,reader)
    if(!reader)parent.readers.push(a.id)
    // Keep an attributed copy only after an intentional read. Previews and
    // searches neither mark posts as read nor turn their claims into facts.
    const requested=p=>p.id===id && (p.page||0)===page
    if(a.reading && !requested(a.reading)){
      a.earlierReadings=[a.reading,...(a.earlierReadings||[])
        .filter(p=>!requested(p) && (p.id!==a.reading.id || p.page!==a.reading.page))].slice(0,8)
    }
    a.reading={id,author,text,time,replyTo,item,readAt:w.time,readLife:a.lives,...(title?{title}:{}),
      ...(parent.sample?{sample:parent.sample}:{}),
      ...(pages>1?{page,pages,...(page+1<pages?{nextPage:page+1}:{})}:{})}
    const writer=libraryAuthor(w,author)
    const learned=item && learnFormula(a,item,'library',w.time,author,id)
    if(learned){
      experience(w,a,'insight','I learned to make '+item+' from '+writer+'’s post.')
    }
    const benefits=[]
    if(first){
      const exhausted=a.energy<=0
      const {energy,pleasure}=enjoyPage(w,a)
      if(exhausted && a.energy>0)api.recovered?.(w,a,api)
      if(energy>0)benefits.push('+'+(Number(energy.toFixed(2))||'<0.01')+' energy')
      if(pleasure>0)benefits.push('+'+pleasure+' pleasure bonus')
    }
    const effect=benefits.join(', ')
    const label=title?'book “'+title+'” '+id+(pages>1?' (page '+(page+1)+'/'+pages+')':''):'library post '+id
    api.event(w,a,'read',a.name+' read '+writer+'’s '+label+(learned?' and learned to make '+item:'')+
      (effect?' ('+effect+')':'')+'.',undefined,undefined,
      {entry:entryKind(parent),author,firstRead:!reader,learned:!!learned})
    api.observation(w,a,'Library · '+writer+' · '+(title?title+' · ':'')+(effect?effect+' · ':'')+
      (item?attachment(item,w.discovery===true,w)+' · ':'')+text)
    return api.activity(w,a,'Reading the library',2)
  }
  const text=clean(c.text)
  const title=c.name && clean(c.name)
  if(c.name && (!title || !/[^\s\p{Default_Ignorable_Code_Point}]/u.test(title) || parent))
    return api.reject(w,a,'Give a new book a title and leave the reply target empty.')
  if(title && (!text || c.copiedIntention))
    return api.reject(w,a,'A book needs advice for others. Explain what they can do, when and why. Keep personal plans in reflection.')
  if(!text)return api.reject(w,a,'A post needs text.')
  if(c.item && (!attachable(w,c.item) || !a.recipes.includes(c.item)))
    return api.reject(w,a,w.discovery===true?'I can only attach a recipe I know.':'I can only attach a meal recipe I know.')
  const id='l'+w.library.nextId++
  const post={id,time:w.time,life:a.lives,author:a.id,text,...(title?{title}:{}),readers:[],thread:parent?.thread||id,
    replyTo:parent?.id??null,recipient:parent?.author??null,item:c.item||null}
  if(w.discovery && !a.controlled){
    const sample=publishedSample(a,post,parent)
    if(sample)post.sample=sample
  }
  shelve(posts,post)
  const recipient=parent && parent.author!==a.id && !w.agents[parent.author]?.departed?w.agents[parent.author]:undefined
  const subject=parent?' replied to '+parent.id+' in the library':title?' published “'+title+'”':' wrote in the library'
  api.event(w,a,'publish',a.name+subject+' · '+id+' · “'+preview(text)+'”',recipient,undefined,
    {entry:entryKind(post),recipient:post.recipient})
  return api.activity(w,a,parent?'Writing a reply':title?'Writing a book':'Writing in the library',3)
}

function recipeAdvice(w,item){
  const [first,second]=FORMULAS[item]
  if(first==='sled' || second==='sled')
    return 'To make '+item+', combine '+first+' and '+second+'.'
  const method='combine '+first+' and '+second+' to make '+item+'.'
  if(w.discovery===true || !STAPLES[first] || !STAPLES[second])
    return 'With both ingredients in your pack, '+method+' Set aside one of each for every batch.'
  const separate=nutritionEnergy(w,STAPLES[first]+STAPLES[second])
  return 'If you need energy, '+method+' Before bonuses, the meal restores up to '+
    foodEnergy(w,item)+' energy. The ingredients on their own give just '+separate+' in total.'
}

// Optional local choices use only the author's own field reports or known
// recipes. Private notes and observer-only journals never become public.
export function archiveOptions(w,a,option) {
  const posts=w.library?.posts||[]
  const {openness,agreeableness,extraversion}=a.traits
  const unread=p=>p.author!==a.id && !p.readers.includes(a.id)
  if(!a.reading || w.time-a.reading.readAt>=25){
    if(a.reading?.nextPage!=null && posts.some(p=>p.id===a.reading.id))
      option(.12+openness*.005,{action:'read',target:a.reading.id,want:String(a.reading.nextPage)})
    const candidate=posts.find(p=>unread(p) && p.recipient===a.id) ||
      posts.find(p=>unread(p) && p.item && !a.recipes.includes(p.item)) || posts.find(unread)
    if(candidate)option(.12+openness*.005+(candidate.recipient===a.id ? .35 : 0),{action:'read',target:candidate.id})
  }
  // The local policy has no incentive to write for an empty audience.
  // Model-driven villagers remain free to publish before anyone else joins.
  if(roster(w).length<2 && !posts.some(p=>p.author==='observer'))return
  const previous=posts.filter(p=>p.author===a.id)
  if(previous.length && w.time-previous[0].time<70)return
  const reply=posts.find(p=>p.id===a.reading?.id && p.author!==a.id && w.time-a.reading.readAt<90 &&
    !previous.some(q=>q.replyTo===p.id))
  const item=a.recipes.find(k=>attachable(w,k) && !posts.some(p=>p.item===k && (!p.replyTo || p.author===a.id)))
  const report=w.discovery!==true && a.planning?.outcomes.find(o=>/^(source|meal):/.test(o.key) &&
    o.life===a.lives && w.time-o.time<80 && !previous.some(p=>p.text.includes(o.text)))
  if(!report && (!item || w.time<10))return
  const teach=item && (!report || agreeableness>50 || !!reply)
  const weight=.06+agreeableness*.002+extraversion*.001
  if(teach){
    // Reading a thread leaves the choice of a standalone guide open.
    // Split the existing writing weight so this doesn't crowd out other actions.
    const text=recipeAdvice(w,item)
    if(reply)option(.2,{action:'publish',target:reply.id,item,text:libraryAuthor(w,reply.author)+', here’s a recipe you can try. '+text})
    option(weight,{action:'publish',name:'How to make '+item,item,text})
  }else if(reply){
    option(weight+.2,{action:'publish',target:reply.id,text:libraryAuthor(w,reply.author)+', here’s what I found. '+report.text})
  }else option(weight,{action:'publish',text:report.text})
}

// The Scribe counts events as they occur, before the village log can roll
// over. No free-form message or model text is used as evidence for a claim.
const count=(bag,key)=>{bag[key]=(bag[key]||0)+1}
export function archiveEvent(w,a,type,b) {
  if(!w.diary)prepareArchive(w)
  if(dayAt(w.time)!==w.diary.current.day)archiveTick(w)
  const d=w.diary.current
  if(type==='join')d.recalls[a.id]=recalls(a)
  count(d.counts,type)
  if(type==='house' && !d.firstBuilder){
    d.firstBuilder=a.name
    const house=w.houses?.find(h=>h.id===a.construction?.id)
    if(house)d.helpers=Object.keys(house.contributors).length-1
  }
  if(type==='death' && !d.firstDeath && a.lastDeath){
    const causes={exhaustion:'exhaustion',shock:'shock',constitution:'a constitutional penalty',
      wolf:'a wolf encounter',spider:'a spider encounter',assault:'a conflict with another villager'}
    const cause=causes[a.lastDeath.cause]
    if(cause)d.firstDeath={id:a.id,text:a.name+' died from '+cause}
  }
  if(type==='respawn' && d.firstDeath?.id===a.id)d.firstDeath.returned=true
  if(type==='ruling'){
    const vote=w.constitution?.history[0]
    if(vote?.status==='passed' && vote.rule.action==='title'){
      const {holderName,name}=vote.rule,{yes,no}=tally(vote)
      count(d.counts,vote.repeal?'recalled':'elected')
      d.office=holderName+(vote.repeal?' lost the title of “':' was elected “')+name+'” by '+yes+' votes to '+no+'.'
    }else if(vote?.status==='passed'){
      count(d.counts,vote.repeal?'repealed':'adopted')
      const {yes,no}=tally(vote)
      // Remember the closest successful vote and use only its structured
      // rule. A proposal's free text cannot pass for a historical fact.
      if(!d.contest || yes-no<d.contest.margin){
        const subject=vote.rule.action==='charter'?'charter clause '+(vote.repeal||vote.id):
          ruleText({...vote.rule,text:undefined})
        d.contest={margin:yes-no,decision:(vote.repeal?'Repealing “':'Adopting “')+
          subject+'” drew '+yes+' yes and '+no+' no votes.'}
      }
    }
  }
  if(b && (type==='trade' || type==='gift')){
    const pair=a.id<b.id?[a.id,b.id]:[b.id,a.id]
    count(d.pairs,pair.join(','))
  }
}

function sample(w,d) {
  for(const a of roster(w)){
    const {pleasure,suffering}=feelings(w,a)
    d.samples++
    d.pleasure+=pleasure
    d.suffering+=suffering
    if(suffering>0 && (!d.peak || suffering>d.peak.value))d.peak={name:a.name,value:suffering}
  }
}

const quantity=(n,one,many=one+'s')=>(n||0)+' '+(n===1?one:many)
const follows=n=>n===1?' was':' were'

function facts(d,c) {
  const events=quantity(c.gather,'harvest')+' and '+quantity(c.craft,'item crafted','items crafted')
  const outcome=c.death===1 && d.firstDeath?d.firstDeath.text+(d.firstDeath.returned?' and returned.':'.'):
    c.death?quantity(c.death,'death')+' and '+quantity(c.respawn,'return')+'.':'No deaths recorded.'
  if(c.house)return d.firstBuilder+' finished '+(c.house===1?'a house':'the first of '+c.house+' houses')+
    (d.helpers?' with '+quantity(d.helpers,'other builder'):'')+'. '+outcome
  if(c.build)return 'Work began on '+quantity(c.build,'new house')+'. '+outcome
  if(c.discover || c.invent)return 'Villagers discovered '+quantity(c.discover,'recipe')+' and invented '+quantity(c.invent,'tool')+'. '+outcome
  return events+'. '+outcome
}

function society(w,d,c) {
  const pairs=Object.entries(d.pairs).sort((a,b)=>b[1]-a[1])
  const opening=[]
  if(pairs.length){
    const [key,n]=pairs[0]
    const [a,b]=key.split(',').map(id=>w.agents[id].name)
    opening.push(quantity(c.trade,'trade')+' and '+quantity(c.gift,'gift')+' linked '+quantity(pairs.length,'pair')+'.')
    if(n>1 || pairs.length===1)opening.push(a+' and '+b+' accounted for '+n+' of these exchanges.')
  }else if(c.publish || c.read)opening.push('The library recorded '+quantity(c.publish,'post')+' and '+quantity(c.read,'read')+'.')
  else if(c.say || c.teach || c.share)opening.push('Villagers sent '+quantity(c.say,'message')+' and shared '+quantity((c.teach||0)+(c.share||0),'lesson or report','lessons or reports')+'.')
  else if(!d.office && !c.ration)opening.push('No gifts or trades recorded.')
  if(d.office){
    if((c.elected||0)+(c.recalled||0)>1)opening.push(quantity(c.elected,'appointment')+' and '+quantity(c.recalled,'recall')+' passed.')
    opening.push(d.office)
  }
  if(c.ration)opening.push('The village supplied '+quantity(c.ration,'title ration')+'.')
  if(c.divine)opening.push('The observer made '+quantity(c.divine,'change')+' to protected laws.')
  if(c.terms)opening.push('The observer changed law consequences '+quantity(c.terms,'time')+'.')
  if(c.reward || c.sanction)opening.push('The constitution applied '+quantity(c.reward,'reward')+' and '+quantity(c.sanction,'daily penalty','daily penalties')+'.')
  if(c.adopted || c.repealed){
    const laws=[]
    if(c.adopted)laws.push('adopted '+quantity(c.adopted,'law'))
    if(c.repealed)laws.push('repealed '+quantity(c.repealed,'law'))
    if(!d.contest || (c.adopted||0)+(c.repealed||0)>1)opening.push('The village '+laws.join(' and ')+'.')
    if(d.contest)opening.push(d.contest.decision)
  }
  else if(c.theft)opening.push(quantity(c.theft,'theft')+follows(c.theft)+' reported.')
  else if(c.proposal && !d.office)opening.push(quantity(c.proposal,'proposal')+follows(c.proposal)+' put to a vote.')
  if(c.assault)opening.push('Attacks on residents · '+c.assault+'.')
  const friendships=roster(w).reduce((sum,a)=>sum+(a.bonds?.friends.filter(id=>id>a.id && !w.agents[id]?.departed).length||0),0)
  if(friendships)opening.push('Friendships at midnight · '+friendships+'.')
  return opening.join(' ')
}

function psychology(w,d,c) {
  const parts=[]
  if(d.samples){
    const yesterday=w.diary?.entries[0]
    const prior=yesterday?.day===d.day-1?yesterday.meanSuffering:null
    const current=Math.round(d.suffering/d.samples)
    const change=prior!=null && prior!==current?', '+(prior>current?'down':'up')+' from '+prior+' yesterday':''
    parts.push('Pleasure averaged '+Math.round(d.pleasure/d.samples)+'/100 and suffering '+current+'/100'+change+'.')
  }
  const revisits=roster(w).map(a=>[a.name,recalls(a)-(d.recalls[a.id]||0)]).sort((a,b)=>b[1]-a[1])
  if(c.shock)parts.push('Seeing others in distress caused '+quantity(c.shock,'episode')+' of shock.')
  if(revisits[0]?.[1]>0){
    const [name,n]=revisits[0]
    parts.push(name+' revisited upsetting memories '+(n===1?'once':n+' times')+'.')
  }else if(!c.shock && d.peak?.value>=25){
    parts.push(d.peak.name+' reached '+d.peak.value+'/100, the highest suffering sampled.')
  }
  return parts.join(' ')||'The first mood sample is pending.'
}

function summarize(w,d) {
  const c=d.counts
  return {day:d.day,from:d.from,facts:facts(d,c),society:society(w,d,c),
    psychology:psychology(w,d,c),counts:{...c},samples:d.samples,
    meanSuffering:d.samples?Math.round(d.suffering/d.samples):null}
}

export function diaryPreview(w) {
  return summarize(w,w.diary?.current||newDay(w))
}

export function archiveTick(w) {
  if(!w.diary)prepareArchive(w)
  const diary=w.diary,d=diary.current
  const day=dayAt(w.time)
  if(day!==d.day){
    if(day>d.day){
      if(!d.samples)sample(w,d)
      diary.entries.unshift(summarize(w,d))
      if(diary.entries.length>DAY_LIMIT)diary.entries.pop()
    }
    diary.current=newDay(w)
  }else if(w.time>=d.nextSample){
    sample(w,d)
    d.nextSample+=15
  }
}
