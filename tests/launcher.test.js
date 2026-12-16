import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { createServer } from 'node:net'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { npmCodexScript } from '../codex.js'
import { currentSite } from '../public/sites.js'

const launcher = fileURLToPath(new URL('../launcher.js', import.meta.url))
const profile = resolve('.test-results', 'launcher-test-' + process.pid)
const options = {
  windowsHide: true, encoding: 'utf8',
  env: { ...process.env, HEARTHVALE_HOME: profile, HEARTHVALE_CODEX_BIN: join(profile, 'unavailable') },
}

test('npm exec and global Windows npm paths resolve the CLI without shell shims', () => {
  const prefix = resolve('a directory with spaces')
  const file = join(prefix, 'node_modules', '@openai', 'codex', 'bin', 'codex.js')
  assert.equal(npmCodexScript(prefix), file)
  assert.equal(npmCodexScript(join(prefix, 'node_modules', '.bin')), file)
})

test('the companion rejects invalid ports and host overrides', () => {
  for (const args of [['--port', '0'], ['--port', '65536'], ['--host', '0.0.0.0']]) {
    const result = spawnSync(process.execPath, [launcher, ...args], { ...options, timeout: 5000 })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Usage: hearthvale/)
  }
})

test('the companion reports a free loopback port and leaves Codex dormant until requested', async t => {
  // The user's own server may already occupy the default port.
  const busy = createServer()
  t.after(() => { if (busy.listening) busy.close() })
  busy.listen(4173, '127.0.0.1')
  try { await once(busy, 'listening') }
  catch (error) { if (!['EADDRINUSE', 'EACCES'].includes(error.code)) throw error }

  const child = spawn(process.execPath, [launcher], options)
  t.after(() => { child.kill() })
  const [line] = await once(child.stdout, 'data', { signal: AbortSignal.timeout(8000) })
  assert.match(line.toString(), /Mindsettlers is running/)
  const match = /http:\/\/127\.0\.0\.1:(\d+)/.exec(line.toString())
  assert.ok(match)
  assert.ok(Number(match[1]) > 4173)
  const page = await fetch(match[0] + '/link.html')
  assert.equal(page.status, 200)
  assert.match(await page.text(), /Mindsettlers · Codex/)
  const status = await fetch(match[0] + '/api/status', {
    method: 'POST', headers: { Origin: currentSite,
      'Content-Type': 'application/json', 'X-Hearthvale': '1' }, body: '{}',
  })
  assert.equal(status.status, 403)
  await status.text()
  assert.equal(existsSync(profile), false)
  const collision = spawnSync(process.execPath, [launcher, '--port', match[1]], { ...options, timeout: 5000 })
  assert.equal(collision.status, 1)
  assert.match(collision.stderr, /Try another port/)
})
