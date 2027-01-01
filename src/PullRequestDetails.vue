<script setup>
import MarkdownIt from 'markdown-it'

defineProps({ pull: { type: Object, required: true } })

const markdown = new MarkdownIt({ html: false, linkify: true })
const date = (value) => new Date(value).toLocaleString('de-AT', { dateStyle: 'medium', timeStyle: 'short' })
const pullStatus = (pull) => pull.merged_at ? 'Gemergt' : pull.state === 'closed' ? 'Geschlossen' : pull.draft ? 'Entwurf' : 'Offen'
const description = (body) => markdown.render(body.split('<!-- START COPILOT CODING AGENT SUFFIX -->')[0])
</script>

<template>
  <div class="pull">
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
  </div>
</template>
