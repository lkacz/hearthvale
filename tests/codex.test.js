import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter, once } from 'node:events'
import { PassThrough } from 'node:stream'
import { CodexBridge } from '../codex.js'

const model = 'gpt-6-luna'
const account = { type: 'chatgpt', planType: 'plus', email: 'private@example.test' }
const total = { inputTokens: 108, cachedInputTokens: 34, outputTokens: 22, reasoningOutputTokens: 8, totalTokens: 130 }
const loginUrl = 'https://auth.openai.com/oauth/authorize?state=nonce'
const disabled = 'apps hooks plugins shell_tool shell_snapshot unified_exec code_mode_host computer_use browser_use in_app_browser view_image image_generation multi_agent multi_agent_v2 memories goals'

// An in-memory JSONL peer. No account, CLI, or connection is needed by these tests.
function fixture(t, options = {}) {
  const child = new EventEmitter()
  child.stdout = new PassThrough()
  child.stdin = new PassThrough()
  child.kill = () => child.emit('close')
  const state = {
    account, loginUrl, ...options, requests: [], threads: [], turns: [], starts: 0,
    notify(method, params) { child.stdout.write(JSON.stringify({ method, params }) + '\n') },
    write(packet) { child.stdout.write(JSON.stringify(packet) + '\n') },
    finish(index, action, error, text = JSON.stringify(action)) {
      const { threadId } = state.turns[index]
      const turnId = 'tr-' + threadId
      state.notify('item/completed', { threadId, turnId, item: { type: 'agentMessage', text } })
      if (!state.omitUsage) state.notify('thread/tokenUsage/updated', { threadId, turnId, tokenUsage: { total } })
      state.notify('turn/completed', { threadId, turn: { id: turnId, status: error ? 'failed' : 'completed', error } })
    },
  }
  function handle({ params, method }) {
    switch (method) {
      case 'config/read':
        return { config: {
          features: Object.fromEntries(disabled.split(' ').map(key => [key, false])),
          web_search: 'disabled', mcp_servers: state.mcp || {},
        } }
      case 'account/read': return { account: state.account }
      case 'account/login/start': return { type: 'chatgpt', loginId: 'nonce', authUrl: state.loginUrl }
      case 'account/logout': state.account = null; return {}
      case 'model/list': {
        const entry = name => ({
          model: name, defaultReasoningEffort: state.defaultEffort || 'high',
          supportedReasoningEfforts: (state.efforts || ['high', 'low']).map(reasoningEffort => ({ reasoningEffort })),
          ...state.metadata?.[name],
        })
        if (params.cursor) return { data: [entry(model), ...(state.extraModels || []).map(entry)] }
        return { data: [entry('gpt-6.2-sol'), { ...entry('hidden'), hidden: true }], nextCursor: 'page2' }
      }
      case 'thread/start': {
        const id = 'thread-' + state.threads.length
        state.threads.push(params)
        return {
          thread: { id, ephemeral: params.ephemeral, environments: params.environments },
          model: params.model, modelProvider: params.modelProvider, approvalPolicy: params.approvalPolicy,
          sandbox: { type: 'readOnly', networkAccess: false }, ...state.override,
        }
      }
      case 'turn/start':
        state.turns.push(params)
        child.emit('started')
        return { turn: { id: 'tr-' + params.threadId } }
      default: return {}
    }
  }
  child.stdin.on('data', chunk => {
    const packet = JSON.parse(chunk.toString())
    state.requests.push(packet)
    if (packet.id == null || !packet.method) return
    const result = handle(packet)
    queueMicrotask(() => state.write({ id: packet.id, result }))
  })
  state.bridge = new CodexBridge({
    start() { state.starts++; return child },
    timeoutMs: options.timeoutMs ?? 250,
  })
  state.waitTurns = async count => {
    while (state.turns.length < count) await once(child, 'started')
  }
  t.after(() => state.bridge.close())
  return state
}

