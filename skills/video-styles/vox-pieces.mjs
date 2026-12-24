// What a scene can be built from: the shipped cut-outs, the user's own pictures, price tags and stamps.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs'
import { basename, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { UserError } from '../../scripts/kit.mjs'

const shipped = fileURLToPath(new URL('./cutouts/', import.meta.url))

export const CUTOUTS = {
  phone: 'موبايل وعلى شاشته زرار تشغيل',
  money: 'رزمة فلوس وعملات',
  clock: 'منبه أحمر',
  bulb: 'لمبة منورة (فكرة)',
  hand: 'إيد بتشاور على الشمال',
  megaphone: 'ميجافون (إعلان)',
  chart: 'رسم بياني طالع',
  calendar: 'نتيجة حيطة عليها دايرتين',
  magnifier: 'عدسة مكبرة (بحث)',
  box: 'كرتونة شحن مفتوحة',
  crowd: 'زحمة ناس (الجمهور)',
  question: 'علامة استفهام كبيرة',
  newspaper: 'جرايد وقصاصات',
  target: 'هدف وفيه سهم',
}

const MAX_SIDE = 900
const RIM = 13

function ffmpeg(args) {
  return spawnSync('ffmpeg', ['-hide_banner', '-nostdin', '-y', ...args], { encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024 })
}

export function imageSize(path) {
  const result = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path], { encoding: 'utf8', windowsHide: true })
  const [width, height] = (result.stdout || '').trim().split(',').map(Number)
  if (!(width > 0 && height > 0)) throw new UserError(`Could not read the picture ${path}. Use a PNG, JPG or WebP`)
  return { width, height }
}

export function findFile(path, folders) {
  const found = folders.map(folder => resolve(folder, path)).find(candidate => existsSync(candidate) && statSync(candidate).isFile())
  if (!found) throw new UserError(`Picture not found: ${path}. Use a cut-out name (RUN vox pieces) or a file inside the project`)
  return found
}

