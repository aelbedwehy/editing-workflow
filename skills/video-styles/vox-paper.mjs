// The paper world: grain, fake newsprint, torn outlines and the scraps around the edges.
// Everything is generated here, so there is nothing to download and every build is identical.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'
import { round, seeded } from '../../scripts/kit.mjs'

export const GROUNDS = {
  red: { paper: '#c1150f', disc: '#f0b21a', scrap: '#f0b21a', spot: '#f1e4c9' },
  mustard: { paper: '#f0ae0e', disc: '#c4170f', scrap: '#c4170f', spot: '#1f1b18' },
  teal: { paper: '#0b7467', disc: '#f0b21a', scrap: '#c4170f', spot: '#f0b21a' },
  cream: { paper: '#ede1c8', disc: '#c4170f', scrap: '#c4170f', spot: '#f0b21a' },
  charcoal: { paper: '#25221f', disc: '#c4170f', scrap: '#c4170f', spot: '#f0b21a' },
  blue: { paper: '#1c4a86', disc: '#f0b21a', scrap: '#c4170f', spot: '#f1e4c9' },
}

export const INK = '#1d1915'
export const CREAM = '#f1e6cd'

function chunk(type, data) {
  const out = Buffer.alloc(data.length + 12)
  out.writeUInt32BE(data.length, 0)
  out.write(type, 4, 'ascii')
  data.copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, data.length + 8)), data.length + 8)
  return out
}

/** A tileable layer of paper grain, fibres and soft blotches, as a grey + alpha PNG. */
export function grainPng(size = 512) {
  const random = seeded('paper-grain')
  const light = new Float32Array(size * size)
  const wrap = n => ((n % size) + size) % size
  const add = (x, y, value) => { light[wrap(y) * size + wrap(x)] += value }

  for (let i = 0; i < light.length; i++) light[i] = random(-0.16, 0.16)
  // Blotches: coarse noise on a grid that repeats with the tile.
  for (const [cells, strength] of [[8, 0.07], [32, 0.05], [128, 0.07]]) {
    const grid = Array.from({ length: cells * cells }, () => random(-strength, strength))
    const at = (x, y) => grid[(y % cells) * cells + (x % cells)]
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const gx = x / size * cells
        const gy = y / size * cells
        const [x0, y0] = [Math.floor(gx), Math.floor(gy)]
        const [fx, fy] = [gx - x0, gy - y0]
        const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx
        const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx
        light[y * size + x] += top * (1 - fy) + bottom * fy
      }
    }
  }
  for (let i = 0; i < 1500; i++) {
    let x = random(0, size)
    let y = random(0, size)
    let angle = random(0, Math.PI * 2)
    const tone = i % 3 ? random(0.12, 0.34) : -random(0.12, 0.3)
    const length = random(6, 26)
    for (let step = 0; step < length; step++) {
      add(Math.round(x), Math.round(y), tone * Math.sin(Math.PI * (step + 0.5) / length))
      angle += random(-0.25, 0.25)
      x += Math.cos(angle)
      y += Math.sin(angle)
    }
  }

  const rows = Buffer.alloc((size * 2 + 1) * size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const value = light[y * size + x]
      const at = y * (size * 2 + 1) + 1 + x * 2
      rows[at] = value > 0 ? 255 : 0
      rows[at + 1] = Math.min(150, Math.round(Math.abs(value) * 255 * 0.85 / 4) * 4)
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header.set([8, 4, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ])
}

