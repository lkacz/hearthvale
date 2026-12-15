// Decision waits belong to a live connection. A saved world never restores
// a request that no longer exists, even if it was exported mid-turn.
const waits=new WeakMap()
export function setDecisionWait(a,status){
  if(status)waits.set(a,status)
  else waits.delete(a)
}
export function decisionWait(a){
  // A new arrival is waiting for permission, not a network reply. Preserve
  // that status across reloads while ordinary standby keeps its usual cost.
  if(a?.alive && a.controlled && a.standby && a.awaitingFirstRun)return 'arrival'
  if(a?.alive && a.controlled && !a.standby && a.ready && !a.moving &&
     !a.sequence && !a.construction && !a.queue?.length)return waits.get(a)
}

// Only the villager's physical clock stops. World dates and the times of
// messages, public votes, trades and deliveries stay on the village clock.
const effects=['hydratedUntil','webbedUntil','guardUntil','shockUntil','warnedUntil']
const round=n=>Math.round(n*1e9)/1e9
export function holdBody(a,previousTime,dt){
  for(const key of effects)if(a[key]>previousTime)a[key]=round(a[key]+dt)
  a.stats.held=round((a.stats.held||0)+dt)
}