const safeName = path => basename(path, extname(path)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'picture'

const stamped = (path, extra) => {
  const info = statSync(path)
  return createHash('sha1').update(`${path}|${info.size}|${info.mtimeMs}|${extra}`).digest('hex').slice(0, 8)
}

// Where the picture actually is inside its transparent canvas.
function opaqueBox(source) {
  const probe = ffmpeg(['-i', source, '-vf', 'format=rgba,alphaextract,split[a][b];[a]signalstats,metadata=print:key=lavfi.signalstats.YMIN[x];[b]bbox=min_val=24,metadata=print[y];[x]nullsink;[y]null', '-frames:v', '1', '-f', 'null', '-'])
  const read = key => Number(new RegExp(`${key}=(\\d+)`).exec(probe.stderr)?.[1])
  if (probe.status !== 0) throw new UserError(`Could not read the picture ${source}. Use a PNG, JPG or WebP`)
  if (!(read('lavfi.signalstats.YMIN') < 200)) {
    throw new UserError(`${basename(source)} has no transparent background. Cut it out first: RUN hyperframes remove-background "${source}" -o cut.png (or use it in a "photo" scene)`)
  }
  return { x: read('lavfi.bbox.x1'), y: read('lavfi.bbox.y1'), width: read('lavfi.bbox.w'), height: read('lavfi.bbox.h') }
}

// Black ink on warm paper through a 45 degree dot screen, so a phone photo belongs with the printed pieces.
const PRINT = [
  'colorchannelmixer=rr=.36:rg=.58:rb=.12:gr=.32:gg=.55:gb=.10:br=.26:bg=.45:bb=.09',
  'lutrgb=r=clip((val-118)*1.25+132\\,0\\,255):g=clip((val-118)*1.25+128\\,0\\,255):b=clip((val-118)*1.25+118\\,0\\,255)',
  "format=gbrap,geq=r='r(X,Y)*(1-0.3*gt(sin((X+Y)*0.62)*sin((X-Y)*0.62),0.3))':g='g(X,Y)*(1-0.3*gt(sin((X+Y)*0.62)*sin((X-Y)*0.62),0.3))':b='b(X,Y)*(1-0.3*gt(sin((X+Y)*0.62)*sin((X-Y)*0.62),0.3))':a='alpha(X,Y)'",
  'format=rgba',
].join(',')

/** A transparent picture becomes a paper cut-out: trimmed, printed, with a pale scissor edge. */
export function cutOut(source, target, { print = true } = {}) {
  const box = opaqueBox(source)
  const scale = Math.min(1, MAX_SIDE / Math.max(box.width, box.height))
  const width = Math.max(2, Math.round(box.width * scale))
  const height = Math.max(2, Math.round(box.height * scale))
  const rim = Math.max(5, Math.round(RIM * Math.max(width, height) / MAX_SIDE))
  const pad = rim + 8
  const [full, tall] = [width + pad * 2, height + pad * 2]
  // Alternating square and cross neighbourhoods grows a rounded edge; noise makes it look scissored.
  const grow = Array.from({ length: rim }, (_, i) => `dilation=coordinates=${i % 2 ? 90 : 255}`).join(',')
  const graph = `[0:v]format=rgba,crop=${box.width}:${box.height}:${box.x}:${box.y},scale=${width}:${height}:flags=lanczos,`
    + `pad=${full}:${tall}:${pad}:${pad}:color=black@0,split[art][shape];`
    + `[shape]alphaextract,lut=y=if(gt(val\\,60)\\,255\\,0),${grow},gblur=sigma=2.2,noise=c0s=60:c0f=u:all_seed=11,gblur=sigma=0.9,lut=y=clip((val-112)*6\\,0\\,255)[edge];`
    + `color=c=0xf5edd9:s=${full}x${tall},format=rgba[sheet];[sheet][edge]alphamerge[rim];`
    + `[art]${print ? PRINT : 'format=rgba'}[ink];[rim][ink]overlay=format=auto,format=rgba`
  const result = ffmpeg(['-i', source, '-filter_complex', graph, '-frames:v', '1', target])
  if (result.status !== 0) throw new UserError(`ffmpeg could not cut ${basename(source)}: ${result.stderr.trim().split('\n').at(-1)}`)
}

function copyInto(project, source, name) {
  const folder = join(project.dir, 'assets', 'vox')
  mkdirSync(folder, { recursive: true })
  copyFileSync(source, join(folder, name))
  return `assets/vox/${name}`
}

/** One entry of "hero", "side" or "pair" as something a scene can draw. */
export function loadPiece(spec, { project, folders, what }) {
  const item = typeof spec === 'string' ? { piece: spec } : spec
  if (!item || typeof item !== 'object') throw new UserError(`${what}: a piece is a name, a file, or {"piece": ...}`)
  const extras = { at: item.at, label: item.label, cross: Boolean(item.cross), flip: Boolean(item.flip) }
  if (item.tag !== undefined) return { ...extras, kind: 'tag', text: String(item.tag), width: 340, height: 160 }
  if (item.stamp !== undefined) return { ...extras, kind: 'stamp', text: String(item.stamp), width: 290, height: 290 }
  const name = item.piece ?? item.src
  if (!name) throw new UserError(`${what}: needs "piece", "tag" or "stamp"`)
  if (Object.hasOwn(CUTOUTS, name)) {
    const source = join(shipped, `${name}.webp`)
    return { ...extras, kind: 'image', src: copyInto(project, source, `${name}.webp`), ...imageSize(source) }
  }
  if (!/\.(png|webp|gif|jpe?g|tiff?)$/i.test(name)) {
    throw new UserError(`${what}: there is no cut-out called "${name}". The names are: ${Object.keys(CUTOUTS).join(', ')}`)
  }
  const source = findFile(name, folders)
  const print = item.print !== false
  const file = `${safeName(source)}-${stamped(source, print)}.png`
  const target = join(project.dir, 'assets', 'vox', file)
  mkdirSync(join(project.dir, 'assets', 'vox'), { recursive: true })
  if (!existsSync(target)) cutOut(source, target, { print })
  return { ...extras, kind: 'image', src: `assets/vox/${file}`, ...imageSize(target) }
}

/** The photo scene keeps the rectangle and its colours: it is shown as a real print. */
export function loadPhoto(name, { project, folders, what }) {
  if (!name) throw new UserError(`${what}: a photo scene needs "image"`)
  const source = findFile(name, folders)
  const ext = extname(source).toLowerCase()
  const file = `${safeName(source)}-${stamped(source, 'photo')}${ext}`
  return { src: copyInto(project, source, file), ...imageSize(source) }
}
