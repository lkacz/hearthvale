import {roster} from './roster.js'
import {interrupted} from './plans.js'
import {endSequence} from './sequences.js'
import {closeTrial} from './learning.js'
import {setDecisionWait} from './waiting.js'

// A run never silently loans an avatar to the demo policy. Unselected
// villagers may witness events and lose energy but make no decisions.
function cancelUnfinished(w,a) {
  interrupted(w,a,'A change in control stopped this action.')
  if(a.moving || a.queue.length || a.construction) {
    closeTrial(w,a,'A change in control stopped this action.')
    a.queue=[]
    a.path=[]
    a.pending=null
    a.moving=false
    delete a.tripJournal
    delete a.construction
    if(a.alive){
      a.action='Observing'
      a.ready=true
      a.until=w.time
    }
  }
}

export function awaitModel(w) {
  for(const a of roster(w)){
    setDecisionWait(a)
    endSequence(w,a,'The model run ended.')
    // Loading an older save is observational. Defer replacing any active
    // local work until control is explicitly transferred to a model.
    if(w.decisionMode==='local' || !a.controlled)a.fromLocal=true
    a.controlled=true
    a.standby=true
  }
  w.decisionMode='codex'
}

export function startModel(w,ids) {
  awaitModel(w)
  for(const a of roster(w)){
    a.standby=!ids.includes(a.id)
    if(!a.standby)delete a.awaitingFirstRun
    if(a.standby || a.fromLocal)cancelUnfinished(w,a)
    delete a.fromLocal
  }
}

export function startDemo(w) {
  w.decisionMode='local'
  for(const a of roster(w)){
    setDecisionWait(a)
    endSequence(w,a,'Control changed to the local demo.')
    delete a.standby
    delete a.awaitingFirstRun
    delete a.fromLocal
    a.controlled=false
  }
}
