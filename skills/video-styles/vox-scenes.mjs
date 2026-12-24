// The four scene types: where each piece of paper sits, when it lands and what it sounds like.
import { escapeHtml, round, seeded, UserError } from '../../scripts/kit.mjs'
import { plain } from '../captions/words.mjs'
import { MOTION } from './vox-motion.mjs'
import { CREAM, decor, GROUND_HTML, groundCss, GROUNDS, INK, torn } from './vox-paper.mjs'
import { loadPhoto, loadPiece } from './vox-pieces.mjs'
import { findPhrase, localTime, TRANSITION } from './vox-plan.mjs'

const ACCENT = '#c4170f'
// How long each entrance takes to touch down, which is where its sound belongs.
const LANDS = { right: 0.34, left: 0.34, drop: 0.32, rise: 0.34, slap: 0.18, pop: 0.2 }
// What deserves a sound first when there is not room for all of them.
const WEIGHT = { hero: 2, pair1: 2, number: 2, paper: 2, print: 2, head: 1 }
const WHY = { hero: 'الصورة الأساسية بتنزل', pair1: 'أول صورة في المقارنة', number: 'الرقم بيظهر', paper: 'الورقة بتطلع', print: 'الصورة بتتلزق', head: 'العنوان بيتلزق' }

// Words and pictures stay inside what phone apps leave clear, with room for the camera's slow push-in.
// Captions keep their own band.
function zoneOf({ width: W, height: H, vertical }, captions, u) {
  if (vertical) return { left: 138 * u, right: 942 * u, top: 326 * u, bottom: captions ? 984 * u : 1226 * u }
  return { left: W * 0.1, right: W * 0.9, top: H * 0.085, bottom: captions ? H - 272 * u : H * 0.9 }
}

const fit = (size, maxWidth, maxHeight) => {
  const scale = Math.min(maxWidth / size.width, maxHeight / size.height)
  return { width: size.width * scale, height: size.height * scale }
}

// A path drawn on a 100 by 100 square, stretched to a real size.
const scaled = (path, width, height) => {
  let i = 0
  return path.replace(/\d+/g, value => round(Number(value) / 100 * (i++ % 2 ? height : width), 1))
}

const box = ({ x, y, width, height }, z) => `left:${round(x - width / 2, 1)}px;top:${round(y - height / 2, 1)}px;width:${round(width, 1)}px;height:${round(height, 1)}px;z-index:${z}`

// The paper sits behind its own words, and a whole sheet covers the last scene as it slides in: both on purpose.
const layers = (random, width, height, fill, depth) => `<i class="vx-layer" data-layout-allow-occlusion style="clip-path:${torn(random, width, height, { depth })};background:#f9f3e2"></i>`
  + `<i class="vx-layer" data-layout-allow-occlusion style="clip-path:${torn(random, width, height, { depth: depth * 0.6, step: 17, inset: depth * 0.7 })};${fill}"></i>`

const newsprint = `background:linear-gradient(rgba(240,230,204,.74),rgba(240,230,204,.74)),url('assets/vox/newsprint.svg') #efe3c6`

