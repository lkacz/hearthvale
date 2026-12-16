#!/usr/bin/env node
import { once } from 'node:events'
import { makeServer } from './server.js'
import { currentSite } from './public/sites.js'

// npm links this executable on Unix and creates a .cmd shim on Windows.
// Opening the listener never starts Codex. The local page handles permission.
const args = process.argv.slice(2)
const usage = 'Usage: hearthvale [--port 1024-65535]'
if (args.length === 1 && ['--help', '-h'].includes(args[0])) {
  console.log(usage)
  process.exit(0)
}
const port = args.length ? Number(args[1]) : 4173
if (args.length && (args.length !== 2 || args[0] !== '--port' ||
    !/^\d+$/.test(args[1]) || port < 1024 || port > 65535)) {
  console.error(usage)
  process.exit(1)
}

const server = makeServer()
for (let candidate = port; ; candidate++) {
  try {
    server.listen(candidate, '127.0.0.1')
    await once(server, 'listening')
    break
  } catch (error) {
    const unavailable = ['EADDRINUSE', 'EACCES'].includes(error.code)
    if (args.length || !unavailable || candidate >= port + 9) {
      console.error('Cannot open Mindsettlers on port ' + candidate + ' (' + error.code + '). Try another port with --port.')
      process.exit(1)
    }
  }
}
console.log('Mindsettlers is running at http://127.0.0.1:' + server.address().port)
console.log('Use this port in Connect Codex at ' + currentSite + '/')
console.log('Keep this terminal open. Press Ctrl+C to stop.')
for (const name of ['SIGINT', 'SIGTERM']) process.once(name, () => {
  server.close()
  server.closeAllConnections()
})
