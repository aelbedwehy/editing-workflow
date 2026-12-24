// Personal video style builder («ستايلك إنت»): extract colours, study a reference, preview three looks, save and apply.
//   style colors <picture...> [--max 5] [--json]
//   style study <video or picture> [-o dir] [--count 12]
//   style looks [--photo me.jpg] [--logo logo.png] [--colors "#..,#.."] [--name "..."] [--job "..."] [--mood calm|bold|warm] [-o sheet.jpg] [--width 1500]
//   style save <1|2|3> --as <name> [--who "..."] [--audience "..."] [--rules "..."] [--logo logo.png] [--from looks.json] [--slug slug]
//   style use <name> --project <dir>
//   style list [--json]
//   style edit <name> accent=#... captions=word-pop ... [--note "..."] [--logo logo.png] [--project dir]
import { execFile, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs, promisify } from 'node:util'
import { escapeHtml, FONTS, openProject, readJson, round, runTool, useFonts, UserError, writeScene } from '../../scripts/kit.mjs'
import { checkLook, COLORS, contrast, luminance, readableOn } from '../../scripts/look.mjs'
import { STYLES as CAPTION_STYLES } from '../captions/styles.mjs'
import { THEMES as BOARD_THEMES } from '../explain-board/plan.mjs'
import { THEMES_LOOK as BOARD_LOOK } from '../explain-board/themes.mjs'
import { composeCover, headFromAlpha, LAYOUTS as THUMB_LAYOUTS, placePerson, placePhoto, SIZES as THUMB_SIZES, splitTitle, THEMES as THUMB_THEMES } from '../thumbnail/layouts.mjs'
import { drawShot, loadSample, sampleNames } from '../video-styles/scene-kit.mjs'
import { mountScenes } from '../video-styles/vox-mount.mjs'

const WORKFLOW_ROOT = resolve(fileURLToPath(new URL('../../', import.meta.url)))
const CAPTIONS_CLI = fileURLToPath(new URL('../captions/captions.mjs', import.meta.url))
const HEX = /^#[0-9a-f]{6}$/i
const MOODS = ['calm', 'bold', 'warm']
const ARABIC_LATIN = {
  أ: 'a', إ: 'a', آ: 'a', ا: 'a', ى: 'a', ب: 'b', ت: 't', ة: 'a', ث: 'th', ج: 'g', ح: 'h', خ: 'kh',
  د: 'd', ذ: 'z', ر: 'r', ز: 'z', س: 's', ش: 'sh', ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: 'a', غ: 'gh',
  ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', و: 'w', ؤ: 'w', ي: 'y', ئ: 'y', ء: '',
}
const BOARD_TITLES = { white: 'سبورة بيضا', chalk: 'سبورة طباشير', notebook: 'كشكول وقلم' }
const MOOD_TITLES = { calm: 'هادي', bold: 'جريء', warm: 'دافي' }

const options = (args, spec) => {
  try { return parseArgs({ args, options: spec, allowPositionals: true }) }
  catch (error) { throw new UserError(error.message.split(/\.?\s*(?:\n|To specify)/)[0]) }
}

const execFileAsync = promisify(execFile)

function run(program, args, settings = {}) {
  const result = spawnSync(program, args, { encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024, ...settings })
  if (result.error || result.status !== 0) {
    const detail = result.error?.message || String(result.stderr || result.stdout || '').trim().split('\n').at(-1)
    throw new UserError(`${basename(program)} failed: ${detail}`)
  }
  return result
}

const ffmpeg = (args, settings) => run('ffmpeg', ['-v', 'error', '-nostdin', '-y', ...args], settings)

function cliPath() {
  const cli = process.env.EDITING_WORKFLOW_CLI
  if (!cli || !existsSync(cli)) throw new UserError('Start this with the workflow launcher (RUN style ...). If it still fails, run setup.')
  return cli
}

function runCli(args) {
  return run(process.execPath, [cliPath(), ...args])
}

async function runCliAsync(args) {
  try {
    return await execFileAsync(process.execPath, [cliPath(), ...args], { encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024 })
  } catch (error) {
    const detail = String(error.stderr || error.stdout || error.message || '').trim().split('\n').at(-1)
    throw new UserError(`hyperframes failed: ${detail}`)
  }
}

/** Personal library outside the workflow folder. Never inside it: updates replace files here. */
export function presetsHome() {
  const dir = resolve(process.env.EDITING_PRESETS_HOME || join(WORKFLOW_ROOT, '..', 'creator-editing-presets'))
  const rel = relative(WORKFLOW_ROOT, dir)
  if (!rel || (!rel.startsWith('..') && !isAbsolute(rel))) {
    throw new UserError(`Personal styles cannot live inside the workflow folder (${dir}). Set EDITING_PRESETS_HOME outside it.`)
  }
  return dir
}

/** Safe lowercase ASCII slug for Arabic or English style names. */
export function slugOf(name) {
  const raw = String(name ?? '').trim()
  if (!raw) throw new UserError('Give a name, for example: --as "tarek"')
  const ascii = [...raw.toLowerCase()].map(ch => (/[a-z0-9]/.test(ch) ? ch : ARABIC_LATIN[ch] ?? (/\s|-|_/.test(ch) ? '-' : ''))).join('')
  const clean = ascii.replace(/-+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
  return clean || `style-${createHash('sha1').update(raw).digest('hex').slice(0, 6)}`
}

// ---------------------------------------------------------------------------
// Colour math & FFmpeg extraction
// ---------------------------------------------------------------------------

export function normalizeHex(raw, label = 'colour') {
  const s = String(raw ?? '').trim().replace(/^#/, '')
  const full = /^[0-9a-f]{3}$/i.test(s) ? [...s].map(c => c + c).join('') : s
  if (!/^[0-9a-f]{6}$/i.test(full)) throw new UserError(`${label}: "${raw}" is not a hex colour like "#E4572E"`)
  return `#${full.toUpperCase()}`
}

export const hexToRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const clamp = (v, low, high) => Math.min(high, Math.max(low, v))
export const rgbToHex = (r, g, b) => '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase()

export function rgbToHsl(r, g, b) {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255]
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn), d = max - min
  const l = (max + min) / 2
  let h = 0
  let s = 0
  if (d > 1e-6) {
    s = d / (1 - Math.abs(2 * l - 1))
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60
    else if (max === gn) h = ((bn - rn) / d + 2) * 60
    else h = ((rn - gn) / d + 4) * 60
  }
  return [((h % 360) + 360) % 360, s * 100, l * 100]
}

export function hslToHex(h, s, l) {
  const hn = ((h % 360) + 360) % 360
  const sn = clamp(s, 0, 100) / 100
  const ln = clamp(l, 0, 100) / 100
  const c = (1 - Math.abs(2 * ln - 1)) * sn
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1))
  const m = ln - c / 2
  const [r, g, b] = hn < 60 ? [c, x, 0] : hn < 120 ? [x, c, 0] : hn < 180 ? [0, c, x]
    : hn < 240 ? [0, x, c] : hn < 300 ? [x, 0, c] : [c, 0, x]
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255)
}

export function hexToHsl(hex) { return rgbToHsl(...hexToRgb(hex)) }

export function colorDistance(a, b) {
  const rMean = (a[0] + b[0]) / 2
  const dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2]
  return Math.sqrt((2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db)
}

/** Adjusts lightness (preserving hue) until `fg` hits `minRatio` contrast against every surface in `surfaces`. */
export function ensureContrast(fgHex, surfaces, minRatio = 4.5, preferLight = null) {
  const list = Array.isArray(surfaces) ? surfaces : [surfaces]
  const ok = hex => list.every(bg => contrast(hex, bg) >= minRatio)
  const norm = normalizeHex(fgHex)
  if (ok(norm)) return norm
  const [h, s, l] = hexToHsl(norm)
  const avgLum = list.reduce((sum, bg) => sum + luminance(bg), 0) / list.length
  const goLight = preferLight ?? (avgLum < 0.35)
  const dirs = goLight ? [1, -1] : [-1, 1]
  for (const dir of dirs) {
    for (let step = 1; step <= 95; step++) {
      const nextL = clamp(l + dir * step, 4, 96)
      const nextS = step > 55 ? Math.max(25, s - (step - 55) * 1.2) : s
      const cand = hslToHex(h, nextS, nextL)
      if (ok(cand)) return cand
    }
  }
  return readableOn(list[0])
}