test('ChatGPT sign-in, model discovery and logout keep account details private', async t => {
  const state = fixture(t, { account: null })
  const { bridge } = state
  assert.deepEqual(await bridge.status(), {
    available: true, signedIn: false, plan: null, models: ['gpt-6.2-sol', model], model,
  })
  assert.deepEqual(await bridge.login(), { url: loginUrl })
  assert.deepEqual(state.requests.at(-1).params, { type: 'chatgpt' })
  state.account = account
  state.notify('account/login/completed', { loginId: 'nonce', success: true })
  const status = await bridge.status()
  assert.equal(status.signedIn, true)
  assert.equal(status.plan, 'plus')
  assert.ok(!JSON.stringify(status).includes(account.email))
  await bridge.logout()
  assert.equal((await bridge.status()).signedIn, false)
})

test('rejects unexpected sign-in destinations and never relays upstream login diagnostics', async t => {
  const state = fixture(t, { account: null, loginUrl: 'https://auth.openai.com@elsewhere.test/signin' })
  await assert.rejects(state.bridge.login(), /unexpected sign-in/)
  state.loginUrl = loginUrl
  await state.bridge.login()
  state.notify('account/login/completed', { loginId: 'nonce', success: false, error: 'sensitive tokens' })
  const status = await state.bridge.status()
  assert.match(status.error, /sign-in/)
  assert.doesNotMatch(status.error, /sensitive/)
})

test('refuses API key accounts, unlisted models and unsafe local configuration before a turn', async t => {
  const state = fixture(t, { account: { type: 'apiKey' } })
  await assert.rejects(state.bridge.decide({ model, prompt: 'observation' }), /Sign in/)
  state.account = account
  await assert.rejects(state.bridge.decide({ model: 'hidden', prompt: 'observation' }), /listed/)
  state.override = { sandbox: { type: 'dangerFullAccess' } }
  await assert.rejects(state.bridge.decide({ model, prompt: 'observation' }), /isolate/)
  assert.equal(state.turns.length, 0)
  const connected = fixture(t, { mcp: { external: {} } })
  assert.equal((await connected.bridge.status()).available, false)
})

test('concurrent decisions use separate isolated threads and sanitized actions with actual usage', async t => {
  const state = fixture(t)
  const a = state.bridge.decide({ model, prompt: 'first' })
  const b = state.bridge.decide({ model, prompt: 'second' })
  await state.waitTurns(2)
  assert.equal(state.starts, 1)
  assert.equal(state.threads.length, 2)
  for (const params of state.threads) {
    assert.equal(params.ephemeral, true)
    assert.equal(params.approvalPolicy, 'never')
    assert.equal(params.sandbox, 'read-only')
    assert.deepEqual(params.environments, [])
    assert.deepEqual(params.selectedCapabilityRoots, [])
  }
  for (const params of state.turns) {
    assert.equal(params.effort, 'low')
    assert.equal(params.serviceTierForTurn, 'default')
    assert.deepEqual(params.sandboxPolicy, { type: 'readOnly', networkAccess: false })
    assert.deepEqual(params.environments, [])
    assert.equal(params.outputSchema.additionalProperties, false)
    for (const action of ['discover','share','guard','fight','flee','craft','steal']) {
      assert.ok(params.outputSchema.properties.action.enum.includes(action))
      assert.ok(params.outputSchema.properties.steps.items.properties.action.enum.includes(action))
    }
    for (const action of ['store','withdraw','build','work','read']) {
      assert.ok(params.outputSchema.properties.action.enum.includes(action))
      assert.ok(params.outputSchema.properties.steps.items.properties.action.enum.includes(action))
    }
    for(const action of ['propose','nominate','require','vote','repeal','publish','plan']){
      assert.ok(params.outputSchema.properties.action.enum.includes(action))
      assert.ok(!params.outputSchema.properties.steps.items.properties.action.enum.includes(action))
    }
  }
  state.write({ id: 700, method: 'item/commandExecution/requestApproval', params: {} })
  assert.equal(state.requests.at(-1).error.code, -32601)
  state.finish(1, { action: 'invent', name: 'loop', steps: [{ action: 'gather', target: 'n1', item: null }] })
  state.finish(0, { action: 'say', text: 'Hello', extra: 'untrusted', target: null })
  assert.deepEqual(await a, { action: { action: 'say', text: 'Hello' }, usage: total })
  assert.deepEqual(await b, {
    action: { action: 'invent', name: 'loop', steps: [{ action: 'gather', target: 'n1' }] },
    usage: total,
  })
  assert.equal(state.requests.filter(r => r.method === 'thread/unsubscribe').length, 2)
})

