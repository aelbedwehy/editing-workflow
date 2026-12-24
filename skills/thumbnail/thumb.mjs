// YouTube thumbnails and Shorts or Reels covers: pick a frame, then draw a finished PNG from it.
//   thumb frames <video> [--count 12] [-o folder]
//   thumb make <picture|video> --title "وشك طالع ضلمة؟" [--layout side|top|full|strip] [--at 12.5]
//         [--key word] [--theme blue] [--accent "#FFD60A"] [--bg photo|file] [--face x,y] [--flip]
//         [--size both|youtube|vertical] [--font rubik|lalezar] [--download] [-o folder]
//   thumb layouts
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { FONTS, readJson, round, runTool, useFonts, UserError, writeScene } from '../../scripts/kit.mjs'
import { checkLook, readLook } from '../../scripts/look.mjs'
import { composeCover, headFromAlpha, LAYOUTS, placePerson, placePhoto, SIZES, splitTitle, THEMES } from './layouts.mjs'

const OUTPUT = fileURLToPath(new URL('../../projects/covers/', import.meta.url))
const DEFAULT_PRESETS = fileURLToPath(new URL('../../../creator-editing-presets/', import.meta.url))
const NEEDS_DOWNLOAD = 3
const YOUTUBE_LIMIT = 2 * 1024 * 1024

function loadLook(ref) {
  const path = resolve(ref)
  if (existsSync(path)) {
    const file = statSync(path).isDirectory() ? join(path, 'look.json') : path
    if (!existsSync(file)) throw new UserError(`No look.json in ${path}`)
    return checkLook(readJson(file))
  }
  const modules = join(process.env.EDITING_PRESETS_HOME || DEFAULT_PRESETS, 'modules')
  const wanted = ref.trim().toLowerCase()
  if (existsSync(modules)) {
    for (const entry of readdirSync(modules)) {
      const file = join(modules, entry, 'look.json')
      if (!existsSync(file)) continue
      const data = readJson(file)
      if (entry.toLowerCase() === wanted || String(data.slug ?? '').toLowerCase() === wanted
        || String(data.name ?? '').trim().toLowerCase() === wanted) return checkLook(data)
    }
  }
  throw new UserError(`Look not found: "${ref}". Give a saved style name or a path to look.json.`)
}

const options = (args, spec) => parseArgs({ args, options: spec, allowPositionals: true })

function run(program, args, settings = {}) {
  const result = spawnSync(program, args, { encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024, ...settings })
  if (result.error || result.status !== 0) {
    const detail = result.error?.message || String(result.stderr || result.stdout).trim().split('\n').at(-1)
    throw new UserError(`${basename(program)} failed: ${detail}`)
  }
  return result
}

const ffmpeg = (args, settings) => run('ffmpeg', ['-v', 'error', '-nostdin', '-y', ...args], settings)

function cli(args) {
  const path = process.env.EDITING_WORKFLOW_CLI
  if (!path || !existsSync(path)) throw new UserError('Start this with the workflow launcher (RUN thumb ...). If it still fails, run setup.')
  return run(process.execPath, [path, ...args])
}

function probe(path) {
  const data = JSON.parse(run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'format=duration,format_name:stream=width,height,pix_fmt', '-of', 'json', path]).stdout)
  const stream = data.streams?.[0]
  if (!stream) throw new UserError(`No picture in ${path}`)
  const still = /image2|_pipe|^png|^jpe?g|webp/.test(data.format?.format_name ?? '')
  return { width: stream.width, height: stream.height, alpha: /^(rgba|bgra|argb|abgr|ya|yuva|pal8)/.test(stream.pix_fmt), duration: still ? 0 : Number(data.format?.duration) || 0 }
}

const grab = (video, time, target, extra = []) => ffmpeg(['-ss', String(round(time, 2)), '-i', video, '-frames:v', '1', ...extra, target])