/** Collects the elements of one scene and the sounds that go with their landings. */
function sheet(scene, context) {
  const { project, u, words } = context
  const random = seeded(scene.id)
  const html = []
  const cues = []
  const quick = Math.min(1, scene.length / 2.4)
  const opening = scene.start === 0
  const when = (at, fallback, what) => localTime(at, scene, words, what) ?? round(fallback * quick)

  const place = ({ name, at, move, rot = 0, sway = 0, z = 3, area, inner, className = '', quiet }) => {
    html.push(`<div id="${scene.id}-${name}" class="vx-el ${className}" style="${box(area, z)}" data-in="${at}" data-move="${move}" `
      + `data-rot="${round(rot, 1)}" data-sway="${sway}"${quiet ? ' data-quiet="1"' : ''}><div class="vx-m">${inner}</div></div>`)
    if (at > 0 && !quiet) cues.push({ at: round(scene.start + at + LANDS[move], 2), kind: 'pop', why: WHY[name] ?? 'قطعة بتنزل', weight: WEIGHT[name] ?? 0 })
  }

  /** One cut-out, tag or stamp, with its optional red cross and label. */
  const piece = (item, { name, at, move, area, rot, sway, z }) => {
    let inner
    const { width, height } = area
    if (item.kind === 'image') {
      inner = `<img class="vx-art" src="${item.src}" alt=""${item.flip ? ' style="scale:-1 1"' : ''} />`
    } else if (item.kind === 'tag') {
      inner = `<span class="vx-tag">${layers(random, width, height, 'background:var(--tag)', 9 * u)}<b data-fit="${round(width * 0.8)}" style="font-size:${round(height * 0.52)}px">${escapeHtml(item.text)}</b></span>`
    } else {
      inner = `<span class="vx-stamp"><b data-fit="${round(width * 0.64)}" data-lines="2" style="font-size:${round(height * 0.27)}px">${escapeHtml(item.text)}</b></span>`
    }
    if (item.cross) {
      const draw = round(at + 0.55)
      const stroke = (from, path) => `<path pathLength="100" data-draw="${from}" d="${scaled(path, width, height)}"/>`
      inner += `<svg class="vx-cross" viewBox="0 0 ${round(width)} ${round(height)}">${stroke(draw, 'M12 15 C38 40 62 58 89 88')}${stroke(round(draw + 0.2), 'M87 13 C62 36 40 60 13 86')}</svg>`
    }
    place({ name, at, move, rot, sway, z, area, inner, className: item.kind })
  }

  const headline = (text, zone, { at, size = 132, width = zone.right - zone.left } = {}) => {
    const long = [...String(text)].length > 22
    const height = (long ? 268 : 196) * u
    const inner = `<div class="vx-head">${layers(random, width * 0.86, height, newsprint, 13 * u)}`
      + `<h2 id="${scene.id}-headline" data-fit="${round(width - 140 * u)}" ${long ? 'data-lines="2" ' : ''}data-var-text="headline" style="font-size:${Math.min(size, long ? 100 : size) * u}px">${escapeHtml(text)}</h2>`
      + '<i class="vx-rule"></i><i class="vx-rule"></i>'
      + '<svg class="vx-star" viewBox="0 0 100 100"><polygon points="50,0 59,30 85,12 73,40 100,50 70,59 88,86 59,71 50,100 40,70 13,88 28,59 0,50 30,41 14,14 41,30"/></svg></div>'
    place({ name: 'head', at: at ?? (opening ? 0 : round(0.12 * quick)), move: 'slap', rot: random(-2.2, 1.6), sway: 0.3, z: 7, inner, className: 'vx-headbox', area: { x: (zone.left + zone.right) / 2, y: zone.top + height / 2, width, height } })
    return height
  }

  // The disc opens just as its art touches down, never as a lone dot ahead of it.
  const disc = (x, y, size, at, name = 'disc') => place({
    name, at: at > 0 ? round(at + 0.2) : 0, move: 'pop', z: 1, quiet: true, area: { x, y, width: size, height: size },
    inner: '<i class="vx-disc"></i>',
  })

  return { html, cues, random, quick, opening, when, place, piece, headline, disc, load: (spec, what) => loadPiece(spec, { project, folders: context.folders, what }) }
}

const sidesOf = (scene, pen, what) => [scene.side ?? []].flat().slice(0, 4).map((spec, i) => pen.load(spec, `${what} side ${i + 1}`))

