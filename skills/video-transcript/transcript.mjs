// What is said in a video, from a link or a file. Downloads live in a temporary folder and are removed.
//   transcript <link|file> [--timings] [--frames] [--language ar] [--download] [--long] [--cookies chrome] [-o folder]
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { readJson, UserError } from '../../scripts/kit.mjs'
import { readWords } from '../captions/words.mjs'
import { clock, pace, plainText, readLink, spokenOnly, timedText } from './text.mjs'

const CAPTIONS = fileURLToPath(new URL('../captions/captions.mjs', import.meta.url))
const OUTPUT = fileURLToPath(new URL('../../projects/transcripts/', import.meta.url))
const BROWSERS = ['chrome', 'safari', 'firefox', 'edge']
const LONG = 20 * 60
const NEEDS_DOWNLOAD = 3

const spawn = (program, args, stderr = 'pipe') => spawnSync(program, args,
  { encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', stderr] })

function run(program, args) {
  const result = spawn(program, args)
  if (result.error || result.status !== 0) {
    throw new UserError(`${program} failed: ${result.error?.message || result.stderr.trim().split('\n').at(-1)}`)
  }
  return result.stdout
}

function downloadError(stderr) {
  const line = stderr.split('\n').find(text => text.startsWith('ERROR:')) || stderr.trim().split('\n').at(-1) || ''
  const reason = line.replace(/^ERROR:\s*/, '').slice(0, 220)
  if (/log.?in|cookies|private|rate.?limit|empty media response|sign in|not a bot/i.test(line)) {
    return `The site wants a signed-in browser, or the video is private. Ask the user, then add --cookies ${BROWSERS.join('|')}. (${reason})`
  }
  if (/unable to download|timed out|resolve|network|connection/i.test(line)) return `Could not reach the site. Check the internet and run again. (${reason})`
  return `Download failed. Check that the link opens in a browser. (${reason})`
}

// Audio is enough for the words, so only --frames pays for the picture.
function fetchMedia(link, temp, { frames, long, cookies }) {
  console.error(`Downloading from ${link.site} into a temporary folder...`)
  const result = spawn('yt-dlp', [
    '--ignore-config', '--playlist-items', '1', '--no-write-playlist-metafiles', '--write-info-json',
    '--js-runtimes', `node:${process.execPath}`,
    ...(cookies ? ['--cookies-from-browser', cookies] : []),
    ...(long ? [] : ['--match-filters', `duration<=?${LONG}`]),
    ...(frames ? ['-S', 'res:480,vcodec:h264,acodec:aac'] : ['-f', 'ba/b']),
    '-P', temp, '-o', 'media.%(ext)s', '--', link.url,
  ])
  if (result.error) throw new UserError(`yt-dlp did not start: ${result.error.message}. Run setup.`)
  const file = readdirSync(temp).find(name => name.startsWith('media.') && !/\.(json|part|ytdl)$/.test(name))
  if (!file) {
    if (/does not pass filter/i.test(result.stdout + result.stderr)) throw new UserError(`Longer than ${LONG / 60} minutes. It takes a while to hear: tell the user, then add --long.`)
    throw new UserError(downloadError(result.stderr))
  }
  const info = existsSync(join(temp, 'media.info.json')) ? readJson(join(temp, 'media.info.json')) : {}
  return { path: join(temp, file), id: info.id, title: info.title, by: info.uploader || info.channel }
}

function probe(path) {
  const data = JSON.parse(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type:stream_disposition=attached_pic', '-of', 'json', path]))
  const has = type => data.streams.some(stream => stream.codec_type === type && !stream.disposition?.attached_pic)
  return { duration: Number(data.format?.duration) || 0, audio: has('audio'), video: has('video') }
}

// Twelve small frames: three from the hook, nine across the rest.
function frameSheet(path, duration, temp, target) {
  const rest = Array.from({ length: 9 }, (_, i) => 5 + (duration - 5.5) * i / 8)
  const times = duration > 8 ? [0, 1.5, 3, ...rest] : Array.from({ length: 12 }, (_, i) => duration * i / 12.5)
  const shot = []
  for (const time of times) {
    const name = join(temp, `frame-${String(shot.length + 1).padStart(2, '0')}.png`)
    spawn('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-ss', time.toFixed(2), '-i', path, '-frames:v', '1',
      '-vf', 'scale=360:360:force_original_aspect_ratio=decrease:force_divisible_by=2', name])
    if (existsSync(name)) shot.push(time)
  }
  if (!shot.length) return null
  run('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-framerate', '1', '-i', join(temp, 'frame-%02d.png'),
    '-vf', `tile=4x${Math.ceil(shot.length / 4)}:padding=8:margin=8:color=white`, '-frames:v', '1', '-q:v', '4', target])
  return shot.map(clock)
}

function hear(media, words, { language, download }) {
  console.error('Listening to the words...')
  const result = spawn(process.execPath, [CAPTIONS, 'listen', media, '-o', words, '--language', language,
    ...(download ? ['--download'] : [])], download ? 'inherit' : 'pipe')
  if (result.status === NEEDS_DOWNLOAD) {
    console.error(result.stderr.trim())
    return NEEDS_DOWNLOAD
  }
  if (result.status !== 0) {
    if (/No speech found/.test(result.stderr ?? '')) return null
    throw new UserError(result.stderr?.trim().split('\n').at(-1) || 'Could not hear the file')
  }
  const spoken = spokenOnly(readWords(readJson(words)))
  return spoken.length ? spoken : null
}

function outputFolder(given, name) {
  if (given) return resolve(given)
  const base = `${new Date().toISOString().slice(0, 10)}-${name}`
  let folder = join(OUTPUT, base)
  for (let n = 2; existsSync(folder); n++) folder = join(OUTPUT, `${base}-${n}`)
  return folder
}

const slug = text => String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)