test('ten simultaneous villagers share one metadata lookup and keep private threads, reports and usage', async t => {
  const state = fixture(t, {
    omitUsage: true, timeoutMs: 2000, metadata: { [model]: { additionalSpeedTiers: ['fast'] } },
  })
  const count = method => state.requests.filter(r => r.method === method).length
  const status = state.bridge.status()
  const villagers = Array.from({ length: 10 }, (_, i) => ({
    model, prompt: 'Villager ' + i,
    reflection: i % 2 ? 'default' : 'economy',
    fast: i % 3 === 0, nightReview: i % 4 === 0,
    ...(i % 2 ? { meaningOptions: i % 8 + 1 } : {}),
  }))
  const answers = villagers.map(input => state.bridge.decide(input))
  await state.waitTurns(10)
  assert.equal((await status).signedIn, true)
  assert.equal(state.starts, 1)
  assert.equal(count('account/read'), 1)
  assert.deepEqual(state.requests.filter(r => r.method === 'model/list').map(r => r.params.cursor),
    [undefined, 'page2'])
  assert.equal(state.threads.length, 10)
  assert.ok(state.threads.every(thread => thread.ephemeral && thread.sandbox === 'read-only'))
  assert.equal(new Set(state.turns.map(turn => turn.threadId)).size, 10)
  const expected = []
  for (let index = 9; index >= 0; index--) {
    const turn = state.turns[index]
    assert.equal(turn.input.length, 1)
    const i = villagers.findIndex(v => v.prompt === turn.input[0].text)
    assert.ok(i >= 0)
    const { reflection, fast, nightReview, meaningOptions } = villagers[i]
    assert.equal(turn.effort, reflection === 'economy' ? 'low' : 'high')
    assert.equal(turn.serviceTierForTurn, fast ? 'fast' : 'default')
    assert.equal(turn.outputSchema.required.includes('nightReview'), nightReview)
    assert.equal(turn.outputSchema.required.includes('lifeMeaning'), !!meaningOptions)
    const action = { action: 'remember', text: 'Personal note ' + i }
    const reports = {
      ...(nightReview ? { nightReview: { constitution: 'Law ' + i, library: 'Book ' + i } } : {}),
      ...(meaningOptions ? { lifeMeaning: { text: 'Day ' + i, experience: String(meaningOptions) } } : {}),
    }
    const usage = { ...total, outputTokens: total.outputTokens + i, totalTokens: total.totalTokens + i }
    const threadId = turn.threadId
    state.notify('thread/tokenUsage/updated', { threadId, turnId: 'tr-' + threadId, tokenUsage: { total: usage } })
    state.finish(index, { ...action, ...reports })
    expected[i] = { action, ...reports, usage }
  }
  assert.deepEqual(await Promise.all(answers), expected)
  assert.equal(count('thread/unsubscribe'), 10)
  // The next wave must recheck the account even though the CLI stays open.
  state.account = null
  await assert.rejects(state.bridge.decide({ model, prompt: 'later' }), /Sign in/)
  assert.equal(count('account/read'), 2)
  assert.equal(count('model/list'), 4)
  assert.equal(count('thread/start'), 10)
})

test('Fast is optional and requires both catalog support and a known rate, with effort advertised per model', async t => {
  const unknown = 'unpriced-example'
  const other = 'gpt-6.2-sol'
  const state = fixture(t, {
    extraModels: [unknown],
    metadata: {
      [model]: { additionalSpeedTiers: ['fast'], defaultReasoningEffort: 'medium',
        supportedReasoningEfforts: ['none', 'medium'].map(reasoningEffort => ({ reasoningEffort })) },
      [other]: { additionalSpeedTiers: [] },
      [unknown]: { additionalSpeedTiers: ['fast'] },
    },
  })
  const { fastModels, efforts } = await state.bridge.status()
  assert.deepEqual(fastModels, [model])
  assert.deepEqual(efforts[model], { economy: 'none', default: 'medium' })
  assert.deepEqual(efforts[other], { economy: 'low', default: 'high' })
  for (const name of [unknown, other])
    await assert.rejects(state.bridge.decide({ model: name, prompt: 'hello', fast: true }), /Fast speed is unavailable/)
  assert.equal(state.threads.length, 0)
  const regular = state.bridge.decide({ model, prompt: 'regular' })
  const fast = state.bridge.decide({ model, prompt: 'fast', fast: true, reflection: 'default' })
  await state.waitTurns(2)
  for (const [i, turn] of state.turns.entries()) {
    const priority = turn.input[0].text === 'fast'
    assert.equal(turn.serviceTierForTurn, priority ? 'fast' : 'default')
    assert.equal(turn.effort, priority ? efforts[model].default : efforts[model].economy)
    state.finish(i, { action: 'rest' })
  }
  await Promise.all([regular, fast])
  state.metadata[model].additionalSpeedTiers = []
  await assert.rejects(state.bridge.decide({ model, prompt: 'later', fast: true }), /Fast speed is unavailable/)
  assert.deepEqual((await state.bridge.status()).fastModels, [])
  assert.equal(state.threads.length, 2)
})

