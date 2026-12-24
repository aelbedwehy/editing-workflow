// Opening the workflow: bring this copy up to date, then tell the agent where things stand.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { updatePortal } from './auto-update.mjs'
import { runUpdate } from './update.mjs'

const RECHECK_AFTER_MS = 12 * 3_600_000
const GIT_FETCH_MS = 20_000

const stampOf = (root, runtime) => join(runtime, 'update-checks', createHash('sha256').update(root).digest('hex').slice(0, 16))
const lastCheck = stamp => existsSync(stamp) ? Number(readFileSync(stamp, 'utf8')) || 0 : 0

/** Opening always checks. A single tool call checks only when nothing has for half a day. */
export async function refresh(root, { runtime, opening = false, replace = false, dry = false, request, git = runUpdate }) {
  const stamp = stampOf(root, runtime)
  if (!opening && Date.now() - lastCheck(stamp) < RECHECK_AFTER_MS) return { status: 'not-due' }
  // The access file first: a customer's agent may run "git init" in the folder one day.
  const result = existsSync(join(root, '.workflow-access')) ? await updatePortal(root, { request, replace, dry })
    : existsSync(join(root, '.git')) ? fromGit(root, git)
    : { status: 'manual' }
  if (existsSync(runtime)) {
    try {
      mkdirSync(join(runtime, 'update-checks'), { recursive: true })
      writeFileSync(stamp, String(Date.now()))
    } catch { /* A full disk must not stop the tools. The next call checks again. */ }
  }
  return result
}

function fromGit(root, git) {
  const quiet = () => {}
  const { status, reason } = git({ root, stdout: quiet, stderr: quiet, fetchTimeout: GIT_FETCH_MS })
  if (status === 'updated') return { status }
  if (status === 'up-to-date' || status === 'ahead') return { status: 'current' }
  if (reason === 'fetch-failed') return { status: 'offline' }
  return { status: 'git', reason }
}

export function versionOf(root) {
  try { return JSON.parse(readFileSync(join(root, '.claude-plugin', 'plugin.json'), 'utf8')).version } catch { return '(version unknown)' }
}

/** One line for the agent. English and ASCII: Windows consoles garble Arabic. */
export function describe(result, version) {
  const now = `Editing Flow ${version}`
  switch (result.status) {
    case 'updated':
      return `${now} was installed just now. Read AGENTS.md again, and any skill you already opened. Tell the user in one line what is new (docs/whats-new.md).`
        + (result.kept ? ` The files they had edited are kept in ${result.kept}.` : '')
    case 'available': return `${now}. Version ${result.version} is ready to install: "RUN update".`
    case 'current': return `${now} is up to date.`
    case 'offline': return `${now}. No connection to the update service, so this copy was not checked.`
    case 'edited':
      return `${now} was NOT updated: these workflow files were edited on this computer: ${result.files.join(', ')}. `
        + 'Updates stay off until that is settled. Ask the user; after a yes, "RUN update --replace" installs the new version and keeps the edited copies.'
    case 'busy': return `${now}. Another window is updating this folder right now.`
    case 'inactive': return `${now}. This copy has no active license for updates. It keeps working as it is.`
    case 'manual': return `${now}. This is a plain ZIP copy: it cannot update itself (docs/update.md).`
    case 'git': return `${now} was NOT updated: this Git checkout needs attention (${result.reason}). Details: "RUN update --check".`
    default: return `${now} was NOT updated (${result.reason || result.status}). It keeps working as it is.`
  }
}