/** Clusters raw RGBA buffers, dropping transparent, white, black and grey background pixels. */
export function extractColorsFromBuffers(buffers, { max = 5 } = {}) {
  const chromatic = new Map()
  const neutral = new Map()
  const add = (map, r, g, b, weight) => {
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
    const entry = map.get(key)
    if (entry) { entry.r += r * weight; entry.g += g * weight; entry.b += b * weight; entry.w += weight }
    else map.set(key, { r: r * weight, g: g * weight, b: b * weight, w: weight })
  }
  for (const buf of buffers) {
    const pixels = Math.floor(buf.length / 4)
    if (!pixels) continue
    // Normalize per picture so a giant photo does not drown a compact logo.
    const weight = 1 / pixels
    for (let i = 0; i < pixels * 4; i += 4) {
      const r = buf[i], g = buf[i + 1], b = buf[i + 2], a = buf[i + 3]
      if (a < 128) continue
      const hi = Math.max(r, g, b), lo = Math.min(r, g, b), chroma = hi - lo
      const light = (hi + lo) / 510
      const sat = chroma === 0 ? 0 : chroma / (255 * (1 - Math.abs(2 * light - 1)))
      const isWhite = light > 0.92 || (r > 236 && g > 236 && b > 236)
      const isBlack = light < 0.08 || (r < 22 && g < 22 && b < 22)
      const isGrey = chroma < 16 || sat < 0.12
      if (!isWhite && !isBlack && !isGrey) add(chromatic, r, g, b, weight)
      else if (!isWhite && !isBlack) add(neutral, r, g, b, weight)
    }
  }
  const source = chromatic.size ? chromatic : neutral
  if (!source.size) return []
  const buckets = [...source.values()].map(b => ({ rgb: [b.r / b.w, b.g / b.w, b.b / b.w], w: b.w }))
    .sort((a, b) => b.w - a.w)

  // Deterministic seed selection keeping distinct accents even at modest area share.
  const seeds = []
  for (const bucket of buckets) {
    if (seeds.every(seed => colorDistance(seed, bucket.rgb) >= 68)) seeds.push([...bucket.rgb])
    if (seeds.length >= 10) break
  }
  if (!seeds.length) seeds.push([...buckets[0].rgb])

  let clusters = seeds.map(rgb => ({ rgb, w: 0 }))
  for (let iter = 0; iter < 6; iter++) {
    const acc = clusters.map(() => ({ r: 0, g: 0, b: 0, w: 0 }))
    for (const bucket of buckets) {
      let best = 0, bestD = Infinity
      for (let i = 0; i < clusters.length; i++) {
        const d = colorDistance(bucket.rgb, clusters[i].rgb)
        if (d < bestD) { bestD = d; best = i }
      }
      acc[best].r += bucket.rgb[0] * bucket.w
      acc[best].g += bucket.rgb[1] * bucket.w
      acc[best].b += bucket.rgb[2] * bucket.w
      acc[best].w += bucket.w
    }
    clusters = acc.filter(c => c.w > 0).map(c => ({ rgb: [c.r / c.w, c.g / c.w, c.b / c.w], w: c.w }))
  }
  clusters.sort((a, b) => b.w - a.w)

  // Merge clusters that settled close together.
  const merged = []
  for (const cluster of clusters) {
    const close = merged.find(other => colorDistance(other.rgb, cluster.rgb) < 58)
    if (close) {
      const total = close.w + cluster.w
      close.rgb = [0, 1, 2].map(i => (close.rgb[i] * close.w + cluster.rgb[i] * cluster.w) / total)
      close.w = total
    } else merged.push({ rgb: [...cluster.rgb], w: cluster.w })
  }
  merged.sort((a, b) => b.w - a.w)
  const totalW = merged.reduce((sum, c) => sum + c.w, 0)
  const kept = merged.filter((c, i) => i === 0 || c.w / totalW >= 0.02).slice(0, Math.max(1, max))
  const keptW = kept.reduce((sum, c) => sum + c.w, 0)
  const exact = kept.map(c => ({ hex: rgbToHex(...c.rgb), raw: c.w / keptW * 100 }))
  const floors = exact.map(c => ({ ...c, share: Math.floor(c.raw), rem: c.raw - Math.floor(c.raw) }))
  let left = 100 - floors.reduce((sum, c) => sum + c.share, 0)
  for (const item of [...floors].sort((a, b) => b.rem - a.rem)) {
    if (left <= 0) break
    item.share++
    left--
  }
  return floors.filter(c => c.share > 0).map(({ hex, share }) => ({ hex, share }))
}

function readPicturePixels(file) {
  const full = resolve(file)
  if (!existsSync(full)) throw new UserError(`Picture not found: ${file}`)
  if (extname(full).toLowerCase() === '.svg') {
    const text = readFileSync(full, 'utf8')
    const hexes = [...text.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)].map(m => normalizeHex(m[0]))
    const rgbs = [...text.matchAll(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/gi)].map(m => rgbToHex(Number(m[1]), Number(m[2]), Number(m[3])))
    const all = [...hexes, ...rgbs]
    const buf = Buffer.alloc(all.length * 4)
    all.forEach((hex, i) => { const [r, g, b] = hexToRgb(hex); buf[i * 4] = r; buf[i * 4 + 1] = g; buf[i * 4 + 2] = b; buf[i * 4 + 3] = 255 })
    return buf
  }
  const { stdout } = ffmpeg(['-i', full, '-frames:v', '1', '-vf', 'scale=160:160:force_original_aspect_ratio=decrease', '-pix_fmt', 'rgba', '-f', 'rawvideo', '-'], { encoding: null })
  if (!stdout?.length) throw new UserError(`Could not read picture: ${file}`)
  return stdout
}

export function extractColors(files, { max = 5 } = {}) {
  return extractColorsFromBuffers(files.map(readPicturePixels), { max })
}

function colorsCmd(args) {
  const { values, positionals } = options(args, { max: { type: 'string', default: '5' }, json: { type: 'boolean', default: false } })
  if (!positionals.length) throw new UserError('Usage: style colors <picture...> [--max 5] [--json]')
  const max = Math.min(10, Math.max(1, Number(values.max) || 5))
  const found = extractColors(positionals, { max })
  if (values.json) return console.log(JSON.stringify({ colors: found }, null, 1))
  if (!found.length) return console.log('No brand colours found (only white, black or transparent pixels).')
  for (const { hex, share } of found) console.log(`${hex}  ${String(share).padStart(3)}%`)
  console.log(`Use with: style looks --colors "${found.slice(0, 3).map(c => c.hex).join(',')}"`)
}

// ---------------------------------------------------------------------------
// Reference study (video or picture -> sheet + measurements only)
// ---------------------------------------------------------------------------

function probeMedia(file) {
  const out = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'format=duration,format_name:stream=width,height,pix_fmt', '-of', 'json', file]).stdout
  const data = JSON.parse(out)
  const stream = data.streams?.[0]
  if (!stream) throw new UserError(`No video or picture stream in ${file}`)
  const still = /image2|_pipe|^png|^jpe?g|webp|bmp|gif/.test(data.format?.format_name ?? '')
  return {
    width: stream.width, height: stream.height,
    alpha: /^(rgba|bgra|argb|abgr|ya|yuva|pal8)/.test(stream.pix_fmt ?? ''),
    duration: still ? 0 : Number(data.format?.duration) || 0,
    still,
  }
}

export function pickStudyTimes(duration, cutTimes, count = 12) {
  const dedup = []
  for (const t of [...cutTimes].sort((a, b) => a - b)) {
    if (t > 0.25 && t < duration - 0.15 && (!dedup.length || t - dedup.at(-1) >= 0.4)) dedup.push(t)
  }
  const candidates = [round(Math.min(0.4, duration * 0.1), 2), ...dedup.map(t => round(Math.min(duration - 0.1, t + 0.3), 2))]
  const unique = []
  for (const t of candidates) {
    if (!unique.length || t - unique.at(-1) >= 0.35) unique.push(t)
  }
  const minTarget = Math.min(count, Math.max(4, Math.min(8, Math.ceil(duration / 3))))
  if (unique.length < minTarget && duration > 1) {
    const filled = new Set(unique)
    for (let i = 0; i < minTarget; i++) {
      const t = round(duration * (0.04 + 0.92 * i / Math.max(1, minTarget - 1)), 2)
      if ([...filled].every(x => Math.abs(x - t) >= 0.4)) filled.add(t)
    }
    return [...filled].sort((a, b) => a - b).slice(0, count)
  }
  if (unique.length <= count) return unique
  return Array.from({ length: count }, (_, i) => unique[Math.round(i * (unique.length - 1) / (count - 1))])
}

function renderStaticScene(dir, { width, height }, scene, fonts) {
  const project = { dir, width, height, html: '', vertical: height > width }
  const faces = fonts.map(name => `${FONTS[name].weight.split(' ').at(-1)} 100px "${FONTS[name].family}"`)
  const { mount } = writeScene(project, {
    id: 'sheet', body: scene.body, script: scene.script || '', faces, start: 0, duration: 1, track: 1,
    css: `${useFonts(project, fonts)}\n    ${scene.css}`,
  })
  writeFileSync(join(dir, 'index.html'), `<!doctype html>
<html lang="ar"><head><meta charset="UTF-8" /><meta name="viewport" content="width=${width}, height=${height}" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:#0b0e14}</style></head>
<body><div id="root" data-composition-id="main" data-start="0" data-duration="1" data-width="${width}" data-height="${height}">
${mount}
</div><script>window.__timelines["main"] = gsap.timeline({ paused: true });</script></body></html>\n`)
  writeFileSync(join(dir, 'hyperframes.json'), '{}\n')
  const shots = join(dir, 'shot')
  rmSync(shots, { recursive: true, force: true })
  runCli(['snapshot', dir, '--at', '0.5', '--no-end', '-o', shots])
  const png = readdirSync(shots).find(name => name.endsWith('.png'))
  if (!png) throw new UserError('The sheet did not render. Run setup, then try again.')
  return join(shots, png)
}

function formatClock(sec) {
  const m = Math.floor(sec / 60)
  const s = (sec % 60).toFixed(1).padStart(4, '0')
  return `${String(m).padStart(2, '0')}:${s}`
}