test('model-default reflection is opt-in per turn and independent of the written reflection', async t => {
  const state = fixture(t, { defaultEffort: 'medium', efforts: ['high', 'medium', 'low', 'minimal'] })
  const economy = state.bridge.decide({ model, prompt: 'first', reflection: 'economy' })
  const standard = state.bridge.decide({ model, prompt: 'second', reflection: 'default' })
  await state.waitTurns(2)
  assert.deepEqual(state.turns.map(turn => turn.effort), ['minimal', 'medium'])
  state.finish(1, { action: 'rest', reflection: 'I want a moment to think.' })
  state.finish(0, { action: 'rest' })
  assert.equal((await standard).reflection, 'I want a moment to think.')
  assert.deepEqual(await economy, { action: { action: 'rest' }, usage: total })
  state.efforts = ['medium', 'minimal', 'none']
  const omitted = state.bridge.decide({ model, prompt: 'third' })
  await state.waitTurns(3)
  assert.equal(state.turns[2].effort, 'none')
  state.finish(2, { action: 'rest' })
  await omitted
  state.efforts = ['high', 'medium']
  const fallback = state.bridge.decide({ model, prompt: 'fourth' })
  await state.waitTurns(4)
  assert.equal(state.turns[3].effort, 'medium')
  state.finish(3, { action: 'rest' })
  await fallback
  assert.equal(state.turns.length, 4)
})

test('unsupported reflection selections never launch the bridge', async t => {
  const state = fixture(t)
  for (const reflection of [null, '', 'high', 'Default', false, {}, ['economy']])
    await assert.rejects(state.bridge.decide({ model, prompt: 'world', reflection }), /reflection/)
  assert.equal(state.starts, 0)
})

test('construction, public posts and ballot justifications survive the model transport intact',async t=>{
  const state=fixture(t)
  const actions=[
    {action:'plan',steps:[{action:'gather',target:'n1'},{action:'store',target:'c1',item:'apple'}]},
    {action:'require',target:'say',text:'I want to hear from my neighbors.'},
    {action:'build',x:-642,y:501},
    {action:'work',target:'h14'},
    {action:'publish',target:'l4',item:'porridge',text:'My trip to the market. '.repeat(18).trim()},
    {action:'read',target:'l5'},
    {action:'nominate',target:'0',name:'Mayor',item:'apple',want:'travel',text:'Rowan travels to the outer farms.'},
    {action:'propose',target:'give',want:'night',text:'I want to retain supplies overnight.'},
    {action:'repeal',target:'p1',text:'I need to help my neighbors after dusk.'},
    {action:'vote',target:'p2',want:'no',text:'I have little water to spare.'}
  ]
  for(const [index,action] of actions.entries()){
    const pending=state.bridge.decide({model,prompt:'world'})
    await state.waitTurns(index+1)
    state.finish(index,action)
    assert.deepEqual((await pending).action,action)
  }
})

