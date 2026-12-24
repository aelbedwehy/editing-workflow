// Paints the board itself (frame, ledge, wall, smudges, paper fibre) as pixels, at the exact size a layout needs.
// Nothing photographic is shipped: the picture is computed here and turned into a JPG by FFmpeg.
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { seeded, UserError } from '../../scripts/kit.mjs'

const VERSION = 6
const clamp = (v, lo = 0, hi = 1) => v < lo ? lo : v > hi ? hi : v
const mix = (a, b, t) => a + (b - a) * t
const smooth = t => t * t * (3 - 2 * t)
const hex = value => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16))

function hash(x, y, seed) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Value noise in 0..1. `period` makes it repeat, for tiles. */
function noise(x, y, seed, period = 0) {
  const x0 = Math.floor(x), y0 = Math.floor(y)
  const fx = smooth(x - x0), fy = smooth(y - y0)
  const wrap = v => period ? ((v % period) + period) % period : v
  const a = hash(wrap(x0), wrap(y0), seed), b = hash(wrap(x0 + 1), wrap(y0), seed)
  const c = hash(wrap(x0), wrap(y0 + 1), seed), d = hash(wrap(x0 + 1), wrap(y0 + 1), seed)
  return mix(mix(a, b, fx), mix(c, d, fx), fy)
}

function canvas(w, h) {
  const data = Buffer.alloc(w * h * 3)
  const blend = (i, color, alpha) => {
    data[i] += (color[0] - data[i]) * alpha
    data[i + 1] += (color[1] - data[i + 1]) * alpha
    data[i + 2] += (color[2] - data[i + 2]) * alpha
  }
  /** Calls paint(x, y) on a box; it returns [color, alpha] or nothing. */
  const each = (x0, y0, x1, y1, paint) => {
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(h, Math.ceil(y1)); y++) {
      for (let x = Math.max(0, Math.floor(x0)); x < Math.min(w, Math.ceil(x1)); x++) {
        const out = paint(x, y)
        if (out && out[1] > 0) blend((y * w + x) * 3, out[0], Math.min(1, out[1]))
      }
    }
  }
  return { w, h, data, each }
}

// Signed distance to a rounded rectangle: negative inside.
function distance(x, y, rect, radius) {
  const dx = Math.abs(x + 0.5 - rect.x - rect.w / 2) - rect.w / 2 + radius
  const dy = Math.abs(y + 0.5 - rect.y - rect.h / 2) - rect.h / 2 + radius
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - radius
}

function shadow(c, rect, radius, { dx = 0, dy = 14, blur = 34, alpha = 0.4 }) {
  const cast = { ...rect, x: rect.x + dx, y: rect.y + dy }
  c.each(cast.x - blur, cast.y - blur, cast.x + cast.w + blur, cast.y + cast.h + blur, (x, y) => {
    if (distance(x, y, rect, radius) < -1) return null
    const d = distance(x, y, cast, radius)
    return [[0, 0, 0], alpha * smooth(clamp(0.5 - d / (2 * blur)))]
  })
}

/** A soft curved swipe, the trace an eraser or a sleeve leaves. */
function smudge(c, inside, random, { color, alpha, width, length, seed }) {
  const cx = random(inside.x, inside.x + inside.w), cy = random(inside.y, inside.y + inside.h)
  const angle = random(-0.5, 0.5), bend = random(-0.0009, 0.0009)
  const cos = Math.cos(angle), sin = Math.sin(angle)
  const reach = length / 2 + width
  c.each(Math.max(inside.x, cx - reach), Math.max(inside.y, cy - reach), Math.min(inside.x + inside.w, cx + reach),
    Math.min(inside.y + inside.h, cy + reach), (x, y) => {
      const u = (x - cx) * cos + (y - cy) * sin
      const v = -(x - cx) * sin + (y - cy) * cos - bend * u * u
      const across = 1 - (v / (width / 2)) ** 2
      const along = 1 - (u / (length / 2)) ** 2
      if (across <= 0 || along <= 0) return null
      const streak = noise(u / 190, v / 7, seed) * 0.65 + noise(u / 60, v / 2.4, seed + 1) * 0.35
      return [color, alpha * smooth(across) * smooth(Math.min(1, along * 1.6)) * clamp(streak * 2 - 0.45)]
    })
}

function wall(c, color, seed, light = 1) {
  const base = hex(color)
  c.each(0, 0, c.w, c.h, (x, y) => {
    const fall = 1.08 - 0.22 * Math.hypot((x - c.w * 0.25) / c.w, (y - c.h * 0.1) / c.h)
    const grain = (noise(x / 3, y / 3, seed) - 0.5) * 7 + (noise(x / 90, y / 90, seed + 1) - 0.5) * 8
    return [base.map(v => clamp(v * fall * light + grain, 0, 255)), 1]
  })
}