function studyCmd(args) {
  const { values, positionals: [input] } = options(args, {
    output: { type: 'string', short: 'o' }, count: { type: 'string', default: '12' },
  })
  if (!input || !existsSync(input)) throw new UserError(`Video or picture not found: ${input ?? ''}`)
  const source = resolve(input)
  const info = probeMedia(source)
  const shape = info.height > info.width ? 'vertical' : info.width > info.height ? 'wide' : 'square'
  const outDir = resolve(values.output || join(presetsHome(), '.work', `study-${slugOf(basename(source, extname(source)))}`))
  mkdirSync(outDir, { recursive: true })
  const sheetPath = join(outDir, 'sheet.jpg')
  const hasCli = Boolean(process.env.EDITING_WORKFLOW_CLI && existsSync(process.env.EDITING_WORKFLOW_CLI))

  if (info.still) {
    const found = extractColors([source], { max: 5 })
    if (hasCli) {
      const temp = mkdtempSync(join(tmpdir(), 'style-study-'))
      try {
        mkdirSync(join(temp, 'assets'), { recursive: true })
        ffmpeg(['-i', source, '-frames:v', '1', '-vf', 'scale=1080:1080:force_original_aspect_ratio=decrease', '-q:v', '3', join(temp, 'assets', 'ref.jpg')])
        const img = probeMedia(join(temp, 'assets', 'ref.jpg'))
        const W = 1200, picH = Math.min(920, Math.round(900 * img.height / img.width)), H = picH + 220
        const swatches = found.map(c => `<div class="sw"><i style="background:${c.hex}"></i><span>${c.hex} · ${c.share}%</span></div>`).join('')
        const png = renderStaticScene(temp, { width: W, height: H }, {
          body: `<div class="wrap"><div class="head"><b>${escapeHtml(basename(source))}</b><span>${info.width}×${info.height} · ${shape}</span></div>`
            + `<div class="pic"><img src="assets/ref.jpg" alt=""/></div><div class="bar">${swatches || '<span>No chromatic colours</span>'}</div></div>`,
          css: `.wrap{position:absolute;inset:0;padding:28px 36px;display:flex;flex-direction:column;gap:20px;background:#0e1218;color:#f3f5f8;font-family:"Readex Pro";box-sizing:border-box}
          .head{display:flex;justify-content:space-between;align-items:baseline;font-size:24px}.head b{font-family:"Rubik";font-size:28px}.head span{color:#9aa4b4;font-size:20px}
          .pic{flex:1;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:16px;background:#161b24}.pic img{max-width:100%;max-height:100%;object-fit:contain}
          .bar{display:flex;gap:14px;flex-wrap:wrap}.sw{display:flex;align-items:center;gap:10px;padding:8px 14px;border-radius:12px;background:#171d27;font:600 18px "Rubik"}.sw i{width:28px;height:28px;border-radius:8px;border:1px solid rgba(255,255,255,.2)}`,
        }, ['rubik', 'readex'])
        ffmpeg(['-i', png, '-q:v', '3', sheetPath])
      } finally { rmSync(temp, { recursive: true, force: true }) }
    } else {
      ffmpeg(['-i', source, '-frames:v', '1', '-vf', 'scale=1200:-2:force_original_aspect_ratio=decrease', '-q:v', '3', sheetPath])
    }
    const result = {
      kind: 'picture', file: source, sheet: sheetPath, width: info.width, height: info.height, shape,
      colors: found,
      note: 'Measurements only. Open sheet.jpg and judge type, layout and mood by eye; learn the shape, never copy a brand, face or footage.',
    }
    writeFileSync(join(outDir, 'study.json'), JSON.stringify(result, null, 1) + '\n')
    console.log(JSON.stringify(result, null, 1))
    return
  }

  const count = Math.min(20, Math.max(4, Number(values.count) || 12))
  const det = run('ffmpeg', ['-hide_banner', '-nostdin', '-i', source, '-vf', "select='gt(scene,0.28)',showinfo", '-f', 'null', '-'])
  const rawCuts = [...det.stderr.matchAll(/pts_time:\s*([\d.]+)/g)].map(m => Number(m[1]))
  const cutTimes = []
  for (const t of rawCuts) if (t > 0.25 && (!cutTimes.length || t - cutTimes.at(-1) >= 0.35)) cutTimes.push(round(t, 2))
  const times = pickStudyTimes(info.duration, cutTimes, count)

  const temp = mkdtempSync(join(tmpdir(), 'style-study-'))
  try {
    mkdirSync(join(temp, 'assets'), { recursive: true })
    const frames = times.map((t, i) => {
      const name = `f-${String(i + 1).padStart(2, '0')}.jpg`
      const out = join(temp, 'assets', name)
      ffmpeg(['-ss', String(t), '-i', source, '-frames:v', '1', '-vf', 'scale=540:540:force_original_aspect_ratio=decrease:force_divisible_by=2', '-q:v', '3', out])
      return { name, path: out, time: t }
    })
    const found = extractColors(frames.map(f => f.path), { max: 5 })
    const cols = info.height > info.width ? 4 : 3
    const rows = Math.ceil(frames.length / cols)
    if (hasCli) {
      const W = 1440, gap = 16, pad = 28
      const tileW = Math.floor((W - pad * 2 - gap * (cols - 1)) / cols)
      const tileH = Math.round(tileW * info.height / info.width)
      const H = 152 + rows * tileH + (rows - 1) * gap + pad
      const swatches = found.map(c => `<span class="sw"><i style="background:${c.hex}"></i>${c.hex} ${c.share}%</span>`).join('')
      const tiles = frames.map((f, i) => `<div class="tile"><img src="assets/${f.name}" alt=""/><b>${i + 1} · ${formatClock(f.time)}</b></div>`).join('')
      const pace = cutTimes.length ? `${cutTimes.length} cuts · ~${round(info.duration / (cutTimes.length + 1), 1)}s/cut` : 'few/no hard cuts'
      const png = renderStaticScene(temp, { width: W, height: H }, {
        body: `<div class="wrap"><div class="top"><div><h1>${escapeHtml(basename(source))}</h1><p>${round(info.duration, 1)}s · ${info.width}×${info.height} (${shape}) · ${pace}</p></div><div class="sws">${swatches}</div></div>`
          + `<div class="grid" style="grid-template-columns:repeat(${cols},${tileW}px);grid-auto-rows:${tileH}px">${tiles}</div></div>`,
        css: `.wrap{position:absolute;inset:0;padding:${pad}px;background:#0d1017;color:#f3f5f8;font-family:"Readex Pro";box-sizing:border-box;display:flex;flex-direction:column;gap:18px}
        .top{display:flex;justify-content:space-between;align-items:center;gap:16px;min-height:92px}
        h1{margin:0;font:800 28px "Rubik"} .top p{margin:4px 0 0;color:#9aa4b4;font-size:19px}
        .sws{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end}
        .sw{display:inline-flex;align-items:center;gap:8px;padding:7px 12px;border-radius:10px;background:#171d27;font:600 16px "Rubik"}
        .sw i{width:20px;height:20px;border-radius:6px;border:1px solid rgba(255,255,255,.22)}
        .grid{display:grid;gap:${gap}px}.tile{position:relative;border-radius:12px;overflow:hidden;background:#171c26}
        .tile img{width:100%;height:100%;object-fit:cover;display:block}
        .tile b{position:absolute;left:10px;top:10px;padding:5px 10px;border-radius:8px;background:rgba(10,13,18,.82);color:#ffd54a;font:700 17px "Rubik"}`,
      }, ['rubik', 'readex'])
      ffmpeg(['-i', png, '-q:v', '3', sheetPath])
    } else {
      const inputs = frames.flatMap(f => ['-i', f.path])
      const chains = frames.map((_, i) => `[${i}:v]scale=360:-2:force_original_aspect_ratio=decrease[v${i}]`).join(';')
      const concat = frames.map((_, i) => `[v${i}]`).join('') + `concat=n=${frames.length}:v=1:a=0,tile=${cols}x${rows}:padding=8:color=0x0d1017`
      ffmpeg([...inputs, '-filter_complex', `${chains};${concat}`, '-frames:v', '1', '-q:v', '3', sheetPath])
    }
    const result = {
      kind: 'video', file: source, sheet: sheetPath, width: info.width, height: info.height, shape,
      duration: round(info.duration, 2), cuts: cutTimes.length,
      secondsPerCut: round(info.duration / (cutTimes.length + 1), 2),
      cutTimes, frames: times, colors: found,
      note: 'Measurements only. Open sheet.jpg and judge type, layout, pacing and mood by eye; learn the shape, never copy a brand, face or footage.',
    }
    writeFileSync(join(outDir, 'study.json'), JSON.stringify(result, null, 1) + '\n')
    console.log(JSON.stringify(result, null, 1))
  } finally { rmSync(temp, { recursive: true, force: true }) }
}

// ---------------------------------------------------------------------------
// Three complete contrast-verified looks
// ---------------------------------------------------------------------------

function parseSeedColors(raw) {
  if (!raw) return []
  return String(raw).split(/[\s,;|]+/).map(s => s.trim()).filter(Boolean).map(s => normalizeHex(s, '--colors'))
}

function makePalette({ polarity, baseHue, altHue, warmPaper = false, vividBg = false, satBoost = 0 }) {
  const h1 = ((baseHue % 360) + 360) % 360
  const h2 = ((altHue % 360) + 360) % 360
  if (polarity === 'dark') {
    const bg = vividBg ? hslToHex(h1, clamp(58 + satBoost, 48, 74), 16) : hslToHex(h1, 24, 7)
    const panel = vividBg ? hslToHex(h1, clamp(42 + satBoost, 32, 58), 11) : hslToHex(h1, 22, 13)
    const ink = warmPaper ? '#F8F2E7' : '#F6F8FB'
    const soft = ensureContrast(hslToHex(h1, 14, 74), [bg, panel], 5.2, true)
    const rawAccent = vividBg ? hslToHex(h2, clamp(86 + satBoost, 72, 95), 62) : hslToHex(h1, clamp(82 + satBoost, 66, 94), 60)
    const accent = ensureContrast(rawAccent, [bg, panel], 4.8, true)
    const accent2 = ensureContrast(hslToHex(vividBg ? h1 : h2, 76, 66), [bg, panel], 4.5, true)
    return { bg, panel, ink, soft, accent, accent2 }
  }
  const bg = warmPaper ? hslToHex(36, 42, 90) : hslToHex(h1, 18, 94)
  const panel = warmPaper ? '#FBF6EA' : '#FFFFFF'
  const ink = warmPaper ? '#221811' : hslToHex(h1, 24, 11)
  const soft = ensureContrast(warmPaper ? '#685645' : hslToHex(h1, 14, 38), [bg, panel], 4.8, false)
  const rawAccent = hslToHex(h1, clamp(76 + satBoost, 58, 90), 42)
  const accent = ensureContrast(rawAccent, [bg, panel], 4.6, false)
  const accent2 = ensureContrast(hslToHex(h2, 68, 42), [bg, panel], 4.5, false)
  return { bg, panel, ink, soft, accent, accent2 }
}

