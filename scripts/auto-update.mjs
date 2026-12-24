// Updates a copy that was downloaded from the customer site. Only those copies have an access file.
// The request carries the access key and the manifest digest. Footage and projects never leave the device.
import { createHash } from 'node:crypto'
import { chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const endpoint = 'https://claudeworkflow.kariemhanafy.com/api/workflow/update'
const manifest = 'workflow-manifest.json'
const key = '.workflow-access'
const ANSWER_MS = 8_000
const DOWNLOAD_MS = 180_000
// The lock covers file moves only, never the download.
const STALE_LOCK_MS = 60_000
const BACKUPS_KEPT = 2
const hash = data => createHash('sha256').update(data).digest('hex')
const allowed = /^(?:(?:scripts|skills|references|docs|\.agents|\.claude|\.claude-plugin|\.codex|\.opencode)\/.+|setup\.(sh|ps1|cmd)|(?:README|CLAUDE|AGENTS|GEMINI|CONTRIBUTING|START)\.md|LICENSE|prompts\.txt|\.gitignore|\.gitattributes)$/

/** Files changed on this computer that the new release also changes. */
export class EditedFiles extends Error {
  constructor(files) {
    super('local changes')
    this.files = files
  }
}

function safePath(root, name) {
  if (!allowed.test(name)) throw Error('protected path')
  let path = root
  for (const segment of name.split('/')) {
    if (!/^[a-zA-Z0-9._-]+$/.test(segment) || segment.endsWith('.') || /^\.git$/i.test(segment)) throw Error('unsafe name')
    path = join(path, segment)
    if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()) throw Error(`${name} is a link; put a real file or folder there`)
  }
  return path
}

function parseManifest(bytes) {
  const data = JSON.parse(bytes.toString('utf8'))
  const entries = Object.entries(data)
  if (entries.length > 2000 || !data['scripts/setup.mjs'] || !data['scripts/auto-update.mjs'] ||
      new Set(entries.map(([k]) => k.toLowerCase())).size !== entries.length ||
      entries.some(([,v]) => typeof v !== 'string' || !/^[a-f0-9]{64}$/.test(v))) throw Error('invalid manifest')
  return data
}

function planChanges(root, before, after, payload) {
  const changes = []
  const edited = []
  const fold = files => new Map(Object.entries(files).map(([name, digest]) => [name.toLowerCase(), digest]))
  const was = fold(before)
  const will = fold(after)
  for (const name of new Set([...Object.keys(before), ...Object.keys(after)])) {
    // Mac and Windows disks ignore case: removing the old spelling would remove the new file.
    if (!after[name] && will.has(name.toLowerCase())) continue
    const path = safePath(root, name)
    if (before[name] === after[name]) continue
    const stat = lstatSync(path, { throwIfNoEntry: false })
    if (stat && !stat.isFile()) throw Error('not a file')
    const local = stat && hash(readFileSync(path))
    // A missing file is simply put back, or stays gone when the release dropped it.
    if (local === after[name]) continue
    if (local && local !== was.get(name.toLowerCase())) edited.push(name)
    const bytes = after[name] ? Buffer.from(payload.files[name], 'base64') : null
    if (bytes && hash(bytes) !== after[name]) throw Error('bad file')
    changes.push({ name, path, bytes, local, mode: stat?.mode ?? 0o644 })
  }
  return { changes, edited }
}

