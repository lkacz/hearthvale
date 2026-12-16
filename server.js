import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { CodexBridge, validMeaningOptions, validReflection } from './codex.js'
import { BRIDGE_FORMAT } from './public/bridge-format.js'
import { pages, renderPage, sitemap } from './public/publication.js'

const types = {
  webp:'image/webp', jpg:'image/jpeg',
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8', png: 'image/png', woff2: 'font/woff2', txt: 'text/plain',
}
const MAX_PARALLEL = 10
const TURN_BYTES = 256 * 1024
const errorBody = err => ({
  error:err.message || 'Codex request failed.', usage:err.usage, model:err.model,
  ...(err.code === 'INVALID_OUTPUT' ? { code:err.code } : {}),
})
class RequestError extends Error {
  constructor(status, message) { super(message); this.status = status }
}

async function parseBody(req,path) {
  const chunks = []
  // Up to 100 simultaneous ballot justifications, private experiences
  // and peer opinions can exceed 64 KiB in a single large village.
  const maxBytes=path==='/api/decisions'?MAX_PARALLEL*TURN_BYTES+1024:path==='/api/decision'?TURN_BYTES:64*1024
  let length = 0
  for await (const chunk of req) {
    length += chunk.length
    if (length > maxBytes) throw new RequestError(413, 'Request too large.')
    chunks.push(chunk)
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString())
    if (body && typeof body === 'object') return body
  } catch { /* report a single public error */ }
  throw new RequestError(400, 'Invalid JSON.')
}

function validateTurn(turn) {
  if (typeof turn?.prompt !== 'string' || !turn.prompt.trim()) throw new RequestError(400,'Missing observation.')
  if (Buffer.byteLength(turn.prompt)>TURN_BYTES) throw new RequestError(413,'Observation too large.')
  const {meaningOptions,nightReview=false}=turn
  if (meaningOptions !== undefined && !validMeaningOptions(meaningOptions))
    throw new RequestError(400,'Expected 1 to 8 personal experiences.')
  if (typeof nightReview !== 'boolean') throw new RequestError(400,'Expected a boolean nightReview flag.')
  return {prompt:turn.prompt,...(meaningOptions === undefined ? {} : {meaningOptions}),...(nightReview ? {nightReview} : {})}
}