function wood(c, rect, radius, { from, to, seed, vertical = false, edge = 3 }) {
  const a = hex(from), b = hex(to)
  c.each(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h, (x, y) => {
    const d = distance(x, y, rect, radius)
    if (d > 0.5) return null
    const along = vertical ? y : x, across = vertical ? x : y
    const warp = noise(along / 260, across / 60, seed) * 22 + noise(along / 70, across / 30, seed + 1) * 5
    const ring = 0.5 + 0.5 * Math.sin((across + warp) / 3.4)
    const fibre = noise(along / 38, across / 1.6, seed + 2)
    const tone = clamp(ring * 0.45 + fibre * 0.75 - 0.1)
    const lit = d > -edge ? (vertical ? x < rect.x + rect.w / 2 : y < rect.y + rect.h / 2) ? 1.28 : 0.62 : 1
    return [a.map((v, i) => clamp(mix(v, b[i], tone) * lit, 0, 255)), clamp(0.5 - d)]
  })
}

// Brushed aluminium: a bright ridge, a darker groove, streaks along the length.
function metal(c, rect, radius, { vertical = false, seed, stops = [216, 244, 196, 168, 214] }) {
  c.each(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h, (x, y) => {
    const d = distance(x, y, rect, radius)
    if (d > 0.5) return null
    const t = clamp(vertical ? (x - rect.x) / rect.w : (y - rect.y) / rect.h) * (stops.length - 1)
    const i = Math.min(stops.length - 2, Math.floor(t))
    const tone = mix(stops[i], stops[i + 1], t - i)
      + (noise((vertical ? y : x) / 46, (vertical ? x : y) / 1.3, seed) - 0.5) * 17
    return [[clamp(tone - 3, 0, 255), clamp(tone, 0, 255), clamp(tone + 4, 0, 255)], clamp(0.5 - d)]
  })
}

function plastic(c, rect, radius, color) {
  const base = hex(color)
  c.each(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h, (x, y) => {
    const d = distance(x, y, rect, radius)
    if (d > 0.5) return null
    const lit = 1.35 - 0.7 * ((x - rect.x) / rect.w + (y - rect.y) / rect.h) / 2
    return [base.map(v => clamp(v * lit, 0, 255)), clamp(0.5 - d)]
  })
}

// The frame as four mitred sides around `rect`, drawn by the material of each side.
function frame(c, rect, size, side) {
  side({ x: rect.x, y: rect.y, w: rect.w, h: size }, false)
  side({ x: rect.x, y: rect.y + rect.h - size, w: rect.w, h: size }, false)
  side({ x: rect.x, y: rect.y + size, w: size, h: rect.h - size * 2 }, true)
  side({ x: rect.x + rect.w - size, y: rect.y + size, w: size, h: rect.h - size * 2 }, true)
}

// The shade a raised frame throws onto the writing face.
function innerShade(c, face, strength) {
  c.each(face.x, face.y, face.x + face.w, face.y + face.h, (x, y) => {
    const top = clamp(1 - (y - face.y) / 26), left = clamp(1 - (x - face.x) / 18)
    const other = clamp(1 - (face.x + face.w - x) / 7, 0, 1) * 0.4 + clamp(1 - (face.y + face.h - y) / 7) * 0.4
    const alpha = strength * clamp(top * top + left * left * 0.7 + other)
    return alpha > 0.002 ? [[0, 0, 0], alpha] : null
  })
}