function collage(scene, context, pen) {
  const { u, zone } = context
  const what = `Scene ${scene.id}`
  const pair = scene.pair ? scene.pair.map((spec, i) => pen.load(spec, `${what} pair ${i + 1}`)) : null
  if (pair && pair.length !== 2) throw new UserError(`${what}: "pair" takes exactly two pieces`)
  const hero = !pair && scene.hero !== undefined ? pen.load(scene.hero, `${what} hero`) : null
  const sides = sidesOf(scene, pen, what)
  if (!hero && !pair && !sides.length) throw new UserError(`${what}: a collage needs "hero", "pair" or "side"`)

  const head = scene.headline ? pen.headline(scene.headline, zone, { at: pen.when(scene.headlineAt, pen.opening ? 0 : 0.12, `${what} headlineAt`) }) : 0
  // The headline laps over the top of the art, the way paper is pasted on paper.
  const top = zone.top + (head ? head - 44 * u : 0)
  const height = zone.bottom - top
  const span = zone.right - zone.left
  const x = (zone.left + zone.right) / 2
  const y = top + height / 2

  // How far the art reaches from the middle, so the extras can sit beside it.
  let reach = pair ? span * 0.5 : 0

  if (pair) {
    const labelled = pair.some(item => item.label)
    const room = height - (labelled ? 96 * u : 0)
    // Arabic reads from the right, so the first of the two sits there.
    pair.forEach((item, i) => {
      const size = fit(item, Math.min(span * 0.53, 560 * u), room * 0.96)
      const cx = x + (i ? -1 : 1) * span * 0.245
      const cy = top + room / 2
      const at = pen.when(item.at, 0.24 + i * 0.5, `${what} pair ${i + 1}`)
      pen.disc(cx, cy, Math.min(span * 0.42, room * 0.86), at, `disc${i}`)
      pen.piece(item, { name: `pair${i + 1}`, at, move: i ? 'left' : 'right', area: { x: cx, y: cy, ...size }, rot: i ? -3 : 3, sway: 0.7, z: 3 })
      if (item.label) label(pen, scene, item.label, { name: `label${i + 1}`, at: round(at + 0.3), x: cx, y: zone.bottom - 48 * u, width: span * 0.44, u })
    })
  } else if (hero) {
    const size = fit(hero, span * (sides.length ? 0.72 : 0.9), height)
    const at = pen.when(hero.at, pen.opening ? 0 : 0.2, `${what} hero`)
    const shift = sides.length === 1 ? 70 * u : 0
    reach = size.width / 2
    pen.disc(x + shift, y, Math.min(height * 0.96, span * 0.8), at)
    pen.piece(hero, { name: 'hero', at, move: ['drop', 'rise', 'pop'][context.index % 3], area: { x: x + shift, y: y + 6 * u, ...size }, rot: pen.random(-3.5, 3.5), sway: 0.6, z: 3 })
    if (hero.label) label(pen, scene, hero.label, { name: 'label', at: round(at + 0.35), x, y: zone.bottom - 46 * u, width: span * 0.6, u })
  }

  // Art sits left and right in turns, two behind the hero and two in front of it.
  // Tags and stamps carry words, so they are always stuck on top, near a corner.
  const behind = [[-1, 0.34, 2], [1, 0.66, 2], [-1, 0.8, 4], [1, 0.22, 4]]
  const onTop = [[1, 0.22, 5], [-1, 0.86, 5], [1, 0.86, 5], [-1, 0.22, 5]]
  const side = Math.min(340 * u, height * 0.64)
  sides.forEach((item, i) => {
    const [direction, down, z] = item.kind === 'image' ? behind.shift() : onTop.shift()
    const size = fit(item, hero || pair ? side : side * 1.5, hero || pair ? side : height * 0.9)
    // Next to the art; on a narrow frame that means against the edge of the safe area.
    const beside = x + direction * (reach + size.width * 0.25)
    const cx = hero || pair
      ? Math.min(zone.right - size.width / 2, Math.max(zone.left + size.width / 2, beside))
      : x + direction * span * 0.22
    // Words must not slide under the headline, which laps over the top of this area.
    const roof = top + size.height / 2 + (item.kind !== 'image' && head ? 58 * u : 0)
    const cy = Math.min(zone.bottom - size.height / 2, Math.max(roof, top + height * down))
    pen.piece(item, {
      name: `side${i + 1}`, at: pen.when(item.at, 0.55 + i * 0.2, `${what} side ${i + 1}`), move: direction < 0 ? 'left' : 'right',
      area: { x: cx, y: cy, ...size }, rot: direction * pen.random(4, 11), sway: 1.1, z,
    })
  })
  return { title: scene.headline }
}

