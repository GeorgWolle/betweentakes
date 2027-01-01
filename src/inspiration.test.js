import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analyzeProject } from './inspiration.js'

const practice = { status: 'Entwurf zur fachlichen Prüfung' }
const documents = {
  '/docs/mvp.md': '# Prototyp\n\n**Status:** erster\nEntwurf.\n\n## Offene Fragen für das Review\n\n## Noch offen\n',
  '/README.md': '# Projekt\n',
}

test('wertet Dokumentstatus und offene Themen aus und priorisiert das musikalische Review', () => {
  const result = analyzeProject({ practice, documents, testFiles: [], issues: [{ title: 'Technik' }] })
  assert.equal(result.documentation[0].status, 'erster Entwurf.')
  assert.deepEqual(result.documentation[0].openTopics, ['Offene Fragen für das Review', 'Noch offen'])
  assert.equal(result.documentation[1].status, undefined)
  assert.match(result.quote, /A-Teils/)
})

test('schlägt ohne Tests einen ersten Test vor', () => {
  const result = analyzeProject({ practice: { status: 'Geprüft' }, documents: {}, testFiles: [], issues: null })
  assert.match(result.quote, /automatisierte.*Test/)
})

test('bezieht offene Issues ein und funktioniert auch ohne GitHub-Daten', () => {
  const base = { practice: { status: 'Geprüft' }, documents: {}, testFiles: ['/src/github.test.js'] }
  assert.match(analyzeProject({ ...base, issues: [{ title: 'Neue Übung' }] }).quote, /Neue Übung/)
  assert.match(analyzeProject({ ...base, issues: null }).quote, /nächsten Üben/)
  assert.match(analyzeProject({ ...base, issues: [] }).quote, /nächsten Üben/)
})