// Only in-memory session state is shared between tabs. No account data or
// village snapshots are written by this server. Codex manages its own login.
export function makeServer(bridge = new CodexBridge()) {
  let run = null
  function stop() {
    if(run){
      run.abort.abort()
      if(!run.sharedBatches)run.stream?.end()
    }
    run = null
  }
  async function api(path, body, res) {
    if (path === '/api/status') return {...await bridge.status(),maxParallel:MAX_PARALLEL}
    if (path === '/api/login') return bridge.login()
    if (path === '/api/logout') {
      stop()
      await bridge.logout()
      return {}
    }
    if (path === '/api/start') {
      // Old clients expect the two-slot single-decision endpoint.
      const {model, limit, reflection = 'economy', parallel = 2, fast = false} = body
      if (!Number.isInteger(parallel) || parallel<1 || parallel>MAX_PARALLEL)
        throw new RequestError(400,'Choose between 1 and '+MAX_PARALLEL+' parallel decisions.')
      if (typeof fast !== 'boolean') throw new RequestError(400,'Invalid speed setting.')
      if (!Number.isInteger(limit) || limit < 1 || limit > 1000)
        throw new RequestError(400,'Choose between 1 and 1,000 decisions.')
      if (!validReflection(reflection))
        throw new RequestError(400,'Choose economy or default reflection.')
      const status = await bridge.status()
      if (!status.signedIn) throw new RequestError(401,'Sign in with ChatGPT first.')
      if (!status.models.includes(model)) throw new RequestError(400,'Model unavailable.')
      if (fast && !status.fastModels?.includes(model)) throw new RequestError(400,'Fast speed is unavailable for this model.')
      stop()
      run = {id: randomUUID(), model, limit, reflection, parallel, fast, count: 0, pending: 0, abort: new AbortController(),
        sharedBatches:0, seen:new Set()}
      return {id:run.id,format:BRIDGE_FORMAT,nightReview:true,habits:true,parallel,fast}
    }
    if (!run || run.id !== body.id) throw new RequestError(409,'This run ended or another tab started a new run.')
    if (path === '/api/stop') { stop(); return {} }
    const batch = path === '/api/decisions'
    if (!batch && path !== '/api/decision') throw new RequestError(404,'Unknown endpoint.')
    const session = run
    const turns = batch ? body.turns : [body]
    if (!Array.isArray(turns) || !turns.length || turns.length > MAX_PARALLEL)
      throw new RequestError(400,'Invalid batch size.')
    if (session.count + turns.length > session.limit) throw new RequestError(429,'Decision budget used.')
    if (session.pending + turns.length > session.parallel) throw new RequestError(429,'All decision slots are occupied.')
    const inputs = turns.map(validateTurn)
    const shared = batch && body.batchId!==undefined
    if(shared && (!Number.isSafeInteger(body.batchId)||body.batchId<1))
      throw new RequestError(400,'Invalid batch ID.')
    if(session.abort.signal.aborted)throw new RequestError(409,'This run ended.')
    if(shared){
      if(session.seen.has(body.batchId))throw new RequestError(409,'Batch already submitted.')
      session.seen.add(body.batchId)
      session.sharedBatches++
    }
    // Keep a single result stream for the whole run. Further waves can
    // refill even one free slot, without occupying another HTTP/1 socket
    // for the duration of a model turn.
    if(shared && !session.stream){
      session.stream=res
      res.on('close',()=>{if(!res.writableEnded)session.abort.abort()})
    }
    const stream=shared?session.stream:res
    const abort = new AbortController()
    if(!shared)res.on('close', () => { if (!res.writableEnded) abort.abort() })
    // Reserve every slot before awaiting anything. Each completion frees its
    // own slot immediately, even while the rest of the batch is in flight.
    session.count+=inputs.length
    session.pending+=inputs.length
    async function decide(input) {
      try {
        return await bridge.decide({
          ...input, model:session.model, reflection:session.reflection, fast:session.fast,
          signal:AbortSignal.any([abort.signal, session.abort.signal, AbortSignal.timeout(120000)])
        })
      } finally { session.pending-- }
    }
    if (!batch) return decide(inputs[0])
    // Group transport only. No villager receives another's prompt or reply.
    if(stream===res){
      stream.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8'})
      stream.flushHeaders()
    }else{
      res.writeHead(202,{'Content-Type':'application/json'})
      res.end(JSON.stringify({batchId:body.batchId}))
    }
    await Promise.all(inputs.map(async (input,index)=>{
      let packet
      try { packet={index,result:await decide(input)} }
      catch(err) { packet={index,...errorBody(err)} }
      if (shared)packet.batchId=body.batchId
      if (!stream.destroyed) stream.write(JSON.stringify(packet)+'\n')
    }))
    if(shared)session.sharedBatches--
    if (!shared || (session.abort.signal.aborted && !session.sharedBatches))stream.end()
  }
  const server = createServer(async (req,res) => {
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'")
    function json(status, data) {
      res.writeHead(status, {'Content-Type':'application/json'})
      res.end(JSON.stringify(data))
    }
    const host = req.headers.host
    if (![ '127.0.0.1:', 'localhost:' ].some(prefix => host === prefix + server.address().port))
      return json(403, {error:'Loopback only.'})
    const path = req.url.split('?')[0]
    if (path.startsWith('/api/')) {
      if (req.method !== 'POST' || req.headers.origin !== 'http://' + host ||
          req.headers['content-type'] !== 'application/json' || req.headers['x-hearthvale'] !== '1')
        return json(403, {error:'Use the local MINDSETtlers application.'})
      try {
        const result = await api(path, await parseBody(req,path), res)
        if(!res.headersSent) json(200,result)
      } catch (err) {
        if(res.headersSent) res.destroy()
        else json(err.status || 502,errorBody(err))
      }
      return
    }
    const page=({'/index.html':'/','/agresja.html':'/agresja'})[path]||path
    if(req.method==='GET' && page==='/sitemap.xml'){
      res.writeHead(200,{'Content-Type':'application/xml; charset=utf-8'})
      return res.end(sitemap())
    }
    const file=pages[page]?(pages[page][0]==='game'?'/index.html':'/agresja.html'):path
    const type = types[file.split('.').at(-1)]
    if (req.method !== 'GET' || !type || !/^\/(fonts\/)?[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(file))
      return json(404, {error:'Not found.'})
    try {
      const bytes = await readFile(new URL('./public' + file, import.meta.url))
      res.writeHead(200, {'Content-Type':type})
      res.end(pages[page]?renderPage(bytes.toString('utf8'),page):bytes)
    } catch { json(404, {error:'Not found.'}) }
  })
  server.on('close', () => { stop(); bridge.close() })
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = makeServer()
  server.listen(Number(process.env.PORT || 4173), '127.0.0.1', () =>
    console.log('MINDSETtlers is running at http://127.0.0.1:' + server.address().port))
  for (const name of ['SIGINT','SIGTERM']) process.once(name, () => {
    server.close()
    server.closeAllConnections()
  })
}
