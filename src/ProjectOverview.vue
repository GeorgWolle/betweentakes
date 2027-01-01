<script setup>
import { onMounted, ref } from 'vue'
import MarkdownIt from 'markdown-it'
import { getOpenIssues, getPullRequest, getRelatedPullRequests } from './github'

const markdown = new MarkdownIt({ html: false, linkify: true })
const issues = ref([])
const loading = ref(false)
const error = ref('')
const updatedAt = ref(null)
const date = (value) => new Date(value).toLocaleString('de-AT', {
  dateStyle: 'medium',
  timeStyle: 'short',
})
const pullStatus = (pull) => pull.merged_at ? 'Gemergt' : pull.state === 'closed' ? 'Geschlossen' : pull.draft ? 'Entwurf' : 'Offen'
const description = (body) => markdown.render(body.split('<!-- START COPILOT CODING AGENT SUFFIX -->')[0])

async function refresh() {
  loading.value = true
  error.value = ''
  issues.value = []
  updatedAt.value = null
  try {
    const openIssues = await getOpenIssues()
    const pullRequests = new Map()
    issues.value = await Promise.all(openIssues.map(async (issue) => {
      try {
        const numbers = await getRelatedPullRequests(issue.number)
        const pulls = await Promise.all(numbers.map(async (number) => {
          if (!pullRequests.has(number)) pullRequests.set(number, getPullRequest(number))
          try {
            return await pullRequests.get(number)
          } catch (error) {
            return { number, error: error.message }
          }
        }))
        return { ...issue, pulls }
      } catch (error) {
        return { ...issue, pullsError: error.message }
      }
    }))
    updatedAt.value = new Date()
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

onMounted(refresh)
</script>

<template>
  <main id="main" class="main project">
    <div class="project-heading">
      <div>
        <p class="eyebrow"><span class="dot"></span> GITHUB · BETWEEN TAKES</p>
        <h1>Projektübersicht</h1>
        <p class="subtitle">Offene Issues und ihre verknüpften oder referenzierenden Pull Requests.</p>
      </div>
      <button type="button" class="refresh-button" :disabled="loading" @click="refresh">Aktualisieren</button>
    </div>
    <p class="project-meta" role="status">
      <span v-if="loading">GitHub-Daten werden geladen …</span>
      <span v-else-if="updatedAt">Zuletzt aktualisiert: {{ date(updatedAt) }}</span>
    </p>
    <p v-if="error" class="project-error" role="alert">{{ error }}</p>
    <p v-else-if="!loading && !issues.length" class="project-empty">Keine offenen Issues.</p>

    <div v-if="!loading" class="issue-list">
      <article v-for="issue in issues" :key="issue.number" class="issue-card">
        <div class="issue-heading">
          <div>
            <p class="section-number">ISSUE #{{ issue.number }}</p>
            <h2><a :href="issue.html_url" target="_blank" rel="noopener noreferrer">{{ issue.title }}</a></h2>
            <p class="project-meta">Erstellt: {{ date(issue.created_at) }}</p>
          </div>
          <span class="status">Offen</span>
        </div>
        <section class="pulls" :aria-label="`Pull Requests für Issue ${issue.number}`">
          <h3>Pull Requests</h3>
          <p v-if="issue.pullsError" class="project-error" role="alert">{{ issue.pullsError }}</p>
          <p v-else-if="!issue.pulls.length" class="project-meta">Keine PR-Referenzen in der Issue-Timeline gefunden.</p>
          <ul v-else class="pull-list">
            <li v-for="pull in issue.pulls" :key="pull.number" class="pull">
              <p v-if="pull.error" class="project-error" role="alert">PR #{{ pull.number }}: {{ pull.error }}</p>
              <template v-else>
                <div class="pull-heading">
                  <a :href="pull.html_url" target="_blank" rel="noopener noreferrer">#{{ pull.number }} · {{ pull.title }}</a>
                  <span class="status">{{ pullStatus(pull) }}</span>
                </div>
                <p class="project-meta">Erstellt: {{ date(pull.created_at) }} · <a :href="`${pull.html_url}/files`" target="_blank" rel="noopener noreferrer">Änderungen auf GitHub ansehen</a></p>
                <details v-if="pull.body" class="pull-description">
                  <summary>PR-Beschreibung anzeigen</summary>
                  <div v-html="description(pull.body)"></div>
                </details>
                <p v-if="pull.filesError" class="project-error" role="alert">Dateien konnten nicht geladen werden: {{ pull.filesError }}</p>
                <p v-else-if="!pull.files.length" class="project-meta">Keine geänderten Dateien.</p>
                <ul v-else class="file-list">
                  <li v-for="file in pull.files" :key="file.filename">
                    <span>{{ file.filename }}</span>
                    <span class="file-counts">+{{ file.additions }} / −{{ file.deletions }}</span>
                  </li>
                </ul>
              </template>
            </li>
          </ul>
        </section>
      </article>
    </div>
    <p class="project-note">Öffentliche GitHub-Daten · PR-Referenzen bedeuten nicht zwingend, dass der PR das Issue löst. GitHub begrenzt unangemeldete Anfragen.</p>
  </main>
</template>
