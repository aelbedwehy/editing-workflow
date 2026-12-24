// Looks at a finished video before it is posted: measurements in plain Arabic and two contact sheets.
//   check-video <video.mp4> [--for reels|tiktok|shorts|youtube] [--out folder]
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { UserError } from '../../scripts/kit.mjs'
import { judge, reportText, stillStretches, TARGETS } from './judge.mjs'
import { contactSheet, frameAt } from './sheet.mjs'

function run(program, args) {
  const result = spawnSync(program, args, { encoding: 'utf8', windowsHide: true, maxBuffer: 256 * 1024 * 1024 })
  if (result.error) throw new UserError(`${program} could not start. Run setup again.`)
  return result
}

const fraction = text => {
  const [top, bottom = 1] = String(text ?? '').split('/').map(Number)
  return bottom ? top / bottom : 0
}

function probe(file) {
  const result = run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file])
  let data
  try { data = JSON.parse(result.stdout) } catch { data = {} }
  const video = data.streams?.find(stream => stream.codec_type === 'video' && !stream.disposition?.attached_pic)
  if (result.status !== 0 || !video) throw new UserError(`${basename(file)} is not a readable video. Export it again and give me the finished MP4.`)
  const audio = data.streams.find(stream => stream.codec_type === 'audio')
  // A phone clip can be stored sideways with a rotation flag; judge it the way it plays.
  const rotation = Math.abs(Number(video.side_data_list?.find(item => item.rotation !== undefined)?.rotation ?? video.tags?.rotate ?? 0))
  const [width, height] = rotation % 180 === 90 ? [video.height, video.width] : [video.width, video.height]
  const squeeze = fraction(video.sample_aspect_ratio?.replace(':', '/')) || 1
  const duration = Number(video.duration ?? data.format.duration)
  const average = fraction(video.avg_frame_rate)
  const nominal = fraction(video.r_frame_rate)
  if (!(duration > 0)) throw new UserError(`${basename(file)} has no length. It is probably a picture or a broken export.`)
  return {
    width: Math.round(width * squeeze),
    height,
    duration,
    fps: average || nominal,
    variableFps: Boolean(average && nominal && Math.abs(nominal - average) / average > 0.02),
    videoCodec: video.codec_name,
    pixelFormat: video.pix_fmt,
    hdr: /arib-std-b67|smpte2084/.test(video.color_transfer ?? ''),
    container: data.format.format_name,
    audio: audio ? { codec: audio.codec_name, duration: Number(audio.duration ?? data.format.duration) } : null,
  }
}

const stretches = (log, startKey, endKey, duration) => {
  const starts = [...log.matchAll(new RegExp(`${startKey}:\\s*(-?[\\d.]+)`, 'g'))].map(match => Math.max(0, Number(match[1])))
  const ends = [...log.matchAll(new RegExp(`${endKey}:\\s*([\\d.]+)`, 'g'))].map(match => Number(match[1]))
  return starts.map((start, i) => [start, Math.min(ends[i] ?? duration, duration)])
}

// One decode gives both: ffmpeg's black detector in the log and small gray frames for the still detector.
function scanPicture(file, { duration, width, height }) {
  const [small, smallHeight] = [width, height].map(side => 2 * Math.round(120 * side / Math.max(width, height)))
  // Long films are sampled less often to keep the frames in memory.
  const rate = duration > 600 ? 2 : 5
  const result = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', '-nostats', '-i', file, '-map', '0:v:0',
    '-vf', `fps=${rate},scale=${small}:${smallHeight},blackdetect=d=0.1:pix_th=0.06:pic_th=0.995,format=gray`,
    '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { windowsHide: true, maxBuffer: 1024 * 1024 * 1024 })
  if (result.error) throw new UserError('ffmpeg could not read the picture. Run setup again, or check a shorter export.')
  const log = String(result.stderr)
  return {
    black: stretches(log, 'black_start', 'black_end', duration),
    frozen: stillStretches(result.stdout, small * smallHeight, rate).map(([start, end]) => [start, Math.min(end, duration)]),
    damaged: result.status !== 0 || /Invalid NAL|error while decoding|corrupt decoded frame|Invalid data found|partial file/i.test(log),
  }
}

