// Puts the scene lines into index.html. A film has many, and a rebuild changes their number,
// so pasting them by hand is where it goes wrong.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const VOX = /compositions\/vox-\d+\.html/
const linesOf = source => new RegExp(`[ \\t]*<div\\b[^>]*\\bdata-composition-src="${source.source}"[^>]*>\\s*</div>[ \\t]*\\r?\\n?`, 'g')

// Comments and scripts may mention tags; blank them without moving anything.
const hide = html => html.replace(/<!--[\s\S]*?-->|<(script|style|template)\b[\s\S]*?<\/\1>/gi, part => ' '.repeat(part.length))

/** Offsets of the root composition's opening tag and its closing tag, or null. */
export function findRoot(html) {
  const visible = hide(html)
  const open = /<([a-z][a-z0-9-]*)\b[^>]*\bdata-composition-id=[^>]*>/i.exec(visible)
  if (!open) return null
  const tags = new RegExp(`<(/?)${open[1]}\\b[^>]*?(/?)>`, 'gi')
  tags.lastIndex = open.index + open[0].length
  let depth = 1
  for (let tag = tags.exec(visible); tag; tag = tags.exec(visible)) {
    if (tag[1]) depth--
    else if (!tag[2]) depth++
    if (!depth) return { start: open.index, openEnd: open.index + open[0].length, close: tag.index }
  }
  return null
}

/** Replaces the lines whose scene file matches `source` with the given ones. */
export function mountInto(html, mounts, end, source = VOX) {
  const clean = html.replace(linesOf(source), '')
  const root = findRoot(clean)
  if (!root) return null
  const opening = clean.slice(root.start, root.openEnd)
  const current = Number(/\bdata-duration="([\d.]+)"/.exec(opening)?.[1])
  const longer = current && end > current + 0.001 ? end : null
  const head = clean.slice(0, root.start) + (longer ? opening.replace(/\bdata-duration="[\d.]+"/, `data-duration="${longer}"`) : opening)
  const inside = clean.slice(root.openEnd, root.close).replace(/[ \t]*$/, '').replace(/\n*$/, '\n')
  const lines = mounts.map(mount => `  ${mount}\n`).join('')
  return { html: head + inside + lines + clean.slice(root.close), duration: longer }
}

export function mountScenes(project, mounts, end, source) {
  const file = join(project.dir, 'index.html')
  const result = mountInto(readFileSync(file, 'utf8'), mounts, end, source)
  if (!result) return { ok: false }
  writeFileSync(file, result.html)
  return { ok: true, duration: result.duration }
}