/** A still HyperFrames project holding one scene, snapshotted to PNG. */
function render(dir, { width, height }, scene, fonts) {
  const project = { dir, width, height, html: '', vertical: height > width }
  const faces = fonts.map(name => `${FONTS[name].weight.split(' ').at(-1)} 100px "${FONTS[name].family}"`)
  const { mount } = writeScene(project, {
    id: 'cover', body: scene.body, script: scene.script, faces, start: 0, duration: 1, track: 1,
    css: `${useFonts(project, fonts)}\n    ${scene.css}`,
  })
  writeFileSync(join(dir, 'index.html'), `<!doctype html>
<html lang="ar"><head><meta charset="UTF-8" /><meta name="viewport" content="width=${width}, height=${height}" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:#000}</style></head>
<body><div id="root" data-composition-id="main" data-start="0" data-duration="1" data-width="${width}" data-height="${height}">
${mount}
</div><script>window.__timelines["main"] = gsap.timeline({ paused: true });</script></body></html>
`)
  writeFileSync(join(dir, 'hyperframes.json'), '{}')
  const shots = join(dir, 'shot')
  rmSync(shots, { recursive: true, force: true })
  cli(['snapshot', dir, '--at', '0.5', '--no-end', '-o', shots])
  const png = readdirSync(shots).find(name => name.endsWith('.png'))
  if (!png) throw new UserError('The cover did not render. Run setup, then try again.')
  return join(shots, png)
}

// Sharpness is the spread of the second derivative; faces live in the upper middle, so only that is judged.
function sharpness(pixels, side) {
  let sum = 0
  let squares = 0
  let light = 0
  let count = 0
  for (let y = Math.floor(side * 0.08); y < side * 0.75; y++) {
    for (let x = Math.floor(side * 0.15); x < side * 0.85; x++) {
      const i = y * side + x
      const value = 4 * pixels[i] - pixels[i - 1] - pixels[i + 1] - pixels[i - side] - pixels[i + side]
      sum += value
      squares += value * value
      light += pixels[i]
      count++
    }
  }
  const mean = light / count
  return (squares / count - (sum / count) ** 2) * (mean < 35 || mean > 225 ? 0.15 : 1)
}

function frames(args) {
  const { values, positionals: [input] } = options(args, { count: { type: 'string', default: '12' }, output: { type: 'string', short: 'o' } })
  if (!input || !existsSync(input)) throw new UserError(`Video not found: ${input ?? ''}`)
  const video = resolve(input)
  const { duration } = probe(video)
  if (!duration) throw new UserError('That is a picture. Use it directly: thumb make <picture> --title "..."')
  const count = Math.min(20, Math.max(4, Number(values.count) || 12))
  const folder = resolve(values.output || join(OUTPUT, `${slug(video)}-frames`))
  mkdirSync(folder, { recursive: true })
  console.error('Looking for sharp frames...')
  const picks = []
  for (let part = 0; part < count; part++) {
    let best = null
    for (let n = 0; n < 6; n++) {
      const time = duration * (0.02 + 0.95 * (part + (n + 0.5) / 6) / count)
      const { stdout } = ffmpeg(['-ss', time.toFixed(2), '-i', video, '-frames:v', '1', '-vf', 'scale=320:320,format=gray', '-f', 'rawvideo', '-'], { encoding: null })
      const score = stdout.length === 320 * 320 ? sharpness(stdout, 320) : -1
      if (!best || score > best.score) best = { time, score }
    }
    if (best.score >= 0) picks.push(best)
  }
  const temp = mkdtempSync(join(tmpdir(), 'thumb-'))
  try {
    mkdirSync(join(temp, 'assets'), { recursive: true })
    const names = picks.map((pick, i) => {
      const name = `frame-${String(i + 1).padStart(2, '0')}.jpg`
      grab(video, pick.time, join(folder, name), ['-q:v', '2'])
      ffmpeg(['-i', join(folder, name), '-vf', 'scale=640:640:force_original_aspect_ratio=decrease:force_divisible_by=2', '-q:v', '4', join(temp, 'assets', name)])
      return name
    })
    const size = probe(join(temp, 'assets', names[0]))
    const columns = size.height > size.width ? 4 : 3
    const tile = { w: Math.floor((1600 - 12 * (columns + 1)) / columns) }
    tile.h = Math.round(tile.w * size.height / size.width)
    const canvas = { width: 1600, height: Math.ceil(names.length / columns) * (tile.h + 12) + 12 }
    const sheet = render(temp, canvas, {
      body: names.map((name, i) => {
        const x = 12 + (i % columns) * (tile.w + 12)
        const y = 12 + Math.floor(i / columns) * (tile.h + 12)
        return `    <img id="t${i + 1}" src="assets/${name}" alt="" style="position:absolute;left:${x}px;top:${y}px;width:${tile.w}px;height:${tile.h}px" />\n`
          + `    <div id="n${i + 1}" class="n" style="left:${x + 10}px;top:${y + 10}px">${i + 1}</div>`
      }).join('\n'),
      css: `#root { background: #14161b; }
    .n { position: absolute; min-width: 62px; height: 62px; line-height: 62px; text-align: center; border-radius: 14px; background: #FFD60A; color: #111; font: 800 40px "Rubik"; }`,
      script: '',
    }, ['rubik'])
    ffmpeg(['-i', sheet, '-q:v', '4', join(folder, 'sheet.jpg')])
  } finally { rmSync(temp, { recursive: true, force: true }) }
  console.log(`SHEET ${join(folder, 'sheet.jpg')}`)
  picks.forEach((pick, i) => console.log(`${String(i + 1).padStart(2)}  ${pick.time.toFixed(1)}s  ${join(folder, `frame-${String(i + 1).padStart(2, '0')}.jpg`)}`))
}

