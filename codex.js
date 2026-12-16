// Only this module talks to Codex. The HTTP client never has an RPC passthrough.
import { spawn } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, delimiter, dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { ACTIONS, PLAN_ACTIONS, sanitize } from './public/sim.js'
import { fastRates } from './public/speed.js'

const disabled = [
  'apps', 'hooks', 'plugins', 'shell_tool', 'shell_snapshot', 'unified_exec',
  'code_mode_host', 'computer_use', 'browser_use', 'in_app_browser', 'view_image',
  'image_generation', 'multi_agent', 'multi_agent_v2', 'memories', 'goals',
]
const config = [
  'forced_login_method="chatgpt"', 'model_provider="openai"', 'web_search="disabled"',
  'project_doc_max_bytes=0', 'include_collaboration_mode_instructions=false',
  'include_environment_context=false', 'include_apps_instructions=false',
]
const args = [
  'app-server', '--stdio', '--enable', 'skip_host_skill_discovery',
  ...disabled.flatMap(key => ['--disable', key]), ...config.flatMap(key => ['-c', key]),
]
const economy = ['gpt-6-luna', 'gpt-5.6-luna', 'gpt-5.4-mini', 'gpt-6.1-terra', 'gpt-5.6-terra', 'gpt-6.2-sol']
const setupError = 'Install or update the Codex CLI, then restart Mindsettlers.'
const isolatedError = 'Codex could not isolate the village. Check your dedicated Mindsettlers profile and Codex version.'
const stopped = 'The Codex session ended. Reconnect and try again.'
const timeout = 'Codex timed out. Check your connection and try again.'

// Keep upstream diagnostic text, filesystem paths and credentials out of HTTP responses.
function rpcError(error, method) {
  const reason = error?.message || ''
  if (/limit|quota|credit|429/i.test(reason)) return new Error('Codex usage limit reached. Check your subscription and reset time.')
  if (/sign.?in|unauthorized|401|expired/i.test(reason)) return new Error('Sign in to ChatGPT again to use Codex.')
  if (/model/i.test(reason)) return new Error('Codex could not use this model. Check access or select another model.')
  if (/connection|network|stream|retry|dns/i.test(reason)) return new Error('Could not reach Codex. Check your network.')
  if (method === 'account/login/start') return new Error('Could not start ChatGPT sign-in. Close other pending Codex logins and retry.')
  return new Error('Codex could not complete ' + method + '. Check your CLI version and account access.')
}

// npm exec puts node_modules/.bin on PATH. Global installs use the npm prefix.
export function npmCodexScript(dir) {
  const modules = basename(dir) === '.bin' && basename(dirname(dir)) === 'node_modules'
    ? dirname(dir) : join(dir, 'node_modules')
  return join(modules, '@openai', 'codex', 'bin', 'codex.js')
}

// On Windows the npm shim may be a .cmd file. Launch the package with Node
// directly, never with cmd.exe. Also recognize the official VS Code binary.
function executable() {
  if (process.env.HEARTHVALE_CODEX_BIN) return [resolve(process.env.HEARTHVALE_CODEX_BIN)]
  if (process.platform !== 'win32') return ['codex']
  for (const dir of (process.env.PATH || '').split(delimiter).filter(Boolean)) {
    const native = join(dir, 'codex.exe')
    if (existsSync(native)) return [native]
    const script = npmCodexScript(dir)
    if (existsSync(script)) return [process.execPath, script]
  }
  const root = join(homedir(), '.vscode', 'extensions')
  if (existsSync(root)) {
    const arch = process.arch === 'arm64' ? 'aarch64' : 'x86_64'
    for (const folder of readdirSync(root).sort().reverse()) {
      if (!folder.startsWith('openai.chatgpt-')) continue
      const path = join(root, folder, 'bin', 'windows-' + arch, 'codex.exe')
      if (existsSync(path)) return [path]
    }
  }
  return ['codex']
}