function label(pen, scene, text, { name, at, x, y, width, u }) {
  const height = 92 * u
  pen.place({
    name, at, move: 'slap', rot: pen.random(-2.5, 2.5), z: 6, className: 'vx-labelbox', area: { x, y, width, height },
    inner: `<span class="vx-label">${layers(pen.random, width * 0.8, height, `background:${CREAM}`, 8 * u)}<b data-fit="${round(width - 56 * u)}">${escapeHtml(text)}</b></span>`,
  })
}

// The words to mark, each in its own span so the highlighter can cross them one by one.
function marked(text, mark, what) {
  const tokens = String(text).split(/\s+/).filter(Boolean)
  const wanted = String(mark ?? '').split(/\s+/).map(plain).filter(Boolean)
  let first = -1
  if (wanted.length) {
    first = tokens.findIndex((_, i) => wanted.every((form, k) => plain(tokens[i + k] ?? '') === form))
    if (first < 0) throw new UserError(`${what}: "mark" must be words copied exactly from "text"`)
  }
  return tokens.map((token, i) => first >= 0 && i >= first && i < first + wanted.length
    ? `<span class="vx-mk" data-layout-allow-occlusion>${escapeHtml(token)}${i < first + wanted.length - 1 ? ' ' : ''}</span>${i < first + wanted.length - 1 ? '' : ' '}`
    : `${escapeHtml(token)} `).join('').trim()
}

function article(scene, context, pen) {
  const { u, zone, words, vertical } = context
  const what = `Scene ${scene.id}`
  if (!scene.text) throw new UserError(`${what}: a document scene needs "text", copied from the real source`)
  if (String(scene.text).length > 260) throw new UserError(`${what}: "text" is too long to read on a phone. Keep the two or three sentences that matter (under 260 characters)`)
  const width = Math.min(zone.right - zone.left - 72 * u, (vertical ? 760 : 1120) * u)
  const height = zone.bottom - zone.top
  // The highlighter follows the voice when the marked words are actually said during this scene.
  const said = words && scene.mark ? findPhrase(words, scene.mark) : null
  const heard = said ? words[said.first].start - scene.start : -1
  const wanted = pen.when(scene.markAt, heard > 0.4 && heard < scene.length - 1 ? heard / pen.quick : 1.1, `${what} markAt`)
  const markAt = round(Math.min(wanted, Math.max(0.3, scene.length - 1)))
  const bars = list => list.map(share => `<i class="vx-fake" style="width:${share}%"></i>`).join('')
  const paper = `<article class="vx-doc" data-tall="${round(height * 0.95)}" data-inner="${round(width - 108 * u)}" data-fixed="${round((scene.source ? 330 : 264) * u)}">${layers(pen.random, width, height * 0.9, 'background:#f6eedb', 11 * u)}<div class="vx-doc-in">`
    + (scene.source ? `<p class="vx-source" data-var-text="source">${escapeHtml(scene.source)}</p>` : '')
    + (scene.headline ? `<h2 id="${scene.id}-headline" data-var-text="headline">${escapeHtml(scene.headline)}</h2>` : '')
    + bars([96, 82])
    + `<p class="vx-quote" id="${scene.id}-quote">${marked(scene.text, scene.mark, what)}</p>`
    + bars([92, 98, 64]) + '</div></article>'
  pen.place({ name: 'paper', at: pen.opening ? 0 : round(0.1 * pen.quick), move: 'rise', rot: -1.3, z: 3, className: 'vx-docbox', inner: paper, area: { x: (zone.left + zone.right) / 2, y: zone.top + height / 2, width, height } })
  return { title: scene.headline, markAt, pushAt: round(Math.max(0, markAt - 0.15)), pushTo: 1.09 }
}

