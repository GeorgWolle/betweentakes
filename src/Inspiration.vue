<script setup>
import { computed, onMounted, ref } from 'vue'
import { getOpenIssues } from './github'
import { analyzeProject } from './inspiration'

const props = defineProps({
  practice: { type: Object, required: true },
  documents: { type: Object, required: true },
  documentUrl: { type: Function, required: true },
})

const testFiles = Object.keys(import.meta.glob([
  '/**/*.{test,spec}.{js,jsx,ts,tsx}',
  '/**/__tests__/**/*.{js,jsx,ts,tsx}',
], { eager: true, query: '?raw', import: 'default' })).sort()
const issues = ref(null)
const loading = ref(false)
const error = ref('')
const analysis = computed(() => analyzeProject({
  practice: props.practice,
  documents: props.documents,
  testFiles,
  issues: issues.value,
}))

async function refresh() {
  loading.value = true
  error.value = ''
  issues.value = null
  try {
    issues.value = await getOpenIssues()
  } catch (err) {
    error.value = err instanceof TypeError
      ? 'GitHub konnte nicht erreicht werden. Bitte später erneut versuchen.'
      : err.message
  } finally {
    loading.value = false
  }
}

onMounted(refresh)
</script>

<template>
  <main id="main" class="main inspiration">
    <div class="project-heading">
      <div>
        <p class="eyebrow"><span class="dot"></span> EIN BLICK NACH VORN</p>
        <h1>Inspiration</h1>
        <p class="subtitle">Ein Impuls aus dem aktuellen Stand von Übekarte, Dokumentation und Projekt.</p>
      </div>
      <button type="button" class="refresh-button" :disabled="loading" @click="refresh">GitHub aktualisieren</button>
    </div>

    <blockquote class="inspiration-quote">{{ analysis.quote }}</blockquote>
    <p class="project-note">Ein automatisch zusammengestellter Denkanstoß, kein zugeschriebenes Zitat. Die Übekarte hat Vorrang, solange ihre fachliche Prüfung aussteht.</p>

    <div class="inspiration-grid">
      <section class="issue-card">
        <p class="section-number">01 / ÜBEKARTE</p>
        <h2><a href="#/practice">{{ practice.title }}</a></h2>
        <p>{{ practice.goal }}</p>
        <p class="project-meta">{{ practice.status }}</p>
      </section>
      <section class="issue-card">
        <p class="section-number">02 / DOKUMENTATION</p>
        <h2>Stand und offene Themen</h2>
        <ul class="inspiration-list">
          <li v-for="document in analysis.documentation" :key="document.path">
            <a :href="documentUrl(document.path)">{{ document.title }}</a>
            <span v-if="document.status"> · {{ document.status }}</span>
            <span v-if="document.openTopics.length"> · {{ document.openTopics.join(', ') }}</span>
          </li>
        </ul>
      </section>
      <section class="issue-card">
        <p class="section-number">03 / PROJEKT</p>
        <h2>Offene Issues</h2>
        <p v-if="loading" class="project-meta" role="status">GitHub-Daten werden geladen …</p>
        <p v-else-if="error" class="project-error" role="alert">{{ error }}</p>
        <template v-else-if="issues">
          <p v-if="!issues.length" class="project-meta">Keine offenen Issues.</p>
          <template v-else>
            <p class="project-meta">{{ issues.length }} offene Issues · eine Auswahl:</p>
            <ul class="inspiration-list">
              <li v-for="issue in issues.slice(0, 3)" :key="issue.number">
                #{{ issue.number }} · {{ issue.title }}
              </li>
            </ul>
          </template>
        </template>
        <a href="#/project">Zur Projektübersicht</a>
      </section>
      <section class="issue-card">
        <p class="section-number">04 / TECHNIK</p>
        <h2>Automatisierte Tests</h2>
        <p v-if="!testFiles.length">Keine JavaScript- oder TypeScript-Testdateien gefunden. Ein erster Test könnte die Weiterentwicklung absichern.</p>
        <template v-else>
          <p>{{ testFiles.length }} JavaScript-/TypeScript-Testdatei(en) im Projekt gefunden:</p>
          <ul class="inspiration-list"><li v-for="file in testFiles" :key="file">{{ file }}</li></ul>
          <p class="project-meta">Dateinamen zeigen weder Testabdeckung noch Testergebnis.</p>
        </template>
      </section>
    </div>
    <p class="project-note">Übekarte, Dokumente und Testdateien entsprechen dem Stand dieses App-Builds; Issues werden öffentlich von GitHub geladen und unterliegen dessen API-Limits. Keine KI oder externen Analysedienste.</p>
  </main>
</template>
