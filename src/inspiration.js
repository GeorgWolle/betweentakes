export function analyzeProject({ practice, documents, testFiles, issues }) {
  const documentation = Object.entries(documents).map(([path, text]) => ({
    path,
    title: text.match(/^#\s+(.+)$/m)?.[1] || path,
    status: text.match(/\*\*Status:\*\*\s*([\s\S]*?)(?:\n\s*\n|$)/)?.[1].replace(/\s+/g, ' '),
    openTopics: [...text.matchAll(/^##\s+(.+(?:offen|Offene Fragen|Noch zu klären).*)$/gmi)].map((match) => match[1]),
  }))

  let quote
  if (/fachlichen Prüfung/i.test(practice.status)) {
    quote = '„Spiele die Übekarte mit der Gitarre: Welche kleine Veränderung macht aus dem Dreiklang eine eigene musikalische Phrase?“'
  } else if (!testFiles.length) {
    quote = '„Welcher erste automatisierte Test würde die wichtigste Funktion beim nächsten Schritt absichern?“'
  } else if (issues?.length) {
    quote = `„Welcher kleinste nächste Schritt bringt dich bei ‚${issues[0].title}‘ dem musikalischen Nutzen näher?“`
  } else {
    quote = '„Welche Beobachtung aus dem nächsten Üben könnte die einfachste Verbesserung anstoßen?“'
  }

  return { documentation, quote }
}
