import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter, once } from 'node:events'
import { get } from 'node:http'
import { makeServer } from '../server.js'

const model = 'gpt-6-luna'
const result = { action: { action: 'rest' }, usage: { totalTokens: 127 } }

// Use the real HTTP listener and a controllable stand-in for subscription turns.
async function localServer(t) {
  const events = new EventEmitter()
  const calls = []
  const bridge = {
    signedIn: true, requests: 0,
    status() {
      this.requests++
      return { signedIn: this.signedIn, models: [model], model, fastModels: this.fastModels }
    },
    login() { this.signedIn = true; return { url: 'https://auth.openai.com/' } },
    logout() { this.signedIn = false },
    decide({ signal, ...params }) {
      const { promise, resolve, reject } = Promise.withResolvers()
      calls.push({ signal, ...params, resolve, reject })
      signal.addEventListener('abort', () => reject(new Error('Cancelled')), { once: true })
      events.emit('decision')
      return promise
    },
    close() { this.closed = true },
  }
  const server = makeServer(bridge)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    const closed = once(server, 'close')
    server.close()
    server.closeAllConnections()
    await closed
    assert.equal(bridge.closed, true)
  })
  const origin = 'http://127.0.0.1:' + server.address().port
  const headers = { origin, 'content-type': 'application/json', 'x-hearthvale': '1' }
  function post(endpoint, data = {}, options = {}) {
    return fetch(origin + '/api/' + endpoint, {
      method: 'POST', headers, body: JSON.stringify(data), ...options,
    })
  }
  async function api(endpoint, data = {}, options = {}) {
    const response = await post(endpoint, data, options)
    return { status: response.status, body: await response.json() }
  }
  async function start(limit) {
    const { status, body } = await api('start', { model, limit })
    assert.equal(status, 200)
    assert.ok(body.id)
    return body.id
  }
  async function waitFor(count) {
    while (calls.length < count) await once(events, 'decision', { signal: AbortSignal.timeout(3000) })
  }
  return { origin, api, post, headers, start, waitFor, calls, bridge }
}

// Read the actual wire representation one line at a time. Neither TCP chunk
// boundaries nor completion order identify the villager associated with a turn.
async function* packets(response) {
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('content-type'), 'application/x-ndjson; charset=utf-8')
  let pending = ''
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    pending += chunk
    let end
    while ((end = pending.indexOf('\n')) !== -1) {
      yield JSON.parse(pending.slice(0, end))
      pending = pending.slice(end + 1)
    }
  }
  assert.equal(pending, '', 'every packet ends with a newline')
}

const observations = (...names) => names.map(prompt => ({ prompt }))