/** Newspaper columns nobody can read: little bars where the words would be. */
export function newsprintBars(width = 640, height = 440) {
  const random = seeded('newsprint')
  const bars = []
  const columns = 4
  const columnWidth = width / columns
  for (let c = 0; c < columns; c++) {
    const left = c * columnWidth + 9
    const right = (c + 1) * columnWidth - 9
    let y = 10 + (c % 2) * 5
    while (y < height - 6) {
      if (random() < 0.07) {
        bars.push(`<rect x="${round(left, 1)}" y="${round(y, 1)}" width="${round((right - left) * random(0.6, 1), 1)}" height="11"/>`)
        y += 20
        continue
      }
      let x = left
      const end = random() < 0.12 ? left + (right - left) * random(0.3, 0.7) : right
      while (x < end - 6) {
        const word = Math.min(random(5, 21), end - x)
        bars.push(`<rect x="${round(x, 1)}" y="${round(y, 1)}" width="${round(word, 1)}" height="${round(random(4.2, 5.4), 1)}"/>`)
        x += word + random(2.5, 4.5)
      }
      y += 10.5
    }
    if (c) bars.push(`<rect x="${round(c * columnWidth, 1)}" y="6" width="1" height="${height - 12}"/>`)
  }
  return `<g fill="#3a332a" fill-opacity="0.7">${bars.join('')}</g>`
}