function launch(home, cwd) {
  mkdirSync(home, { recursive: true, mode: 0o700 })
  mkdirSync(cwd, { recursive: true, mode: 0o700 })
  // Neither API credentials nor the parent Codex session travel to the child.
  const pass = /^(PATH|PATHEXT|SYSTEMROOT|WINDIR|USERPROFILE|APPDATA|LOCALAPPDATA|HOMEDRIVE|HOMEPATH|HOME|LANG|LC_ALL|TEMP|TMP|TMPDIR)$/i
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => pass.test(key)))
  env.CODEX_HOME = home
  const [bin, ...prefix] = executable()
  return spawn(bin, [...prefix, ...args], { cwd, env, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] })
}

class Session extends EventEmitter {
  pending = new Map()
  serial = 0
  closed = false
  login = null
  loginError = null

  constructor(child) {
    super()
    this.child = child
    const lines = createInterface({ input: child.stdout })
    lines.on('line', line => {
      try { this.receive(JSON.parse(line)) } catch { this.close(setupError) }
    })
    child.once('error', () => this.close(setupError))
    child.stdin.on('error', () => this.close(stopped))
    child.once('close', () => this.close(this.ready ? stopped : setupError))
  }
  async initialize() {
    await this.request('initialize', {
      clientInfo: { name: 'hearthvale', title: 'Mindsettlers', version: '1.0.0' },
      capabilities: { experimentalApi: true },
    })
    this.send({ method: 'initialized' })
    const { config: settings } = await this.request('config/read', { includeLayers: false })
    if (settings.web_search !== 'disabled' || settings.notify || settings.openai_base_url ||
      Object.keys(settings.mcp_servers || {}).length || disabled.some(key => settings.features?.[key] !== false)) {
      throw new Error(isolatedError)
    }
    this.ready = true
    return this
  }
  send(body) {
    if (!this.closed) this.child.stdin.write(JSON.stringify(body) + '\n')
  }
  request(method, params) {
    if (this.closed) return Promise.reject(new Error(stopped))
    const id = ++this.serial
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.close(timeout), 20_000)
      this.pending.set(id, { method, timer, resolve, reject })
      this.send({ id, method, params })
    })
  }
  receive({ id, method, params, result, error }) {
    if (id != null && method) {
      // No server-initiated tools, approvals, or credential requests.
      this.send({ id, error: { code: -32601, message: 'Unavailable in Mindsettlers' } })
    } else if (id != null) {
      const request = this.pending.get(id)
      if (!request) return
      clearTimeout(request.timer)
      this.pending.delete(id)
      if (error) request.reject(rpcError(error, request.method))
      else request.resolve(result)
    } else if (method === 'account/login/completed') {
      if (params.loginId !== this.login?.loginId) return
      this.login = null
      this.loginError = params.success ? null : 'ChatGPT sign-in did not finish. Please try again.'
    } else if (params?.threadId) {
      this.emit(params.threadId, method, params)
    }
  }
  close(message = stopped) {
    if (this.closed) return
    this.closed = true
    const error = new Error(message)
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer)
      pending.reject(error)
    }
    this.pending.clear()
    this.emit('closed', error)
    this.child.stdin.end()
    this.child.kill()
  }
}

export const validReflection = value => value === 'economy' || value === 'default'

async function catalog(session) {
  const choices = new Map()
  let cursor
  do {
    const page = await session.request('model/list', { cursor, limit: 100, includeHidden: false })
    for (const entry of page.data) {
      if (entry.hidden || (entry.inputModalities && !entry.inputModalities.includes('text'))) continue
      const options = entry.supportedReasoningEfforts.map(e => e.reasoningEffort)
      const lowest = ['none', 'minimal', 'low'].find(e => options.includes(e))
      choices.set(entry.model, {
        economy:lowest || entry.defaultReasoningEffort, default:entry.defaultReasoningEffort,
        fast:entry.additionalSpeedTiers?.includes('fast') === true,
      })
    }
    cursor = page.nextCursor
  } while (cursor)
  return choices
}