function buildLookSpec(def, { baseHue, altHue, name }) {
  const colors = makePalette({ polarity: def.polarity, baseHue, altHue, warmPaper: def.warmPaper, vividBg: def.vividBg, satBoost: def.satBoost })
  const capStyle = CAPTION_STYLES[def.caption]
  const capInk = capStyle.paper ? '#1C1A17' : '#FFFFFF'
  // word-highlight sets active word colour to #0b1014 on var(--accent); paper-strip sweeps marker under dark ink.
  const capAccent = capStyle.paper
    ? ensureContrast(hslToHex(hexToHsl(colors.accent)[0], 88, 68), ['#1C1A17'], 6.2, true)
    : ensureContrast(colors.accent, ['#0b0c0f', '#0b1014'], def.caption === 'word-highlight' ? 6.4 : 5.4, true)
  const boardBg = def.board === 'chalk' ? '#1E3A2C' : def.board === 'notebook' ? '#F8F2E2' : '#F5F6F8'
  const boardAccent = ensureContrast(colors.accent, [boardBg], 4.6, def.board === 'chalk')

  const [ah, as] = hexToHsl(colors.accent)
  const thumbBg = def.thumbLayout === 'strip'
    ? [colors.panel, colors.bg]
    : def.polarity === 'dark'
      ? [hslToHex(baseHue, clamp(as * 0.82, 42, 78), 32), hslToHex(baseHue, clamp(as * 0.75, 36, 70), 11)]
      : [hslToHex(baseHue, clamp(as * 0.78, 44, 78), 38), hslToHex(baseHue, clamp(as * 0.75, 38, 72), 14)]
  const thumbInk = def.thumbLayout === 'strip' ? ensureContrast(colors.ink, [colors.panel], 7.0, false) : '#FFFFFF'
  const thumbAccent = def.thumbLayout === 'strip'
    ? ensureContrast(colors.accent, [colors.panel], 4.5, false)
    : ensureContrast(colors.accent, [thumbBg[1], '#0A0D12'], 4.8, true)
  const thumbAccentInk = readableOn(thumbAccent)

  return checkLook({
    number: def.number,
    title: def.title,
    tagline: def.tagline,
    mood: def.mood,
    ...(name ? { name } : {}),
    display: def.display,
    body: def.body,
    colors,
    captions: { style: def.caption, long: def.longCaption, accent: capAccent, ink: capInk, y: 1000 },
    board: { theme: def.board, accent: boardAccent },
    thumbnail: {
      layout: def.thumbLayout,
      theme: def.thumbTheme,
      bg: thumbBg,
      ink: thumbInk,
      accent: thumbAccent,
      accentInk: thumbAccentInk,
      font: def.display,
    },
    scene: 'swiss-page',
    sceneShape: def.shape,
  })
}

const ARCHETYPES = {
  mixed: [
    { number: 1, title: 'هادي ونضيف', tagline: 'مرتّب وواضح للشرح والكلام للكاميرا', mood: 'calm', polarity: 'light', warmPaper: false, display: 'alexandria', body: 'readex', caption: 'word-highlight', longCaption: 'line-clean', board: 'white', thumbLayout: 'full', thumbTheme: 'dark', shape: 'circle', defaultHue: 174, hueShift: 0, altShift: 155, satBoost: 0 },
    { number: 2, title: 'جريء وسريع', tagline: 'تباين عالي وحضور قوي يلفت العين', mood: 'bold', polarity: 'dark', warmPaper: false, display: 'rubik', body: 'readex', caption: 'word-pop', longCaption: 'line-keyword', board: 'chalk', thumbLayout: 'side', thumbTheme: 'blue', shape: 'block', defaultHue: 14, hueShift: 18, altShift: 44, satBoost: 10 },
    { number: 3, title: 'دافي وورق', tagline: 'طعم ورق وكتابة قريبة من الناس', mood: 'warm', polarity: 'light', warmPaper: true, display: 'lalezar', body: 'playpen', caption: 'paper-strip', longCaption: 'line-cinema', board: 'notebook', thumbLayout: 'strip', thumbTheme: 'cream', shape: 'circle', defaultHue: 24, hueShift: -14, altShift: 34, satBoost: 4 },
  ],
  calm: [
    { number: 1, title: 'ستوديو نضيف', tagline: 'أبيض هادي وتفاصيل بسيطة', mood: 'calm', polarity: 'light', warmPaper: false, display: 'alexandria', body: 'readex', caption: 'word-highlight', longCaption: 'line-clean', board: 'white', thumbLayout: 'full', thumbTheme: 'dark', shape: 'circle', defaultHue: 196, hueShift: 0, altShift: 155, satBoost: -6 },
    { number: 2, title: 'كحلي رايق', tagline: 'خلفية غامقة هادية وكلام منوّر', mood: 'calm', polarity: 'dark', warmPaper: false, display: 'kufi', body: 'readex', caption: 'word-stack', longCaption: 'line-plate', board: 'chalk', thumbLayout: 'side', thumbTheme: 'blue', shape: 'block', defaultHue: 214, hueShift: 20, altShift: 165, satBoost: -4 },
    { number: 3, title: 'ورق كلاسيكي', tagline: 'وقور ودافي للحكاية والتحليل', mood: 'calm', polarity: 'light', warmPaper: true, display: 'amiri', body: 'readex', caption: 'paper-strip', longCaption: 'line-cinema', board: 'notebook', thumbLayout: 'strip', thumbTheme: 'cream', shape: 'circle', defaultHue: 162, hueShift: -18, altShift: 36, satBoost: -8 },
  ],
  bold: [
    { number: 1, title: 'باور وسريع', tagline: 'كلمة كلمة كبيرة وحركة سريعة', mood: 'bold', polarity: 'dark', warmPaper: false, display: 'rubik', body: 'alexandria', caption: 'word-pop', longCaption: 'line-keyword', board: 'chalk', thumbLayout: 'side', thumbTheme: 'dark', shape: 'block', defaultHue: 12, hueShift: 0, altShift: 44, satBoost: 12 },
    { number: 2, title: 'بوستر صريح', tagline: 'أبيض وأسود صريح ولون واحد فاقع', mood: 'bold', polarity: 'light', warmPaper: false, display: 'alexandria', body: 'rubik', caption: 'word-stack', longCaption: 'line-keyword', board: 'white', thumbLayout: 'full', thumbTheme: 'red', shape: 'circle', defaultHue: 226, hueShift: 22, altShift: 175, satBoost: 12 },
    { number: 3, title: 'طاقة وألوان', tagline: 'خلفية ملوّنة غنية وكلام تقيل', mood: 'bold', polarity: 'dark', vividBg: true, warmPaper: false, display: 'lalezar', body: 'rubik', caption: 'paper-strip', longCaption: 'line-plate', board: 'notebook', thumbLayout: 'strip', thumbTheme: 'yellow', shape: 'circle', defaultHue: 350, hueShift: -16, altShift: 48, satBoost: 12 },
  ],
  warm: [
    { number: 1, title: 'ورق وكشكول', tagline: 'ورق كريمي وخط قريب ومريح', mood: 'warm', polarity: 'light', warmPaper: true, display: 'lalezar', body: 'playpen', caption: 'paper-strip', longCaption: 'line-cinema', board: 'notebook', thumbLayout: 'strip', thumbTheme: 'cream', shape: 'circle', defaultHue: 18, hueShift: 0, altShift: 40, satBoost: 0 },
    { number: 2, title: 'حكواتي دافي', tagline: 'قهوة غامقة ولمسة دهبي هادية', mood: 'warm', polarity: 'dark', warmPaper: true, display: 'amiri', body: 'readex', caption: 'word-highlight', longCaption: 'line-cinema', board: 'chalk', thumbLayout: 'full', thumbTheme: 'dark', shape: 'block', defaultHue: 28, hueShift: 16, altShift: 44, satBoost: 2 },
    { number: 3, title: 'ستوديو دافي', tagline: 'فاتح وناعم مع حضور مريح', mood: 'warm', polarity: 'light', warmPaper: false, display: 'alexandria', body: 'playpen', caption: 'word-stack', longCaption: 'line-clean', board: 'white', thumbLayout: 'side', thumbTheme: 'red', shape: 'block', defaultHue: 14, hueShift: -14, altShift: 158, satBoost: 0 },
  ],
}

const hueDist = (a, b) => { const d = Math.abs((((a - b) % 360) + 360) % 360); return d > 180 ? 360 - d : d }

/** Generates three clearly distinct, contrast-passing looks from optional seed colours and mood. */
export function buildThreeLooks({ colors = [], mood = null, name = '' } = {}) {
  if (mood && !MOODS.includes(mood)) throw new UserError(`--mood takes ${MOODS.join(', ')}`)
  const seeds = colors.map(c => normalizeHex(c))
  const list = ARCHETYPES[mood || 'mixed']
  return list.map((def, i) => {
    let baseHue = def.defaultHue
    let altHue = baseHue + def.altShift
    if (seeds.length === 1) {
      baseHue = hexToHsl(seeds[0])[0] + def.hueShift
      altHue = baseHue + def.altShift
    } else if (seeds.length === 2) {
      const [h0, h1] = seeds.map(s => hexToHsl(s)[0])
      if (i === 0) { baseHue = h0; altHue = h1 }
      else if (i === 1) { baseHue = h1; altHue = h0 }
      else {
        // Third look shifts the warmer of the two brand hues toward rich terracotta/amber so all three accents stand apart.
        const warm = hueDist(h1, 24) <= hueDist(h0, 24) ? h1 : h0
        const cool = warm === h1 ? h0 : h1
        baseHue = warm + (hueDist(warm, 28) < 16 ? 16 : (warm < 28 || warm > 208 ? 18 : -18))
        altHue = cool
      }
    } else if (seeds.length >= 3) {
      baseHue = hexToHsl(seeds[i % seeds.length])[0]
      altHue = hexToHsl(seeds[(i + 1) % seeds.length])[0]
    }
    return buildLookSpec(def, { baseHue, altHue, name })
  })
}

// ---------------------------------------------------------------------------
// Sheet rendering: 4 real pieces per column x 3 columns in ONE visual sheet
// ---------------------------------------------------------------------------

const STUDIO_BG_CSS = `radial-gradient(64% 48% at 24% 26%, rgba(255, 198, 134, .22), transparent 68%), radial-gradient(70% 60% at 82% 24%, rgba(74, 134, 152, .28), transparent 72%), linear-gradient(175deg, #1b222c 0%, #10151d 55%, #0c1016 100%)`
const BASE_HOST = `<!doctype html>
<html lang="ar"><head><meta charset="UTF-8" /><meta name="viewport" content="width=WIDE, height=TALL" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>html,body{margin:0;width:WIDEpx;height:TALLpx;overflow:hidden;background:#0d1017}.backdrop{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 20%}.studio{position:absolute;inset:0;background:${STUDIO_BG_CSS}}</style></head>
<body><div id="root" data-composition-id="main" data-start="0" data-duration="DUR" data-width="WIDE" data-height="TALL">
BG
MOUNTS
</div><script>window.__timelines["main"] = gsap.timeline({ paused: true });</script></body></html>\n`