export function writePaper(project) {
  const folder = join(project.dir, 'assets', 'vox')
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'grain.png'), grainPng())
  writeFileSync(join(folder, 'newsprint.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="440" viewBox="0 0 640 440">${newsprintBars()}</svg>\n`)
}

/**
 * A torn outline. Depths are pixels, so a long strip and a small scrap tear alike.
 * `sides` names the torn edges; the others stay straight.
 */
function tornPoints(random, width, height, { depth = 10, step = 22, sides = 'tblr', inset = 0 } = {}) {
  const points = []
  const edge = (side, length, place) => {
    const count = Math.max(2, Math.round(length / step))
    let drift = random(0, depth)
    for (let i = 0; i < count; i++) {
      drift = Math.min(depth, Math.max(0, drift + random(-depth * 0.55, depth * 0.55)))
      const push = inset + (sides.includes(side) ? drift + random(0, depth * 0.3) : 0)
      points.push(place(i / count * length, push))
    }
  }
  edge('t', width, (at, push) => [at, push])
  edge('r', height, (at, push) => [width - push, at])
  edge('b', width, (at, push) => [width - at, height - push])
  edge('l', height, (at, push) => [push, height - at])
  return points
}

export const torn = (random, width, height, options) => `polygon(${tornPoints(random, width, height, options)
  .map(([x, y]) => `${round(x / width * 100, 2)}% ${round(y / height * 100, 2)}%`).join(', ')})`

const points = list => list.map(([x, y]) => `${round(x, 1)},${round(y, 1)}`).join(' ')

/** A torn scrap with the pale fibres showing around it, the way real newspaper tears. */
function scrap(random, { x, y, width, height, turn, fill, sides = 'tblr', depth = 14 }) {
  const outer = tornPoints(random, width, height, { depth, sides })
  const inner = tornPoints(random, width, height, { depth: depth * 0.7, step: 18, sides, inset: depth * 0.75 })
  const [base, print] = fill
  return `<g transform="translate(${round(x)} ${round(y)}) rotate(${round(turn, 2)} ${round(width / 2)} ${round(height / 2)})" filter="url(#lift)">`
    + `<polygon points="${points(outer)}" fill="#f6efdc"/><polygon points="${points(inner)}" fill="${base}"/>`
    + (print ? `<polygon points="${points(inner)}" fill="url(#${print})"/>` : '') + '</g>'
}

function shape(kind, { x, y, size, turn, color }) {
  const paths = {
    burst: Array.from({ length: 24 }, (_, i) => {
      const radius = i % 2 ? 26 : 50
      const angle = i / 24 * Math.PI * 2
      return `${round(50 + radius * Math.cos(angle), 1)},${round(50 + radius * Math.sin(angle), 1)}`
    }).join(' '),
    triangle: '4,18 96,40 26,94',
    zigzag: '2,62 24,30 42,52 62,24 78,46 98,20 98,40 78,68 62,46 42,74 24,52 2,82',
  }
  return `<g transform="translate(${round(x)} ${round(y)}) rotate(${round(turn, 1)} ${round(size / 2)} ${round(size / 2)}) scale(${round(size / 100)})" filter="url(#lift-small)">`
    + `<polygon points="${paths[kind]}" fill="${color}"/></g>`
}

const tape = (random, { x, y, width, turn, u }) => `<polygon transform="translate(${round(x)} ${round(y)}) rotate(${round(turn, 1)})" fill="#dec48e" fill-opacity="0.76" points="${points(tornPoints(random, width, 58 * u, { depth: 8 * u, step: 12, sides: 'lr' }))}"/>`

const dots = (id, size, color, opacity) => `<pattern id="${id}" width="${round(size)}" height="${round(size)}" patternUnits="userSpaceOnUse"><circle cx="${round(size / 2)}" cy="${round(size / 2)}" r="${round(size * 0.34)}" fill="${color}" fill-opacity="${opacity}"/></pattern>`

/** One flat picture per scene: the printed fade, the soft dark edge and the scraps around the frame. */
function decorSvg(id, { width: W, height: H, vertical }, ground, u) {
  const random = seeded(`decor-${id}`)
  const flip = random() > 0.5
  const side = (x, width) => (flip ? W - x - width : x)
  const lean = () => random(-4, 4) + (flip ? -1 : 1) * 9
  const colors = GROUNDS[ground]
  const parts = []
  const big = vertical ? 1 : 0.8
  const newsprint = base => [base, 'news']
  const halftone = base => [base, 'ink']

  parts.push(scrap(random, { x: side(-150 * u, 640 * u * big), y: -128 * u, width: 640 * u * big, height: 330 * u * big, turn: -lean(), fill: newsprint('#e6d8b8'), depth: 18 * u }))
  parts.push(scrap(random, { x: side(W - 310 * u * big, 420 * u * big), y: -112 * u, width: 420 * u * big, height: 340 * u * big, turn: lean() * 1.4, fill: halftone('#e9dcbc'), depth: 18 * u }))
  parts.push(tape(random, { x: side(330 * u, 190 * u), y: 112 * u * big, width: 190 * u, turn: random(-34, -18), u }))
  parts.push(shape('triangle', { x: side(20 * u, 150 * u), y: 150 * u * big, size: 150 * u * big, turn: random(-30, 30), color: colors.scrap }))
  parts.push(shape('burst', { x: side(W - 178 * u, 138 * u), y: 162 * u * big, size: 138 * u * big, turn: random(0, 30), color: colors.scrap }))

  if (vertical) {
    // Below the captions belongs to the apps' own buttons: nothing to read there, so it is all paper.
    parts.push(scrap(random, { x: side(-110 * u, 760 * u), y: H - 620 * u, width: 760 * u, height: 260 * u, turn: random(5, 9) * (flip ? -1 : 1), fill: halftone(colors.disc), depth: 22 * u }))
    parts.push(scrap(random, { x: -80 * u, y: H - 500 * u, width: W + 160 * u, height: 580 * u, turn: random(1.6, 3.4) * (flip ? 1 : -1), fill: newsprint('#e2d3b0'), sides: 't', depth: 28 * u }))
    parts.push(scrap(random, { x: side(W - 440 * u, 540 * u), y: H - 330 * u, width: 540 * u, height: 420 * u, turn: -lean() * 1.2, fill: halftone(colors.scrap), depth: 20 * u }))
    parts.push(scrap(random, { x: side(-90 * u, 470 * u), y: H - 210 * u, width: 470 * u, height: 280 * u, turn: lean(), fill: newsprint(CREAM), depth: 18 * u }))
    parts.push(shape('zigzag', { x: side(60 * u, 250 * u), y: H - 640 * u, size: 250 * u, turn: random(-18, 6), color: colors.spot }))
    parts.push(shape('burst', { x: side(W - 250 * u, 120 * u), y: H - 560 * u, size: 120 * u, turn: random(0, 30), color: colors.spot }))
    parts.push(tape(random, { x: side(W - 350 * u, 230 * u), y: H - 360 * u, width: 230 * u, turn: random(16, 36), u }))
  } else {
    parts.push(scrap(random, { x: side(-120 * u, 520 * u), y: H - 190 * u, width: 520 * u, height: 320 * u, turn: lean(), fill: newsprint('#e2d3b0'), depth: 18 * u }))
    parts.push(scrap(random, { x: side(W - 420 * u, 540 * u), y: H - 170 * u, width: 540 * u, height: 300 * u, turn: -lean(), fill: halftone(colors.scrap), depth: 18 * u }))
    parts.push(shape('zigzag', { x: side(W - 280 * u, 190 * u), y: H - 330 * u, size: 190 * u, turn: random(-18, 6), color: colors.spot }))
  }

  const bleed = round(60 * u)
  const full = `x="${-bleed}" y="${-bleed}" width="${W + bleed * 2}" height="${H + bleed * 2}"`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W + bleed * 2}" height="${H + bleed * 2}" viewBox="${-bleed} ${-bleed} ${W + bleed * 2} ${H + bleed * 2}"><defs>`
    + `<pattern id="news" width="640" height="440" patternUnits="userSpaceOnUse" patternTransform="scale(${round(u)})">${newsprintBars()}</pattern>`
    + dots('ink', 17 * u, '#000000', 0.34) + dots('shade', 15 * u, '#000000', 0.16)
    + '<linearGradient id="fade" x1="0.66" y1="0" x2="0.34" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="0.34" stop-color="#000"/><stop offset="0.66" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient>'
    + `<mask id="corners" maskUnits="userSpaceOnUse" ${full}><rect ${full} fill="url(#fade)"/></mask>`
    + '<radialGradient id="edge" cx="0.5" cy="0.42" r="0.72"><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.36"/></radialGradient>'
    + `<filter id="lift" x="-20%" y="-30%" width="140%" height="170%"><feDropShadow dx="${round(6 * u)}" dy="${round(10 * u)}" stdDeviation="${round(6 * u)}" flood-opacity="0.34"/></filter>`
    + '<filter id="lift-small" x="-30%" y="-30%" width="170%" height="180%"><feDropShadow dx="3" dy="5" stdDeviation="3" flood-opacity="0.3"/></filter>'
    + `</defs><rect ${full} fill="url(#shade)" mask="url(#corners)"/><rect ${full} fill="url(#edge)"/>${parts.join('')}</svg>\n`
}

