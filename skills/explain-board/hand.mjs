// The hand. Every function here is copied as source into the scene, so each one may only call
// the others in this file and `seeded`. They return SVG path strings in element pixels.

/** Smooth path through the points, like a pen that never stops dead. */
export function curve(points) {
  const n = value => Math.round(value * 10) / 10
  let d = `M${n(points[0][0])} ${n(points[0][1])}`
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i - 1] || points[i], b = points[i], c = points[i + 1], e = points[i + 2] || c
    d += ` C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`
  }
  return d
}

/** A "straight" line by hand: it bows a little and drifts off and back. */
export function stroke(x1, y1, x2, y2, rand, amp = 3) {
  const length = Math.hypot(x2 - x1, y2 - y1)
  const steps = Math.max(2, Math.min(9, Math.round(length / 90)))
  const nx = -(y2 - y1) / (length || 1), ny = (x2 - x1) / (length || 1)
  const bow = rand(-1, 1) * Math.min(amp * 1.8, length * 0.03)
  const points = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const off = bow * Math.sin(Math.PI * t) + rand(-amp, amp) * (i && i < steps ? 0.55 : 0.3)
    points.push([x1 + (x2 - x1) * t + nx * off, y1 + (y2 - y1) * t + ny * off])
  }
  return curve(points)
}

/** A circle drawn in one go around a box: it overshoots and does not quite meet itself. */
export function loop(cx, cy, rx, ry, rand, amp = 4) {
  const from = rand(-0.55, -0.15) * Math.PI
  const turn = Math.PI * 2 + rand(0.35, 0.6)
  const tilt = rand(-0.05, 0.05)
  const points = []
  for (let i = 0; i <= 14; i++) {
    const t = i / 14
    const angle = from + turn * t
    const grow = 1 + (t - 0.5) * 0.09
    const x = Math.cos(angle) * (rx * grow + rand(-amp, amp)), y = Math.sin(angle) * (ry * grow + rand(-amp, amp) * 0.6)
    points.push([cx + x - y * tilt, cy + y + x * tilt])
  }
  return curve(points)
}

/** A box in two pen strokes whose corners cross slightly. */
export function box(w, h, rand) {
  const o = () => rand(5, 16), j = () => rand(-6, 6)
  return [
    stroke(w + o(), j(), j() * 0.4, j(), rand, 4) + ' ' + stroke(j() * 0.5, j() - 6, j(), h + o(), rand, 4).replace('M', 'L'),
    stroke(w + j() * 0.5, -o(), w + j(), h + j() * 0.4, rand, 4) + ' ' + stroke(w + o(), h + j(), -o(), h + j(), rand, 4).replace('M', 'L'),
  ]
}

/** Shaft first, then the head. */
export function arrow(x1, y1, x2, y2, rand) {
  const length = Math.hypot(x2 - x1, y2 - y1)
  const ux = (x2 - x1) / length, uy = (y2 - y1) / length
  const head = Math.max(16, Math.min(30, length * 0.45))
  const wing = side => [x2 - ux * head - uy * head * 0.7 * side + rand(-2, 2), y2 - uy * head + ux * head * 0.7 * side + rand(-2, 2)]
  const a = wing(1), b = wing(-1)
  return [stroke(x1, y1, x2, y2, rand, 3.5), `M${a[0]} ${a[1]} Q${x2 - ux * 6} ${y2 - uy * 6} ${x2 + ux * 3} ${y2 + uy * 3} Q${x2 - ux * 8} ${y2 - uy * 8} ${b[0]} ${b[1]}`]
}

/**
 * The strokes of one mark. `lines` are the text rows inside the element as [left, top, width, height],
 * so an underline or a highlighter follows each row and not the whole block.
 */
export function inkPaths(kind, w, h, rand, lines) {
  const rows = lines && lines.length ? lines : [[0, 0, w, h]]
  if (kind === 'underline') {
    const [x, y, width, height] = rows[rows.length - 1]
    return [stroke(x + width + rand(2, 12), y + height * 0.97 + rand(-3, 3), x - rand(6, 18), y + height * 0.97 + rand(-6, 1), rand, 2.6)]
  }
  if (kind === 'double') {
    const [x, y, width, height] = rows[rows.length - 1]
    return [0.98, 1.12].map((drop, i) => stroke(x + width + 8 - i * 14, y + height * drop + rand(-2, 2), x - 12 + i * 20, y + height * drop + rand(-5, 1), rand, 2.4))
  }
  if (kind === 'strike') return rows.map(([x, y, width, height]) => stroke(x + width + 12, y + height * 0.56 + rand(-4, 4), x - 12, y + height * 0.5 + rand(-6, 2), rand, 3))
  if (kind === 'highlight') return rows.map(([x, y, width, height]) => stroke(x + width + 8, y + height * 0.6 + rand(-2, 3), x - 8, y + height * 0.58 + rand(-4, 2), rand, 2))
  if (kind === 'circle') return [loop(w / 2, h / 2, w / 2 + Math.max(22, w * 0.09), h / 2 + Math.max(12, h * 0.12), rand, 5)]
  if (kind === 'ring') return [loop(w / 2, h / 2, w * 0.5, h * 0.5, rand, 2)]
  if (kind === 'dot') return [loop(w / 2, h / 2, 4, 4, rand, 1)]
  if (kind === 'box') return box(w, h, rand)
  if (kind === 'tick') return [curve([[w * 0.08, h * 0.5], [w * 0.26, h * 0.7], [w * 0.38, h * 0.86]]) + ' ' + curve([[w * 0.38, h * 0.86], [w * 0.6, h * 0.46], [w * 0.96, h * 0.06]]).replace('M', 'L')]
  if (kind === 'cross') return [stroke(w * 0.86, h * 0.12, w * 0.14, h * 0.9, rand, 2.5), stroke(w * 0.12, h * 0.14, w * 0.88, h * 0.86, rand, 2.5)]
  if (kind === 'arrow-down') return arrow(w / 2 + rand(-6, 6), 2, w / 2 + rand(-6, 6), h - 3, rand)
  if (kind === 'arrow-left') return arrow(w - 2, h / 2 + rand(-6, 6), 3, h / 2 + rand(-6, 6), rand)
  if (kind === 'divider') return [stroke(w / 2, 0, w / 2 + rand(-6, 6), h, rand, 3)]
  if (kind === 'rule') return [stroke(w, h / 2, 0, h / 2 + rand(-4, 4), rand, 2.5)]
  const flat = y => stroke(w * 0.9, h * y + rand(-2, 2), w * 0.1, h * y + rand(-2, 2), rand, 1.6)
  if (kind === 'plus') return [flat(0.5), stroke(w / 2 + rand(-3, 3), h * 0.1, w / 2 + rand(-3, 3), h * 0.9, rand, 1.6)]
  if (kind === 'minus') return [flat(0.5)]
  if (kind === 'equals') return [flat(0.33), flat(0.68)]
  if (kind === 'times') return [stroke(w * 0.84, h * 0.16, w * 0.16, h * 0.84, rand, 1.6), stroke(w * 0.16, h * 0.16, w * 0.84, h * 0.84, rand, 1.6)]
  if (kind === 'divide') return [flat(0.5), loop(w / 2, h * 0.18, 4, 4, rand, 1), loop(w / 2, h * 0.82, 4, 4, rand, 1)]
  return []
}

export const HAND = [curve, stroke, loop, box, arrow, inkPaths]
