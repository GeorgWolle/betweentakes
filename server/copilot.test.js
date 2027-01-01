import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { createCopilotHandler } from './copilot.js'

function request(overrides = {}) {
  return {
    url: '/api/copilot/issues/42',
    method: 'POST',
    headers: { origin: 'http://localhost:5173', host: 'localhost:5173', 'content-type': 'application/json' },
    socket: { remoteAddress: '127.0.0.1' },
    ...overrides,
  }
}

async function call(handler, req = request()) {
  const res = {
    writeHead(status) { this.status = status },
    end(body) { this.body = JSON.parse(body) },
  }
  await handler(req, res, () => { throw new Error('Unerwarteter Endpunkt') })
  return res
}

function createRequest(data) {
  const body = typeof data === 'string' ? data : JSON.stringify(data)
  return Object.assign(Readable.from([Buffer.from(body)]), request({ url: '/api/copilot/issues' }))
}

test('liest erlaubte GitHub-Daten lokal über gh', async () => {
  let command
  const handler = createCopilotHandler(async (args) => {
    command = args
    return '[{"number":25}]'
  })
  const res = await call(handler, request({
    url: '/api/github/pulls?state=open&per_page=100&page=1',
    method: 'GET',
  }))
  assert.equal(res.status, 200)
  assert.deepEqual(res.body, [{ number: 25 }])
  assert.deepEqual(command, ['api', '-H', 'Accept: application/vnd.github+json', 'repos/GeorgWolle/betweentakes/pulls?state=open&per_page=100&page=1'])
})

test('lehnt unzulässige GitHub-Leseanfragen ab', async () => {
  const handler = createCopilotHandler(() => { throw new Error('gh darf nicht aufgerufen werden') })
  for (const req of [
    request({ url: '/api/github/pulls?state=closed', method: 'GET' }),
    request({ url: '/api/github/pulls?per_page=999', method: 'GET' }),
    request({ url: '/api/github/pulls', method: 'POST' }),
    request({ url: '/api/github/pulls', method: 'GET', headers: { host: 'localhost:5173', 'sec-fetch-site': 'cross-site' } }),
  ]) {
    assert.ok([400, 403, 405].includes((await call(handler, req)).status))
  }
})

test('erstellt ein Issue mit Titel und Beschreibung ohne Zuweisung', async () => {
  let command
  const handler = createCopilotHandler(async (args) => {
    command = args
    return 'https://github.com/GeorgWolle/betweentakes/issues/42\n'
  })

  const res = await call(handler, createRequest({ title: '  Neuer Auftrag  ', body: 'Erste Zeile\nZweite Zeile' }))
  assert.equal(res.status, 201)
  assert.equal(res.body.number, 42)
  assert.equal(res.body.url, 'https://github.com/GeorgWolle/betweentakes/issues/42')
  assert.deepEqual(command, ['issue', 'create', '--repo', 'GeorgWolle/betweentakes', '--title', 'Neuer Auftrag', '--body', 'Erste Zeile\nZweite Zeile'])
})

test('lehnt ungültige Issue-Daten vor dem gh-Aufruf ab', async () => {
  const handler = createCopilotHandler(() => { throw new Error('gh darf nicht aufgerufen werden') })
  for (const data of ['{', { title: '  ', body: '' }, { title: 'Test', body: 'x'.repeat(20001) }]) {
    assert.equal((await call(handler, createRequest(data))).status, 400)
  }
})

test('meldet eine fehlgeschlagene Issue-Erstellung mit Hinweis auf mögliche Duplikate', async (t) => {
  t.mock.method(console, 'error', () => {})
  const handler = createCopilotHandler(async () => { throw new Error('Zeitüberschreitung') })
  const res = await call(handler, createRequest({ title: 'Test', body: '' }))
  assert.equal(res.status, 502)
  assert.match(res.body.message, /vor einem erneuten Versuch/)
})