/** Scraps, shapes and confetti around the edges. Words never go there, so they can be loud. */
export function decor(project, id, ground, u) {
  const { width: W, height: H } = project
  writeFileSync(join(project.dir, 'assets', 'vox', `decor-${id}.svg`), decorSvg(id, project, ground, u))
  const random = seeded(`confetti-${id}`)
  const colors = GROUNDS[ground]
  const confetti = Array.from({ length: 16 }, () => {
    const color = [colors.scrap, colors.spot, CREAM][Math.floor(random(0, 3))]
    return `<b class="vx-bit" data-drift="${round(random(40, 120) * u)}" data-spin="${round(random(-220, 220))}" `
      + `style="left:${round(random(0.02, 0.96) * W)}px;top:${round(random(0.02, 0.9) * H)}px;width:${round(random(9, 17) * u)}px;height:${round(random(7, 12) * u)}px;background:${color}"></b>`
  })
  return `<img class="vx-decor" src="assets/vox/decor-${id}.svg" alt="" data-layout-ignore />${confetti.join('')}`
}

/** The ground itself is a flat colour under paper grain; the print on it lives in the decor picture. */
export const groundCss = u => `
    .vx-ground { position: absolute; left: ${-60 * u}px; top: ${-60 * u}px; right: ${-60 * u}px; bottom: ${-60 * u}px; background: var(--ground) url('assets/vox/grain.png') 0 0 / ${512 * u}px; }
    .vx-decor { position: absolute; left: ${-60 * u}px; top: ${-60 * u}px; width: calc(100% + ${120 * u}px); height: calc(100% + ${120 * u}px); }
    .vx-bit { position: absolute; display: block; }`

export const GROUND_HTML = '<div class="vx-ground" data-layout-ignore></div>'