test('one response can publish a journal entry separately from the action and learned steps', async t => {
  const state = fixture(t)
  const pending = state.bridge.decide({ model, prompt: 'world' })
  await state.waitTurns(1)
  const { outputSchema, threadId } = state.turns[0]
  for (const key of ['reflection', 'insight']) {
    assert.ok(outputSchema.required.includes(key))
    assert.deepEqual(outputSchema.properties[key].type, ['string', 'null'])
    assert.ok(!(key in outputSchema.properties.steps.items.properties))
  }
  const toModel = 'gpt-6.2-sol'
  state.notify('model/rerouted', { threadId, turnId: 'tr-' + threadId, fromModel: model, toModel })
  state.finish(0, {
    action: 'invent', name: 'pause', steps: [{ action: 'rest', reflection: 'ignored', insight: 'ignored' }],
    reflection: '  I am\n resting.\u202e  ', insight: '  The sun\u0000has\tset.   ',
  })
  assert.deepEqual(await pending, {
    action: { action: 'invent', name: 'pause', steps: [{ action: 'rest' }] },
    usage: total, model: toModel, reflection: 'I am resting.', insight: 'The sun has set.',
  })
  assert.equal(state.turns.length, 1)
})

test('journal fields are bounded, optional and never recovered from unrelated events', async t => {
  const state = fixture(t)
  const first = state.bridge.decide({ model, prompt: 'first' })
  const second = state.bridge.decide({ model, prompt: 'second' })
  await state.waitTurns(2)
  const threadId = state.turns[1].threadId
  state.notify('item/completed', { threadId, turnId: 'tr-' + threadId,
    item: { type: 'reasoning', text: 'not a journal entry' } })
  state.finish(1, { action: 'rest', reflection: '\u200b\u2066\t ', insight: { action: 'say' } })
  state.finish(0, { action: 'rest', reflection: 'x'.repeat(250), insight: 'a'.repeat(199) + '🌙' })
  assert.deepEqual(await first, {
    action: { action: 'rest' }, usage: total, reflection: 'x'.repeat(200), insight: 'a'.repeat(199),
  })
  assert.deepEqual(await second, { action: { action: 'rest' }, usage: total })
})

test('one model turn carries a goal, forecast and milestone without adding fields to learned actions', async t => {
  const state = fixture(t)
  const pending = state.bridge.decide({ model, prompt: 'world' })
  await state.waitTurns(1)
  const { outputSchema } = state.turns[0]
  for (const key of ['goal', 'goalUpdate', 'milestone', 'forecast']) {
    assert.ok(outputSchema.required.includes(key))
    assert.deepEqual(outputSchema.properties[key].type, ['string', 'null'])
    assert.ok(!(key in outputSchema.properties.steps.items.properties))
  }
  assert.deepEqual(outputSchema.properties.goalUpdate.enum, ['set', 'continue', 'complete', 'abandon', null])
  assert.equal(outputSchema.properties.goal.maxLength, 160)
  assert.equal(outputSchema.properties.forecast.maxLength, 180)
  assert.equal(outputSchema.properties.milestone.maxLength, 120)
  state.finish(0, {
    action: 'invent', name: 'store', steps: [{ action: 'rest', goal: 'ignore', goalUpdate: 'abandon' }],
    goal: ' Harvest\n more\u0000wheat. ', goalUpdate: ' set\t',
    forecast: 'I expect to find\u200bwater. ', milestone: '\u202eReach the river.',
  })
  assert.deepEqual(await pending, {
    action: { action: 'invent', name: 'store', steps: [{ action: 'rest' }] }, usage: total,
    goal: 'Harvest more wheat.', goalUpdate: 'set',
    forecast: 'I expect to find water.', milestone: 'Reach the river.',
  })
  assert.equal(state.turns.length, 1)
})

test('plan fields are bounded, optional and restricted to a known update', async t => {
  const state = fixture(t)
  const action = { action: 'rest' }
  const expected = { action, usage: total }
  async function response(fields) {
    const index = state.turns.length
    const pending = state.bridge.decide({ model, prompt: 'world' })
    await state.waitTurns(index + 1)
    state.finish(index, { ...action, ...fields })
    return pending
  }
  for (const goalUpdate of ['continue', 'complete', 'abandon'])
    assert.deepEqual(await response({ goalUpdate }), { ...expected, goalUpdate })
  assert.deepEqual(await response({ goal: null, forecast: null, milestone: null, goalUpdate: null }), expected)
  assert.deepEqual(await response({
    goal: [], forecast: { action: 'say' }, milestone: '\u2066\t ', goalUpdate: 'complete later',
  }), expected)
  const long = 'a'.repeat(220)
  assert.deepEqual(await response({ goal: long, forecast: long, milestone: 'm'.repeat(119) + '🌙' }), {
    ...expected, goal: 'a'.repeat(160), forecast: 'a'.repeat(180), milestone: 'm'.repeat(119),
  })
})