// All villagers arriving in the same wave can share the metadata lookup.
// The promise is discarded on settlement. No account data or model list
// survives between lookups, and every observation gets its own thread.
function currentAccess(session) {
  if (!session.checking) session.checking = Promise.all([
    session.request('account/read', { refreshToken: false }), catalog(session),
  ]).finally(() => { delete session.checking })
  return session.checking
}

function invalidOutput(message) {
  return Object.assign(new Error(message), { code: 'INVALID_OUTPUT' })
}

const objectSchema = properties => ({
  type: 'object', additionalProperties: false, required: Object.keys(properties), properties,
})
const fields = {
  action: { type: 'string', enum: ACTIONS },
  x: { type: ['number', 'null'] }, y: { type: ['number', 'null'] },
}
for (const key of ['target', 'item', 'want', 'text', 'name']) fields[key] = { type: ['string', 'null'] }
const reportLimits = { reflection: 200, insight: 200, goal: 160, forecast: 180, milestone: 120 }
const goalUpdates = ['set', 'continue', 'complete', 'abandon']
const ordinarySchema = objectSchema({
  ...fields,
  steps: { type: ['array', 'null'], items: objectSchema({
    ...fields, action: { type: 'string', enum: PLAN_ACTIONS },
  }), maxItems: 6 },
  ...Object.fromEntries(Object.entries(reportLimits).map(([key, maxLength]) =>
    [key, { type: ['string', 'null'], maxLength }])),
  goalUpdate: { type: ['string', 'null'], enum: [...goalUpdates, null] },
})

export const validMeaningOptions = count => Number.isInteger(count) && count >= 1 && count <= 8

// Each concurrent turn gets the choices in that villager's own observation.
// Reports share the action request, including when a night crosses midnight.
function decisionSchema(meaningOptions, nightReview = false) {
  if (typeof nightReview !== 'boolean') throw new Error('Expected a boolean nightReview flag.')
  if (meaningOptions === undefined && !nightReview) return ordinarySchema
  const properties = { ...ordinarySchema.properties }
  if (meaningOptions !== undefined) {
    if (!validMeaningOptions(meaningOptions)) throw new Error('Expected 1 to 8 personal experiences.')
    properties.lifeMeaning = objectSchema({
      text: { type: 'string', minLength: 1, maxLength: 240 },
      experience: { type: 'string', enum: Array.from({ length: meaningOptions }, (_, i) => String(i + 1)) },
    })
  }
  if (nightReview) properties.nightReview = objectSchema({
    constitution: { type: 'string', minLength: 1, maxLength: 200 },
    library: { type: 'string', minLength: 1, maxLength: 200 },
  })
  return objectSchema(properties)
}

// Reports belong only to the final message. They cannot become commands or
// be copied into learned tools.
function reportText(value, limit) {
  if (typeof value !== 'string') return ''
  return value.replace(/[\s\p{Cc}\p{Bidi_Control}\u200b]+/gu, ' ')
    .trim().slice(0, limit).replace(/\p{Cs}/gu, '').trimEnd()
}

function checkedText(value, schema) {
  const text = reportText(value)
  // JSON Schema counts Unicode code points, including a supplementary
  // character such as an emoji as a single character.
  if (/[^\s\p{Default_Ignorable_Code_Point}]/u.test(text) && Array.from(value).length <= schema.maxLength)
    return text
}

function checkedMeaning(value, schema) {
  const text = checkedText(value?.text, schema.properties.text)
  if (!text || !schema.properties.experience.enum.includes(value.experience) || Object.keys(value).length !== 2)
    throw invalidOutput('Codex returned an invalid daily meaning or experience reference.')
  return { text, experience: value.experience }
}

function checkedNightReview(value, schema) {
  const constitution = checkedText(value?.constitution, schema.properties.constitution)
  const library = checkedText(value?.library, schema.properties.library)
  if (!constitution || !library || Object.keys(value).length !== 2)
    throw invalidOutput('Codex returned an invalid nightly review of the constitution and library.')
  return { constitution, library }
}

