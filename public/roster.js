// IDs are durable references used by books, votes, chests and model usage.
// Never renumber them. Cache just the live roster, including rebirths, until
// someone joins or leaves. This cache is not part of the save.
const cache=new WeakMap()
export function roster(w){
  if(!w.departedIds?.length)return w.agents
  const {agents}=w
  const size=agents.length-w.departedIds.length
  const old=cache.get(agents)
  if(old && old.size===size && old.length===agents.length)return old.list
  const list=agents.filter(a=>!a.departed)
  cache.set(agents,{list,size,length:agents.length})
  return list
}
