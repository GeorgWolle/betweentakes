const repository = 'https://api.github.com/repos/GeorgWolle/betweentakes'
let useLocalFallback = false

export function isCopilotAccount(login) {
  return ['copilot', 'copilot-swe-agent', 'copilot-swe-agent[bot]'].includes(login?.toLowerCase())
}

async function request(url) {
  let response
  if (!useLocalFallback) {
    response = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } })
    if (response.status === 403 || response.status === 429) useLocalFallback = true
  }
  if (useLocalFallback) {
    const target = new URL(url)
    try {
      response = await fetch(`/api/github${target.pathname.replace('/repos/GeorgWolle/betweentakes', '')}${target.search}`)
    } catch (error) {
      useLocalFallback = false
      throw new Error(`GitHub-API-Limit erreicht; lokaler Abruf fehlgeschlagen: ${error.message}`)
    }
    if (!response.headers.get('content-type')?.includes('application/json')) {
      useLocalFallback = false
      throw new Error('GitHub-API-Limit erreicht und der lokale gh-Dienst ist nicht verfügbar.')
    }
    if (!response.ok) {
      const error = await response.json()
      useLocalFallback = false
      throw new Error(`GitHub-API-Limit erreicht; lokaler Abruf fehlgeschlagen: ${error.message}`)
    }
  }
  if (!response.ok) {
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

export async function getOpenPullRequests() {
  return getAllPages(`${repository}/pulls?state=open`)
}

export async function getIssueActivity(issueNumber) {
  const events = await getAllPages(`${repository}/issues/${issueNumber}/timeline`)
  const numbers = new Set()
  let copilotWasAssigned = false
  for (const event of events) {
    if (event.event === 'assigned' && isCopilotAccount(event.assignee?.login)) {
      copilotWasAssigned = true
    }
    const source = event.source?.issue
    if (event.event === 'cross-referenced' && source?.pull_request && source.repository_url === repository) {
      numbers.add(source.number)
      if (isCopilotAccount(source.performed_via_github_app?.slug) ||
          source.assignees?.some((assignee) => isCopilotAccount(assignee.login))) {
        copilotWasAssigned = true
      }
    }
    if (event.event === 'connected' && event.subject?.type === 'pull_request' && event.subject.repository?.url === repository) {
      numbers.add(event.subject.number)
    }
  }
  return { pullNumbers: [...numbers], copilotWasAssigned }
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