function photo(scene, context, pen) {
  const { u, zone, folders, project } = context
  const what = `Scene ${scene.id}`
  const picture = loadPhoto(scene.image, { project, folders, what })
  const head = scene.headline ? pen.headline(scene.headline, zone, { size: 108 }) : 0
  const top = zone.top + (head ? head + 8 * u : 16 * u)
  const bottom = zone.bottom - (scene.label ? 70 * u : 10 * u)
  const border = 24 * u
  const ratio = Math.min(1.7, Math.max(0.7, picture.width / picture.height))
  const inside = fit({ width: ratio, height: 1 }, (zone.right - zone.left) * 0.82, bottom - top - border * 2)
  const area = { x: (zone.left + zone.right) / 2, y: (top + bottom) / 2, width: inside.width + border * 2, height: inside.height + border * 2 }
  const at = pen.when(scene.photoAt, pen.opening ? 0 : 0.14, `${what} photoAt`)
  pen.place({
    name: 'print', at, move: 'slap', rot: -2.6, sway: 0.35, z: 3, area, className: 'vx-printbox',
    inner: `<figure class="vx-print"><div class="vx-window"><img class="vx-slow" src="${picture.src}" alt="" /></div></figure>`
      + '<i class="vx-tape vx-tape-a"></i><i class="vx-tape vx-tape-b"></i>',
  })
  if (scene.label) label(pen, scene, scene.label, { name: 'label', at: round(at + 0.45 * pen.quick), x: area.x, y: zone.bottom - 50 * u, width: (zone.right - zone.left) * 0.72, u })
  sidesOf(scene, pen, what).slice(0, 2).forEach((item, i) => {
    const size = fit(item, 250 * u, 250 * u)
    const direction = i ? 1 : -1
    pen.piece(item, {
      name: `side${i + 1}`, at: pen.when(item.at, 0.75 + i * 0.2, `${what} side ${i + 1}`), move: i ? 'right' : 'left', rot: direction * 9, sway: 1, z: 5,
      area: { x: i ? zone.right - size.width / 2 : zone.left + size.width / 2, y: i ? top + size.height * 0.4 : bottom - size.height * 0.4, ...size },
    })
  })
  return { title: scene.headline }
}

function number(scene, context, pen) {
  const { u, zone } = context
  const what = `Scene ${scene.id}`
  if (scene.value === undefined || scene.value === '') throw new UserError(`${what}: a number scene needs "value"`)
  const head = scene.headline ? pen.headline(scene.headline, zone, { size: 108 }) : 0
  const top = zone.top + (head ? head : 0)
  const height = Math.min(zone.bottom - top - 16 * u, 470 * u)
  const width = Math.min(zone.right - zone.left - 70 * u, 760 * u)
  const area = { x: (zone.left + zone.right) / 2, y: (top + zone.bottom) / 2, width, height }
  const at = pen.when(scene.valueAt, pen.opening ? 0 : 0.2, `${what} valueAt`)
  const digits = Math.min(height * (scene.unit ? 0.62 : 0.78), 330 * u)
  const ring = { width: width * 0.84, height: digits * 1.12 }
  const inner = `<div class="vx-slab">${layers(pen.random, width, height, `background:${CREAM}`, 15 * u)}<div class="vx-figure">`
    + `<b id="${scene.id}-value" data-var-text="value" data-fit="${round(width - 130 * u)}" style="font-size:${round(digits)}px"`
    + `${scene.count === false ? '' : ` data-count="${round(at + 0.12)}"`}>${escapeHtml(scene.value)}</b>`
    + (/[0-9٠-٩]/.test(scene.value) ? `<svg class="vx-ring" viewBox="0 0 ${round(ring.width)} ${round(ring.height)}" style="width:${round(ring.width)}px;height:${round(ring.height)}px"><path pathLength="100" data-draw="${round(at + 1)}" d="${scaled('M70 7 C34 0 3 17 3 50 C3 83 30 94 55 94 C82 94 98 77 97 49 C96 21 76 5 44 6', ring.width, ring.height)}"/></svg>` : '') + '</div>'
    + (scene.unit ? `<span id="${scene.id}-unit" data-var-text="unit" data-fit="${round(width - 250 * u)}">${escapeHtml(scene.unit)}</span>` : '')
    + '</div>'
  pen.disc(area.x, area.y, Math.min(width * 1.04, (zone.bottom - top) * 1.02), at)
  pen.place({ name: 'number', at, move: 'slap', rot: pen.random(-2, 2), z: 3, area, inner, className: 'vx-numberbox' })
  // The two extras sit on opposite corners of the slab, clear of the figure and its unit.
  sidesOf(scene, pen, what).slice(0, 2).forEach((item, i) => {
    const size = fit(item, 205 * u, 205 * u)
    pen.piece(item, {
      name: `side${i + 1}`, at: pen.when(item.at, 0.7 + i * 0.22, `${what} side ${i + 1}`), move: i ? 'right' : 'left', rot: i ? 10 : -10, sway: 1.1, z: 5,
      area: {
        x: i ? Math.min(zone.right - size.width / 2, area.x + width / 2) : Math.max(zone.left + size.width / 2, area.x - width / 2),
        y: i ? Math.max(zone.top + size.height / 2, area.y - height / 2) : Math.min(zone.bottom - size.height / 2, area.y + height / 2),
        ...size,
      },
    })
  })
  return { title: scene.headline || scene.value }
}