const clean = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)

// An Arabic file name leaves no letters, so it gets a short mark of its own instead of sharing one folder.
const slug = path => {
  const name = basename(path, extname(path))
  return clean(name) || `cover-${createHash('sha1').update(name).digest('hex').slice(0, 6)}`
}

// A picked frame belongs with its video, not in a folder called frame-05.
const nameOf = path => /^frame-\d+\.jpg$/.test(basename(path)) ? basename(dirname(path)).replace(/-frames$/, '') : slug(path)

const modelPath = () => join(process.env.HYPERFRAMES_CACHE_DIR || join(homedir(), '.cache', 'hyperframes'), 'background-removal', 'models', 'u2net_human_seg.onnx')

function cutOut(picture, target) {
  console.error('Cutting the person out...')
  cli(['remove-background', picture, '-o', target, '--json'])
  return target
}

function headOf(cut, image) {
  const width = 270
  const height = Math.max(2, Math.round(image.height * width / image.width))
  const { stdout } = ffmpeg(['-i', cut, '-vf', `alphaextract,scale=${width}:${height},format=gray`, '-frames:v', '1', '-f', 'rawvideo', '-'], { encoding: null })
  const found = headFromAlpha(stdout, width, height)
  if (!found) return null
  const k = image.width / width
  return Object.fromEntries(Object.entries(found).map(([name, value]) => [name, value * k]))
}

function manualFace(text, image) {
  const [x, y] = String(text).split(',').map(Number)
  if (!(x >= 0 && x <= 100 && y >= 0 && y <= 100)) throw new UserError('--face takes the face centre in percent of the picture, like --face 70,35')
  return { x: image.width * x / 100, y: image.height * y / 100, head: Math.min(image.width, image.height) * 0.3 }
}

/** Both covers next to each other at phone size, with the tall one also cropped the way a profile grid shows it. */
function phonePreview(folder, made) {
  const inputs = []
  const chains = []
  const add = (file, filter) => {
    inputs.push('-i', file)
    chains.push(`[${chains.length}:v]${filter},pad=iw+24:300:12:(300-ih)/2:color=0x808080[v${chains.length}]`)
  }
  for (const [size, file] of made) {
    if (size === 'youtube') add(file, 'scale=160:90')
    else {
      add(file, 'scale=160:284')
      add(file, 'crop=1080:1440:0:240,scale=160:214')
    }
  }
  const row = chains.length > 1 ? `${chains.map((_, i) => `[v${i}]`).join('')}hstack=inputs=${chains.length}` : '[v0]null'
  const target = join(folder, 'phone.jpg')
  ffmpeg([...inputs, '-filter_complex', `${chains.join(';')};${row}`, '-frames:v', '1', '-q:v', '3', target])
  return target
}

