import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { updatePortal } from '../scripts/auto-update.mjs'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const manifest = files => JSON.stringify(Object.fromEntries(Object.entries(files).map(([n, b]) => [n, sha(b)])))

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'buyer workflow '))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const write = (name, data) => writeFileSync(join(root, name), data)
  const read = name => readFileSync(join(root, name), 'utf8')
  for (const folder of ['scripts', 'projects', 'exports', 'inbox', 'presets']) mkdirSync(join(root, folder))
  const files = { 'scripts/setup.mjs': 'old', 'scripts/auto-update.mjs': 'updater', 'README.md': 'guide' }
  for (const [n, data] of Object.entries(files)) write(n, data)
  write('workflow-manifest.json', manifest(files))
  write('.workflow-access', 'a'.repeat(36) + '.' + 'a'.repeat(64))
  const serve = next => async (url, options) => {
    assert.equal(new URL(url).host, 'claudeworkflow.kariemhanafy.com')
    const bytes = manifest(next)
    if (options.headers['If-None-Match'] === '"' + sha(bytes) + '"') return new Response(null, { status: 304 })
    return Response.json({
      version: 'v9', digest: sha(bytes), manifest: Buffer.from(bytes).toString('base64'),
      files: Object.fromEntries(Object.entries(next).map(([n, d]) => [n, Buffer.from(d).toString('base64')])),
    })
  }
  const update = (request, options) => updatePortal(root, { request, ...options })
  return { write, read, root, files, serve, update }
}

test('updates once per release and keeps projects, exports and saved styles', async t => {
  const { root, write, read, files, serve, update } = fixture(t)
  const personal = ['projects/a', 'inbox/a', 'exports/a', 'presets/a']
  for (const n of personal) write(n, 'personal')
  delete files['README.md']
  const next = serve({ ...files, 'scripts/setup.mjs': 'next', 'docs/notice.md': 'new', 'GEMINI.md': 'x', '.codex/hooks.json': '{}', '.opencode/plugins/a.js': '' })
  assert.deepEqual(await update(next), { status: 'updated', version: 'v9', kept: null })
  assert.equal(read('scripts/setup.mjs'), 'next')
  assert.equal(read('docs/notice.md'), 'new')
  assert.equal(existsSync(join(root, 'README.md')), false)
  assert.equal((await update(next)).status, 'current')
  assert.equal((await update(async () => { throw Error('offline') })).status, 'offline')
  assert.equal((await update(async () => new Response(null, { status: 502 }))).status, 'offline')
  for (const n of personal) assert.equal(read(n), 'personal')
})

test('edited files stop the update, are named, and are kept when the person agrees to replace them', async t => {
  const { root, read, write, files, serve, update } = fixture(t)
  write('README.md', 'mine')
  const next = serve({ ...files, 'scripts/setup.mjs': 'next', 'README.md': 'theirs' })
  assert.deepEqual(await update(next), { status: 'edited', files: ['README.md'] })
  assert.equal(read('scripts/setup.mjs'), 'old')
  const { status, kept } = await update(next, { replace: true })
  assert.equal(status, 'updated')
  assert.equal(read('README.md'), 'theirs')
  assert.equal(readFileSync(join(kept, 'README.md'), 'utf8'), 'mine')
  assert.match(kept, /\.workflow-edits-/)
  // An edited file that the release leaves alone does not stop anything.
  write('README.md', 'mine again')
  assert.equal((await update(serve({ ...files, 'scripts/setup.mjs': 'later', 'README.md': 'theirs' }))).status, 'updated')
  assert.equal(read('README.md'), 'mine again')
  assert.equal(existsSync(root), true)
})

test('a deleted workflow file comes back with the next release', async t => {
  const { root, read, files, serve, update } = fixture(t)
  rmSync(join(root, 'README.md'))
  assert.equal((await update(serve({ ...files, 'README.md': 'theirs' }))).status, 'updated')
  assert.equal(read('README.md'), 'theirs')
})