export function applyUpdate(root, current, payload, { replace = false } = {}) {
  const nextBytes = Buffer.from(payload.manifest, 'base64')
  if (hash(nextBytes) !== payload.digest) throw Error('bad digest')
  const { changes, edited } = planChanges(root, parseManifest(current), parseManifest(nextBytes), payload)
  if (edited.length && !replace) throw new EditedFiles(edited)
  // Commit the manifest last. Replaced files are kept outside the loaded skill paths.
  changes.push({ name: manifest, path: join(root, manifest), bytes: nextBytes, local: hash(current), mode: 0o644 })
  const stage = mkdtempSync(join(root, edited.length ? '.workflow-edits-' : '.workflow-backup-'))
  const undo = []
  try {
    for (const [index, change] of changes.entries()) {
      const {bytes, mode} = change
      change.temp = join(stage, String(index))
      if (bytes) writeFileSync(change.temp, bytes, {mode, flag:'wx'})
    }
    for (const {name,path,bytes,local,temp} of changes) {
      const backup = join(stage, 'original', name)
      if (local) {
        if (hash(readFileSync(path)) !== local) throw Error('changed during update')
        mkdirSync(dirname(backup), {recursive:true})
        // A file that gets a new version is never moved away: a killed update would leave it missing.
        if (bytes) copyFileSync(path, backup)
        else {
          renameSync(path, backup)
          undo.push(() => renameSync(backup, path))
        }
      }
      if (bytes) {
        if (!local && existsSync(path)) throw Error('collision')
        mkdirSync(dirname(path), {recursive:true})
        renameSync(temp, path)
        undo.push(local ? () => renameSync(backup, path) : () => renameSync(path, temp))
      }
    }
  } catch (error) {
    for (const restore of undo.reverse()) restore()
    rmSync(stage, { recursive: true, force: true })
    throw error
  }
  return { edited, kept: edited.length ? join(stage, 'original') : null }
}

// Routine backups pile up with frequent updates. Folders holding someone's own edits are never removed.
function dropOldBackups(root) {
  const folders = readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && entry.name.startsWith('.workflow-backup-'))
    .map(entry => join(root, entry.name))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
  for (const folder of folders.slice(BACKUPS_KEPT)) rmSync(folder, { recursive: true, force: true })
}

// Quick answer, patient download: most checks end in "nothing new", and a release can take a while on slow internet.
async function ask(request, headers) {
  const stop = new AbortController()
  let timer = setTimeout(() => stop.abort(), ANSWER_MS)
  try {
    const res = await request(endpoint, { headers, signal: stop.signal, redirect: 'error' })
    if (res.status !== 200) {
      // An unread body would keep the process alive until the connection gives up.
      stop.abort()
      return { code: res.status }
    }
    clearTimeout(timer)
    timer = setTimeout(() => stop.abort(), DOWNLOAD_MS)
    return { code: 200, payload: await res.json() }
  } finally { clearTimeout(timer) }
}

function takeLock(lock) {
  const held = statSync(lock, { throwIfNoEntry: false })
  // Either way in time: a clock that was wrong must not lock the folder for good.
  if (held && Math.abs(Date.now() - held.mtimeMs) > STALE_LOCK_MS) rmSync(lock, { recursive: true, force: true })
  try { mkdirSync(lock); return true } catch (error) {
    if (error.code === 'EEXIST') return false
    throw error
  }
}

/** Resolves to { status: updated | available | current | offline | edited | busy | inactive | failed, version?, files?, kept? }. */
export async function updatePortal(root, { request = fetch, replace = false, dry = false } = {}) {
  const access = join(root, key)
  const record = join(root, manifest)
  const lock = join(root, '.workflow-updating')
  let acquired = false
  try {
    if (!lstatSync(access).isFile() || !lstatSync(record).isFile()) return { status: 'failed', reason: 'invalid installation' }
    const token = readFileSync(access, 'utf8').trim()
    if (!/^[a-f0-9-]{36}\.[a-f0-9]{64}$/.test(token)) return { status: 'inactive' }
    if (process.platform !== 'win32') chmodSync(access, 0o600)
    const current = readFileSync(record)
    let answer
    try { answer = await ask(request, { Authorization: 'Bearer ' + token, 'If-None-Match': '"' + hash(current) + '"' }) }
    catch { return { status: 'offline' } }
    if (answer.code === 304) return { status: 'current' }
    if (answer.code === 401 || answer.code === 403) return { status: 'inactive' }
    if (answer.code !== 200) return { status: 'offline' }
    if (dry) return { status: 'available', version: answer.payload.version }
    acquired = takeLock(lock)
    if (!acquired) return { status: 'busy' }
    if (hash(readFileSync(record)) !== hash(current)) return { status: 'current' }
    const { kept } = applyUpdate(root, current, answer.payload, { replace })
    dropOldBackups(root)
    return { status: 'updated', version: answer.payload.version, kept }
  } catch (error) {
    if (error instanceof EditedFiles) return { status: 'edited', files: error.files }
    return { status: 'failed', reason: error.message }
  } finally {
    if (acquired) rmdirSync(lock)
  }
}