test('only public assets are served and only local same-origin JSON clients can call the API', async t => {
  const { origin, api, headers, bridge } = await localServer(t)
  const home = await fetch(origin + '/')
  assert.equal(home.status, 200)
  assert.match(await home.text(), /MINDSETtlers/)
  assert.match(home.headers.get('content-security-policy'), /frame-ancestors 'none'/)
  assert.equal(home.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(home.headers.get('cache-control'), 'no-store')
  for (const path of ['/codex.js', '/server.js', '/package.json', '/fonts/%2e%2e%2fserver.js']) {
    assert.equal((await fetch(origin + path)).status, 404)
  }
  // Node's fetch controls the Host header, so exercise its validation with http.get.
  const req = get(origin, { headers: { host: 'outside.test' } })
  const [outside] = await once(req, 'response')
  outside.resume()
  assert.equal(outside.statusCode, 403)
  assert.equal((await fetch(origin + '/api/status')).status, 403)
  for (const changes of [{ origin: 'https://outside.test' }, { origin: 'null' },
    { 'content-type': 'text/plain' }, { 'x-hearthvale': '0' }]) {
    assert.equal((await api('status', {}, { headers: { ...headers, ...changes } })).status, 403)
  }
  assert.equal((await api('status', {}, { body: '{invalid' })).status, 400)
  assert.equal((await api('status', { text: 'x'.repeat(65536) })).status, 413)
  assert.equal(bridge.requests, 0)
  assert.equal((await api('status')).body.signedIn, true)
})

test('a crowded ballot can exceed 64 KiB while model inputs remain bounded',async t=>{
  const {api,start,calls,waitFor}=await localServer(t)
  const id=await start(1)
  const prompt='Personal reasons for proposed laws. '.repeat(2200)
  assert.equal((await api('decision',{id,prompt:'x'.repeat(262144)})).status,413)
  const response=api('decision',{id,prompt})
  await waitFor(1)
  assert.equal(calls[0].prompt,prompt)
  calls[0].resolve(result)
  assert.equal((await response).status,200)
})

test('run creation requires ChatGPT, an available model and an integer decision budget', async t => {
  const { api, start, calls } = await localServer(t)
  await api('logout')
  assert.equal((await api('start', { limit: 1, model })).status, 401)
  assert.ok((await api('login')).body.url)
  for (const limit of [0, -1, 1001, 2.5, '2']) {
    assert.equal((await api('start', { limit, model })).status, 400)
  }
  assert.equal((await api('start', { limit: 1, model: 'not-listed' })).status, 400)
  const id = await start(1000)
  assert.equal((await api('decision', { id: 'incorrect', prompt: 'world' })).status, 409)
  assert.equal((await api('decision', { id, prompt: ' ' })).status, 400)
  assert.equal(calls.length, 0)
})

test('reflection is validated once at run creation, defaults to economy and stays fixed for decisions', async t => {
  const { api, start, waitFor, calls, bridge } = await localServer(t)
  const first = await start(1)
  for (const reflection of [null, '', 'low', 'Default', 1, false, {}, ['economy']]) {
    const response = await api('start', { model, limit: 1, reflection })
    assert.equal(response.status, 400)
    assert.match(response.body.error, /reflection/)
  }
  assert.equal(bridge.requests, 1)
  for (const [index, reflection] of ['economy', 'default', 'economy'].entries()) {
    const id = index === 0 ? first : (await api('start', { model, limit: 1, reflection })).body.id
    assert.ok(id)
    const pending = api('decision', {
      id, prompt: 'world', reflection: reflection === 'economy' ? 'default' : 'economy',
    })
    await waitFor(index + 1)
    assert.equal(calls[index].reflection, reflection)
    calls[index].resolve(result)
    assert.deepEqual(await pending, { status: 200, body: result })
    assert.equal((await api('decision', { id, prompt: 'world' })).status, 429)
  }
  assert.equal(calls.length, 3)
})

test('an optional daily report shares the decision request and its budget', async t => {
  const { api, start, waitFor, calls } = await localServer(t)
  const id = await start(2)
  for (const meaningOptions of [null, 0, -1, 1.5, 9, '2', {}, [1], false]) {
    const response = await api('decision', { id, prompt: 'world', meaningOptions })
    assert.equal(response.status, 400)
    assert.match(response.body.error, /1 to 8/)
  }
  assert.equal(calls.length, 0)
  const due = api('decision', { id, prompt: 'due', meaningOptions: 8 })
  await waitFor(1)
  const ordinary = api('decision', { id, prompt: 'ordinary' })
  await waitFor(2)
  assert.equal(calls[0].meaningOptions, 8)
  assert.ok(!('meaningOptions' in calls[1]))
  const body = { ...result, lifeMeaning: { text: 'Sharing my meal mattered today. 🌾', experience: '8' } }
  calls[1].resolve(result)
  calls[0].resolve(body)
  assert.deepEqual(await due, { status: 200, body })
  assert.deepEqual(await ordinary, { status: 200, body: result })
  assert.equal((await api('decision', { id, prompt: 'world' })).status, 429)
  assert.equal(calls.length, 2)
})

test('the bridge advertises nightly reviews and validates them per turn before reserving budget', async t => {
  const { api, waitFor, calls } = await localServer(t)
  const { body: { id, nightReview } } = await api('start', { model, limit: 2 })
  assert.equal(nightReview, true)
  for (const invalid of [null, 0, 'true', [], {}]) {
    const response = await api('decision', { id, prompt: 'world', nightReview: invalid })
    assert.equal(response.status, 400)
    assert.match(response.body.error, /boolean nightReview/)
  }
  assert.equal(calls.length, 0)
  const due = api('decision', { id, prompt: 'due', nightReview: true, meaningOptions: 1 })
  await waitFor(1)
  const ordinary = api('decision', { id, prompt: 'ordinary' })
  await waitFor(2)
  assert.equal(calls[0].nightReview, true)
  assert.equal(calls[0].meaningOptions, 1)
  assert.ok(!('nightReview' in calls[1]))
  const body = {
    ...result,
    lifeMeaning: { text: 'I learned something.', experience: '1' },
    nightReview: { constitution: 'No proposals yet.', library: 'I want to write soon.' },
  }
  calls[1].resolve(result)
  calls[0].resolve(body)
  assert.deepEqual(await due, { status: 200, body })
  assert.deepEqual(await ordinary, { status: 200, body: result })
  assert.equal((await api('decision', { id, prompt: 'world', nightReview: true })).status, 429)
  assert.equal(calls.length, 2)
})

test('a failed daily meaning preserves reported usage and consumes one decision', async t => {
  const { api, start, waitFor, calls } = await localServer(t)
  const id = await start(1)
  const due = api('decision', { id, prompt: 'due', meaningOptions: 1 })
  await waitFor(1)
  assert.equal(calls[0].meaningOptions, 1)
  const error = 'Invalid daily meaning.'
  calls[0].reject(Object.assign(new Error(error), { usage: result.usage, model }))
  assert.deepEqual(await due, { status: 502, body: { error, usage: result.usage, model } })
  assert.equal((await api('decision', { id, prompt: 'world' })).status, 429)
  assert.equal(calls.length, 1)
})

test('two turns may overlap and reserve the budget before model responses arrive', async t => {
  const { api, start, waitFor, calls } = await localServer(t)
  const id = await start(3)
  const decide = () => api('decision', { id, prompt: 'world', model: 'unlisted' })
  const pair = Promise.all([decide(), decide()])
  await waitFor(2)
  assert.equal((await decide()).status, 429)
  assert.equal(calls.length, 2)
  assert.ok(calls.every(call => call.model === model))
  calls[1].resolve(result)
  calls[0].resolve(result)
  for (const reply of await pair) assert.deepEqual(reply, { status: 200, body: result })
  const last = decide()
  await waitFor(3)
  assert.equal((await decide()).status, 429)
  calls[2].reject(new Error('Upstream error'))
  assert.equal((await last).status, 502)
  assert.equal((await decide()).status, 429)
  assert.equal(calls.length, 3)
})

test('replacing, stopping or signing out cancels old turns and invalidates their run IDs', async t => {
  const { api, start, waitFor, calls } = await localServer(t)
  let id = await start(2)
  for (const operation of ['start', 'stop', 'logout']) {
    const index = calls.length
    const pending = api('decision', { id, prompt: 'world' })
    await waitFor(index + 1)
    const next = await api(operation, { id, limit: 2, model })
    assert.equal(next.status, 200)
    assert.equal(calls[index].signal.aborted, true)
    assert.ok((await pending).status >= 400)
    assert.equal((await api('decision', { id, prompt: 'stale' })).status, 409)
    if (operation === 'start') {
      assert.notEqual(next.body.id, id)
      id = next.body.id
    } else if (operation === 'stop') id = await start(2)
  }
  assert.equal((await api('status')).body.signedIn, false)
})

test('disconnecting the browser cancels only its own pending decision', async t => {
  const { api, start, waitFor, calls } = await localServer(t)
  const id = await start(2)
  const controller = new AbortController()
  const pending = api('decision', { id, prompt: 'world' }, { signal: controller.signal })
  await waitFor(1)
  const cancelled = once(calls[0].signal, 'abort', { signal: AbortSignal.timeout(3000) })
  controller.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  await cancelled
  const other = api('decision', { id, prompt: 'other' })
  await waitFor(2)
  assert.equal(calls[1].signal.aborted, false)
  calls[1].resolve(result)
  assert.equal((await other).status, 200)
})

test('parallel and Fast settings are bounded by local capacity and model availability', { timeout: 10000 }, async t => {
  const { api, post, waitFor, bridge, calls } = await localServer(t)
  const { maxParallel } = (await api('status')).body
  assert.equal(maxParallel, 10)
  const settings = { model, limit: 10 }
  const legacy = await api('start', settings)
  assert.equal(legacy.body.parallel, 2)
  assert.equal(legacy.body.fast, false)
  for (const parallel of [null, 0, -2, 1.5, '2', false, maxParallel + 1]) {
    assert.equal((await api('start', { ...settings, parallel })).status, 400)
  }
  for (const fast of ['false', null, 1, {}, true]) {
    assert.equal((await api('start', { ...settings, fast })).status, 400)
  }
  // Invalid settings never replace the previous run.
  assert.equal((await api('stop', { id: legacy.body.id })).status, 200)
  bridge.fastModels = [model]
  const { body: { id, parallel, fast } } = await api('start', {
    ...settings, parallel: maxParallel, fast: true, reflection: 'default',
  })
  assert.equal(parallel, 10)
  assert.equal(fast, true)
  const turns = Array.from({ length: 10 }, (_, index) => ({
    prompt: 'Villager ' + index, model: 'unlisted', fast: false, reflection: 'economy',
  }))
  const response = await post('decisions', { id, turns })
  await waitFor(10)
  assert.equal(calls.length, 10)
  for (const [index, call] of calls.entries()) {
    assert.equal(call.prompt, turns[index].prompt)
    assert.equal(call.fast, true)
    assert.equal(call.reflection, 'default')
    assert.equal(call.model, model)
    call.resolve(result)
  }
  const rows = await Array.fromAsync(packets(response))
  assert.deepEqual(rows.map(row => row.index).sort(), turns.map((_, i) => i))
  assert.ok(rows.every(row => row.result.usage.totalTokens === result.usage.totalTokens))
})

test('bad batch entries, invalid sizes and oversized prompts fail before any turn or budget is reserved', { timeout: 10000 }, async t => {
  const { api, post, start, waitFor, calls } = await localServer(t)
  const id = await start(2)
  const valid = { prompt: 'first' }
  const batch = turns => api('decisions', { id, turns })
  for (const turns of [null, {}, [], Array(11).fill(valid), [valid, null], [valid, { prompt: ' ' }],
    [valid, { ...valid, nightReview: 1 }], [valid, { ...valid, meaningOptions: 9 }]]) {
    assert.equal((await batch(turns)).status, 400)
  }
  assert.equal((await batch([valid, { prompt: '🌱'.repeat(65537) }])).status, 413)
  assert.equal((await batch([{ prompt: 'x'.repeat(10 * 262144 + 1024) }])).status, 413)
  assert.equal((await batch(observations('one', 'two', 'three'))).status, 429)
  assert.equal(calls.length, 0)
  const response = await post('decisions', { id, turns: [valid, { prompt: 'x'.repeat(262144) }] })
  await waitFor(2)
  calls.forEach(call => call.resolve(result))
  assert.equal((await Array.fromAsync(packets(response))).length, 2)
  assert.equal((await batch([valid])).status, 429)
})

test('racing batches reserve all their slots atomically and share the single-turn budget', { timeout: 10000 }, async t => {
  const { api, post, calls, waitFor } = await localServer(t)
  const { id } = (await api('start', { model, parallel: 3, limit: 4 })).body
  const issue = (...names) => post('decisions', { id, turns: observations(...names) })
  const pairs = await Promise.all([issue('A', 'B'), issue('C', 'D')])
  assert.deepEqual(pairs.map(r => r.status).sort(), [200, 429])
  assert.match((await pairs.find(r => !r.ok).json()).error, /slots/)
  assert.equal(calls.length, 2)
  assert.deepEqual(calls.map(c => c.prompt), pairs[0].ok ? ['A', 'B'] : ['C', 'D'])
  const single = api('decision', { id, prompt: 'E' })
  await waitFor(3)
  assert.match((await (await issue('F')).json()).error, /slots/)
  calls[2].resolve(result)
  assert.equal((await single).status, 200)
  calls[1].resolve(result)
  const rows = packets(pairs.find(r => r.ok))
  assert.deepEqual((await rows.next()).value, { index: 1, result })
  // Two slots are free, but only one decision remains. The rejected pair
  // must leave it available while the first slow response is still open.
  assert.match((await (await issue('F', 'G')).json()).error, /budget/)
  const refill = await issue('F')
  await waitFor(4)
  assert.equal(calls[3].prompt, 'F')
  calls[3].resolve(result)
  assert.deepEqual(await Array.fromAsync(packets(refill)), [{ index: 0, result }])
  assert.equal((await api('decision', { id, prompt: 'G' })).status, 429)
  assert.equal(calls.length, 4)
  calls[0].resolve(result)
  assert.deepEqual(await Array.fromAsync(rows), [{ index: 0, result }])
})

test('streams deliver out-of-order results with per-villager reports, usage and isolated invalid actions', { timeout: 10000 }, async t => {
  const { api, post, waitFor, calls } = await localServer(t)
  const { id } = (await api('start', { model, parallel: 3, limit: 4 })).body
  const turns = [
    { prompt: 'Rowan', meaningOptions: 3 }, { prompt: 'Pip', nightReview: true }, { prompt: 'Iris' },
  ]
  const stream = packets(await post('decisions', { id, turns }))
  await waitFor(3)
  const sent = calls.map(({ signal, resolve, reject, ...input }) => input)
  assert.deepEqual(sent, turns.map(turn => ({ ...turn, model, fast: false, reflection: 'economy' })))
  const failure = { code: 'INVALID_OUTPUT', model: 'rerouted', usage: { totalTokens: 48 } }
  const message = 'Codex returned an invalid village action.'
  calls[2].reject(Object.assign(new Error(message), failure))
  assert.deepEqual((await stream.next()).value, { index: 2, error: message, ...failure })
  const refill = api('decision', { id, prompt: 'Iris again' })
  await waitFor(4)
  assert.ok(calls.every(call => !call.signal.aborted))
  calls[3].resolve(result)
  assert.deepEqual(await refill, { status: 200, body: result })
  const night = { ...result, nightReview: { constitution: 'I will wait.', library: 'Two lines\n🌱' } }
  calls[1].resolve(night)
  assert.deepEqual((await stream.next()).value, { index: 1, result: night })
  const daily = { ...result, lifeMeaning: { experience: '3', text: 'I helped a neighbor.' } }
  calls[0].resolve(daily)
  assert.deepEqual(await Array.fromAsync(stream), [{ index: 0, result: daily }])
  assert.equal((await api('decision', { id, prompt: 'No free retry' })).status, 429)
})

test('the single-turn endpoint also identifies malformed output without swallowing usage or ending a run', async t => {
  const { api, start, waitFor, calls } = await localServer(t)
  const id = await start(2)
  const pending = api('decision', { id, prompt: 'first' })
  await waitFor(1)
  const failure = { code: 'INVALID_OUTPUT', model, usage: result.usage }
  const message = 'Codex returned an invalid daily meaning or experience reference.'
  calls[0].reject(Object.assign(new Error(message), failure))
  assert.deepEqual(await pending, { status: 502, body: { error: message, ...failure } })
  const next = api('decision', { id, prompt: 'next' })
  await waitFor(2)
  calls[1].resolve(result)
  assert.deepEqual(await next, { status: 200, body: result })
})

test('disconnecting one stream cancels only its unfinished turns and does not refund them', { timeout: 10000 }, async t => {
  const { api, post, waitFor, calls } = await localServer(t)
  const { id } = (await api('start', { model, parallel: 4, limit: 5 })).body
  const controller = new AbortController()
  const disconnected = packets(await post('decisions', { id, turns: observations('A', 'B', 'C') }, { signal: controller.signal }))
  const independent = api('decision', { id, prompt: 'D' })
  await waitFor(4)
  calls[0].resolve(result)
  assert.deepEqual((await disconnected.next()).value, { index: 0, result })
  const aborted = calls.slice(1, 3).map(call => once(call.signal, 'abort'))
  controller.abort()
  await assert.rejects(disconnected.next(), { name: 'AbortError' })
  await Promise.all(aborted)
  assert.equal(calls[3].signal.aborted, false)
  calls[3].resolve(result)
  assert.equal((await independent).status, 200)
  const refill = await post('decisions', { id, turns: observations('E') })
  await waitFor(5)
  calls[4].resolve(result)
  assert.deepEqual(await Array.fromAsync(packets(refill)), [{ index: 0, result }])
  assert.equal((await api('decision', { id, prompt: 'F' })).status, 429)
})

test('a run replacement cancels every outstanding batch entry and isolates the next budget', { timeout: 10000 }, async t => {
  const { api, post, start, waitFor, calls } = await localServer(t)
  const id = await start(2)
  const first = await post('decisions', { id, turns: observations('A', 'B') })
  await waitFor(2)
  const next = await start(2)
  const old = await Array.fromAsync(packets(first))
  assert.deepEqual(old.sort((a, b) => a.index - b.index),
    [{ index: 0, error: 'Cancelled' }, { index: 1, error: 'Cancelled' }])
  assert.ok(calls.every(call => call.signal.aborted))
  assert.equal((await api('decisions', { id, turns: observations('stale') })).status, 409)
  const fresh = await post('decisions', { id: next, turns: observations('C', 'D') })
  await waitFor(4)
  calls.slice(2).forEach(call => call.resolve(result))
  assert.equal((await Array.fromAsync(packets(fresh))).length, 2)
  assert.equal((await api('decision', { id: next, prompt: 'E' })).status, 429)
})

test('one shared stream delivers acknowledged refills before a slow first wave, keyed by batch and index', { timeout: 10000 }, async t => {
  const { api, post, start, waitFor, calls } = await localServer(t)
  const id = await start(4)
  const wave = (batchId, ...names) => ({ id, batchId, turns: observations(...names) })
  for (const bad of [0, -1, 1.5, '2', null, false, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal((await api('decisions', wave(bad, 'invalid'))).status, 400)
  }
  const stream = packets(await post('decisions', wave(1, 'Rowan', 'Pip')))
  await waitFor(2)
  calls[1].resolve(result)
  assert.deepEqual((await stream.next()).value, { batchId: 1, index: 1, result })

  const next = await api('decisions', wave(2, 'Iris'))
  assert.deepEqual(next, { status: 202, body: { batchId: 2 } })
  await waitFor(3)
  assert.equal(calls[2].prompt, 'Iris')
  const failure = { code: 'INVALID_OUTPUT', model, usage: { totalTokens: 85 } }
  calls[2].reject(Object.assign(new Error('Bad output'), failure))
  assert.deepEqual((await stream.next()).value, { batchId: 2, index: 0, error: 'Bad output', ...failure })

  assert.deepEqual(await api('decisions', wave(3, 'Fern')), { status: 202, body: { batchId: 3 } })
  await waitFor(4)
  const fern = { action: { action: 'observe', target: 'here' }, usage: { totalTokens: 71 } }
  calls[3].resolve(fern)
  assert.deepEqual((await stream.next()).value, { batchId: 3, index: 0, result: fern })
  assert.equal((await api('decisions', wave(4, 'overflow'))).status, 429)
  assert.equal(calls.length, 4)
  calls[0].resolve(result)
  assert.deepEqual((await stream.next()).value, { batchId: 1, index: 0, result })
  assert.equal((await api('stop', { id })).status, 200)
  assert.equal((await stream.next()).done, true)
})

test('disconnecting the shared stream cancels all of its outstanding waves', { timeout: 10000 }, async t => {
  const { api, post, start, waitFor, calls } = await localServer(t)
  const id = await start(3)
  const controller = new AbortController()
  const stream = packets(await post('decisions', { id, batchId: 1, turns: observations('A', 'B') },
    { signal: controller.signal }))
  await waitFor(2)
  calls[0].resolve(result)
  assert.deepEqual((await stream.next()).value, { batchId: 1, index: 0, result })
  assert.equal((await api('decisions', { id, batchId: 2, turns: observations('C') })).status, 202)
  await waitFor(3)
  const aborted = calls.slice(1).map(call => once(call.signal, 'abort'))
  controller.abort()
  await assert.rejects(stream.next(), { name: 'AbortError' })
  await Promise.all(aborted)
  assert.equal(calls.length, 3)
})

test('duplicate shared IDs cannot double-spend a run and a legacy turn cannot strand its idle stream', { timeout: 10000 }, async t => {
  const { api, post, start, waitFor, calls } = await localServer(t)
  const id = await start(2)
  const first = { id, batchId: 1, turns: observations('A') }
  const pair = await Promise.all([post('decisions', first), post('decisions', first)])
  assert.deepEqual(pair.map(r => r.status).sort(), [200, 409])
  assert.match((await pair.find(r => !r.ok).json()).error, /already submitted/)
  const rows = packets(pair.find(r => r.ok))
  assert.equal(calls.length, 1)
  calls[0].resolve(result)
  assert.deepEqual((await rows.next()).value, { batchId: 1, index: 0, result })
  assert.equal((await api('decisions', first)).status, 409)
  const legacy = api('decision', { id, prompt: 'B' })
  await waitFor(2)
  assert.equal(calls[1].prompt, 'B')
  assert.equal((await api('stop', { id })).status, 200)
  assert.equal((await legacy).body.error, 'Cancelled')
  assert.equal((await rows.next()).done, true)
  const next = await start(1)
  const fresh = packets(await post('decisions', { ...first, id: next }))
  await waitFor(3)
  calls[2].resolve(result)
  assert.deepEqual((await fresh.next()).value, { batchId: 1, index: 0, result })
  await api('stop', { id: next })
  assert.equal((await fresh.next()).done, true)
})

test('stopping a run flushes every pending shared packet before closing its stream', { timeout: 10000 }, async t => {
  const { api, post, waitFor, calls } = await localServer(t)
  const { id } = (await api('start', { model, parallel: 3, limit: 3 })).body
  const stream = packets(await post('decisions', { id, batchId: 1, turns: observations('A', 'B') }))
  assert.equal((await api('decisions', { id, batchId: 2, turns: observations('C') })).status, 202)
  await waitFor(3)
  assert.equal((await api('stop', { id })).status, 200)
  assert.ok(calls.every(call => call.signal.aborted))
  const cancelled = await Array.fromAsync(stream)
  assert.deepEqual(cancelled.sort((a, b) => a.batchId - b.batchId || a.index - b.index), [
    { batchId: 1, index: 0, error: 'Cancelled' },
    { batchId: 1, index: 1, error: 'Cancelled' },
    { batchId: 2, index: 0, error: 'Cancelled' },
  ])
})