test('protected folders, traversal and symlinks block the whole update', async t => {
  const { root, read, files, serve, update } = fixture(t)
  symlinkSync(join(root, 'projects'), join(root, 'docs'), 'dir')
  for (const n of ['projects/a', 'scripts/../exports/file', 'docs/file', '.git/config', '.workflow-access', '.env']) {
    const result = await update(serve({ ...files, 'scripts/setup.mjs': 'next', [n]: 'change' }))
    assert.equal(result.status, 'failed', n)
    assert.equal(read('scripts/setup.mjs'), 'old')
  }
})

test('damaged releases, revoked licenses and a dry run leave the disk untouched', async t => {
  const { read, files, serve, update } = fixture(t)
  const damaged = async (...args) => {
    const payload = await (await serve({ ...files, 'scripts/setup.mjs': 'new' })(...args)).json()
    payload.files['scripts/setup.mjs'] = ''
    return Response.json(payload)
  }
  assert.equal((await update(damaged)).status, 'failed')
  assert.equal((await update(async () => new Response(null, { status: 401 }))).status, 'inactive')
  assert.deepEqual(await update(serve({ ...files, 'scripts/setup.mjs': 'new' }), { dry: true }), { status: 'available', version: 'v9' })
  assert.equal(read('scripts/setup.mjs'), 'old')
})

test('a lock left by a crash expires, a fresh one is respected', async t => {
  const { root, files, serve, update } = fixture(t)
  const lock = join(root, '.workflow-updating')
  const next = serve({ ...files, 'scripts/setup.mjs': 'next' })
  mkdirSync(lock)
  assert.equal((await update(next)).status, 'busy')
  const hourAgo = new Date(Date.now() - 3_600_000)
  utimesSync(lock, hourAgo, hourAgo)
  assert.equal((await update(next)).status, 'updated')
  assert.equal(existsSync(lock), false)
})

test('a release that only changes the case of a name keeps the file', async t => {
  const { root, read, write, files, serve, update } = fixture(t)
  mkdirSync(join(root, 'docs'))
  write('docs/Guide.md', 'text')
  const before = { ...files, 'docs/Guide.md': 'text' }
  write('workflow-manifest.json', manifest(before))
  assert.equal((await update(serve({ ...files, 'docs/guide.md': 'text', 'README.md': 'new' }))).status, 'updated')
  assert.equal(readdirSync(join(root, 'docs')).length, 1)
  assert.equal((await update(serve({ ...files, 'docs/GUIDE.md': 'other text' }))).status, 'updated')
  assert.equal(read('docs/guide.md'), 'other text')
})

test('an update that cannot finish puts everything back and leaves no folder behind', { skip: process.platform === 'win32' || process.getuid?.() === 0 }, async t => {
  const { root, read, write, files, serve, update } = fixture(t)
  mkdirSync(join(root, 'skills'))
  write('skills/a.md', 'old')
  write('workflow-manifest.json', manifest({ ...files, 'skills/a.md': 'old' }))
  const next = serve({ ...files, 'README.md': 'new', 'skills/a.md': 'new' })
  chmodSync(join(root, 'skills'), 0o555)
  assert.equal((await update(next)).status, 'failed')
  assert.equal(read('README.md'), 'guide')
  assert.deepEqual(readdirSync(root).filter(name => name.startsWith('.workflow-') && name !== '.workflow-access'), [])
  chmodSync(join(root, 'skills'), 0o755)
  assert.equal((await update(next)).status, 'updated')
})

test('routine backups do not pile up', async t => {
  const { root, files, serve, update } = fixture(t)
  for (const text of ['1', '2', '3', '4', '5']) assert.equal((await update(serve({ ...files, 'scripts/setup.mjs': text }))).status, 'updated')
  assert.equal(readdirSync(root).filter(name => name.startsWith('.workflow-backup-')).length, 2)
})