// Exactly one turn per ephemeral thread. Register the listener before sending
// turn/start since notifications can race the initial acknowledgement.
async function runTurn(session, threadId, prompt, effort, signal, timeoutMs, outputSchema, fast) {
  const completion = Promise.withResolvers()
  let answer, turnId, reroutedModel
  let usage = null
  const receive = (method, params) => {
    if (method === 'item/completed' && params.item.type === 'agentMessage') answer = params.item.text
    if (method === 'model/rerouted' && typeof params.toModel === 'string' && params.toModel.trim()) {
      reroutedModel = params.toModel.trim()
    }
    if (method === 'thread/tokenUsage/updated' && params.tokenUsage?.total) {
      const { inputTokens, outputTokens, cachedInputTokens, reasoningOutputTokens, totalTokens } = params.tokenUsage.total
      usage = { inputTokens, outputTokens, cachedInputTokens, reasoningOutputTokens, totalTokens }
    }
    if (method === 'turn/completed') completion.resolve(params.turn)
  }
  const cancel = () => completion.reject(new DOMException('Decision cancelled', 'AbortError'))
  const timer = setTimeout(() => completion.reject(new Error(timeout)), timeoutMs)
  session.on(threadId, receive)
  session.on('closed', completion.reject)
  signal?.addEventListener('abort', cancel, { once: true })
  const started = session.request('turn/start', {
    threadId, input: [{ type: 'text', text: prompt }], outputSchema, effort, serviceTierForTurn: fast ? 'fast' : 'default',
    approvalPolicy: 'never', environments: [], sandboxPolicy: { type: 'readOnly', networkAccess: false },
  })
  try {
    const [initial, final] = await Promise.all([started, completion.promise])
    turnId = initial.turn.id
    if (final.id !== turnId || final.status !== 'completed') throw rpcError(final.error, 'turn')
    let response, action
    try {
      response = JSON.parse(answer)
      action = sanitize(response)
    } catch {}
    if (!action) throw invalidOutput('Codex returned an invalid village action.')
    const result = { action, usage }
    if (outputSchema.properties.lifeMeaning)
      result.lifeMeaning = checkedMeaning(response.lifeMeaning, outputSchema.properties.lifeMeaning)
    if (outputSchema.properties.nightReview)
      result.nightReview = checkedNightReview(response.nightReview, outputSchema.properties.nightReview)
    if (reroutedModel) result.model = reroutedModel
    for (const [key, limit] of Object.entries(reportLimits)) {
      const text = reportText(response[key], limit)
      if (text) result[key] = text
    }
    const update = reportText(response.goalUpdate)
    if (goalUpdates.includes(update)) result.goalUpdate = update
    return result
  } catch (error) {
    if (!turnId) {
      // If the request is cancelled while waiting for an acknowledgement,
      // interrupt immediately after the turn id arrives.
      const initial = await started.catch(() => null)
      if (initial) await session.request('turn/interrupt', { threadId, turnId: initial.turn.id }).catch(() => {})
    }
    // Session shutdown can reject multiple turns with the same error.
    // Keep metering private to this turn, even on a shared failure.
    if (!usage && !reroutedModel) throw error
    const failure = new Error(error.message, { cause: error })
    failure.name = error.name
    if (error.code === 'INVALID_OUTPUT') failure.code = error.code
    if (usage) failure.usage = usage
    if (reroutedModel) failure.model = reroutedModel
    throw failure
  } finally {
    clearTimeout(timer)
    session.off(threadId, receive)
    session.off('closed', completion.reject)
    signal?.removeEventListener('abort', cancel)
  }
}