function main() {
  const { values, positionals: [input, extra] } = parseArgs({
    allowPositionals: true,
    options: {
      timings: { type: 'boolean' }, frames: { type: 'boolean' }, long: { type: 'boolean' }, download: { type: 'boolean' },
      language: { type: 'string', default: 'ar' }, cookies: { type: 'string' }, output: { type: 'string', short: 'o' },
    },
  })
  if (!input || extra) throw new UserError('Usage: transcript <link or file> [--timings] [--frames] [--language ar|en] (one at a time)')
  if (values.cookies && !BROWSERS.includes(values.cookies)) throw new UserError(`--cookies takes ${BROWSERS.join(', ')}`)
  const link = existsSync(input) ? null : readLink(input)
  if (!link && !statSync(input, { throwIfNoEntry: false })?.isFile()) throw new UserError(`File not found: ${input}`)

  const temp = mkdtempSync(join(tmpdir(), 'transcript-'))
  try {
    const source = link ? fetchMedia(link, temp, values) : { path: resolve(input) }
    const media = probe(source.path)
    if (!link && !values.long && media.duration > LONG) throw new UserError(`Longer than ${LONG / 60} minutes. It takes a while to hear: tell the user, then add --long.`)
    if (!media.audio && !(values.frames && media.video)) throw new UserError('That file has no sound. Add --frames to look at the picture instead.')
    const words = media.audio ? hear(source.path, join(temp, 'words.json'), values) : null
    if (words === NEEDS_DOWNLOAD) { process.exitCode = NEEDS_DOWNLOAD; return }
    if (!words && !(values.frames && media.video)) throw new UserError('No speech heard. If the video talks through text on screen, add --frames.')

    const name = link ? `${link.site}-${slug(source.id) || 'video'}` : slug(basename(input, extname(input))) || 'recording'
    const folder = outputFolder(values.output, name)
    mkdirSync(folder, { recursive: true })
    const save = (file, text) => writeFileSync(join(folder, file), text)
    if (words) {
      save('text.txt', plainText(words))
      save('words.json', JSON.stringify({ words }, null, 1) + '\n')
      if (values.timings) save('timed.txt', timedText(words))
    }
    const times = values.frames && media.video ? frameSheet(source.path, media.duration, temp, join(folder, 'frames.jpg')) : null

    if (link) console.log(`Source: ${link.url}${source.by ? `\nBy: ${source.by}` : ''}${source.title ? `\nTitle: ${source.title.replace(/\s+/g, ' ').slice(0, 200)}` : ''}`)
    if (words) console.log(`\n${timedText(words)}\nPACE ${JSON.stringify(pace(words, media.duration))}`)
    else console.log(`\nNo speech heard. Length ${clock(media.duration)}.`)
    if (times) console.log(`FRAMES ${join(folder, 'frames.jpg')} (left to right, top to bottom: ${times.join(' ')})`)
    console.log(`SAVED ${folder}`)
    if (words) console.error('The words are machine-heard: names, numbers and some dialect can be wrong. Fix them before quoting.')
  } finally { rmSync(temp, { recursive: true, force: true }) }
}

try { main() }
catch (error) {
  if (!(error instanceof UserError) && error.code !== 'ERR_PARSE_ARGS_UNKNOWN_OPTION') throw error
  console.error(`transcript: ${error.message}`)
  process.exitCode = 1
}
