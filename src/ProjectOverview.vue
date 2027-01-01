<script setup>
import { onMounted, ref } from 'vue'
import PullRequestDetails from './PullRequestDetails.vue'
import { getOpenIssues, getOpenPullRequests, getPullRequest, getIssueActivity, isCopilotAccount } from './github'

const issues = ref([])
const openPulls = ref([])
const openPullsError = ref('')
const loading = ref(false)
const error = ref('')
const updatedAt = ref(null)
const assigning = ref(null)
const creating = ref(false)
const issueTitle = ref('')
const issueBody = ref('')
const createError = ref('')
const createdIssue = ref(null)
const showIssueForm = ref(false)
const date = (value) => new Date(value).toLocaleString('de-AT', {
  dateStyle: 'medium',
  timeStyle: 'short',
})
const assignedToCopilot = (issue) => issue.assignees?.some((assignee) =>
  isCopilotAccount(assignee.login))
const handedToCopilot = (issue) => assignedToCopilot(issue) || issue.copilotWasAssigned ||
  issue.pulls?.some((pull) => pull.assignees?.some((assignee) => isCopilotAccount(assignee.login)))
const assignmentUnknown = (issue) => issue.pullsError || issue.pulls?.some((pull) => pull.error)
const assignmentLabel = (issue) => {
  if (assigning.value === issue.number) return 'Wird übergeben …'
  if (handedToCopilot(issue)) return issue.pulls?.some((pull) => !pull.error) ? 'Copilot übergeben · PR-Referenz vorhanden' : 'Bereits an Copilot übergeben'
  if (assignmentUnknown(issue)) return 'Copilot-Status nicht verfügbar'
  return 'An Copilot übergeben'
}

async function createIssue() {
  if (creating.value) return
  const title = issueTitle.value.trim()
  if (!title) {
    createError.value = 'Bitte einen Titel eingeben.'
    return
  }
  creating.value = true
  createError.value = ''
  createdIssue.value = null
  try {
    const response = await fetch('/api/copilot/issues', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, body: issueBody.value }),
    })
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new Error('Lokaler Dienst nicht verfügbar. Starte die App mit npm run dev oder npm run preview.')
    }
    const result = await response.json()
    if (!response.ok) {
      createError.value = result.message
      return
    }
    createdIssue.value = result
    issues.value.unshift({
      number: result.number,
      title,
      html_url: result.url,
      created_at: null,
      assignees: [],
      pulls: [],
    })
    issueTitle.value = ''
    issueBody.value = ''
    showIssueForm.value = false
  } catch (err) {
    createError.value = `${err.message} Prüfe vor einem erneuten Versuch auf GitHub, ob das Issue bereits erstellt wurde.`
  } finally {
    creating.value = false
  }
}