const SAMPLE_WORDS = {
  words: [
    { text: 'ابدأ', start: 0.1, end: 0.55 },
    { text: 'في', start: 0.55, end: 0.9 },
    { text: '3', start: 0.9, end: 1.25 },
    { text: 'خطوات', start: 1.25, end: 2.3 },
  ],
}

const cutoutModelPath = () => join(process.env.HYPERFRAMES_CACHE_DIR || join(homedir(), '.cache', 'hyperframes'), 'background-removal', 'models', 'u2net_human_seg.onnx')

async function snapshotOne(dir, at) {
  const shots = join(dir, 'shots')
  rmSync(shots, { recursive: true, force: true })
  await runCliAsync(['snapshot', dir, '--at', String(at), '--no-end', '-o', shots])
  const png = readdirSync(shots).find(f => f.endsWith('.png'))
  if (!png) throw new UserError('Preview piece did not render.')
  return join(shots, png)
}

async function buildCaptionPieces(temp, looks, photoPath) {
  const wordsFile = join(temp, 'words.json')
  writeFileSync(wordsFile, JSON.stringify(SAMPLE_WORDS, null, 1) + '\n')
  const bgTag = photoPath
    ? '<img id="bg-photo" class="clip backdrop" src="assets/photo.jpg" alt="" data-start="0" data-duration="4" data-track-index="0" />'
    : '<div id="bg-studio" class="clip studio" data-start="0" data-duration="4" data-track-index="0"></div>'

  // Each look gets its own isolated project so composition variables (--accent, --ink) never bleed across looks.
  return Promise.all(looks.map(async (look, i) => {
    const dir = join(temp, `cap-${i + 1}`)
    mkdirSync(join(dir, 'assets'), { recursive: true })
    if (photoPath) copyFileSync(photoPath, join(dir, 'assets', 'photo.jpg'))
    writeFileSync(join(dir, 'hyperframes.json'), '{}\n')
    writeFileSync(join(dir, 'index.html'), BASE_HOST.replaceAll('WIDE', '1080').replaceAll('TALL', '1920').replaceAll('DUR', '4').replace('BG', bgTag).replace('MOUNTS', ''))
    writeFileSync(join(dir, 'look.json'), JSON.stringify(look, null, 1) + '\n')
    const built = JSON.parse(run(process.execPath, [CAPTIONS_CLI, 'build', wordsFile, '--project', dir, '--keywords', 'خطوات']).stdout)
    writeFileSync(join(dir, 'index.html'), BASE_HOST.replaceAll('WIDE', '1080').replaceAll('TALL', '1920').replaceAll('DUR', '4').replace('BG', bgTag).replace('MOUNTS', built.mount))
    return snapshotOne(dir, 1.75)
  }))
}

async function buildCardPieces(temp, looks, photoPath, { name, job }) {
  const sample = loadSample('idea-card')
  const kicker = job && [...job].length <= 24 ? job : (name && [...name].length <= 24 ? name : 'الخطوة الأولى')
  const bgTag = photoPath
    ? '<img id="bg-photo" class="clip backdrop" src="assets/photo.jpg" alt="" data-start="0" data-duration="4" data-track-index="0" />'
    : '<div id="bg-studio" class="clip studio" data-start="0" data-duration="4" data-track-index="0"></div>'

  return Promise.all(looks.map(async (look, i) => {
    const dir = join(temp, `card-${i + 1}`)
    mkdirSync(join(dir, 'assets'), { recursive: true })
    if (photoPath) copyFileSync(photoPath, join(dir, 'assets', 'photo.jpg'))
    writeFileSync(join(dir, 'hyperframes.json'), '{}\n')
    writeFileSync(join(dir, 'index.html'), BASE_HOST.replaceAll('WIDE', '1080').replaceAll('TALL', '1920').replaceAll('DUR', '4').replace('BG', bgTag).replace('MOUNTS', ''))
    const project = openProject(dir)
    const { mount } = drawShot(project, sample, {
      id: 'shot-01', start: 0, length: 4,
      set: { kicker, text: 'خلّي كل فيديو يشبهك' },
    }, { look, words: null })
    mountScenes(project, [mount], 4, /compositions\/shot-/)
    return snapshotOne(dir, 1.4)
  }))
}

async function buildFullScenes(temp, looks, { name, job }) {
  const sample = loadSample('swiss-page')
  const sideLabel = name || job || 'ستايلك إنت'
  return Promise.all(looks.map(async (look, i) => {
    const dir = join(temp, `scene-${i + 1}`)
    mkdirSync(join(dir, 'assets'), { recursive: true })
    writeFileSync(join(dir, 'hyperframes.json'), '{}\n')
    writeFileSync(join(dir, 'index.html'), BASE_HOST.replaceAll('WIDE', '1920').replaceAll('TALL', '1080').replaceAll('DUR', '5').replace('BG', '').replace('MOUNTS', ''))
    const project = openProject(dir)
    const { mount } = drawShot(project, sample, {
      id: 'shot-01', start: 0, length: 5,
      set: { lines: 'خطوة | صغيرة | كل يوم', section: 'القاعدة', index: `0${i + 1}`, side: sideLabel, shape: look.sceneShape || 'circle' },
    }, { look, words: null })
    mountScenes(project, [mount], 5, /compositions\/shot-/)
    return snapshotOne(dir, 3.6)
  }))
}

async function buildCovers(temp, looks, photoPath) {
  const canvas = THUMB_SIZES.youtube
  const title = splitTitle('3 خطوات | تفرق معاك', '3 خطوات')
  const shared = join(temp, 'cover-shared')
  mkdirSync(shared, { recursive: true })

  let image = null
  let framePath = null
  let cutPath = null
  let face = null
  let blurredPath = null
  if (photoPath) {
    const info = probeMedia(photoPath)
    framePath = join(shared, info.alpha ? 'photo.png' : 'photo.jpg')
    if (info.alpha) ffmpeg(['-i', photoPath, '-frames:v', '1', '-pix_fmt', 'rgba', framePath])
    else ffmpeg(['-i', photoPath, '-frames:v', '1', '-q:v', '2', framePath])
    image = probeMedia(framePath)
    const needsCut = looks.some(look => THUMB_LAYOUTS[look.thumbnail.layout]?.needsPerson)
    if (info.alpha) cutPath = framePath
    else if (needsCut && existsSync(cutoutModelPath())) {
      const target = join(shared, 'person.png')
      const res = spawnSync(process.execPath, [cliPath(), 'remove-background', framePath, '-o', target, '--json'], { encoding: 'utf8', windowsHide: true })
      if (res.status === 0 && existsSync(target)) cutPath = target
    }
    if (cutPath) {
      const w = 270, h = Math.max(2, Math.round(image.height * w / image.width))
      const { stdout } = ffmpeg(['-i', cutPath, '-vf', `alphaextract,scale=${w}:${h},format=gray`, '-frames:v', '1', '-f', 'rawvideo', '-'], { encoding: null })
      const found = headFromAlpha(stdout, w, h)
      if (found) {
        const k = image.width / w
        face = Object.fromEntries(Object.entries(found).map(([k2, v]) => [k2, v * k]))
      }
    }
    if (!face) face = { x: image.width * 0.5, y: image.height * 0.34, head: Math.min(image.width, image.height) * 0.3 }
    blurredPath = join(shared, 'blur.jpg')
    const coverFilter = `scale=${canvas.width}:${canvas.height}:force_original_aspect_ratio=increase,crop=${canvas.width}:${canvas.height},gblur=sigma=60,eq=brightness=-0.18`
    ffmpeg(['-i', framePath, '-frames:v', '1', '-vf', coverFilter, '-q:v', '3', blurredPath])
  }

  return Promise.all(looks.map(async (look, i) => {
    const dir = join(temp, `cover-${i + 1}`)
    mkdirSync(join(dir, 'assets'), { recursive: true })
    writeFileSync(join(dir, 'hyperframes.json'), '{}\n')
    const th = look.thumbnail
    const wantCut = Boolean(THUMB_LAYOUTS[th.layout]?.needsPerson)
    const layout = photoPath ? (wantCut && cutPath && face?.bottom ? th.layout : (wantCut ? 'full' : th.layout)) : 'top'
    let person = null, photo = null, backdrop = null
    if (photoPath && THUMB_LAYOUTS[layout].needsPerson && cutPath) {
      copyFileSync(cutPath, join(dir, 'assets', 'person.png'))
      const place = placePerson(layout, 'youtube', image, face, false)
      const k = place.width / image.width
      person = { src: 'assets/person.png', place, glow: { x: Math.round(place.left + face.x * k), y: Math.round(place.top + face.y * k) } }
    } else if (photoPath) {
      const name = basename(framePath)
      copyFileSync(framePath, join(dir, 'assets', name))
      const place = placePhoto(layout, 'youtube', image, face, false)
      photo = { src: `assets/${name}`, place }
      if (place.framed) { copyFileSync(blurredPath, join(dir, 'assets', 'blur.jpg')); backdrop = 'assets/blur.jpg' }
    }
    const fontName = th.font || look.display || 'rubik'
    const font = { family: FONTS[fontName].family, weight: Number(FONTS[fontName].weight.split(' ').at(-1)) || 700 }
    const colors = { bg: th.bg, ink: th.ink, accent: th.accent, accentInk: th.accentInk }
    const scene = composeCover({ layout, size: 'youtube', colors, font, title, person, photo, backdrop, mirrored: false })
    const centerCss = !photoPath ? '\n    .title { top: 140px !important; height: 440px !important; justify-content: center !important; }' : ''
    const project = { dir, width: canvas.width, height: canvas.height, html: '', vertical: false }
    const { mount } = writeScene(project, {
      id: 'cover', start: 0, duration: 1, track: 1,
      body: scene.body, script: scene.script,
      faces: [`${FONTS[fontName].weight.split(' ').at(-1)} 100px "${FONTS[fontName].family}"`],
      css: `${useFonts(project, [fontName])}\n    ${scene.css}${centerCss}`,
    })
    writeFileSync(join(dir, 'index.html'), BASE_HOST.replaceAll('WIDE', String(canvas.width)).replaceAll('TALL', String(canvas.height)).replaceAll('DUR', '1').replace('BG', '').replace('MOUNTS', mount))
    return snapshotOne(dir, 0.5)
  }))
}