function make(args) {
  const { values, positionals: [input] } = options(args, {
    title: { type: 'string' }, key: { type: 'string' }, layout: { type: 'string' }, at: { type: 'string' },
    theme: { type: 'string' }, accent: { type: 'string' }, bg: { type: 'string' }, face: { type: 'string' },
    flip: { type: 'boolean', default: false }, size: { type: 'string', default: 'both' }, font: { type: 'string' },
    look: { type: 'string' }, download: { type: 'boolean', default: false }, output: { type: 'string', short: 'o' }, project: { type: 'string' },
  })
  if (!input || !existsSync(input)) throw new UserError(`Picture or video not found: ${input ?? ''}`)
  const look = values.look ? loadLook(values.look) : (values.project ? readLook(resolve(values.project)) : null)
  const title = splitTitle(values.title, values.key)
  const sizes = values.size === 'both' ? Object.keys(SIZES) : [values.size]
  if (sizes.some(size => !SIZES[size])) throw new UserError('--size takes both, youtube or vertical')
  if (values.layout && !LAYOUTS[values.layout]) throw new UserError(`--layout takes ${Object.keys(LAYOUTS).join(', ')}`)
  if (values.theme && !THEMES[values.theme]) throw new UserError(`--theme takes ${Object.keys(THEMES).join(', ')}`)
  const fontName = values.font || look?.thumbnail?.font || look?.display || 'rubik'
  if (!FONTS[fontName]) throw new UserError(`--font takes one of: ${Object.keys(FONTS).join(', ')}`)
  const accent = values.accent || look?.thumbnail?.accent || look?.colors?.accent
  if (accent && !/^#[0-9a-f]{6}$/i.test(accent)) throw new UserError('--accent takes a colour like "#FFD60A"')
  if (values.bg && values.bg !== 'photo' && !existsSync(values.bg)) throw new UserError(`Background not found: ${values.bg}`)

  const temp = mkdtempSync(join(tmpdir(), 'thumb-'))
  try {
    const source = resolve(input)
    const info = probe(source)
    if (values.at !== undefined && !info.duration) throw new UserError('--at is for videos; this is a picture')
    if (info.duration && values.at === undefined) throw new UserError('This is a video. Run "thumb frames" first and use a frame, or add --at <seconds>.')
    const isCut = info.alpha && !info.duration
    const frame = join(temp, isCut ? 'frame.png' : 'frame.jpg')
    if (info.duration) grab(source, Number(values.at) || 0, frame, ['-q:v', '2'])
    else if (isCut) ffmpeg(['-i', source, '-frames:v', '1', '-pix_fmt', 'rgba', frame])
    else ffmpeg(['-i', source, '-frames:v', '1', '-q:v', '2', frame])
    if (!existsSync(frame)) throw new UserError(`No frame at ${values.at}s: the video is ${round(info.duration, 1)}s long`)
    const image = probe(frame)

    const haveModel = existsSync(modelPath())
    let layout = values.layout || (look?.thumbnail?.layout && LAYOUTS[look.thumbnail.layout] ? look.thumbnail.layout : 'side')
    let cut = isCut ? frame : null
    if (!cut && (LAYOUTS[layout].needsPerson ? haveModel || values.download : haveModel && !values.face)) cut = cutOut(frame, join(temp, 'person.png'))
    if (!cut && LAYOUTS[layout].needsPerson) {
      console.error('MODEL MISSING: cutting a person out needs a one-time 170 MB download. Ask the user, then run again with --download, or use --layout full or strip.')
      process.exitCode = NEEDS_DOWNLOAD
      return
    }
    let face = cut ? headOf(cut, image) : null
    if (!face && LAYOUTS[layout].needsPerson) {
      if (values.layout) throw new UserError('No person found in that picture. Use --layout full or strip.')
      layout = 'full'
      console.error('NOTE: no person found, so the full layout is used.')
    }
    if (isCut && !LAYOUTS[layout].needsPerson) throw new UserError('A cut-out picture needs --layout side or top')
    if (values.face) face = manualFace(values.face, image)
    else if (!face) {
      face = manualFace('50,36', image)
      console.error('NOTE: the face was not located. Look at the picture and pass --face x,y (percent).')
    }

    const spec = LAYOUTS[layout]
    const theme = THEMES[values.theme || (look?.thumbnail?.theme && THEMES[look.thumbnail.theme] ? look.thumbnail.theme : spec.theme)]
    const lookBg = !values.theme && Array.isArray(look?.thumbnail?.bg) && look.thumbnail.bg.length === 2
      && look.thumbnail.bg.every(c => /^#[0-9a-f]{6}$/i.test(c)) ? look.thumbnail.bg : null
    const accentInk = !values.accent && accent === look?.thumbnail?.accent && /^#[0-9a-f]{6}$/i.test(look?.thumbnail?.accentInk ?? '')
      ? look.thumbnail.accentInk : (accent ? (light(accent) ? '#10131A' : '#FFFFFF') : undefined)
    const colors = {
      ...theme,
      ...(lookBg ? { bg: lookBg, ...(look?.thumbnail?.ink && /^#[0-9a-f]{6}$/i.test(look.thumbnail.ink) ? { ink: look.thumbnail.ink } : {}) } : {}),
      ...(!values.theme && !lookBg && spec.accent ? { accent: spec.accent, accentInk: spec.accentInk } : {}),
      ...(accent ? { accent, accentInk } : {}),
    }
    const font = { family: FONTS[fontName].family, weight: Number(FONTS[fontName].weight.split(' ').at(-1)) || 700 }
    const folder = resolve(values.output || join(OUTPUT, nameOf(source)))
    mkdirSync(folder, { recursive: true })
    const made = []
    for (const size of sizes) {
      const canvas = SIZES[size]
      const dir = values.project ? resolve(values.project, size) : join(temp, size)
      mkdirSync(join(dir, 'assets'), { recursive: true })
      const use = (file, name) => { copyFileSync(file, join(dir, 'assets', name)); return `assets/${name}` }
      // A picture behind the person is prepared here, so the scene stays a plain picture plus text.
      const cover = `scale=${canvas.width}:${canvas.height}:force_original_aspect_ratio=increase,crop=${canvas.width}:${canvas.height}`
      const prepare = (file, filter, name) => {
        const target = join(dir, 'assets', name)
        ffmpeg(['-i', file, '-frames:v', '1', '-vf', filter, '-q:v', '3', target])
        return `assets/${name}`
      }
      // A first pass of the person decides which side is free for the title.
      let mirrored = values.flip
      let person = null
      let photo = null
      let backdrop = null
      if (spec.needsPerson) {
        const place = placePerson(layout, size, image, face, mirrored)
        const k = place.width / image.width
        person = { src: use(cut, 'person.png'), place, glow: { x: Math.round(place.left + face.x * k), y: Math.round(place.top + face.y * k) } }
        if (values.bg === 'photo') backdrop = prepare(frame, `${cover},gblur=sigma=40,eq=brightness=-0.14:saturation=1.15`, 'bg.jpg')
        else if (values.bg) backdrop = prepare(resolve(values.bg), `${cover},eq=brightness=-0.06`, 'bg.jpg')
      } else {
        // The title goes to the side the face is not on.
        if (canvas.width > canvas.height && face.x > image.width * 0.55) mirrored = !values.flip
        const place = placePhoto(layout, size, image, face, mirrored)
        photo = { src: use(frame, 'photo.jpg'), place }
        if (place.framed) backdrop = prepare(frame, `${cover},gblur=sigma=60,eq=brightness=-0.18`, 'bg.jpg')
      }
      const scene = composeCover({ layout, size, colors, font, title, person, photo, backdrop, mirrored })
      const png = join(folder, `${canvas.file}.png`)
      copyFileSync(render(dir, canvas, scene, [fontName]), png)
      made.push([size, png])
      console.log(png)
      if (size === 'youtube' && statSync(png).size > YOUTUBE_LIMIT) {
        const jpg = join(folder, `${canvas.file}.jpg`)
        ffmpeg(['-i', png, '-q:v', '2', jpg])
        console.log(`${jpg} (the PNG is over YouTube's 2 MB limit: upload this one)`)
      }
    }
    console.log(`PHONE ${phonePreview(folder, made)} (look at this: it is how small people see it)`)
  } finally { rmSync(temp, { recursive: true, force: true }) }
}

const light = hex => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
  return r * 0.299 + g * 0.587 + b * 0.114 > 150
}

function layouts() {
  for (const [id, layout] of Object.entries(LAYOUTS)) console.log(`${id.padEnd(8)} ${layout.needsPerson ? 'needs a person' : 'any picture  '}  ${layout.title}`)
  console.log(`themes: ${Object.keys(THEMES).join(', ')}`)
}

await runTool('thumb', { frames, make, layouts })
