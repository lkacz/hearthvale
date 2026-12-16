import {esc} from './ui.js'
import {activityNames,rewardClause} from './local-council.js'

const demoClauses=new Set(Object.keys(activityNames).map(rewardClause))

// Offer only exact demo templates to the live translator. A repeal or change
// of terms has its own author, so look up the original law for its wording.
// Old outcomes can outlive both the law and the limited ballot history.
export function clauseLabel(w,entry){
  const text=entry.rule?.text??entry.description
  const id=entry.repeal||entry.amends||entry.rules?.[0]
  const book=w.constitution
  const source=id?book.active.find(p=>p.id===id)||book.history.find(p=>p.id===id):entry
  const generated=demoClauses.has(text) && source?.author!=='observer' &&
    (!entry.rule || entry.rule.action==='charter')
  return '<span'+(generated?'':' translate="no"')+'>'+esc(text)+'</span>'
}