test('only a due action requests a daily meaning and a citation to that villager’s experiences', async t => {
  const state = fixture(t)
  const due = state.bridge.decide({ model, prompt: 'due', meaningOptions: 3 })
  const ordinary = state.bridge.decide({ model, prompt: 'ordinary' })
  await state.waitTurns(2)
  const i = state.turns.findIndex(turn => turn.input[0].text === 'due')
  const schema = state.turns[i].outputSchema
  const other = state.turns[1 - i].outputSchema
  assert.ok(schema.required.includes('lifeMeaning'))
  assert.ok(!('lifeMeaning' in schema.properties.steps.items.properties))
  assert.ok(!other.required.includes('lifeMeaning'))
  assert.ok(!('lifeMeaning' in other.properties))
  const field = schema.properties.lifeMeaning
  assert.equal(field.type, 'object')
  assert.equal(field.additionalProperties, false)
  assert.deepEqual(field.required, ['text', 'experience'])
  assert.deepEqual(field.properties.text, { type: 'string', minLength: 1, maxLength: 240 })
  assert.deepEqual(field.properties.experience, { type: 'string', enum: ['1', '2', '3'] })
  const lifeMeaning = { text: '  Dziś\nktoś\u0000mi pomógł.\u202e 🌱 ', experience: '2' }
  state.finish(1 - i, { action: 'rest', lifeMeaning })
  state.finish(i, {
    action: 'invent', name: 'pause', steps: [{ action: 'rest', lifeMeaning }],
    reflection: 'Time to pause.', lifeMeaning,
  })
  assert.deepEqual(await ordinary, { action: { action: 'rest' }, usage: total })
  assert.deepEqual(await due, {
    action: { action: 'invent', name: 'pause', steps: [{ action: 'rest' }] },
    usage: total, reflection: 'Time to pause.',
    lifeMeaning: { text: 'Dziś ktoś mi pomógł. 🌱', experience: '2' },
  })
  assert.equal(state.turns.length, 2)
  assert.equal(state.threads.length, 2)
})

test('nightly reviews and daily meanings can share one independent action or plan', async t => {
  const state = fixture(t)
  const due = state.bridge.decide({ model, prompt: 'due', nightReview: true, meaningOptions: 1 })
  const ordinary = state.bridge.decide({ model, prompt: 'ordinary' })
  await state.waitTurns(2)
  const i = state.turns.findIndex(turn => turn.input[0].text === 'due')
  const schema = state.turns[i].outputSchema
  assert.ok(schema.required.includes('nightReview'))
  assert.ok(schema.required.includes('lifeMeaning'))
  assert.ok(!('nightReview' in schema.properties.steps.items.properties))
  assert.ok(!('nightReview' in state.turns[1 - i].outputSchema.properties))
  const field = schema.properties.nightReview
  assert.equal(field.type, 'object')
  assert.equal(field.additionalProperties, false)
  assert.deepEqual(field.required, ['constitution', 'library'])
  for (const key of field.required)
    assert.deepEqual(field.properties[key], { type: 'string', minLength: 1, maxLength: 200 })
  const library = '月'.repeat(199) + '🌙'
  const nightReview = { constitution: '  No\nproposal yet.\u202e', library }
  const lifeMeaning = { text: 'I kept going.', experience: '1' }
  state.finish(1 - i, { action: 'rest', nightReview })
  state.finish(i, {
    action: 'invent', name: 'pause', steps: [{ action: 'rest', nightReview }], nightReview, lifeMeaning,
  })
  assert.deepEqual(await ordinary, { action: { action: 'rest' }, usage: total })
  assert.deepEqual(await due, {
    action: { action: 'invent', name: 'pause', steps: [{ action: 'rest' }] },
    usage: total, nightReview: { constitution: 'No proposal yet.', library }, lifeMeaning,
  })
  assert.equal(state.turns.length, 2)
})

