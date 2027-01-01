import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { isCopilotAccount } from '../src/github.js'

const execFileAsync = promisify(execFile)
const repository = 'GeorgWolle/betweentakes'
const localAddresses = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
const localHosts = new Set(['localhost', '127.0.0.1', '[::1]'])

async function runGh(args) {
  const { stdout } = await execFileAsync('gh', args, {
    timeout: 30000,
    maxBuffer: 1024 * 1024,
    env: { ...process.env, GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1' },
  })
  return stdout
}

function respond(res, status, message, data = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify({ message, ...data }))
}

async function readIssue(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size <= 128000) chunks.push(chunk)
  }
  if (size > 128000) throw new Error('Das Issue ist zu groß.')

  let data
  try {
    data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new Error('Ungültige Issue-Daten.')
  }
  if (!data || typeof data.title !== 'string' || typeof data.body !== 'string' ||
      !data.title.trim() || data.title.length > 256 || data.body.length > 20000 ||
      data.title.includes('\0') || data.body.includes('\0')) {
    throw new Error('Bitte einen Titel mit maximal 256 und eine Beschreibung mit maximal 20.000 Zeichen eingeben.')
  }
  return { title: data.title.trim(), body: data.body }
}

export function createCopilotHandler(run = runGh) {
  const pending = new Set()
  let creating = false
  return async (req, res, next) => {
    const path = req.url?.split('?')[0]
    if (path?.startsWith('/api/github/')) {
      const match = /^\/api\/github\/(issues(?:\/[1-9]\d{0,8}\/timeline)?|pulls(?:\/[1-9]\d{0,8}(?:\/files)?)?)$/.exec(path)
      if (!match) return respond(res, 404, 'Unbekannter Endpunkt.')
      if (req.method !== 'GET') return respond(res, 405, 'Nur GET-Anfragen sind erlaubt.')
      let host
      let requestUrl
      try {
        host = new URL(`http://${req.headers.host}`)
        requestUrl = new URL(req.url, 'http://localhost')
      } catch {
        return respond(res, 403, 'Ungültiger lokaler Host.')
      }
      if (!localAddresses.has(req.socket.remoteAddress) || !localHosts.has(host.hostname) ||
          (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) {
        return respond(res, 403, 'Anfrage von fremdem Ursprung abgelehnt.')
      }
      for (const [key, value] of requestUrl.searchParams) {
        if (!((key === 'state' && value === 'open') ||
              (key === 'per_page' && value === '100') ||
              (key === 'page' && /^[1-9]\d{0,5}$/.test(value)))) {
          return respond(res, 400, 'Ungültige Abfrageparameter.')
        }
      }
      try {
        const output = await run(['api', '-H', 'Accept: application/vnd.github+json', `repos/${repository}/${match[1]}${requestUrl.search}`])
        const data = JSON.parse(output)
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
        return res.end(JSON.stringify(data))
      } catch (error) {
        const detail = error.stderr?.trim() || error.message
        console.error('GitHub-Abruf fehlgeschlagen:', detail)
        return respond(res, 502, `gh konnte die GitHub-Daten nicht laden: ${detail}`)
      }
    }
    if (!path?.startsWith('/api/copilot/')) return next()

    const match = /^\/api\/copilot\/issues\/([1-9]\d{0,8})$/.exec(path)
    if (!match && path !== '/api/copilot/issues') return respond(res, 404, 'Unbekannter Endpunkt.')
    if (req.method !== 'POST') return respond(res, 405, 'Nur POST-Anfragen sind erlaubt.')

    let origin
    try {
      origin = new URL(req.headers.origin)
    } catch {
      return respond(res, 403, 'Anfrage ohne gültigen lokalen Ursprung abgelehnt.')
    }
    if (!localAddresses.has(req.socket.remoteAddress) ||
        !localHosts.has(origin.hostname) ||
        !['http:', 'https:'].includes(origin.protocol) ||
        origin.host !== req.headers.host ||
        !req.headers['content-type']?.toLowerCase().startsWith('application/json')) {
      return respond(res, 403, 'Anfrage von fremdem Ursprung abgelehnt.')
    }

    if (!match) {
      if (creating) return respond(res, 409, 'Ein Issue wird bereits erstellt.')
      creating = true
      try {
        let issue
        try {
          issue = await readIssue(req)
        } catch (error) {
          return respond(res, 400, error.message)
        }
        try {
          const output = await run(['issue', 'create', '--repo', repository, '--title', issue.title, '--body', issue.body])
          const url = output.trim()
          const created = /^https:\/\/github\.com\/GeorgWolle\/betweentakes\/issues\/([1-9]\d*)$/.exec(url)
          if (!created) throw new Error('GitHub hat keine gültige Issue-URL zurückgegeben')
          return respond(res, 201, 'Issue erstellt.', { number: Number(created[1]), url })
        } catch (error) {
          const detail = error.stderr?.trim() || error.message
          console.error('Issue-Erstellung fehlgeschlagen:', detail)
          return respond(res, 502, `Erstellung nicht bestätigt: ${detail}. Bitte vor einem erneuten Versuch auf GitHub prüfen, ob das Issue erstellt wurde.`)
        }
      } finally {
        creating = false
      }
    }

    const number = match[1]
    if (pending.has(number)) return respond(res, 409, 'Die Zuweisung läuft bereits.')
    pending.add(number)
    try {
      const output = await run(['issue', 'view', number, '--repo', repository, '--json', 'state,assignees'])
      const issue = JSON.parse(output)
      if (issue.state !== 'OPEN') return respond(res, 409, 'Das Issue ist nicht mehr offen. Bitte aktualisieren.')
      if (issue.assignees.some((assignee) => isCopilotAccount(assignee.login))) {
        return respond(res, 409, 'Copilot ist diesem Issue bereits zugewiesen. Bitte aktualisieren.')
      }
      const history = await run([
        'api', '--paginate', `repos/${repository}/issues/${number}/timeline?per_page=100`,
        '--jq', '.[] | if .event == "assigned" then .assignee.login elif .event == "cross-referenced" and .source.issue.pull_request != null and .source.issue.repository_url == "https://api.github.com/repos/GeorgWolle/betweentakes" then (.source.issue.performed_via_github_app.slug, .source.issue.assignees[]?.login) else empty end | select(. != null)',
      ])
      if (history.split('\n').some(isCopilotAccount)) {
        return respond(res, 409, 'Dieses Issue wurde bereits an Copilot übergeben oder von einem Copilot-PR referenziert. Bitte auf GitHub prüfen.')
      }
      await run(['issue', 'edit', number, '--repo', repository, '--add-assignee', '@copilot'])
      return respond(res, 200, 'Copilot wurde zugewiesen. Ein PR kann später auf GitHub erscheinen.')
    } catch (error) {
      const detail = error.stderr?.trim()
      console.error('Copilot-Zuweisung fehlgeschlagen:', detail || error.message)
      return respond(res, 502, `Zuweisung fehlgeschlagen: ${detail || error.message}. Bitte vor einem erneuten Versuch den Issue-Status auf GitHub prüfen.`)
    } finally {
      pending.delete(number)
    }
  }
}
