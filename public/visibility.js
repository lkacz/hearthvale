import {canSee} from './distress.js'

// Visual contact uses the same range, buildings and landscape obstacles as
// witnessing distress. A guessed ID does not extend the field of view.
export function visible(w,a,object){
  return !!object && object.alive!==false && !(object.health<=0) &&
    Number.isFinite(object.x) && Number.isFinite(object.y) && canSee(w,a,object)
}

// A location can be remembered without knowing its current contents or
// condition. Never turn arbitrary text, a guessed ID or a stale coordinate
// into a fresh sighting.
export function knownPlace(w,a,p,kind){
  if(!p)return false
  if(!w.discovery || visible(w,a,p))return true
  if(p.id==null)return false
  const same=q=>q.id===p.id && q.x===Math.round(p.x) && q.y===Math.round(p.y)
  return !!(a.learning?.places?.some(same) ||
    (kind==='storage' && a.receipts?.some(same)) ||
    a.learning?.observations?.some(q=>q.kind===kind && same(q)))
}