test('weist ein offenes Issue genau einmal zu', async () => {
  const calls = []
  const handler = createCopilotHandler(async (args) => {
    calls.push(args)
    if (args[1] === 'view') return JSON.stringify({ state: 'OPEN', assignees: [] })
    return ''
  })

  const res = await call(handler)
  assert.equal(res.status, 200)
  assert.deepEqual(calls, [
    ['issue', 'view', '42', '--repo', 'GeorgWolle/betweentakes', '--json', 'state,assignees'],
    ['api', '--paginate', 'repos/GeorgWolle/betweentakes/issues/42/timeline?per_page=100', '--jq', '.[] | if .event == "assigned" then .assignee.login elif .event == "cross-referenced" and .source.issue.pull_request != null and .source.issue.repository_url == "https://api.github.com/repos/GeorgWolle/betweentakes" then (.source.issue.performed_via_github_app.slug, .source.issue.assignees[]?.login) else empty end | select(. != null)'],
    ['issue', 'edit', '42', '--repo', 'GeorgWolle/betweentakes', '--add-assignee', '@copilot'],
  ])
})

test('lehnt fremde Ursprünge und nichtlokale Clients ab', async () => {
  const handler = createCopilotHandler(() => { throw new Error('gh darf nicht aufgerufen werden') })
  for (const req of [
    request({ headers: { origin: 'https://example.com', host: 'localhost:5173', 'content-type': 'application/json' } }),
    request({ socket: { remoteAddress: '192.0.2.1' } }),
    request({ headers: { host: 'localhost:5173', 'content-type': 'application/json' } }),
    request({ headers: { origin: 'http://localhost:5173', host: 'localhost:5173', 'content-type': 'text/plain' } }),
  ]) {
    assert.equal((await call(handler, req)).status, 403)
  }
})

test('weist geschlossene oder bereits zugewiesene Issues nicht erneut zu', async () => {
  for (const issue of [
    { state: 'CLOSED', assignees: [] },
    { state: 'OPEN', assignees: [{ login: 'Copilot' }] },
    { state: 'OPEN', assignees: [{ login: 'copilot-swe-agent[bot]' }] },
  ]) {
    let calls = 0
    const handler = createCopilotHandler(async () => {
      calls++
      return JSON.stringify(issue)
    })
    assert.equal((await call(handler)).status, 409)
    assert.equal(calls, 1)
  }
})

test('weist ein früher an Copilot übergebenes Issue nicht erneut zu', async () => {
  const calls = []
  const handler = createCopilotHandler(async (args) => {
    calls.push(args)
    if (args[1] === 'view') return JSON.stringify({ state: 'OPEN', assignees: [] })
    return 'GeorgWolle\ncopilot-swe-agent\n'
  })
  const res = await call(handler)
  assert.equal(res.status, 409)
  assert.match(res.body.message, /bereits an Copilot/)
  assert.equal(calls.length, 2)
})

test('lehnt ungültige Issue-Nummern ab', async () => {
  const handler = createCopilotHandler(() => { throw new Error('gh darf nicht aufgerufen werden') })
  assert.equal((await call(handler, request({ url: '/api/copilot/issues/42;echo' }))).status, 404)
})

test('verhindert parallele Zuweisungen desselben Issues', async () => {
  let release
  const wait = new Promise((resolve) => { release = resolve })
  const handler = createCopilotHandler(async (args) => {
    if (args[1] === 'view') return JSON.stringify({ state: 'OPEN', assignees: [] })
    if (args[0] === 'api') return ''
    await wait
    return ''
  })

  const first = call(handler)
  assert.equal((await call(handler)).status, 409)
  release()
  assert.equal((await first).status, 200)
})

test('meldet GitHub-CLI-Fehler ohne Erfolg vorzutäuschen', async (t) => {
  t.mock.method(console, 'error', () => {})
  const handler = createCopilotHandler(async () => { throw new Error('gh nicht verfügbar') })

  const res = await call(handler)
  assert.equal(res.status, 502)
  assert.match(res.body.message, /gh nicht verfügbar/)
})