test('nightly reviews require two visible, bounded assessments and preserve usage on failure', async t => {
  const state = fixture(t)
  for (const nightReview of [null, 1, 'true', [], {}])
    await assert.rejects(state.bridge.decide({ model, prompt: 'world', nightReview }), /boolean nightReview/)
  assert.equal(state.starts, 0)
  const constitution = 'No changes today.'
  const library = 'I have a story to share.'
  const malformed = [
    undefined, null, [], {}, { constitution }, { library }, { constitution: 7, library },
    { constitution: ' \u200b\u2066\ud800', library }, { constitution, library: '\u200d\ufe0f' },
    { constitution, library: '🌱'.repeat(201) }, { constitution, library, action: 'publish' },
  ]
  for (const [i, nightReview] of malformed.entries()) {
    const response = state.bridge.decide({ model, prompt: 'night', nightReview: true })
    await state.waitTurns(i + 1)
    assert.ok(!('lifeMeaning' in state.turns[i].outputSchema.properties))
    state.finish(i, { action: 'rest', nightReview })
    await assert.rejects(response, {
      message: /^Codex returned an invalid nightly review of the constitution and library\.$/,
      code: 'INVALID_OUTPUT', usage: total,
    })
  }
  assert.equal(state.turns.length, malformed.length)
})

test('daily meanings count Unicode code points and keep concurrent citation ranges separate', async t => {
  const state = fixture(t)
  const requests = [1, 8].map(n => state.bridge.decide({ model, prompt: String(n), meaningOptions: n }))
  await state.waitTurns(2)
  const text = '月'.repeat(239) + '🌙'
  for (const [i, turn] of state.turns.entries()) {
    const experience = turn.input[0].text
    const options = turn.outputSchema.properties.lifeMeaning.properties.experience.enum
    assert.deepEqual(options, Array.from({ length: Number(experience) }, (_, k) => String(k + 1)))
    state.finish(i, { action: 'rest', lifeMeaning: { text, experience } })
  }
  const results = await Promise.all(requests)
  assert.deepEqual(results.map(r => r.lifeMeaning), [{ text, experience: '1' }, { text, experience: '8' }])
})

test('invalid daily reports fail with their usage, without leaking content or retrying', async t => {
  const state = fixture(t)
  const text = 'Private text'
  const malformed = [
    undefined, null, [], {}, { text: 17, experience: '1' }, { text: ' \t\u200b\u2066\ud800', experience: '1' },
    { text: '\u200d\ufe0f', experience: '1' }, { text: '🌱'.repeat(241), experience: '1' },
    { text, experience: '1', extra: 'unexpected' },
    ...[undefined, null, 1, '01', ' 1', '0', '3', 'foo', ['1']].map(experience => ({ text, experience })),
  ]
  for (const [i, lifeMeaning] of malformed.entries()) {
    const response = state.bridge.decide({ model, prompt: 'due', meaningOptions: 2 })
    await state.waitTurns(i + 1)
    state.notify('model/rerouted', { threadId: state.turns[i].threadId, toModel: 'another-model' })
    state.finish(i, { action: 'rest', lifeMeaning })
    await assert.rejects(response, {
      message: /^Codex returned an invalid daily meaning or experience reference\.$/,
      code: 'INVALID_OUTPUT', usage: total, model: 'another-model',
    })
  }
  assert.equal(state.turns.length, malformed.length)
})

test('invalid experience counts are rejected before contacting Codex', async t => {
  const state = fixture(t)
  for (const meaningOptions of [null, 0, -1, 1.5, 9, '2', {}, [1], false, Infinity, NaN]) {
    await assert.rejects(state.bridge.decide({ model, prompt: 'world', meaningOptions }), /1 to 8/)
  }
  assert.equal(state.starts, 0)
})

test('reroutes are scoped to one thread and missing usage is distinct from zero', async t => {
  const state = fixture(t, { omitUsage: true })
  const a = state.bridge.decide({ model, prompt: 'first' })
  const b = state.bridge.decide({ model, prompt: 'second' })
  await state.waitTurns(2)
  const threadId = state.turns[1].threadId
  const toModel = 'gpt-6.2-sol'
  state.notify('model/rerouted', { threadId, turnId: 'tr-' + threadId, fromModel: model, toModel })
  state.finish(1, { action: 'rest' })
  state.finish(0, { action: 'rest' })
  assert.deepEqual(await a, { action: { action: 'rest' }, usage: null })
  assert.deepEqual(await b, { action: { action: 'rest' }, usage: null, model: toModel })
})

