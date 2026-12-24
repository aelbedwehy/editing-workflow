// Contact sheets drawn in plain pixels, so they need nothing from ffmpeg beyond decoding and JPEG.
import { spawnSync } from 'node:child_process'
import { UserError } from '../../scripts/kit.mjs'

// 3x5 digits, one bit per pixel, row by row. Labels are seconds; an "s" at this size reads as a 5.
const GLYPHS = {
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
  5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111',
  '.': '000000000000010',
}
const GAP = 8

function fill(sheet, x, y, width, height, [r, g, b]) {
  for (let row = Math.max(0, y); row < Math.min(sheet.height, y + height); row++) {
    for (let col = Math.max(0, x); col < Math.min(sheet.width, x + width); col++) sheet.data.set([r, g, b], (row * sheet.width + col) * 3)
  }
}

function label(sheet, x, y, text) {
  const dot = 4
  fill(sheet, x, y, text.length * 4 * dot + dot, 7 * dot, [0, 0, 0])
  for (const [i, char] of [...text].entries()) {
    const bits = GLYPHS[char]
    for (let p = 0; bits && p < 15; p++) if (bits[p] === '1') fill(sheet, x + dot + i * 4 * dot + (p % 3) * dot, y + dot + Math.floor(p / 3) * dot, dot, dot, [255, 255, 255])
  }
}

// Words stay inside this box on a 1080x1920 frame; around it Reels, TikTok and Shorts draw their own buttons and text.
const SAFE = [[120, 288, 960, 288], [120, 288, 120, 1248], [960, 288, 960, 1248], [120, 1248, 960, 1248]]

function safeZone(sheet, x, y, width, height) {
  for (const [x1, y1, x2, y2] of SAFE) {
    const [a, b, c, d] = [x1 * width / 1080, y1 * height / 1920, x2 * width / 1080, y2 * height / 1920].map(Math.round)
    for (let step = 0; step <= Math.max(c - a, d - b); step++) {
      if (step % 12 > 6) continue
      fill(sheet, x + a + (c > a ? step : 0), y + b + (d > b ? step : 0), 2, 2, [255, 214, 0])
    }
  }
}

/** One decoded frame, letterboxed into width x height; null when the film has no frame there. */
export function frameAt(video, seconds, width, height, gray = false) {
  const result = spawnSync('ffmpeg', ['-v', 'error', '-nostdin', '-ss', seconds.toFixed(3), '-i', video, '-map', '0:v:0', '-frames:v', '1',
    '-vf', `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2`,
    '-f', 'rawvideo', '-pix_fmt', gray ? 'gray' : 'rgb24', '-'], { maxBuffer: 32 * 1024 * 1024, windowsHide: true })
  return result.stdout?.length === width * height * (gray ? 1 : 3) ? result.stdout : null
}

/** Frames at the given seconds, in reading order left to right, each stamped with its time. */
export function contactSheet(video, times, { cell: [width, height], columns, output, guides }) {
  const rows = Math.ceil(times.length / columns)
  const sheet = { width: columns * (width + GAP) - GAP, height: rows * (height + GAP) - GAP }
  sheet.data = Buffer.alloc(sheet.width * sheet.height * 3, 90)
  times.forEach((time, i) => {
    const frame = frameAt(video, time, width, height)
    if (!frame) return
    const x = (i % columns) * (width + GAP)
    const y = Math.floor(i / columns) * (height + GAP)
    for (let row = 0; row < height; row++) frame.copy(sheet.data, ((y + row) * sheet.width + x) * 3, row * width * 3, (row + 1) * width * 3)
    if (guides) safeZone(sheet, x, y, width, height)
    label(sheet, x + 6, y + 6, String(Math.round(time * 100) / 100))
  })
  const saved = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${sheet.width}x${sheet.height}`, '-i', '-', '-frames:v', '1', '-q:v', '4', output], { input: sheet.data, windowsHide: true })
  if (saved.status !== 0) throw new UserError(`Could not write ${output}. Is the folder writable?`)
  return output
}