const BUILDERS = { collage, document: article, photo, number }

const sceneCss = u => `
    .vx-stage, .vx-cam, .vx-jolt { position: absolute; inset: 0; direction: rtl; }
    .vx-cam { transform-origin: 50% 36%; }${groundCss(u)}
    .vx-edge { position: absolute; background: #f7f0dc; filter: drop-shadow(0 0 ${16 * u}px rgba(0,0,0,.45)); }
    .vx-el { position: absolute; }
    .vx-m, .vx-layer { position: absolute; inset: 0; }
    .vx-el h2, .vx-el p, .vx-el figure { margin: 0; }
    .vx-art { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; filter: drop-shadow(${10 * u}px ${17 * u}px ${12 * u}px rgba(0,0,0,.42)); }
    .vx-disc { position: absolute; inset: 0; border-radius: 50%; background: radial-gradient(circle, rgba(0,0,0,.24) 34%, transparent 40%) 0 0 / ${15 * u}px ${15 * u}px, var(--disc); box-shadow: 0 0 0 ${9 * u}px rgba(249,243,226,.92), ${8 * u}px ${14 * u}px ${18 * u}px ${9 * u}px rgba(0,0,0,.26); }
    .vx-headbox .vx-m { display: flex; align-items: center; justify-content: center; }
    .vx-docbox .vx-m { display: flex; flex-direction: column; justify-content: center; }
    .vx-head { position: relative; display: inline-flex; flex-direction: column; align-items: center; padding: ${6 * u}px ${62 * u}px ${28 * u}px; min-width: ${300 * u}px; filter: drop-shadow(${7 * u}px ${13 * u}px ${10 * u}px rgba(0,0,0,.4)); }
    .vx-head h2 { position: relative; color: ${INK}; font-family: "Lalezar"; font-weight: 400; line-height: 1.22; white-space: nowrap; text-align: center; text-shadow: ${3 * u}px ${2 * u}px 0 rgba(196,23,15,.28); }
    .vx-rule { position: absolute; height: ${9 * u}px; left: ${52 * u}px; right: ${88 * u}px; bottom: ${27 * u}px; background: var(--accent); rotate: -0.7deg; border-radius: ${6 * u}px; }
    .vx-rule + .vx-rule { height: ${5 * u}px; left: ${120 * u}px; right: ${46 * u}px; bottom: ${16 * u}px; }
    .vx-star { position: absolute; width: ${92 * u}px; height: ${92 * u}px; right: ${-26 * u}px; top: ${-30 * u}px; fill: var(--accent); }
    .vx-tag, .vx-label, .vx-slab { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
    .vx-tag, .vx-label, .vx-slab, .vx-doc { filter: drop-shadow(${8 * u}px ${14 * u}px ${11 * u}px rgba(0,0,0,.4)); }
    .vx-tag b { position: relative; font: 400 ${90 * u}px/1.3 "Lalezar"; color: ${INK}; white-space: nowrap; }
    .vx-label b { position: relative; font: 700 ${48 * u}px/1.5 "Playpen Sans Arabic"; color: ${INK}; white-space: nowrap; }
    .vx-stamp { position: absolute; inset: 3%; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: #f3e7cc; border: ${13 * u}px solid var(--accent); box-shadow: inset 0 0 0 ${9 * u}px #f3e7cc, inset 0 0 0 ${15 * u}px var(--accent), ${8 * u}px ${14 * u}px ${16 * u}px rgba(0,0,0,.4); }
    .vx-stamp b { position: relative; font: 400 ${80 * u}px/1.2 "Lalezar"; color: var(--accent); white-space: nowrap; text-align: center; rotate: -9deg; }
    .vx-cross { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; fill: none; stroke: var(--accent); stroke-width: ${17 * u}px; stroke-linecap: round; }
    .vx-doc { --k: 1; position: relative; padding: ${44 * u}px ${54 * u}px ${48 * u}px; color: ${INK}; }
    .vx-doc-in { position: relative; display: flex; flex-direction: column; gap: calc(${16 * u}px * var(--k)); text-align: right; }
    .vx-source { align-self: flex-start; font: 700 calc(${30 * u}px * var(--k))/1.6 "Readex Pro"; color: #f6eedb; background: var(--accent); padding: 0 ${18 * u}px; }
    .vx-doc h2 { font: 800 calc(${62 * u}px * var(--k))/1.35 "Rubik"; border-bottom: ${4 * u}px solid ${INK}; padding-bottom: calc(${12 * u}px * var(--k)); }
    .vx-quote { font: 500 calc(${50 * u}px * var(--k))/1.8 "Readex Pro"; }
    .vx-mk { background: linear-gradient(#ffcf2e, #ffcf2e) right 62% / 0% 72% no-repeat; font-weight: 700; }
    .vx-fake { display: block; height: calc(${11 * u}px * var(--k)); background: repeating-linear-gradient(90deg, rgba(58,50,40,.34) 0 ${46 * u}px, transparent ${46 * u}px ${56 * u}px, rgba(58,50,40,.34) ${56 * u}px ${83 * u}px, transparent ${83 * u}px ${92 * u}px); }
    .vx-print { position: absolute; inset: 0; padding: ${24 * u}px; background: #f8f3e6; box-shadow: ${10 * u}px ${20 * u}px ${24 * u}px rgba(0,0,0,.42); }
    .vx-window { position: relative; width: 100%; height: 100%; overflow: hidden; }
    .vx-window img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .vx-tape { position: absolute; top: ${-24 * u}px; width: ${180 * u}px; height: ${58 * u}px; background: rgba(222, 196, 142, .78); box-shadow: 0 ${3 * u}px ${7 * u}px rgba(0,0,0,.2); clip-path: polygon(0 8%, 5% 0, 97% 4%, 100% 24%, 96% 46%, 100% 70%, 97% 100%, 3% 94%, 0 74%, 4% 52%, 0 30%); }
    .vx-tape-a { left: ${-56 * u}px; rotate: -38deg; }
    .vx-tape-b { right: ${-56 * u}px; rotate: 36deg; }
    .vx-slab b { position: relative; font-family: "Lalezar"; font-weight: 400; line-height: 1.08; color: ${INK}; white-space: nowrap; direction: rtl; }
    .vx-slab span { position: relative; font: 800 ${70 * u}px/1.35 "Rubik"; color: var(--accent); white-space: nowrap; }
    .vx-figure { position: relative; display: flex; justify-content: center; }
    .vx-ring { position: absolute; left: 50%; top: 50%; translate: -50% -50%; overflow: visible; fill: none; stroke: var(--accent); stroke-width: ${8 * u}px; stroke-linecap: round; }`