function renderLooksSheet(temp, looks, pieces, { name, job, seedColors, outFile, width, hasPhoto }) {
  const dir = join(temp, 'sheet')
  mkdirSync(join(dir, 'assets'), { recursive: true })
  const asset = (src, target) => { copyFileSync(src, join(dir, 'assets', target)); return `assets/${target}` }
  const cols = looks.map((look, i) => {
    const cap = asset(pieces.captions[i], `cap-${i + 1}.png`)
    const card = asset(pieces.cards[i], `card-${i + 1}.png`)
    const scene = asset(pieces.scenes[i], `scene-${i + 1}.png`)
    const cover = asset(pieces.covers[i], `cover-${i + 1}.png`)
    const swatches = ['bg', 'panel', 'ink', 'accent', 'accent2'].map(k => `<i title="${k}" style="background:${look.colors[k]}"></i>`).join('')
    const badgeInk = readableOn(look.colors.accent)
    const capLabel = CAPTION_STYLES[look.captions.style]?.title || look.captions.style
    const boardLabel = BOARD_TITLES[look.board.theme] || look.board.theme
    const fontLabel = `${FONTS[look.display].family} + ${FONTS[look.body].family}`
    return `<section class="col" style="--col-accent:${look.colors.accent}">
      <header class="col-head">
        <div class="col-top">
          <span class="num" style="background:${look.colors.accent};color:${badgeInk}">${look.number}</span>
          <div class="col-title"><h2>${escapeHtml(look.title)}</h2><p>${escapeHtml(look.tagline)}</p></div>
        </div>
        <div class="palette"><div class="swatches">${swatches}</div><bdi class="hex">${look.colors.accent}</bdi></div>
        <div class="meta">
          <div class="chip"><b>الخط</b><bdi>${escapeHtml(fontLabel)}</bdi></div>
          <div class="chip-row">
            <div class="chip"><b>الكابشن</b><span>${escapeHtml(capLabel)}</span></div>
            <div class="chip"><b>السبورة</b><span>${escapeHtml(boardLabel)}</span></div>
          </div>
        </div>
      </header>
      <div class="slot"><div class="slot-label"><span>الكابشن</span><small>${escapeHtml(capLabel)}</small></div><figure class="piece tall-cap"><img src="${cap}" alt=""/></figure></div>
      <div class="slot"><div class="slot-label"><span>كارت فكرة</span><small>على الفيديو</small></div><figure class="piece tall-card"><img src="${card}" alt=""/></figure></div>
      <div class="slot"><div class="slot-label"><span>مشهد كامل</span><small>خط ${escapeHtml(FONTS[look.display].family)}</small></div><figure class="piece wide-box"><img src="${scene}" alt=""/></figure></div>
      <div class="slot"><div class="slot-label"><span>الغلاف</span><small>يوتيوب وريلز</small></div><figure class="piece wide-box"><img src="${cover}" alt=""/></figure></div>
    </section>`
  }).join('\n')

  const headline = name ? escapeHtml(name) : 'ستايلك إنت'
  const subtitle = job ? escapeHtml(job) : '3 اختيارات كاملة بنفس ألوانك — اختار رقم واحد ونكمل عليه'
  const seedsHtml = seedColors.length
    ? `<div class="seeds"><span>ألوانك</span>${seedColors.slice(0, 4).map(c => `<i style="background:${c}"></i>`).join('')}</div>` : ''

  const capH = hasPhoto ? 552 : 250
  const cardH = hasPhoto ? 458 : 226
  const W = 1800, H = hasPhoto ? 2160 : 1626
  const png = renderStaticScene(dir, { width: W, height: H }, {
    body: `<div class="board">
      <div class="header">
        <div class="brand"><h1>${headline}</h1><p>${subtitle}</p></div>
        <div class="right-meta">${seedsHtml}<div class="pick">اختار رقم <b>1</b> أو <b>2</b> أو <b>3</b></div></div>
      </div>
      <div class="grid">${cols}</div>
    </div>`,
    css: `.board{position:absolute;inset:0;padding:34px 36px 36px;box-sizing:border-box;direction:rtl;color:#f4f6fa;font-family:"Readex Pro";background:radial-gradient(75% 42% at 50% 0%,rgba(98,216,207,.13),transparent 62%),#0b0e14;display:flex;flex-direction:column;gap:22px}
    .header{display:flex;justify-content:space-between;align-items:center;gap:24px;padding:0 6px}
    .brand h1{margin:0;font:900 46px/1.15 "Alexandria"}
    .brand p{margin:6px 0 0;font:500 22px/1.35 "Readex Pro";color:#9aa5b6}
    .right-meta{display:flex;align-items:center;gap:14px}
    .seeds{display:flex;align-items:center;gap:8px;padding:10px 16px;border-radius:999px;background:#141a24;border:1px solid rgba(255,255,255,.09);font:600 18px "Readex Pro";color:#c5cfde}
    .seeds i{width:22px;height:22px;border-radius:50%;border:2px solid rgba(255,255,255,.24)}
    .pick{padding:11px 22px;border-radius:999px;background:rgba(98,216,207,.14);border:1px solid rgba(98,216,207,.35);color:#8be9e1;font:700 21px "Readex Pro"}
    .pick b{color:#ffffff;font-family:"Rubik";margin:0 3px}
    .grid{flex:1;display:grid;grid-template-columns:repeat(3,1fr);gap:24px;min-height:0}
    .col{background:#121721;border-radius:26px;padding:18px;border:1px solid rgba(255,255,255,.09);border-top:5px solid var(--col-accent);display:flex;flex-direction:column;gap:14px;box-shadow:0 24px 48px rgba(0,0,0,.38);box-sizing:border-box}
    .col-head{display:flex;flex-direction:column;gap:11px;height:186px;box-sizing:border-box}
    .col-top{display:flex;align-items:center;gap:14px}
    .num{flex:none;width:54px;height:54px;border-radius:16px;display:grid;place-items:center;font:900 32px/1 "Rubik";box-shadow:0 8px 18px rgba(0,0,0,.3)}
    .col-title{min-width:0}
    .col-title h2{margin:0;font:800 29px/1.2 "Alexandria";color:#ffffff}
    .col-title p{margin:3px 0 0;font:400 16px/1.3 "Readex Pro";color:#95a0b2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .palette{display:flex;align-items:center;gap:10px}
    .swatches{flex:1;display:grid;grid-template-columns:repeat(5,1fr);height:26px;border-radius:10px;overflow:hidden;border:1px solid rgba(255,255,255,.16)}
    .hex{font:700 16px/1 "Rubik";color:#cfd7e3;background:#1a2130;padding:6px 10px;border-radius:8px;direction:ltr}
    .meta{display:flex;flex-direction:column;gap:7px}
    .chip-row{display:grid;grid-template-columns:1fr 1fr;gap:7px}
    .chip{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#1a2130;padding:6px 12px;border-radius:9px;font-size:15px;color:#dce3ee;white-space:nowrap;overflow:hidden}
    .chip b{color:#7f8da3;font-weight:600}
    .chip bdi{direction:ltr;font-family:"Rubik";font-weight:600;font-size:14.5px;overflow:hidden;text-overflow:ellipsis}
    .slot{display:flex;flex-direction:column;gap:6px}
    .slot-label{display:flex;justify-content:space-between;align-items:baseline;padding:0 4px}
    .slot-label span{font:700 16px/1.2 "Readex Pro";color:#d8e0ec}
    .slot-label small{font:500 14px/1.2 "Readex Pro";color:#7f8da3}
    .piece{position:relative;margin:0;border-radius:16px;overflow:hidden;background:#0a0d13;border:1px solid rgba(255,255,255,.09);box-shadow:0 10px 24px rgba(0,0,0,.32)}
    .piece img{display:block;width:100%;height:100%;object-fit:cover}
    .tall-cap{height:${capH}px}.tall-cap img{object-position:50% ${hasPhoto ? '15%' : '62%'}}
    .tall-card{height:${cardH}px}.tall-card img{object-position:50% ${hasPhoto ? '10%' : '45%'}}
    .wide-box{height:292px}.wide-box img{object-position:50% 50%}`,
  }, ['alexandria', 'rubik', 'readex'])

  mkdirSync(dirname(outFile), { recursive: true })
  const scale = width && width < W ? ['-vf', `scale=${width}:-2:flags=lanczos`] : []
  ffmpeg(['-i', png, ...scale, '-q:v', '6', outFile])
  if (width <= 1200 && statSync(outFile).size >= 195_000) ffmpeg(['-i', png, ...scale, '-q:v', '7', outFile])
}

