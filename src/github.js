const repository = 'https://api.github.com/repos/GeorgWolle/betweentakes'

async function request(url) {
  const response = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } })
  if (!response.ok) {
    if (response.status === 403 || response.status === 429) {
      throw new Error('GitHub hat die Anfrage abgelehnt oder das Abfragelimit erreicht. Bitte später erneut versuchen.')
    }
    throw new Error(`GitHub-Anfrage fehlgeschlagen (HTTP ${response.status}).`)
  }
  return response.json()
}

async function getAllPages(url) {
  const items = []
  for (let page = 1; ; page++) {
    const separator = url.includes('?') ? '&' : '?'
    const batch = await request(`${url}${separator}per_page=100&page=${page}`)
    items.push(...batch)
    if (batch.length < 100) return items
  }
}

export async function getOpenIssues() {
  const issues = await getAllPages(`${repository}/issues?state=open`)
  return issues.filter((issue) => !issue.pull_request)
}

export async function getRelatedPullRequests(issueNumber) {
  const events = await getAllPages(`${repository}/issues/${issueNumber}/timeline`)
  const numbers = new Set()
  for (const event of events) {
    const source = event.source?.issue
    if (event.event === 'cross-referenced' && source?.pull_request && source.repository_url === repository) {
      numbers.add(source.number)
    }
    if (event.event === 'connected' && event.subject?.type === 'pull_request' && event.subject.repository?.url === repository) {
      numbers.add(event.subject.number)
    }
  }
  return [...numbers]
}

export async function getPullRequest(number) {
  const pull = await request(`${repository}/pulls/${number}`)
  try {
    const files = await getAllPages(`${repository}/pulls/${number}/files`)
    return { ...pull, files }
  } catch (error) {
    return { ...pull, filesError: error.message }
  }
}
