// Only paid ZIP installations have an access file. No GitHub credentials or footage leave the device.
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const endpoint = 'https://claudeworkflow.kariemhanafy.com/api/workflow/update'
const manifest = 'workflow-manifest.json'
const key = '.workflow-access'
const hash = data => createHash('sha256').update(data).digest('hex')
const allowed = /^(?:(?:scripts|skills|references|docs|\.agents|\.claude|\.claude-plugin)\/.+|setup\.(sh|ps1|cmd)|(?:README|CLAUDE|AGENTS|CONTRIBUTING|START)\.md|LICENSE|prompts\.txt|\.gitignore)$/

function safePath(root, name) {
  if (!allowed.test(name)) throw Error('protected path')
  let path = root
  for (const segment of name.split('/')) {
    if (!/^[a-zA-Z0-9._-]+$/.test(segment) || segment.endsWith('.') || /^\.git$/i.test(segment)) throw Error('unsafe name')
    path = join(path, segment)
    if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()) throw Error('linked path')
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

export function applyUpdate(root, current, payload) {
  const nextBytes = Buffer.from(payload.manifest, 'base64')
  if (hash(nextBytes) !== payload.digest) throw Error('bad digest')
  const before = parseManifest(current)
  const after = parseManifest(nextBytes)
  const changes = []
  for (const name of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const path = safePath(root, name)
    if (before[name] === after[name]) continue
    const stat = lstatSync(path, { throwIfNoEntry: false })
    if (stat && !stat.isFile()) throw Error('not a file')
    const local = stat && hash(readFileSync(path))
    if (local === after[name]) continue
    if (local !== before[name]) throw Error('local changes')
    const bytes = after[name] ? Buffer.from(payload.files[name], 'base64') : null
    if (bytes && hash(bytes) !== after[name]) throw Error('bad file')
    changes.push({ name, path, bytes, local, mode: stat?.mode ?? 0o644 })
  }
  // Commit the manifest last. Preserve replaced/retired files outside the loaded skill paths.
  changes.push({ name: manifest, path: join(root, manifest), bytes: nextBytes, local: hash(current), mode: 0o644 })
  const stage = mkdtempSync(join(root, '.workflow-backup-'))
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
        renameSync(path, backup)
        undo.push(() => renameSync(backup, path))
      }
      if (bytes) {
        if (existsSync(path)) throw Error('collision')
        mkdirSync(dirname(path), {recursive:true})
        renameSync(temp, path)
        undo.push(() => renameSync(path, temp))
      }
    }
  } catch (error) {
    for (const restore of undo.reverse()) restore()
    throw error
  }
}

export async function autoUpdate(root, request = fetch) {
  const access = join(root, key)
  const record = join(root, manifest)
  if (!existsSync(access) || existsSync(join(root,'.git'))) return false
  const lock = join(root,'.workflow-updating')
  let acquired = false
  try {
    if (!lstatSync(access).isFile() || !lstatSync(record).isFile()) throw Error('invalid installation')
    const token = readFileSync(access,'utf8').trim()
    if (!/^[a-f0-9-]{36}\.[a-f0-9]{64}$/.test(token)) return false
    if (process.platform !== 'win32') chmodSync(access, 0o600)
    const current = readFileSync(record)
    const res = await request(endpoint, {headers:{
      Authorization: 'Bearer '+token, 'If-None-Match': '"'+hash(current)+'"'
    }, signal: AbortSignal.timeout(8000), redirect: 'error'})
    if (res.status === 304) return false
    if (res.status !== 200) throw Error('unavailable')
    const payload = await res.json()
    mkdirSync(lock)
    acquired = true
    if (hash(readFileSync(record)) !== hash(current)) return false
    applyUpdate(root, current, payload)
    console.error('Workflow updated:', payload.version)
    return true
  } catch {
    console.error('تعذّر تحديث الوركفلو. هنكمّل بالنسخة الحالية. راجع الاتصال والتفعيل وأي تعديل محلي في ملفات التشغيل.')
    return false
  } finally {
    if (acquired) rmdirSync(lock)
  }
}