function scanSound(file, duration) {
  const { stderr } = run('ffmpeg', ['-hide_banner', '-nostdin', '-nostats', '-i', file, '-map', '0:a:0',
    '-af', 'silencedetect=noise=-50dB:d=0.7,ebur128=peak=true:framelog=verbose', '-f', 'null', '-'])
  const summary = stderr.slice(stderr.lastIndexOf('Summary:'))
  const lufs = Number(/I:\s+(-?[\d.]+) LUFS/.exec(summary)?.[1] ?? -70)
  const peak = /Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(summary)?.[1]
  return { lufs, truePeak: peak === undefined || peak === '-inf' ? -99 : Number(peak), silences: stretches(stderr, 'silence_start', 'silence_end', duration) }
}

function firstFrame(file) {
  const pixels = frameAt(file, 0, 90, 160, true)
  if (!pixels) return { mean: 0, spread: 0 }
  // Letterbox bars would count as picture detail, so only the area the frame really covers is read.
  const full = frameAt(file, 0, 90, 160)
  const inside = []
  for (let i = 0; i < pixels.length; i++) if (!full || full[i * 3] + full[i * 3 + 1] + full[i * 3 + 2] > 6) inside.push(pixels[i])
  const values = inside.length > pixels.length / 4 ? inside : [...pixels]
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  return { mean, spread: Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length) }
}

function sheets(file, media, folder) {
  const vertical = media.height > media.width
  const shape = media.width / media.height
  const cell = shape < 1 ? [2 * Math.round(240 * shape), 480] : [480, 2 * Math.round(240 / shape)]
  const guides = vertical && Math.abs(shape - 9 / 16) < 0.02
  const last = Math.max(0, media.duration - 0.1)
  const opening = Array.from({ length: 12 }, (_, i) => i * 0.25).filter(time => time <= last)
  const count = Math.min(vertical ? 24 : 20, Math.max(8, Math.round(media.duration)))
  const whole = Array.from({ length: count }, (_, i) => Math.round(i * last / (count - 1) * 100) / 100)
  return [
    contactSheet(file, opening, { cell, columns: vertical ? 4 : 3, output: join(folder, 'first-3s.jpg'), guides }),
    contactSheet(file, whole, { cell, columns: vertical ? 6 : 4, output: join(folder, 'whole.jpg'), guides }),
  ]
}

function check(args) {
  const { values, positionals: [input] } = parseArgs({ args, allowPositionals: true, options: { for: { type: 'string' }, out: { type: 'string' } } })
  if (!input || !existsSync(input)) throw new UserError(`Video not found: ${input ?? ''}. Usage: check-video <video.mp4> [--for reels|tiktok|shorts|youtube]`)
  if (values.for && !TARGETS[values.for]) throw new UserError(`--for is one of ${Object.keys(TARGETS).join(', ')}`)
  const file = resolve(input)
  const media = probe(file)
  Object.assign(media, scanPicture(file, media), { firstFrame: firstFrame(file) })
  if (media.audio) Object.assign(media.audio, scanSound(file, Math.min(media.audio.duration, media.duration)))
  const target = values.for || (media.width > media.height ? 'youtube' : 'reels')
  const folder = resolve(values.out || join(dirname(file), `${basename(file, extname(file))}-check`))
  mkdirSync(folder, { recursive: true })
  const text = reportText(basename(file), target, judge(media, target), !values.for)
  writeFileSync(join(folder, 'report.txt'), text)
  const images = sheets(file, media, folder)
  console.log(text)
  console.log(`Now open and look at both sheets (times are stamped, order is left to right):\n${images.join('\n')}`)
}

// One job, so the video comes straight after the name instead of a sub-command.
try {
  check(process.argv.slice(2))
} catch (error) {
  if (!(error instanceof UserError) && !error.code?.startsWith('ERR_PARSE_ARGS')) throw error
  console.error(`check-video: ${error.message}`)
  process.exitCode = 1
}
