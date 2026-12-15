// A night belongs to the day of its sunset, including the hours after
// midnight. The queue is personal and persists while its owner is away.
export const NIGHT_HISTORY=30
export const nightOf=({day,hour})=>hour>=20?day:hour<6?day-1:0

export function prepareNights(a,when){
  const book=a.nights??={pending:[],entries:[]}
  const night=nightOf(when)
  if(!night || night===book.pending[0] || night===book.entries[0]?.night)return
  // Give the current evening precedence over an older standby backlog.
  const keep=n=>n>night-NIGHT_HISTORY
  book.pending=book.pending.filter(keep)
  book.entries=book.entries.filter(e=>keep(e.night))
  book.pending.unshift(night)
}

// The two private assessments travel with one ordinary decision. Even a
// refusal to participate is a complete review. Neither text is executable.
export function nightInstructions(a,view,structured=true){
  const night=a.nights?.pending[0]
  if(!night)return []
  const deferred=night!==nightOf(view.clock??view)
  view.nightReview={night,...(deferred?{deferred:true}:{})}
  const previous=a.nights.entries.find(e=>e.night<night && e.source==='Codex')
  if(previous){
    const {night,constitution,library}=previous
    view.nightReview.previous={night,constitution,library}
  }
  const fields=structured?'Write one short private sentence each in nightReview.constitution and nightReview.library.':
    'For this turn use reflection for your private constitution assessment and insight for your private library assessment. Both are required.'
  return [(deferred?'Deferred nightly review. Use what you see now.':'Nightly review.')+
    ' Consider the constitution and the library separately in light of your experience and welfare. For each, say whether you want to act and briefly why. '+fields+
    ' You may propose a new constitutional entry, vote, seek repeal, write a titled book of advice for others, post, reply or read. Participation in either is optional. Choose your actual action as usual.']
}

function assessment(value){
  if(typeof value!=='string')return
  const text=value.replace(/[\s\p{Cc}\p{Bidi_Control}\u200b]+/gu,' ').trim()
  if(/[^\s\p{Default_Ignorable_Code_Point}]/u.test(text) && Array.from(text).length<=200)return text
}

export function recordNight(w,a,night,review,command,source){
  const book=a.nights
  // A queued reply belongs only to the night named at dispatch, even if a
  // second sunset has since passed. A daytime request cannot sign any night.
  if(!book?.pending.includes(night) || !command)return false
  const constitution=assessment(review?.constitution),library=assessment(review?.library)
  if(!constitution || !library)return false
  const action=command.action==='plan'?command.steps[0].action:command.action
  book.pending.splice(book.pending.indexOf(night),1)
  book.entries.push({night,at:w.time,constitution,library,action,source})
  book.entries.sort((a,b)=>b.night-a.night)
  return true
}
