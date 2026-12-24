// Run after changing any skill: node maintain/sync-skills.mjs   (--check only reports)
// skills/ is the source. Claude Code reads .claude/skills; Codex, OpenCode and Antigravity read .agents/skills.
// Those copies hold SKILL.md only, with links that lead back to skills/.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, posix } from 'node:path'
import { allGuides, GROUPS, root, skillIds } from './guides.mjs'

const CLIENTS = ['.claude/skills', '.agents/skills']

const relink = (text, id, client) => text.replace(/(\]\()([^)\s]+)(\))/g, (whole, open, target, close) => {
  if (/^(?:[a-z]+:|#)/i.test(target)) return whole
  return open + posix.relative(posix.join(client, id), posix.join('skills', id, target)) + close
})

function skillsList() {
  const guides = allGuides()
  const rows = group => guides.filter(guide => guide.group === group)
    .map(guide => `| [${guide.title}](${guide.id}/GUIDE.md) | \`${guide.id}\` | ${guide.what} | ${guide.needs} | ${guide.cost} |`)
  return ['# الـ skills اللي عندك', '',
    '<!-- Generated from each GUIDE.md by maintain/sync-skills.mjs. Edit the guides, not this file. -->', '',
    `${guides.length} حاجة تقدر تطلبها بالكلام العادي. اسأل «إزاي أستعمل كذا؟» وهيعلّمك خطوة خطوة.`,
    ...GROUPS.flatMap(group => ['', `## ${group}`, '', '| الاسم | id | بتعمل إيه | محتاجة إيه | التكلفة |', '| --- | --- | --- | --- | --- |', ...rows(group)]),
    ''].join('\n')
}

function expected() {
  const files = new Map([['skills/README.md', skillsList()]])
  for (const id of skillIds()) {
    const source = readFileSync(join(root, 'skills', id, 'SKILL.md'), 'utf8')
    for (const client of CLIENTS) files.set(`${client}/${id}/SKILL.md`, relink(source, id, client))
  }
  return files
}

const existing = () => CLIENTS.flatMap(client => existsSync(join(root, client))
  ? readdirSync(join(root, client), { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => posix.join(entry.parentPath.slice(root.length).replaceAll('\\', '/'), entry.name))
  : [])

export function outOfDate() {
  const files = expected()
  const wrong = [...files].filter(([name, text]) => !existsSync(join(root, name)) || readFileSync(join(root, name), 'utf8') !== text)
  return { write: wrong, remove: existing().filter(name => !files.has(name)) }
}

if (import.meta.main) {
  const { write, remove } = outOfDate()
  const check = process.argv.includes('--check')
  for (const [name, text] of write) {
    console.log(`${check ? 'out of date' : 'wrote'} ${name}`)
    if (check) continue
    mkdirSync(dirname(join(root, name)), { recursive: true })
    writeFileSync(join(root, name), text)
  }
  for (const name of remove) {
    console.log(`${check ? 'should not exist' : 'removed'} ${name}`)
    if (!check) rmSync(join(root, name))
  }
  if (!write.length && !remove.length) console.log('Skills are in sync.')
  if (check && (write.length || remove.length)) process.exitCode = 1
}