async function looksCmd(args) {
  const { values } = options(args, {
    photo: { type: 'string' }, logo: { type: 'string' }, colors: { type: 'string' },
    name: { type: 'string' }, job: { type: 'string' }, mood: { type: 'string' },
    out: { type: 'string', short: 'o' }, width: { type: 'string', default: '1500' },
  })
  if (values.photo && !existsSync(values.photo)) throw new UserError(`Photo not found: ${values.photo}`)
  if (values.logo && !existsSync(values.logo)) throw new UserError(`Logo not found: ${values.logo}`)
  let seedColors = parseSeedColors(values.colors)
  if (!seedColors.length && values.logo) seedColors = extractColors([values.logo], { max: 3 }).map(c => c.hex)
  const looks = buildThreeLooks({ colors: seedColors, mood: values.mood || null, name: values.name || '' })

  const drafts = join(presetsHome(), '.drafts')
  mkdirSync(drafts, { recursive: true })
  const outFile = resolve(values.out || join(drafts, 'looks.jpg'))
  const width = Math.min(1800, Math.max(600, Number(values.width) || 1500))
  const photoPath = values.photo ? resolve(values.photo) : null

  const temp = mkdtempSync(join(tmpdir(), 'style-looks-'))
  try {
    const captions = await buildCaptionPieces(temp, looks, photoPath)
    const cards = await buildCardPieces(temp, looks, photoPath, { name: values.name || '', job: values.job || '' })
    const scenes = await buildFullScenes(temp, looks, { name: values.name || '', job: values.job || '' })
    const covers = await buildCovers(temp, looks, photoPath)
    renderLooksSheet(temp, looks, { captions, cards, scenes, covers }, { name: values.name || '', job: values.job || '', seedColors, outFile, width, hasPhoto: Boolean(photoPath) })
  } finally { rmSync(temp, { recursive: true, force: true }) }

  const draftFile = join(drafts, 'looks.json')
  writeFileSync(draftFile, JSON.stringify({
    created: new Date().toISOString(),
    name: values.name || '', job: values.job || '', mood: values.mood || '',
    logo: values.logo ? resolve(values.logo) : '',
    photo: photoPath || '',
    seedColors, sheet: outFile, looks,
  }, null, 1) + '\n')

  console.log(JSON.stringify({
    sheet: outFile,
    draft: draftFile,
    looks: looks.map(l => ({
      number: l.number, title: l.title, mood: l.mood,
      fonts: `${l.display}/${l.body}`, captions: l.captions.style, board: l.board.theme,
      accent: l.colors.accent, colors: l.colors,
    })),
    next: 'Open the sheet, check every column, then show it and save the chosen number with: style save <1|2|3> --as "<name>"',
  }, null, 1))
}

// ---------------------------------------------------------------------------
// Personal library: save, use, list, edit
// ---------------------------------------------------------------------------

function modulesRoot() { return join(presetsHome(), 'modules') }

function renderModuleMarkdown(look, { who = '', audience = '', rules = [] } = {}) {
  const displayName = look.name || look.slug
  const lines = [
    `# ${displayName}`,
    '',
    `- Slug: \`${look.slug}\``,
    `- Who: ${who || 'Not noted yet'}`,
    `- Audience: ${audience || 'Not noted yet'}`,
    `- Mood: ${look.mood || 'custom'}${look.title ? ` (${look.title})` : ''}`,
    `- Look file: [look.json](look.json)`,
    ...(look.logo ? [`- Logo: [${basename(look.logo)}](${look.logo})`] : []),
    '',
    '<!-- visual-system:start -->',
    '## What stays fixed',
    '',
    `- Palette: bg \`${look.colors.bg}\` · panel \`${look.colors.panel}\` · ink \`${look.colors.ink}\` · soft \`${look.colors.soft}\` · accent \`${look.colors.accent}\` · accent2 \`${look.colors.accent2}\``,
    `- Type: display \`${look.display}\` (${FONTS[look.display].family}) · body \`${look.body}\` (${FONTS[look.body].family})`,
    `- Captions: \`${look.captions.style}\` (long: \`${look.captions.long || 'line-clean'}\`), accent \`${look.captions.accent}\`, ink \`${look.captions.ink}\`, y \`${look.captions.y ?? 1000}\``,
    `- Explain board: \`${look.board.theme}\`, accent \`${look.board.accent}\``,
    `- Thumbnail: layout \`${look.thumbnail.layout}\`, accent \`${look.thumbnail.accent}\`, font \`${look.thumbnail.font || look.display}\``,
    '- Card shape and sound mood: keep the same card geometry and sound density across videos.',
    '<!-- visual-system:end -->',
    '',
    '## What changes from video to video',
    '',
    '- Full-screen scenes and beat types (rotate between episodes so every video feels fresh)',
    '- Pictures, screenshots and B-roll (fit the current topic; never repeat the same filler)',
    '- Shot order, opening hooks and pacing within the creator\'s style',
    '- Headlines, numbers and coloured keywords for the current script',
    '',
    '## Rules and corrections',
    '',
    ...(rules.length ? rules.map(r => `- ${r}`) : ['- No corrections recorded yet. Add every preference the creator states in their own words.']),
    '',
  ]
  return lines.join('\n')
}

