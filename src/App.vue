<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import MarkdownIt from 'markdown-it'
import ProjectOverview from './ProjectOverview.vue'
import Inspiration from './Inspiration.vue'

const practice = {
  title: 'Upper Structures über Rhythm Changes?',
  status: 'Entwurf zur fachlichen Prüfung',
  goal: 'Höre und spiele Dur-Dreiklänge über den Dominantseptakkorden der Bridge. Entdecke dabei die Farben 9, ♯11 und 13 und nutze sie für eigene Linien.',
}

const sources = import.meta.glob(['/README.md', '/docs/**/*.md'], {
  eager: true,
  query: '?raw',
  import: 'default',
})
const documents = Object.keys(sources).sort((a, b) => {
  if (a === '/README.md') return -1
  if (b === '/README.md') return 1
  return a.localeCompare(b)
})
const documentUrl = (path, fragment = '') => `#/docs${path.split('/').map(encodeURIComponent).join('/')}${fragment}`
const hash = ref(window.location.hash)
const isProject = computed(() => hash.value === '#/project')
const isInspiration = computed(() => hash.value === '#/inspiration')
const updateHash = () => { hash.value = window.location.hash }
onMounted(() => window.addEventListener('hashchange', updateHash))
onUnmounted(() => window.removeEventListener('hashchange', updateHash))

const route = computed(() => {
  if (!hash.value.startsWith('#/docs/')) return null
  const [path, fragment = ''] = hash.value.slice(6).split('#', 2)
  try {
    return { path: decodeURIComponent(path), fragment: decodeURIComponent(fragment) }
  } catch {
    return { path: '', fragment: '' }
  }
})
const title = (path) => sources[path].match(/^#\s+(.+)$/m)?.[1] || path.split('/').pop()

const content = computed(() => {
  const path = route.value?.path
  if (!sources[path]) return ''

  const markdown = new MarkdownIt({ html: false, linkify: true })
  const headings = new Map()
  markdown.renderer.rules.heading_open = (tokens, index, options, env, renderer) => {
    const text = tokens[index + 1].content
    const slug = text.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s+/g, '-')
    const count = headings.get(slug) || 0
    headings.set(slug, count + 1)
    tokens[index].attrSet('id', count ? `${slug}-${count}` : slug)
    return renderer.renderToken(tokens, index, options)
  }
  markdown.renderer.rules.link_open = (tokens, index, options, env, renderer) => {
    const href = tokens[index].attrGet('href')
    if (href && !/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(href)) {
      try {
        const target = new URL(href, `https://documentation.local${documentUrl(path).slice(6)}`)
        const targetPath = decodeURIComponent(target.pathname)
        if (target.origin === 'https://documentation.local' && sources[targetPath]) {
          tokens[index].attrSet('href', documentUrl(targetPath, target.hash))
        }
      } catch {
        // Leave malformed links unchanged.
      }
    }
    return renderer.renderToken(tokens, index, options)
  }
  return markdown.render(sources[path])
})

watch(route, async (current) => {
  if (!current?.fragment) return
  await nextTick()
  document.getElementById(current.fragment)?.scrollIntoView()
}, { immediate: true })
</script>