// Ragged white edges just outside the sheet, seen only while it slides.
function edges(random, scene, { width, height }, u) {
  const thick = 34 * u
  const strip = (left, top, w, h, sides) => `<i class="vx-edge" data-layout-ignore style="left:${round(left)}px;top:${round(top)}px;width:${round(w)}px;height:${round(h)}px;clip-path:${torn(random, w, h, { depth: 20 * u, sides })}"></i>`
  const side = {
    right: () => strip(-thick, 0, thick + 2, height, 'l'),
    left: () => strip(width - 2, 0, thick, height, 'r'),
    up: () => strip(0, -thick, width, thick + 2, 't'),
    down: () => strip(0, height - 2, width, thick, 'b'),
  }
  if (scene.enter === 'none') return scene.exit === 'out' ? side.left() : ''
  const opposite = { right: 'left', left: 'right', up: 'down', down: 'up' }[scene.enter]
  return side[scene.enter]() + (scene.exit === 'out' ? side[opposite]() : '')
}

const textVariable = (id, title, value) => ({ id, type: 'string', label: title, default: String(value) })

/** Everything writeScene needs for one planned scene, plus the sounds it would like. */
export function drawScene(scene, context) {
  const { project } = context
  const u = project.scale
  const zone = zoneOf(project, context.captions, u)
  const ground = scene.ground ?? ['red', 'mustard', 'cream', 'teal', 'charcoal'][context.index % 5]
  if (!GROUNDS[ground]) throw new UserError(`Scene ${scene.id}: "ground" must be one of ${Object.keys(GROUNDS).join(', ')}`)
  const pen = sheet(scene, { ...context, u, zone })
  const extra = BUILDERS[scene.type](scene, { ...context, u, zone, vertical: project.vertical }, pen)

  if (scene.enter !== 'none') pen.cues.push({ at: scene.start, kind: 'whoosh', why: 'المشهد بيتغيّر', weight: 3 })
  const settings = {
    length: scene.length, slide: TRANSITION, enter: scene.enter, exit: scene.exit, u: round(u),
    pushAt: extra.pushAt ?? 0, pushTo: extra.pushTo ?? 1.045, markAt: extra.markAt ?? 0,
  }
  const body = `    <div class="vx-stage" data-layout-allow-overflow>${edges(pen.random, scene, project, u)}
      <div class="vx-cam" data-layout-allow-overflow><div class="vx-jolt" data-layout-allow-overflow>
        ${GROUND_HTML}
        ${decor(project, scene.id, ground, u)}
        ${pen.html.join('\n        ')}
      </div></div>
    </div>`
  const variables = [
    { id: 'ground', type: 'color', label: 'لون الخلفية', default: GROUNDS[ground].paper },
    { id: 'accent', type: 'color', label: 'اللون المميز', default: ACCENT },
    ...[['headline', 'العنوان'], ['value', 'الرقم'], ['unit', 'وحدة الرقم'], ['source', 'المصدر']]
      .filter(([key]) => body.includes(`data-var-text="${key}"`))
      .map(([key, title]) => textVariable(key, title, scene[key])),
  ]
  const { disc } = GROUNDS[ground]
  // Cream and yellow tags swap so they stand out from their ground.
  const tag = ground === 'mustard' ? '#f4e8cb' : '#f2b317'
  return {
    css: `#root { --disc: ${disc}; --tag: ${tag}; overflow: hidden; }${sceneCss(u)}`,
    body,
    variables,
    script: `const scope = document.querySelector('[data-composition-id="${scene.id}"]');
const SCENE = ${JSON.stringify(settings)};
${MOTION}`,
    faces: ['400 100px "Lalezar"', '800 100px "Rubik"', '500 100px "Readex Pro"', '700 100px "Readex Pro"', '700 100px "Playpen Sans Arabic"'],
    cues: pen.cues,
  }
}