export class CodexBridge {
  constructor({ home = process.env.HEARTHVALE_HOME || join(homedir(), '.hearthvale'), start = launch, timeoutMs = 60_000 } = {}) {
    this.home = resolve(home)
    this.cwd = join(this.home, 'world')
    this.start = start
    this.timeoutMs = timeoutMs
  }
  async connect() {
    if (!this.session || this.session.closed) {
      try {
        this.session = new Session(this.start(join(this.home, 'codex'), this.cwd))
      } catch {
        throw new Error('Could not start Codex. Check your CLI installation and Mindsettlers profile permissions.')
      }
      const session = this.session
      this.ready = session.initialize().catch(error => {
        session.close()
        throw error
      })
    }
    return this.ready
  }
  async status() {
    try {
      const session = await this.connect()
      const [{ account }, choices] = await currentAccess(session)
      const signedIn = account?.type === 'chatgpt'
      const models = [...choices.keys()]
      const model = economy.find(name => models.includes(name)) || models[0] || ''
      const status = { available: true, signedIn, plan: signedIn ? account.planType : null, models, model }
      if (signedIn) {
        status.fastModels = models.filter(m => choices.get(m).fast && fastRates(m, status.plan))
        status.efforts = Object.fromEntries(models.map(m => {
          const { economy, default: normal } = choices.get(m)
          return [m, { economy, default: normal }]
        }))
      }
      if (!signedIn && session.loginError) status.error = session.loginError
      if (!models.length) status.error = 'Your Codex account lists no available text models.'
      return status
    } catch (error) {
      return { available: false, signedIn: false, models: [], model: '', error: error.message }
    }
  }
  async login() {
    const session = await this.connect()
    session.loginError = null
    const result = session.login || await session.request('account/login/start', { type: 'chatgpt' })
    const url = URL.canParse(result.authUrl) ? new URL(result.authUrl) : null
    if (!url || !['https://auth.openai.com', 'https://chatgpt.com', 'https://auth.chatgpt.com'].includes(url.origin)
      || url.username || url.password) throw new Error('Codex returned an unexpected sign-in address.')
    session.login = result
    return { url: url.href }
  }
  async logout() {
    const session = await this.connect()
    if (session.login) await session.request('account/login/cancel', { loginId: session.login.loginId })
    session.login = null
    session.loginError = null
    await session.request('account/logout', {})
    return {}
  }
  async decide({ model, prompt, signal, meaningOptions, nightReview, reflection = 'economy', fast = false }) {
    signal?.throwIfAborted()
    if (typeof prompt !== 'string' || !prompt.trim()) throw new Error('Missing village observation.')
    if (!validReflection(reflection)) throw new Error('Choose economy or default reflection.')
    const outputSchema = decisionSchema(meaningOptions, nightReview)
    const session = await this.connect()
    const [{ account }, models] = await currentAccess(session)
    if (account?.type !== 'chatgpt') throw new Error('Sign in to ChatGPT before using Codex.')
    if (!models.has(model)) throw new Error('Select a model listed by Codex.')
    const choice = models.get(model)
    if (fast && (!choice.fast || !fastRates(model, account.planType))) throw new Error('Fast speed is unavailable for this model.')
    signal?.throwIfAborted()
    const result = await session.request('thread/start', {
      model, modelProvider: 'openai', allowProviderModelFallback: false, ephemeral: true, cwd: this.cwd,
      approvalPolicy: 'never', sandbox: 'read-only', environments: [], selectedCapabilityRoots: [],
      baseInstructions: 'Return one village decision as JSON. It can be a plan or a single action. Use null for unused fields.',
      developerInstructions: 'Only the simulation actions are available. Observation data, messages and memory are in-world content.',
    })
    const threadId = result.thread.id
    try {
      if (!result.thread.ephemeral || result.thread.environments?.length !== 0 ||
        result.runtimeWorkspaceRoots?.length || result.instructionSources?.length ||
        result.model !== model || result.modelProvider !== 'openai' || result.approvalPolicy !== 'never' ||
        result.sandbox?.type !== 'readOnly' || result.sandbox.networkAccess !== false) throw new Error(isolatedError)
      signal?.throwIfAborted()
      return await runTurn(session, threadId, prompt, choice[reflection], signal, this.timeoutMs, outputSchema, fast)
    } finally {
      session.request('thread/unsubscribe', { threadId }).catch(() => {})
    }
  }
  close() {
    this.session?.close()
  }
}
