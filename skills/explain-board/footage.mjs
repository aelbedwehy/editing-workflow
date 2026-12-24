// The presenter's picture. A board that shares the frame brings its own silent copy of the footage and moves
// that, so index.html is never edited and full frame comes back by itself when the board leaves.
import { escapeHtml, round } from '../../scripts/kit.mjs'

const TAG = name => new RegExp(`<${name}\\b(?:[^>"']|"[^"]*"|'[^']*')*>`, 'g')
const raw = (tag, name) => new RegExp(`\\s${name}\\s*=\\s*("[^"]*"|'[^']*')`).exec(tag)?.[1]
const attribute = (tag, name) => raw(tag, name)?.slice(1, -1)
const present = (tag, name) => new RegExp(`\\s${name}(\\s|=|/|>)`).test(tag)
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi)

/** The presenter's clips in index.html (or the one file named with --footage). */
export function findFootage(html, length, named) {
  const image = /\.(jpe?g|png|webp)$/i
  if (named) return [{ src: named, start: 0, rate: 1, media: 0, duration: length, lane: 0, still: image.test(named) }]
  const shown = html.replace(/<!--[\s\S]*?-->/g, '')
  const tags = name => [...shown.matchAll(TAG(name))].map(match => match[0])
    .filter(tag => attribute(tag, 'src') && !present(tag, 'data-hidden'))
  const clip = tag => {
    const start = Number(attribute(tag, 'data-start') ?? 0)
    return {
      src: attribute(tag, 'src'),
      start,
      rate: Number(attribute(tag, 'data-playback-rate') ?? 1),
      media: Number(attribute(tag, 'data-media-start') ?? 0),
      duration: Number(attribute(tag, 'data-duration') ?? length - start),
      lane: Number(attribute(tag, 'data-track-index') ?? 0),
      grade: raw(tag, 'data-color-grading'),
    }
  }
  const videos = tags('video').map(clip)
  const list = videos.length ? videos
    : tags('img').filter(tag => attribute(tag, 'data-start') !== undefined).map(tag => ({ ...clip(tag), still: true }))
  return list.filter(item => Number.isFinite(item.start) && item.duration > 0)
}

/** How far the picture moves so the face sits in the room the board leaves. Project pixels. */
export function shiftFootage(layout, project, geo, face, zoom = 1) {
  const { width: W, height: H, scale: k } = project
  const s = Math.max(1, zoom)
  if (layout === 'top') {
    // Face a little under the captions; never a gap under the board or under the picture.
    return {
      x: round(clamp(W / 2 - face[0] * W * s, W - W * s, 0), 1),
      y: round(clamp(1440 * k - face[1] * H * s, Math.min(0, H - H * s), geo.sheet.h * k), 1),
      scale: s,
    }
  }
  const left = geo.from === 'left' ? geo.sheet.w * k : 0
  const right = geo.from === 'left' ? W : geo.sheet.x * k
  return {
    x: round(clamp((left + right) / 2 - face[0] * W * s, right - W * s, left), 1),
    y: round(clamp(face[1] * H - face[1] * H * s, H - H * s, 0), 1),
    scale: s,
  }
}

/** The moving copy for one board, timed to the same seconds as the clips under it. Null when there are none. */
export function cameraHtml(board, footage, from, to, shift) {
  const inside = footage.filter(item => item.start < to && item.start + item.duration > from)
  if (!inside.length) return null
  // The lowest lane is the presenter; anything above it is B-roll or an overlay.
  const lane = Math.min(...inside.map(item => item.lane))
  const clips = inside.filter(item => item.lane === lane).map((item, i) => {
    const start = Math.max(from, item.start)
    const duration = round(Math.min(to, item.start + item.duration) - start)
    const common = `id="bd-cam-${board.n}-${i + 1}" class="clip bd-shot" src="${escapeHtml(item.src)}" data-start="${round(start)}" data-duration="${duration}" data-track-index="${2 + board.n % 2}" data-hf-media-start-basis="local"`
      + (item.grade ? ` data-color-grading=${item.grade}` : '')
    return item.still ? `      <img ${common} />`
      : `      <video ${common} data-media-start="${round(item.media + (start - item.start) * item.rate)}"${item.rate === 1 ? '' : ` data-playback-rate="${item.rate}"`} muted playsinline></video>`
  })
  return `    <div id="bd-cam-${board.n}" class="bd-cam" style="z-index: ${board.n}" data-x="${shift.x}" data-y="${shift.y}" data-scale="${shift.scale}" data-layout-ignore>\n${clips.join('\n')}\n    </div>`
}
