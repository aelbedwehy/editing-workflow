import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { allGuides, COSTS, GROUPS, root, skillIds } from '../maintain/guides.mjs'
import { outOfDate } from '../maintain/sync-skills.mjs'

const listed = () => execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { cwd: root, encoding: 'utf8' })
  .split('\0').filter(name => name && existsSync(join(root, name)))
const shipped = () => listed().filter(name => !/^(?:tests|maintain)\//.test(name))
const read = name => readFileSync(join(root, name), 'utf8')

test('every skill has a complete guide', () => {
  assert.deepEqual(skillIds().filter(id => !existsSync(join(root, 'skills', id, 'GUIDE.md'))), [])
  const guides = allGuides()
  assert.equal(new Set(guides.map(guide => guide.order)).size, guides.length, 'two guides share an order')
  for (const guide of guides) {
    const at = `skills/${guide.id}/GUIDE.md`
    assert.ok(GROUPS.includes(guide.group), `${at}: unknown group ${guide.group}`)
    assert.ok(COSTS.includes(guide.cost), `${at}: unknown cost ${guide.cost}`)
    assert.ok(guide.title.length <= 24, `${at}: the title is too long for the lists`)
    assert.ok(guide.what.length <= 95, `${at}: "what" has ${guide.what.length} characters`)
    assert.ok(guide.needs.length <= 80, `${at}: "needs" has ${guide.needs.length} characters`)
    assert.ok(guide.steps.length >= 3 && guide.steps.length <= 5, `${at}: ${guide.steps.length} steps`)
    assert.ok(guide.say.length >= 3 && guide.say.length <= 5, `${at}: ${guide.say.length} examples`)
    assert.ok(guide.help.length >= 2 && guide.help.length <= 4, `${at}: ${guide.help.length} fixes`)
    assert.ok(guide.intro, `${at}: no intro`)
  }
})

test('skill files name themselves and stay short', () => {
  for (const id of skillIds()) {
    const text = read(`skills/${id}/SKILL.md`)
    assert.match(text, new RegExp(`^---\\nname: ${id}\\ndescription: .{60,900}\\n---\\n`), id)
    assert.ok(text.split('\n').length <= 125, `${id}: SKILL.md is ${text.split('\n').length} lines`)
  }
})

test('agent copies and the skills list are generated and current', () => {
  const { write, remove } = outOfDate()
  assert.deepEqual([write.map(([name]) => name), remove], [[], []], 'run: node maintain/sync-skills.mjs')
})

test('links between shipped documents lead somewhere', () => {
  const broken = []
  for (const name of shipped().filter(file => file.endsWith('.md'))) {
    for (const [, target] of read(name).replace(/```[\s\S]*?```/g, '').matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(?:[a-z]+:|#)/i.test(target)) continue
      if (!existsSync(join(root, dirname(name), target.split('#')[0]))) broken.push(`${name} -> ${target}`)
    }
  }
  assert.deepEqual(broken, [])
})

test('nothing private, and nothing the updater or the store would refuse', () => {
  const problems = []
  for (const name of shipped()) {
    if (!name.split('/').every(part => /^[a-zA-Z0-9._-]+$/.test(part) && !/^\.?presets$/i.test(part))) problems.push(`${name}: file name`)
    if (!/\.(?:md|mjs|js|json|sh|ps1|cmd|svg|txt)$|^LICENSE$|session-start$|\/LICENSE$|\.git(?:ignore|attributes)$/.test(name)) continue
    const text = read(name)
    for (const [what, pattern] of Object.entries({
      'home path': /\/Users\/(?!<|you\b|name\b)[a-z]|C:\\Users\\(?!<|you\b|name\b)[a-z]/i,
      'e-mail': /[\w.+-]+@(?:gmail|byond|elbedwehy|hotmail|outlook)\b/i,
      secret: /AIza[\w-]{30,}|\bsk[-_][A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|xi-api-key: ?[a-f0-9]{16,}/,
      'private name': /elbedwehy(?!\/editing-workflow)|\bAbdullah\b(?! Elbedwehy)|عبدالله/,
    })) if (pattern.test(text)) problems.push(`${name}: ${what}: ${pattern.exec(text)[0]}`)
  }
  assert.deepEqual(problems, [])
})

test('a full update stays small enough for slow internet', () => {
  const bytes = shipped().reduce((sum, name) => sum + statSync(join(root, name)).size, 0)
  assert.ok(bytes < 9_000_000, `${(bytes / 1e6).toFixed(1)} MB`)
})
