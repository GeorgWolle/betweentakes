import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getOpenIssues, getPullRequest, getRelatedPullRequests } from './github.js'

const repository = 'https://api.github.com/repos/GeorgWolle/betweentakes'
const response = (data, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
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

test('findet verknüpfte und referenzierende PRs ohne Duplikate oder fremde Repositories', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => response([
    { event: 'cross-referenced', source: { issue: { number: 19, pull_request: {}, repository_url: repository } } },
    { event: 'connected', subject: { number: 19, type: 'pull_request', repository: { url: repository } } },
    { event: 'connected', subject: { number: 20, type: 'pull_request', repository: { url: repository } } },
    { event: 'cross-referenced', source: { issue: { number: 21, pull_request: {}, repository_url: 'https://api.github.com/repos/other/repo' } } },
    { event: 'cross-referenced', source: { issue: { number: 22, repository_url: repository } } },
  ]))

  assert.deepEqual(await getRelatedPullRequests(18), [19, 20])
})

test('zeigt Dateifehler getrennt vom erfolgreich geladenen PR', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => url.includes('/files?')
    ? response({}, 403)
    : response({ number: 19, title: 'Test' }))

  const pull = await getPullRequest(19)
  assert.equal(pull.title, 'Test')
  assert.match(pull.filesError, /Abfragelimit/)
})