async function assignCopilot(issue) {
  if (!window.confirm(`Issue #${issue.number} „${issue.title}“ an Copilot übergeben? Dabei kann GitHub-/Copilot-Nutzung anfallen. Ein PR wird nicht automatisch gemergt.`)) return

  assigning.value = issue.number
  issue.assignmentMessage = ''
  issue.assignmentError = ''
  try {
    const response = await fetch(`/api/copilot/issues/${issue.number}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new Error('Lokaler Dienst nicht verfügbar. Starte die App mit npm run dev oder npm run preview.')
    }
    const result = await response.json()
    if (!response.ok) throw new Error(result.message)
    issue.assignees = [...(issue.assignees || []), { login: 'Copilot' }]
    issue.assignmentMessage = result.message
  } catch (err) {
    issue.assignmentError = `Übergabe nicht bestätigt: ${err.message}. Bitte den Issue-Status auf GitHub prüfen, bevor du es erneut versuchst.`
  } finally {
    assigning.value = null
  }
}

async function refresh() {
  loading.value = true
  error.value = ''
  issues.value = []
  openPulls.value = []
  updatedAt.value = null
  openPullsError.value = ''
  const pullRequests = new Map()
  const loadPull = (number) => {
    if (!pullRequests.has(number)) {
      pullRequests.set(number, getPullRequest(number).catch((err) => ({ number, error: err.message })))
    }
    return pullRequests.get(number)
  }
  const [issueResult, pullResult] = await Promise.allSettled([getOpenIssues(), getOpenPullRequests()])
  try {
    if (pullResult.status === 'fulfilled') {
      openPulls.value = await Promise.all(pullResult.value.map((pull) => loadPull(pull.number)))
    } else {
      openPullsError.value = pullResult.reason.message
    }
    if (issueResult.status === 'fulfilled') {
      issues.value = await Promise.all(issueResult.value.map(async (issue) => {
        try {
          const activity = await getIssueActivity(issue.number)
          const pulls = await Promise.all(activity.pullNumbers.map(loadPull))
          return { ...issue, ...activity, pulls }
        } catch (error) {
          return { ...issue, pullsError: error.message }
        }
      }))
    } else {
      error.value = issueResult.reason.message
    }
    if (issueResult.status === 'fulfilled' || pullResult.status === 'fulfilled') updatedAt.value = new Date()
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
      <div class="project-actions">
        <button type="button" class="refresh-button" :aria-expanded="showIssueForm" aria-controls="create-issue-form" @click="showIssueForm = !showIssueForm">
          {{ showIssueForm ? 'Formular schließen' : 'Neues Issue erstellen' }}
        </button>
        <button type="button" class="refresh-button" :disabled="loading || creating || assigning !== null" @click="refresh">Aktualisieren</button>
      </div>
    </div>
    <section v-if="showIssueForm" id="create-issue-form" class="issue-form-card" aria-labelledby="create-issue-title">
      <h2 id="create-issue-title">Neues Issue</h2>
      <p class="project-meta">Das Issue wird im öffentlichen GitHub-Repository erstellt. Copilot wird nicht automatisch zugewiesen.</p>
      <form class="issue-form" @submit.prevent="createIssue">
        <label for="issue-title">Titel</label>
        <input id="issue-title" v-model="issueTitle" name="title" maxlength="256" required :disabled="creating">
        <label for="issue-body">Beschreibung <span>(optional, Markdown möglich)</span></label>
        <textarea id="issue-body" v-model="issueBody" name="body" rows="6" maxlength="20000" :disabled="creating"></textarea>
        <div>
          <button type="submit" class="refresh-button" :disabled="loading || creating || assigning !== null">
            {{ creating ? 'Wird erstellt …' : 'Issue erstellen' }}
          </button>
        </div>
      </form>
      <p v-if="createError" class="project-error" role="alert">{{ createError }}</p>
    </section>
    <p v-if="createdIssue" class="project-meta" role="status">Issue erstellt: <a :href="createdIssue.url" target="_blank" rel="noopener noreferrer">#{{ createdIssue.number }} auf GitHub öffnen</a>.</p>
    <p class="project-meta" role="status">
      <span v-if="loading">GitHub-Daten werden geladen …</span>
      <span v-else-if="updatedAt">Zuletzt aktualisiert: {{ date(updatedAt) }}</span>
    </p>
    <section v-if="!loading" class="project-section" aria-labelledby="open-pulls-title">
      <h2 id="open-pulls-title">Offene Pull Requests</h2>
      <p v-if="openPullsError" class="project-error" role="alert">Pull Requests konnten nicht geladen werden: {{ openPullsError }}</p>
      <p v-else-if="!openPulls.length" class="project-empty">Keine offenen Pull Requests.</p>
      <div v-else class="issue-list">
        <article v-for="pull in openPulls" :key="pull.number" class="issue-card">
          <PullRequestDetails :pull="pull" />
        </article>
      </div>
    </section>

    <section v-if="!loading" class="project-section" aria-labelledby="open-issues-title">
      <h2 id="open-issues-title">Offene Issues</h2>
      <p v-if="error" class="project-error" role="alert">Issues konnten nicht geladen werden: {{ error }}</p>
      <p v-else-if="!issues.length" class="project-empty">Keine offenen Issues.</p>
      <div v-else class="issue-list">
        <article v-for="issue in issues" :key="issue.number" class="issue-card">
          <div class="issue-heading">
            <div>
              <p class="section-number">ISSUE #{{ issue.number }}</p>
              <h2><a :href="issue.html_url" target="_blank" rel="noopener noreferrer">{{ issue.title }}</a></h2>
              <p class="project-meta">Erstellt: {{ issue.created_at ? date(issue.created_at) : 'gerade erstellt' }}</p>
            </div>
            <span class="status">Offen</span>
          </div>
          <div class="issue-action">
            <button type="button" class="refresh-button" :disabled="assigning !== null || handedToCopilot(issue) || assignmentUnknown(issue)" @click="assignCopilot(issue)">
              {{ assignmentLabel(issue) }}
            </button>
            <p v-if="issue.assignmentMessage" class="project-meta" role="status">{{ issue.assignmentMessage }}</p>
            <p v-if="issue.assignmentError" class="project-error" role="alert">{{ issue.assignmentError }}</p>
          </div>
          <section class="pulls" :aria-label="`Pull Requests für Issue ${issue.number}`">
            <h3>Pull Requests</h3>
            <p v-if="issue.pullsError" class="project-error" role="alert">{{ issue.pullsError }}</p>
            <p v-else-if="!issue.pulls.length" class="project-meta">Keine PR-Referenzen in der Issue-Timeline gefunden.</p>
            <ul v-else class="pull-list">
              <li v-for="pull in issue.pulls" :key="pull.number" class="pull">
                <PullRequestDetails :pull="pull" />
              </li>
            </ul>
          </section>
        </article>
      </div>
    </section>
    <p class="project-note">Öffentliche GitHub-Daten · PR-Referenzen bedeuten nicht zwingend, dass der PR das Issue löst. Bei einem API-Limit nutzt die lokale App die gh-Anmeldung.</p>
  </main>
</template>
