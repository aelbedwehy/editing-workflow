// The HyperFrames project: one <video> per kept piece, so every cut stays editable in the desktop app.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { round, UserError } from '../../scripts/kit.mjs'
import { atFrame, inSource, seconds } from './analyze.mjs'

const START = '<!-- cut:start -->'
const END = '<!-- cut:end -->'
const PUNCH = 1.08
const FADE = 0.02
// The app stamps data-hf-id on every tag it opens. That is not an edit by the person.
const digest = text => createHash('sha256').update(text.replace(/\s*data-hf-id="[^"]*"/g, '').replace(/\s+/g, ' ')).digest('hex')

/** "0.6", or "0.3,42=0.7" for a speaker change at second 42 of the original video. */
export function parseFocus(text) {
  const points = String(text ?? '0.5').split(/[,،]/).map(item => {
    const [head, tail] = item.trim().split('=')
    const value = Number(tail ?? head)
    if (!(value >= 0 && value <= 1)) throw new UserError(`--focus is where the face is across the width, from 0 (left) to 1 (right). "${item}" is not.`)
    return { from: tail === undefined ? 0 : seconds(head), value }
  })
  return points.sort((a, b) => a.from - b.from)
}

/** Splits pieces where the focus changes, keeping the cut on a whole frame. */
export function focusPieces(pieces, points, fps) {
  const at = time => (points.findLast(point => point.from <= time + 0.001) ?? points[0]).value
  return pieces.flatMap(piece => {
    const marks = points.map(point => Math.round((point.from - piece.in) * fps)).filter(n => n > 0 && n < piece.b - piece.a)
    const edges = [0, ...marks, piece.b - piece.a]
    return edges.slice(0, -1).map((from, i) => ({
      ...piece,
      mediaStart: inSource(piece.a + from, fps),
      start: atFrame(piece.frame + from, fps),
      duration: round(atFrame(piece.frame + edges[i + 1], fps) - atFrame(piece.frame + from, fps), 5),
      focus: at(piece.in + from / fps),
      contiguous: i > 0,
      fadeIn: i === 0 && piece.fadeIn,
      fadeOut: i === edges.length - 2 && piece.fadeOut,
    }))
  })
}

/** CSS object-position that puts the focus point in the middle of the frame. */
export function position(focus, source, canvas) {
  const shown = canvas.height * source.width / source.height
  const spare = shown - canvas.width
  if (spare <= 1) return 50
  return round(Math.min(1, Math.max(0, (focus * shown - canvas.width / 2) / spare)) * 100, 2)
}

/** Fill the frame when the shapes are close or a crop was asked for; otherwise show everything, with bars. */
export function sizing(info, canvas, { reframe }) {
  const mismatch = Math.abs((info.width / info.height) / (canvas.width / canvas.height) - 1)
  return reframe || mismatch <= 0.08 ? 'cover' : 'contain'
}

export function canvasFor(info, { vertical }) {
  if (vertical || info.height > info.width * 1.15) return { width: 1080, height: 1920 }
  if (info.width > info.height * 1.15) return { width: 1920, height: 1080 }
  return { width: 1080, height: 1080 }
}

function clips(pieces, { canvas, info, fit, punch, duration }) {
  let zoomed = false
  const behind = fit
    ? `    <img id="backdrop" class="clip backdrop" src="assets/backdrop.jpg" alt="" data-start="0" data-duration="${duration}" data-track-index="1" />\n`
    : ''
  return behind + pieces.map((piece, i) => {
    if (i && !piece.contiguous) zoomed = !zoomed
    const at = fit ? 50 : position(piece.focus, info, canvas)
    const style = [
      at !== 50 ? `object-position: ${at}% 50%` : '',
      punch && zoomed ? `transform: scale(${PUNCH}); transform-origin: 50% 38%` : '',
    ].filter(Boolean).join('; ')
    return `    <video id="clip-${i + 1}" class="clip shot" src="assets/source.mp4" data-start="${piece.start}" data-duration="${piece.duration}" `
      + `data-media-start="${piece.mediaStart}" data-track-index="0" data-has-audio="true" playsinline`
      // HyperFrames silences a clip that starts at 0 and fades in, so only cuts after that get one.
      + `${piece.fadeIn && piece.start > 0 ? ` data-fade-in="${FADE}"` : ''}${piece.fadeOut ? ` data-fade-out="${FADE}"` : ''}`
      + `${style ? ` style="${style}"` : ''}></video>`
  }).join('\n')
}

function page({ canvas, duration, block, info, fit, objectFit }) {
  const { width, height } = canvas
  // In fit mode the whole wide picture sits in the upper part, clear of the captions below it.
  const shot = fit
    ? `top: ${round(height * 0.1875, 0)}px; width: 100%; height: ${round(width * info.height / info.width, 0)}px`
    : 'top: 0; width: 100%; height: 100%'
  return `<!doctype html>
<html lang="ar">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${width}, height=${height}" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>
  html, body { margin: 0; width: ${width}px; height: ${height}px; overflow: hidden; background: #0d0d0f; }
  #root { position: relative; width: ${width}px; height: ${height}px; overflow: hidden; background: #0d0d0f; }
  .shot { position: absolute; left: 0; ${shot}; object-fit: ${objectFit}; }
  .backdrop { position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; }
</style>
</head>
<body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="${duration}" data-width="${width}" data-height="${height}">
${START}
${block}
${END}
  </div>
  <script>
    window.__timelines = window.__timelines || {};
    window.__timelines["main"] = gsap.timeline({ paused: true });
  </script>
</body>
</html>
`
}

/** What an earlier run left here. Refuses a folder this tool did not make. */
export function openTarget(dir, { force }) {
  const index = join(dir, 'index.html')
  const notes = join(dir, 'assets', 'cut.json')
  if (!existsSync(index)) return { html: null, notes: null }
  const html = readFileSync(index, 'utf8')
  const saved = existsSync(notes) ? JSON.parse(readFileSync(notes, 'utf8')) : null
  const from = html.indexOf(START)
  const to = html.indexOf(END)
  if (!saved || from < 0 || to < from) {
    throw new UserError(`${dir} holds a project this tool cannot safely rebuild. Build into a new folder.`)
  }
  if (!force && digest(html.slice(from + START.length, to)) !== saved.block) {
    throw new UserError('The clips in this project were changed after the last cut (probably in the app). Build into a new folder, or add --force to replace those changes.')
  }
  return { html, notes: saved }
}

/**
 * Writes index.html. A rebuild replaces only the clips and lengths, so captions and other scenes stay mounted.
 * Returns the project's duration and whether other scenes were already there.
 */
export function writeProject(dir, existing, { canvas, pieces, info, fit, objectFit, punch, copy }) {
  const last = pieces.at(-1)
  const duration = round(last.start + last.duration, 5)
  const block = clips(pieces, { canvas, info, fit, punch, duration })
  let html = page({ canvas, duration, block, info, fit, objectFit })
  let kept = false
  const sameShape = existing.notes && existing.notes.width === canvas.width && existing.notes.height === canvas.height
    && existing.notes.fit === Boolean(fit) && existing.notes.objectFit === objectFit
  const dropped = Boolean(!sameShape && existing.html?.includes('data-composition-src'))
  if (existing.html && sameShape) {
    const old = existing.notes.duration
    html = existing.html.slice(0, existing.html.indexOf(START) + START.length) + `\n${block}\n` + existing.html.slice(existing.html.indexOf(END))
    kept = html.includes('data-composition-src')
    html = html.replace(/<[^>]*\sid="root"[^>]*>/, tag => tag.replace(/data-duration="[\d.]+"/, `data-duration="${duration}"`))
      .replace(/<div [^>]*data-composition-src[^>]*>/g, tag => tag.replace(`data-duration="${old}"`, `data-duration="${duration}"`))
  }
  mkdirSync(join(dir, 'assets'), { recursive: true })
  writeFileSync(join(dir, 'index.html'), html)
  if (!existsSync(join(dir, 'hyperframes.json'))) writeFileSync(join(dir, 'hyperframes.json'), '{}\n')
  writeFileSync(join(dir, 'assets', 'cut.json'), JSON.stringify({
    block: digest(`\n${block}\n`), duration, width: canvas.width, height: canvas.height, fit: Boolean(fit), objectFit, copy,
  }, null, 1) + '\n')
  return { duration, kept, dropped }
}
