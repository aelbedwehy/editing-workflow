import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, refresh, versionOf } from '../scripts/session.mjs'

function folders(t) {
  const base = mkdtempSync(join(tmpdir(), 'session test '))
  t.after(() => rmSync(base, { recursive: true, force: true }))
  const runtime = join(base, 'runtime')
  mkdirSync(runtime)
  return { base, runtime }
}
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd, stdio: 'pipe' })

test('opening a Git copy brings it to the newest commit', async t => {
  const { base, runtime } = folders(t)
  const origin = join(base, 'origin')
  mkdirSync(origin)
  git(origin, 'init', '-q', '-b', 'main')
  writeFileSync(join(origin, 'a.txt'), 'one')
  git(origin, 'add', '.')
  git(origin, 'commit', '-qm', 'one')
  const copy = join(base, 'copy')
  git(base, 'clone', '-q', origin, copy)
  assert.equal((await refresh(copy, { runtime, opening: true })).status, 'current')

  writeFileSync(join(origin, 'a.txt'), 'two')
  git(origin, 'commit', '-qam', 'two')
  assert.equal((await refresh(copy, { runtime })).status, 'not-due')
  assert.equal((await refresh(copy, { runtime, opening: true })).status, 'updated')
  assert.equal(readFileSync(join(copy, 'a.txt'), 'utf8'), 'two')

  writeFileSync(join(copy, 'a.txt'), 'my edit')
  writeFileSync(join(origin, 'a.txt'), 'three')
  git(origin, 'commit', '-qam', 'three')
  assert.deepEqual(await refresh(copy, { runtime, opening: true }), { status: 'git', reason: 'dirty' })
  assert.equal(readFileSync(join(copy, 'a.txt'), 'utf8'), 'my edit')
})

test('a plain ZIP copy says it cannot update, and nothing is written before setup', async t => {
  const { base } = folders(t)
  const runtime = join(base, 'not-installed-yet')
  assert.deepEqual(await refresh(base, { runtime, opening: true }), { status: 'manual' })
  assert.equal(existsSync(runtime), false)
})

test('a customer copy keeps its own updates after a git init, and survives a broken settings file', async t => {
  const { base, runtime } = folders(t)
  git(base, 'init', '-q')
  writeFileSync(join(base, '.workflow-access'), 'not a key')
  writeFileSync(join(base, 'workflow-manifest.json'), '{}')
  assert.equal((await refresh(base, { runtime, opening: true })).status, 'inactive')
  assert.equal(versionOf(base), '(version unknown)')
})

test('every outcome has one short ASCII line that names the version', () => {
  const outcomes = [
    { status: 'updated', kept: '/x' }, { status: 'available', version: 'v2' }, { status: 'current' }, { status: 'offline' },
    { status: 'edited', files: ['README.md'] }, { status: 'busy' }, { status: 'inactive' }, { status: 'manual' },
    { status: 'git', reason: 'dirty' }, { status: 'failed', reason: 'bad file' },
  ]
  for (const outcome of outcomes) {
    const line = describe(outcome, '1.3.0')
    assert.match(line, /^Editing Flow 1\.3\.0\b[\x20-\x7e]*$/)
    assert.ok(line.length < 420, outcome.status)
  }
})