test('a shared disconnect preserves only each turn’s own usage and model', async t => {
  const state = fixture(t)
  const a = state.bridge.decide({ model, prompt: 'first' })
  const b = state.bridge.decide({ model, prompt: 'second' })
  await state.waitTurns(2)
  const threadId = state.turns[0].threadId
  const turnId = 'tr-' + threadId
  const toModel = 'gpt-6.2-sol'
  state.notify('model/rerouted', { threadId, turnId, fromModel: model, toModel })
  state.notify('thread/tokenUsage/updated', { threadId, turnId, tokenUsage: { total } })
  state.bridge.close()
  await assert.rejects(a, { message: /session ended/, usage: total, model: toModel })
  await assert.rejects(b, err => /session ended/.test(err.message) && !('model' in err) && !('usage' in err))
})

test('malformed JSON and missing reports reject only the affected decision with or without metering', async t => {
  const state = fixture(t)
  for (const omitUsage of [true, false]) {
    state.omitUsage = omitUsage
    for (const options of [{}, { meaningOptions: 1 }, { nightReview: true }]) {
      const i = state.turns.length
      const pending = state.bridge.decide({ model, prompt: 'world', ...options })
      await state.waitTurns(i + 1)
      if (options.meaningOptions || options.nightReview) state.finish(i, { action: 'rest' })
      else state.finish(i, null, null, '{"private":"unfinished')
      await assert.rejects(pending, error => {
        assert.equal(error.code, 'INVALID_OUTPUT')
        assert.doesNotMatch(error.message, /private|unfinished/)
        if (omitUsage) assert.ok(!('usage' in error))
        else assert.deepEqual(error.usage, total)
        return true
      })
    }
  }
  const next = state.bridge.decide({ model, prompt: 'next decision' })
  await state.waitTurns(7)
  const action = { action: 'plan', want: 'habit', steps: [{ action: 'rest' }] }
  state.finish(6, action)
  assert.deepEqual(await next, { action, usage: total })
  assert.equal(state.starts, 1)
  assert.equal(state.turns.length, 7)
  assert.equal(state.requests.filter(r => r.method === 'thread/unsubscribe').length, 7)
})

test('rejects unknown actions and redacts failed model responses without losing token counts', async t => {
  const state = fixture(t)
  const a = state.bridge.decide({ model, prompt: 'world' })
  await state.waitTurns(1)
  state.finish(0, { action: 'shell' })
  await assert.rejects(a, { message: /invalid village action/, usage: total, code: 'INVALID_OUTPUT' })
  const b = state.bridge.decide({ model, prompt: 'world' })
  await state.waitTurns(2)
  state.finish(1, null, { message: '429 exchange failed with private information' })
  await assert.rejects(b, error => error.code !== 'INVALID_OUTPUT' && /limit/.test(error.message) && !/private/.test(error.message))
})

test('abort and timeout interrupt active turns and release subscriptions', async t => {
  const state = fixture(t, { timeoutMs: 40 })
  const controller = new AbortController()
  const a = state.bridge.decide({ model, prompt: 'world', signal: controller.signal })
  await state.waitTurns(1)
  controller.abort()
  await assert.rejects(a, { name: 'AbortError' })
  await assert.rejects(state.bridge.decide({ model, prompt: 'world' }), /timed out/)
  for (const method of ['turn/interrupt', 'thread/unsubscribe']) {
    const matching = state.requests.filter(packet => packet.method === method)
    assert.equal(matching.length, 2)
    assert.deepEqual(matching.map(p => p.params.threadId), ['thread-0', 'thread-1'])
  }
})

test('a missing CLI and a closed session fail cleanly', async t => {
  const missing = new CodexBridge({ start() { throw new Error('private command line') } })
  const status = await missing.status()
  assert.equal(status.available, false)
  assert.match(status.error, /CLI/)
  assert.doesNotMatch(status.error, /private/)
  const state = fixture(t)
  const inFlight = state.bridge.decide({ model, prompt: 'world' })
  await state.waitTurns(1)
  state.bridge.close()
  await assert.rejects(inFlight, /session ended/)
})