const SURFACES = {
  white(c, object, random) {
    wall(c, '#b7a999', 11)
    shadow(c, object, 14, { dy: 20, blur: 40, alpha: 0.46 })
    const size = 22
    const face = { x: object.x + size, y: object.y + size, w: object.w - size * 2, h: object.h - size * 2 }
    c.each(face.x, face.y, face.x + face.w, face.y + face.h, (x, y) => {
      const u = (x - face.x) / face.w, v = (y - face.y) / face.h
      const glare = Math.exp(-(((u + v * 0.55 - 0.42) / 0.13) ** 2)) * 6 + Math.exp(-(((u + v * 0.55 - 0.78) / 0.035) ** 2)) * 4
      const tone = 241 - 15 * Math.hypot(u - 0.35, v - 0.22) + glare
        + (noise(x / 210, y / 170, 21) - 0.5) * 6 + (noise(x / 2, y / 2, 22) - 0.5) * 2.4
      return [[clamp(tone - 2, 0, 255), clamp(tone, 0, 255), clamp(tone + 1, 0, 255)], 1]
    })
    const area = face.w * face.h
    for (let i = 0; i < Math.round(area / 90000); i++) {
      smudge(c, face, random, {
        color: [[118, 132, 150], [132, 140, 150], [150, 128, 132]][i % 3], alpha: random(0.05, 0.12),
        width: random(50, 130), length: random(260, 620), seed: 40 + i,
      })
    }
    // Ghosts of older writing that did not wipe off.
    for (let i = 0; i < Math.round(area / 260000); i++) {
      smudge(c, face, random, { color: [96, 118, 160], alpha: 0.2, width: random(5, 8), length: random(90, 230), seed: 90 + i })
    }
    innerShade(c, face, 0.16)
    frame(c, object, size, (rect, vertical) => metal(c, rect, 3, { vertical, seed: vertical ? 31 : 32 }))
    for (const x of [object.x - 3, object.x + object.w - 37]) {
      for (const y of [object.y - 3, object.y + object.h - 37]) plastic(c, { x, y, w: 40, h: 40 }, 11, '#565e66')
    }
    return face
  },

  chalk(c, object, random) {
    wall(c, '#6f6156', 13)
    shadow(c, object, 6, { dy: 20, blur: 40, alpha: 0.52 })
    const size = 34
    const face = { x: object.x + size, y: object.y + size, w: object.w - size * 2, h: object.h - size * 2 }
    c.each(face.x, face.y, face.x + face.w, face.y + face.h, (x, y) => {
      const u = (x - face.x) / face.w, v = (y - face.y) / face.h
      const cloud = noise(x / 330, y / 240, 51) * 0.65 + noise(x / 90, y / 70, 52) * 0.35
      const light = 1.1 - 0.34 * Math.hypot(u - 0.42, v - 0.34)
      const speck = hash(x, y, 53) > 0.9986 ? 46 * hash(x, y, 54) : 0
      const grain = (noise(x / 1.7, y / 1.7, 55) - 0.5) * 9
      return [[34, 56, 48].map((base, i) => clamp(base * light + (cloud - 0.45) * [20, 26, 25][i] + grain + speck, 0, 255)), 1]
    })
    const area = face.w * face.h
    for (let i = 0; i < Math.round(area / 70000); i++) {
      smudge(c, face, random, {
        color: [205, 214, 205], alpha: random(0.035, 0.11),
        width: random(60, 170), length: random(220, 640), seed: 60 + i,
      })
    }
    innerShade(c, face, 0.3)
    frame(c, object, size, (rect, vertical) => wood(c, rect, 2, { from: '#6d4526', to: '#b3824f', seed: vertical ? 71 : 72, vertical }))
    // Mitre joints.
    for (const [x, y, dx, dy] of [[object.x, object.y, 1, 1], [object.x + object.w - 1, object.y, -1, 1],
      [object.x, object.y + object.h - 1, 1, -1], [object.x + object.w - 1, object.y + object.h - 1, -1, -1]]) {
      for (let i = 1; i < size - 1; i++) c.each(x + dx * i, y + dy * i, x + dx * i + 2, y + dy * i + 1, () => [[40, 22, 10], 0.55])
    }
    return face
  },

  notebook(c, object, random) {
    wood(c, { x: 0, y: 0, w: c.w, h: c.h }, 0, { from: '#4a2e1c', to: '#7d5433', seed: 81, edge: 0 })
    c.each(0, 0, c.w, c.h, (x, y) => [[0, 0, 0], 0.12 + 0.3 * clamp(Math.hypot((x - c.w * 0.4) / c.w, (y - c.h * 0.3) / c.h) - 0.2)])
    shadow(c, object, 16, { dx: -8, dy: 22, blur: 36, alpha: 0.55 })
    // The pages under this one.
    for (const [shift, tone] of [[13, 214], [7, 230]]) {
      const under = { ...object, x: object.x - shift * 0.55, y: object.y + shift }
      c.each(under.x, under.y, under.x + under.w, under.y + under.h + 1, (x, y) => {
        const d = distance(x, y, under, 16)
        return d > 0.5 ? null : [[tone, tone - 7, tone - 24].map(v => v - (d > -2 ? 36 : 0)), clamp(0.5 - d)]
      })
    }
    const margin = object.x + object.w - 96
    c.each(object.x, object.y, object.x + object.w, object.y + object.h, (x, y) => {
      const d = distance(x, y, object, 16)
      if (d > 0.5) return null
      const u = (x - object.x) / object.w, v = (y - object.y) / object.h
      const fibre = (noise(x / 1.5, y / 1.5, 83) - 0.5) * 8 + (noise(x / 26, y / 7, 84) - 0.5) * 5 + (noise(x / 190, y / 190, 85) - 0.5) * 7
      const light = 1.015 - 0.07 * Math.hypot(u - 0.3, v - 0.2)
      let color = [250, 245, 231].map(base => base * light + fibre)
      const gx = (x - margin + 5400) % 54, gy = (y - object.y - 34 + 5400) % 54
      const rule = Math.max(gx < 2 ? 1 - gx * 0.4 : 0, gy < 2 ? 1 - gy * 0.4 : 0)
      if (rule && y > object.y + 30) color = color.map((base, i) => mix(base, [116, 160, 200][i], 0.3 * rule))
      const red = Math.min(Math.abs(x - margin), Math.abs(x - margin - 7))
      if (red < 1.6) color = color.map((base, i) => mix(base, [206, 96, 92][i], 0.55 * (1.6 - red)))
      // Paper curving into the binding.
      const fold = clamp(1 - (object.x + object.w - x) / 66)
      return [color.map(value => clamp(value - 38 * fold * fold, 0, 255)), clamp(0.5 - d)]
    })
    for (let i = 0; i < 3; i++) {
      smudge(c, object, random, { color: [120, 112, 100], alpha: 0.05, width: random(60, 120), length: random(200, 420), seed: 95 + i })
    }
    // Punched holes for the spiral.
    const bind = object.x + object.w - 34
    for (let y = object.y + 62; y < object.y + object.h - 30; y += 74) {
      c.each(bind - 13, y - 13, bind + 13, y + 13, (x, py) => {
        const d = Math.hypot(x + 0.5 - bind, py + 0.5 - y) - 10
        return [[74, 52, 36].map(v => v - (py < y ? 26 : 0)), clamp(0.5 - d)]
      })
    }
    return { x: object.x, y: object.y, w: object.w - 96, h: object.h }
  },
}