function updateModuleMarkdown(moduleFile, look, note) {
  if (!existsSync(moduleFile)) {
    writeFileSync(moduleFile, renderModuleMarkdown(look, { rules: note ? [`«${note}»`] : [] }))
    return
  }
  let text = readFileSync(moduleFile, 'utf8')
  const fresh = renderModuleMarkdown(look)
  const block = /<!-- visual-system:start -->[\s\S]*?<!-- visual-system:end -->/.exec(fresh)[0]
  if (/<!-- visual-system:start -->[\s\S]*?<!-- visual-system:end -->/.test(text)) {
    text = text.replace(/<!-- visual-system:start -->[\s\S]*?<!-- visual-system:end -->/, block)
  }
  if (note) {
    text = text.replace(/- No corrections recorded yet\.[^\n]*\n?/, '')
    if (!/## Rules and corrections/.test(text)) text = `${text.trimEnd()}\n\n## Rules and corrections\n\n`
    const sep = /## Rules and corrections\s*$/.test(text) ? '\n\n' : '\n'
    text = `${text.trimEnd()}${sep}- «${note}»\n`
  }
  writeFileSync(moduleFile, text)
}

function findSavedStyle(query) {
  const root = modulesRoot()
  if (!query) throw new UserError('Give a saved style name. "style list" shows them.')
  const raw = String(query).trim()
  const lower = raw.toLowerCase()
  const bySlug = slugOf(raw)
  const entries = existsSync(root)
    ? readdirSync(root).filter(dir => existsSync(join(root, dir, 'look.json'))).sort()
    : []
  if (!entries.length) throw new UserError(`No saved styles yet in ${root}. Create one with: style looks`)
  const loaded = entries.map(dir => ({ dir, path: join(root, dir), look: checkLook(readJson(join(root, dir, 'look.json'))) }))
  const exact = loaded.filter(item => item.dir.toLowerCase() === lower || item.dir.toLowerCase() === bySlug
    || String(item.look.slug ?? '').toLowerCase() === lower
    || String(item.look.name ?? '').trim().toLowerCase() === lower)
  if (exact.length === 1) return exact[0]
  if (exact.length > 1) throw new UserError(`More than one style matches "${query}": ${exact.map(i => i.dir).join(', ')}. Name the exact slug.`)
  throw new UserError(`No saved style called "${query}". Saved: ${loaded.map(i => `${i.dir} (${i.look.name || i.dir})`).join(', ')}`)
}

function saveCmd(args) {
  const { values, positionals: [pick] } = options(args, {
    as: { type: 'string' }, from: { type: 'string' }, who: { type: 'string' },
    audience: { type: 'string' }, rules: { type: 'string' }, logo: { type: 'string' }, slug: { type: 'string' },
  })
  const n = Number(pick)
  if (![1, 2, 3].includes(n) || !values.as) throw new UserError('Usage: style save <1|2|3> --as <name> [--who "..."] [--audience "..."]')
  const draftPath = resolve(values.from || join(presetsHome(), '.drafts', 'looks.json'))
  if (!existsSync(draftPath)) throw new UserError('No looks waiting to be saved. Run "style looks" first, then "style save <1|2|3> --as <name>".')
  const draft = readJson(draftPath)
  const chosen = draft.looks?.[n - 1]
  if (!chosen) throw new UserError(`Look ${n} is not in ${draftPath}`)

  const slug = values.slug ? slugOf(values.slug) : slugOf(values.as)
  const targetDir = join(modulesRoot(), slug)
  mkdirSync(targetDir, { recursive: true })

  let logoRel = ''
  const logoSrc = values.logo ? resolve(values.logo) : (draft.logo && existsSync(draft.logo) ? draft.logo : '')
  if (values.logo && !existsSync(logoSrc)) throw new UserError(`Logo not found: ${values.logo}`)
  if (logoSrc) {
    mkdirSync(join(targetDir, 'assets'), { recursive: true })
    const ext = extname(logoSrc).toLowerCase() || '.png'
    copyFileSync(logoSrc, join(targetDir, 'assets', `logo${ext}`))
    logoRel = `assets/logo${ext}`
  }

  const saved = checkLook({
    ...chosen,
    name: values.as.trim(),
    slug,
    ...(logoRel ? { logo: logoRel } : {}),
  })
  delete saved.number
  const lookFile = join(targetDir, 'look.json')
  const moduleFile = join(targetDir, 'MODULE.md')
  writeFileSync(lookFile, JSON.stringify(saved, null, 1) + '\n')
  const rules = values.rules ? values.rules.split(/\s*[|؛;]\s*/).map(s => s.trim()).filter(Boolean) : []
  writeFileSync(moduleFile, renderModuleMarkdown(saved, { who: values.who || draft.job || '', audience: values.audience || '', rules }))

  console.log(JSON.stringify({
    saved: saved.name, slug, dir: targetDir, look: lookFile, module: moduleFile,
    ...(logoRel ? { logo: join(targetDir, logoRel) } : {}),
  }, null, 1))
}

function useCmd(args) {
  const { values, positionals: [name] } = options(args, { project: { type: 'string', default: '.' } })
  if (!name) throw new UserError('Usage: style use <name> --project <dir>')
  const found = findSavedStyle(name)
  const projectDir = resolve(values.project)
  if (!existsSync(projectDir)) throw new UserError(`Project folder not found: ${projectDir}`)
  const targetLook = join(projectDir, 'look.json')
  writeFileSync(targetLook, JSON.stringify(found.look, null, 1) + '\n')

  let copiedLogo = null
  if (found.look.logo) {
    const src = join(found.path, found.look.logo)
    if (existsSync(src)) {
      const dst = join(projectDir, found.look.logo)
      mkdirSync(dirname(dst), { recursive: true })
      copyFileSync(src, dst)
      copiedLogo = dst
    }
  }
  console.log(JSON.stringify({
    name: found.look.name || found.dir, slug: found.dir, look: targetLook,
    logo: copiedLogo, module: join(found.path, 'MODULE.md'),
  }, null, 1))
}

function listCmd(args) {
  const { values } = options(args, { json: { type: 'boolean', default: false } })
  const root = modulesRoot()
  const entries = existsSync(root)
    ? readdirSync(root).filter(dir => existsSync(join(root, dir, 'look.json'))).sort()
    : []
  const items = entries.map(dir => {
    const look = checkLook(readJson(join(root, dir, 'look.json')))
    return { slug: dir, name: look.name || dir, mood: look.mood || '', display: look.display, body: look.body, captions: look.captions?.style || '', board: look.board?.theme || '', accent: look.colors?.accent || '', dir: join(root, dir) }
  })
  if (values.json) return console.log(JSON.stringify({ home: presetsHome(), styles: items }, null, 1))
  if (!items.length) return console.log(`No saved styles yet in ${presetsHome()}. Create one with: style looks`)
  for (const item of items) {
    console.log(`${item.slug.padEnd(18)} ${item.name}  |  ${item.display}/${item.body}  |  ${item.captions}  |  ${item.board}  |  ${item.accent}${item.mood ? `  (${MOOD_TITLES[item.mood] || item.mood})` : ''}`)
  }
}

function editCmd(args) {
  const { values, positionals: [name, ...edits] } = options(args, {
    note: { type: 'string' }, logo: { type: 'string' }, project: { type: 'string' },
  })
  if (!name || (!edits.length && !values.note && !values.logo)) {
    throw new UserError('Usage: style edit <name> key=value ... (e.g. accent=#E4572E captions=word-pop display=rubik board=chalk)')
  }
  const found = findSavedStyle(name)
  const look = structuredClone(found.look)
  look.colors ||= {}
  look.captions = typeof look.captions === 'string' ? { style: look.captions } : (look.captions || {})
  look.board = typeof look.board === 'string' ? { theme: look.board } : (look.board || {})
  look.thumbnail ||= {}

  const changed = []
  let inlineNote = values.note || ''

  for (const pair of edits) {
    const at = pair.indexOf('=')
    if (at < 1) throw new UserError(`Edits look like key=value, not "${pair}"`)
    const key = pair.slice(0, at).trim()
    const val = pair.slice(at + 1).trim()
    if (COLORS.includes(key)) {
      const hex = normalizeHex(val, key)
      look.colors[key] = hex
      if (key === 'accent') {
        const capPaper = Boolean(CAPTION_STYLES[look.captions.style]?.paper)
        look.captions.accent = capPaper
          ? ensureContrast(hslToHex(hexToHsl(hex)[0], 88, 68), ['#1C1A17'], 6.2, true)
          : ensureContrast(hex, ['#0b0c0f', '#0b1014'], look.captions.style === 'word-highlight' ? 6.4 : 5.4, true)
        const boardBg = look.board.theme === 'chalk' ? '#1E3A2C' : look.board.theme === 'notebook' ? '#F8F2E2' : '#F5F6F8'
        look.board.accent = ensureContrast(hex, [boardBg], 4.6, look.board.theme === 'chalk')
        look.thumbnail.accent = hex
        look.thumbnail.accentInk = readableOn(hex)
        if (look.thumbnail.layout !== 'strip') {
          const [ah, as] = hexToHsl(hex)
          look.thumbnail.bg = [hslToHex(ah, clamp(as * 0.8, 42, 78), 34), hslToHex(ah, clamp(as * 0.75, 36, 70), 12)]
        }
      }
      changed.push(`${key}=${hex}`)
    } else if (key === 'display' || key === 'font') {
      if (!FONTS[val]) throw new UserError(`display font must be one of: ${Object.keys(FONTS).join(', ')}`)
      look.display = val
      look.thumbnail.font = val
      changed.push(`display=${val}`)
    } else if (key === 'body') {
      if (!FONTS[val]) throw new UserError(`body font must be one of: ${Object.keys(FONTS).join(', ')}`)
      look.body = val
      changed.push(`body=${val}`)
    } else if (key === 'captions' || key === 'captions.style') {
      if (!CAPTION_STYLES[val]) throw new UserError(`captions must be one of: ${Object.keys(CAPTION_STYLES).join(', ')}`)
      look.captions.style = val
      const paper = Boolean(CAPTION_STYLES[val].paper)
      look.captions.ink = paper ? '#1C1A17' : '#FFFFFF'
      if (look.colors.accent) {
        look.captions.accent = paper
          ? ensureContrast(hslToHex(hexToHsl(look.colors.accent)[0], 88, 66), ['#1C1A17'], 5.8, true)
          : ensureContrast(look.colors.accent, ['#0b0c0f', '#0b1014'], 5.2, true)
      }
      changed.push(`captions=${val}`)
    } else if (key === 'captions.long') {
      if (!CAPTION_STYLES[val]) throw new UserError(`captions.long must be one of: ${Object.keys(CAPTION_STYLES).join(', ')}`)
      look.captions.long = val
      changed.push(`captions.long=${val}`)
    } else if (key === 'captions.accent') {
      look.captions.accent = normalizeHex(val, key)
      changed.push(`captions.accent=${look.captions.accent}`)
    } else if (key === 'captions.ink') {
      look.captions.ink = normalizeHex(val, key)
      changed.push(`captions.ink=${look.captions.ink}`)
    } else if (key === 'captions.y' || key === 'y') {
      const y = Number(val)
      if (!Number.isFinite(y) || y < 200 || y > 1600) throw new UserError('y is pixels from the top, between 200 and 1600')
      look.captions.y = y
      changed.push(`captions.y=${y}`)
    } else if (key === 'captions.size' || key === 'size') {
      const size = Number(val)
      if (!Number.isFinite(size) || size < 0.5 || size > 1.6) throw new UserError('size is a scale number between 0.5 and 1.6 (default 1)')
      look.captions.size = size
      changed.push(`captions.size=${size}`)
    } else if (key === 'board' || key === 'board.theme') {
      if (!BOARD_THEMES.includes(val)) throw new UserError(`board must be one of: ${BOARD_THEMES.join(', ')}`)
      look.board.theme = val
      if (look.colors.accent) {
        const boardBg = val === 'chalk' ? '#1E3A2C' : val === 'notebook' ? '#F8F2E2' : '#F5F6F8'
        look.board.accent = ensureContrast(look.colors.accent, [boardBg], 4.6, val === 'chalk')
      }
      changed.push(`board=${val}`)
    } else if (key === 'board.accent') {
      look.board.accent = normalizeHex(val, key)
      changed.push(`board.accent=${look.board.accent}`)
    } else if (key === 'thumb' || key === 'thumbnail.layout') {
      if (!THUMB_LAYOUTS[val]) throw new UserError(`thumb layout must be one of: ${Object.keys(THUMB_LAYOUTS).join(', ')}`)
      look.thumbnail.layout = val
      changed.push(`thumb=${val}`)
    } else if (key === 'thumb.theme' || key === 'thumbnail.theme') {
      if (!THUMB_THEMES[val]) throw new UserError(`thumb.theme must be one of: ${Object.keys(THUMB_THEMES).join(', ')}`)
      look.thumbnail.theme = val
      look.thumbnail.bg = THUMB_THEMES[val].bg
      changed.push(`thumb.theme=${val}`)
    } else if (key === 'thumb.accent' || key === 'thumbnail.accent') {
      look.thumbnail.accent = normalizeHex(val, key)
      look.thumbnail.accentInk = readableOn(look.thumbnail.accent)
      changed.push(`thumb.accent=${look.thumbnail.accent}`)
    } else if (key === 'thumb.font' || key === 'thumbnail.font') {
      if (!FONTS[val]) throw new UserError(`thumb.font must be one of: ${Object.keys(FONTS).join(', ')}`)
      look.thumbnail.font = val
      changed.push(`thumb.font=${val}`)
    } else if (key === 'scene') {
      if (!sampleNames().includes(val)) throw new UserError(`scene must be a sample name. "scene list" shows them.`)
      look.scene = val
      changed.push(`scene=${val}`)
    } else if (key === 'mood') {
      if (!MOODS.includes(val)) throw new UserError(`mood must be one of: ${MOODS.join(', ')}`)
      look.mood = val
      changed.push(`mood=${val}`)
    } else if (key === 'name') {
      look.name = val
      changed.push(`name=${val}`)
    } else if (key === 'note' || key === 'rule') {
      inlineNote = val
      changed.push(`note`)
    } else {
      throw new UserError(`Unknown setting "${key}". Use: bg, panel, ink, soft, accent, accent2, display, body, captions, captions.accent, captions.ink, y, board, board.accent, thumb, thumb.accent, thumb.font, mood, name`)
    }
  }

  if (values.logo) {
    const src = resolve(values.logo)
    if (!existsSync(src)) throw new UserError(`Logo not found: ${values.logo}`)
    mkdirSync(join(found.path, 'assets'), { recursive: true })
    const ext = extname(src).toLowerCase() || '.png'
    copyFileSync(src, join(found.path, 'assets', `logo${ext}`))
    look.logo = `assets/logo${ext}`
    changed.push(`logo=${look.logo}`)
  }

  checkLook(look)
  if (look.colors.bg && look.colors.ink && contrast(look.colors.ink, look.colors.bg) < 4.5) {
    console.error(`NOTE: ink (${look.colors.ink}) on bg (${look.colors.bg}) has low contrast (${round(contrast(look.colors.ink, look.colors.bg), 1)}:1).`)
  }
  const lookFile = join(found.path, 'look.json')
  const moduleFile = join(found.path, 'MODULE.md')
  writeFileSync(lookFile, JSON.stringify(look, null, 1) + '\n')
  updateModuleMarkdown(moduleFile, look, inlineNote)

  if (values.project) {
    const projectDir = resolve(values.project)
    if (!existsSync(projectDir)) throw new UserError(`Project folder not found: ${projectDir}`)
    writeFileSync(join(projectDir, 'look.json'), JSON.stringify(look, null, 1) + '\n')
  }

  console.log(JSON.stringify({ edited: found.dir, changed, look: lookFile, module: moduleFile }, null, 1))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await runTool('style', { colors: colorsCmd, study: studyCmd, looks: looksCmd, save: saveCmd, use: useCmd, list: listCmd, edit: editCmd })
}
