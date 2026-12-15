// Batch the trip to the loopback server, never the villagers' conversations.
// Individual lines can finish out of order or before a sibling even starts.
async function post(path,data){
  const res=await fetch('/api/'+path,{
    method:'POST',headers:{'Content-Type':'application/json','X-Hearthvale':'1'},
    body:JSON.stringify(data),keepalive:path==='stop'
  })
  if(!res.ok){
    const {error,code,usage,model}=await res.json()
    throw Object.assign(new Error(error||'Could not reach Codex.'),{code,usage,model})
  }
  return res
}

export async function request(path,data={}){
  return (await post(path,data)).json()
}

export function dispatchTurns(id,streaming,settle,disconnected){
  const batches=new Map()
  let serial=0
  function finish({batchId,index,result,error,code,usage,model}){
    const batch=batches.get(batchId)
    const item=batch?.get(index)
    if(!item)throw new Error('Unexpected Codex batch entry.')
    batch.delete(index)
    if(!batch.size)batches.delete(batchId)
    settle(item,result,error?Object.assign(new Error(error),{code,usage,model}):null)
  }
  async function send(items){
    const batchId=++serial
    batches.set(batchId,new Map(items.entries()))
    try{
      const response=await post('decisions',{id,batchId,turns:items.map(x=>x.input)})
      // The first wave owns the stream. Subsequent POSTs only need an ack.
      if(response.status===202){
        if((await response.json()).batchId!==batchId)throw new Error('Unexpected batch acknowledgement.')
        return
      }
      const stream=response.body.pipeThrough(new TextDecoderStream())
      let buffer=''
      for await(const chunk of stream){
        const lines=(buffer+chunk).split('\n')
        buffer=lines.pop()
        for(const line of lines)if(line)finish(JSON.parse(line))
      }
      throw new Error('The Codex result stream ended.')
    }catch(error){
      // Never re-send a request whose tokens may already have been spent.
      for(const batch of batches.values())for(const item of batch.values())settle(item,null,error)
      batches.clear()
      disconnected(error)
    }
  }
  if(streaming)return send
  return items=>{
    for(const item of items)request('decision',{id,...item.input})
      .then(result=>settle(item,result),error=>settle(item,null,error))
  }
}

export function rejectedOutput(error){
  // The exact messages cover a pre-upgrade local server without error codes.
  return error?.code==='INVALID_OUTPUT' ||
    /^Codex returned an invalid (village action|daily meaning or experience reference|nightly review of the constitution and library)\.$/.test(error?.message)
}

export function slotsFor(run){
  const {parallel,tokenTarget,record:{total}}=run
  if(!Number.isFinite(tokenTarget))return parallel
  // Probe at most two turns when the user has set a soft token target.
  // Limit new commitments near the target using the actual reported mean.
  if(!total.reported)return Math.min(2,parallel)
  const mean=total.tokens/total.reported
  return Math.min(parallel,Math.max(1,Math.floor((tokenTarget-total.tokens)/mean)))
}
