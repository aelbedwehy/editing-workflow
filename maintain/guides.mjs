// Reads the skills' GUIDE.md files. They are the only place where a skill is described to people:
// the skills list and the PDF are both generated from them.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('../', import.meta.url))
export const GROUPS = ['ابدأ من هنا', 'الفكرة والسكريبت', 'المونتاج', 'التوليد بالـ AI', 'قبل النشر']
export const COSTS = ['ببلاش', 'مجاني بحدود', 'اشتراك', 'رصيد مدفوع']
const FIELDS = ['id', 'title', 'group', 'order', 'what', 'needs', 'cost']

export const skillIds = () => readdirSync(join(root, 'skills'), { withFileTypes: true })
  .filter(entry => entry.isDirectory() && existsSync(join(root, 'skills', entry.name, 'SKILL.md')))
  .map(entry => entry.name).sort()

const section = (body, heading) => body.split(/^## /m).find(part => part.startsWith(heading))?.slice(heading.length).trim() ?? ''
const items = (text, mark) => text.split('\n').filter(line => mark.test(line)).map(line => line.replace(mark, '').trim())

// Styles picked by number: "### 2. name", then lines for when, what to say, what happens and the rules.
const looksOf = text => text.split(/^### /m).slice(1).map(block => {
  const [heading, ...lines] = block.trim().split('\n')
  const [, number, name] = /^(\d+)\.\s+(.+)$/.exec(heading.replace(/^### /, '')) ?? []
  const all = label => lines.filter(line => line.startsWith(`- **${label}:** `)).map(line => line.slice(label.length + 8).trim())
  return { number: Number(number), name, when: all('إمتى')[0], say: all('قول له'), does: all('هيعمل'), rules: all('القاعدة') }
})

// A skill with many looks keeps one file for each in guides/, so an agent reads only the one it needs.
function lookFiles(id) {
  const folder = join(root, 'skills', id, 'guides')
  if (!existsSync(folder)) return ''
  return readdirSync(folder).filter(name => /^\d+-.+\.md$/.test(name)).sort().map(name => `\n${readFileSync(join(folder, name), 'utf8').trim()}\n`).join('')
}

export function readGuide(id) {
  const text = readFileSync(join(root, 'skills', id, 'GUIDE.md'), 'utf8')
  const [, front, body] = /^---\n([\s\S]+?)\n---\n([\s\S]+)$/.exec(text) ?? []
  if (!front) throw new Error(`skills/${id}/GUIDE.md has no frontmatter`)
  const meta = Object.fromEntries(front.split('\n').map(line => {
    const at = line.indexOf(':')
    return [line.slice(0, at).trim(), line.slice(at + 1).trim()]
  }))
  const missing = FIELDS.filter(field => !meta[field])
  if (missing.length) throw new Error(`skills/${id}/GUIDE.md is missing: ${missing.join(', ')}`)
  return {
    ...meta,
    order: Number(meta.order),
    intro: body.replace(/^\s*# .+\n/, '').split(/^## /m)[0].trim(),
    steps: items(section(body, 'جرّبها دلوقتي'), /^\d+\.\s+/),
    say: items(section(body, 'قول له'), /^-\s+/),
    help: items(section(body, 'لو وقفت معاك'), /^-\s+/),
    looks: looksOf(section(body, 'الأشكال') + lookFiles(id)),
  }
}

export const allGuides = () => skillIds().map(readGuide).sort((a, b) => a.order - b.order)