function encode(pixels, width, height, pixelFormat, out, extra) {
  const result = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', pixelFormat,
    '-s', `${width}x${height}`, '-i', 'pipe:0', '-frames:v', '1', ...extra, out], { input: pixels, windowsHide: true })
  if (result.error || result.status !== 0) {
    throw new UserError(`ffmpeg could not write ${out}: ${result.error?.message || String(result.stderr).trim().split('\n').at(-1)}`)
  }
}

/**
 * The board picture for one size. Returns its project-relative path.
 * Each board gets its own file name: two identical <img> sources are reported as duplicate media.
 */
export function paintSurface(projectDir, theme, size, object, board = 1) {
  const shared = `${theme}-${size.w}x${size.h}-${Math.round(object.x)}-${Math.round(object.h)}-v${VERSION}`
  const name = `${shared}-b${board}.jpg`
  const folder = join(projectDir, 'assets', 'board')
  mkdirSync(folder, { recursive: true })
  if (!existsSync(join(folder, name))) {
    const painted = readdirSync(folder).find(file => file.startsWith(`${shared}-b`))
    if (painted) copyFileSync(join(folder, painted), join(folder, name))
    else {
      const c = canvas(size.w, size.h)
      SURFACES[theme](c, object, seeded(`${theme}-${size.w}x${size.h}`))
      encode(c.data, size.w, size.h, 'rgb24', join(folder, name), ['-q:v', '3'])
    }
  }
  return `assets/board/${name}`
}

/** A repeating alpha tile that breaks solid ink into chalk dust, or gives marker ink its streaks. */
export function paintGrain(projectDir, theme) {
  const name = `grain-${theme}-v${VERSION}.png`
  const folder = join(projectDir, 'assets', 'board')
  mkdirSync(folder, { recursive: true })
  if (!existsSync(join(folder, name))) {
    const side = 240
    const data = Buffer.alloc(side * side * 4, 255)
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        const fine = noise(x / 2, y / 2, 101, 120), dots = noise(x / 4, y / 4, 102, 60), patch = noise(x / 24, y / 24, 103, 10)
        const alpha = theme === 'chalk'
          ? clamp(1.2 - smooth(clamp((fine - 0.56) * 3)) * 0.7 - smooth(clamp((dots - 0.64) * 3)) * 0.45 - (1 - patch) * 0.22)
          : clamp(1.05 - (1 - patch) * (theme === 'white' ? 0.14 : 0.08) - smooth(clamp((fine - 0.6) * 3)) * (theme === 'white' ? 0.16 : 0.1))
        data[(y * side + x) * 4 + 3] = Math.round(alpha * 255)
      }
    }
    encode(data, side, side, 'rgba', join(folder, name), [])
  }
  return `assets/board/${name}`
}