<template>
  <div class="page">
    <header class="site-header">
      <a class="wordmark" href="#/practice" aria-label="Between Takes, zur Übekarte">
        <span class="wordmark-symbol" aria-hidden="true">bt<span>.</span></span>
        <span>between takes</span>
      </a>
      <nav class="site-nav" aria-label="Hauptnavigation">
        <a href="#/practice" :aria-current="!route && !isProject && !isInspiration ? 'page' : undefined">Übekarte</a>
        <a :href="documentUrl('/README.md')" :aria-current="route ? 'page' : undefined">Dokumentation</a>
        <a href="#/project" :aria-current="isProject ? 'page' : undefined">Projekt</a>
        <a href="#/inspiration" :aria-current="isInspiration ? 'page' : undefined">Inspiration</a>
      </nav>
    </header>

    <ProjectOverview v-if="isProject" />
    <Inspiration v-else-if="isInspiration" :practice="practice" :documents="sources" :document-url="documentUrl" />
    <main v-else-if="!route" id="main" class="main">
      <div class="intro">
        <p class="eyebrow"><span class="dot"></span> DEIN ÜBERAUM</p>
        <p class="intro-note">Ein Gedanke nach dem anderen.</p>
      </div>

      <article class="practice-card" aria-labelledby="card-title">
        <div class="card-top">
          <div>
            <p class="eyebrow card-label">ÜBEKARTE <span>/</span> PROTOTYP</p>
            <h1 id="card-title">{{ practice.title }}</h1>
            <p class="subtitle">Jazzgitarre · Bridge in B-Dur (international B♭)</p>
          </div>
          <span class="status">{{ practice.status }}</span>
        </div>

        <div class="card-body">
          <section class="goal" aria-labelledby="goal-title">
            <p class="section-number">01 <span>/</span> AUSRICHTUNG</p>
            <h2 id="goal-title">Übeziel</h2>
            <p>{{ practice.goal }}</p>
          </section>

          <section class="instructions" aria-labelledby="instructions-title">
            <p class="section-number">02 <span>/</span> VORBEREITUNG</p>
            <h2 id="instructions-title">Anweisungen</h2>
            <ol>
              <li><span>01</span> <p>Stelle ein Metronom langsam ein, zum Beispiel auf 60 Schläge pro Minute. Zähle vier Schläge pro Takt und spiele die Achtel im Swing.</p></li>
              <li><span>02</span> <p>Spiele die Bridge: je zwei Takte D7, G7, C7 und F7. Spiele zu jedem Akkord den angegebenen Dreiklang eine Ganztonstufe über dem Grundton.</p></li>
              <li><span>03</span> <p>Wiederhole das Beispiel, bis die Wechsel sicher sitzen. Höre die Dreiklänge dabei möglichst über den jeweiligen Akkorden.</p></li>
            </ol>
          </section>

          <section class="example" aria-labelledby="example-title">
            <div class="example-heading">
              <div>
                <p class="section-number">03 <span>/</span> ANSCHAUUNG</p>
                <h2 id="example-title">Beispiel</h2>
              </div>
              <span class="example-tag">8 TAKTE · 4/4</span>
            </div>
            <div class="example-content">
              <p>Pro Takt eine Note auf jede Zählzeit und jedes „und“: <strong>1 &amp; 2 &amp; 3 &amp; 4 &amp;</strong>. Spiele jede Zeile zweimal.</p>
              <p>Internationale Tonbezeichnungen: B = deutsches H, B♭ = deutsches B. Die Zahl bezeichnet die Oktave (C4 = mittleres C).</p>
              <ul class="example-bars">
                <li><strong>Takt 1–2 · D7 / E-Dur</strong><span>E4 G♯4 B4 E5 B4 G♯4 E4 G♯4</span></li>
                <li><strong>Takt 3–4 · G7 / A-Dur</strong><span>A3 C♯4 E4 A4 E4 C♯4 A3 C♯4</span></li>
                <li><strong>Takt 5–6 · C7 / D-Dur</strong><span>D4 F♯4 A4 D5 A4 F♯4 D4 F♯4</span></li>
                <li><strong>Takt 7–8 · F7 / G-Dur</strong><span>G3 B3 D4 G4 D4 B3 G3 B3</span></li>
              </ul>
              <p>Beim anschließenden B♭-Akkord kannst du auf B♭3 auflösen.</p>
            </div>
          </section>

          <section class="improvisation" aria-labelledby="improvisation-title">
            <div>
              <p class="section-number">04 <span>/</span> WEITERSPIELEN</p>
              <h2 id="improvisation-title">Freie Improvisation</h2>
              <p>Spiele die Bridge erneut und verändere zunächst Rhythmus und Reihenfolge der Dreiklangstöne. Ergänze dann Pausen und eigene Töne; löse deine letzte Phrase bewusst in den folgenden B♭-Akkord auf.</p>
            </div>
            <span class="improv-symbol" aria-hidden="true">↗</span>
          </section>
        </div>
      </article>

      <footer class="page-footer">
        <p>BETWEEN TAKES <span>·</span> PROTOTYP</p>
        <p>Musikalischer Entwurf · fachliche Prüfung steht aus.</p>
      </footer>
    </main>
    <main v-else id="main" class="main documentation">
      <nav class="document-nav" aria-label="Dokumente">
        <p class="eyebrow">DOKUMENTATION</p>
        <a v-for="path in documents" :key="path" :href="documentUrl(path)"
          :aria-current="route.path === path ? 'page' : undefined">
          {{ path === '/README.md' ? 'README · ' : '' }}{{ title(path) }}
        </a>
      </nav>
      <article v-if="content" class="document-content" v-html="content"></article>
      <article v-else class="document-content">
        <h1>Dokument nicht gefunden</h1>
        <p>Bitte wähle ein Dokument aus der Navigation.</p>
      </article>
    </main>
  </div>
</template>
