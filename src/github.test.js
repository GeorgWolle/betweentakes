import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getOpenIssues, getOpenPullRequests, getPullRequest, getIssueActivity } from './github.js'

const repository = 'https://api.github.com/repos/GeorgWolle/betweentakes'
const response = (data, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: () => 'application/json' },
  json: async () => data,
})

test('lädt alle Issue-Seiten und schließt Pull Requests aus', async (t) => {
  const first = Array.from({ length: 100 }, (_, number) => ({ number }))
  t.mock.method(globalThis, 'fetch', async (url) => response(new URL(url).searchParams.get('page') === '1' ? first : [
    { number: 100 },
    { number: 101, pull_request: {} },
  ]))

  const issues = await getOpenIssues()
  assert.equal(issues.length, 101)
  assert.equal(issues.at(-1).number, 100)
  assert.equal(globalThis.fetch.mock.calls.length, 2)
})

test('lädt offene Pull Requests unabhängig von offenen Issues', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(new URL(url).pathname, '/repos/GeorgWolle/betweentakes/pulls')
    assert.equal(new URL(url).searchParams.get('state'), 'open')
    return response([{ number: 25 }, { number: 24 }])
  })

  assert.deepEqual(await getOpenPullRequests(), [{ number: 25 }, { number: 24 }])
})

test('findet PR-Referenzen und frühere Copilot-Zuweisungen ohne Duplikate', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => response([
    { event: 'assigned', assignee: { login: 'Copilot' } },
    { event: 'cross-referenced', source: { issue: { number: 19, pull_request: {}, repository_url: repository } } },
    { event: 'connected', subject: { number: 19, type: 'pull_request', repository: { url: repository } } },
    { event: 'connected', subject: { number: 20, type: 'pull_request', repository: { url: repository } } },
    { event: 'cross-referenced', source: { issue: { number: 21, pull_request: {}, repository_url: 'https://api.github.com/repos/other/repo' } } },
    { event: 'cross-referenced', source: { issue: { number: 22, repository_url: repository } } },
  ]))

  assert.deepEqual(await getIssueActivity(18), { pullNumbers: [19, 20], copilotWasAssigned: true })
})

test('erkennt einen referenzierenden Copilot-PR auch ohne aktuelle Zuweisung', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => response([
    { event: 'cross-referenced', source: { issue: {
      number: 23, pull_request: {}, repository_url: repository,
      performed_via_github_app: { slug: 'copilot-swe-agent' },
    } } },
  ]))

  assert.deepEqual(await getIssueActivity(22), { pullNumbers: [23], copilotWasAssigned: true })
})

test('zeigt Dateifehler getrennt vom erfolgreich geladenen PR', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => url.includes('/files?')
    ? response({}, 503)
    : response({ number: 19, title: 'Test' }))

  const pull = await getPullRequest(19)
  assert.equal(pull.title, 'Test')
  assert.match(pull.filesError, /HTTP 503/)
})

test('nutzt bei einem GitHub-API-Limit den lokalen gh-Abruf', async (t) => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url)
    return url.startsWith('https://') ? response({}, 403) : response([{ number: 25 }])
  })

  assert.deepEqual(await getOpenPullRequests(), [{ number: 25 }])
  assert.equal(calls[1], '/api/github/pulls?state=open&per_page=100&page=1')
})

test('meldet einen fehlgeschlagenen lokalen Fallback', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => url.startsWith('https://')
    ? response({}, 403)
    : response({ message: 'gh nicht angemeldet' }, 502))

  await assert.rejects(getOpenPullRequests(), /gh nicht angemeldet/)
})
