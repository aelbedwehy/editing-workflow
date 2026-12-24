// Sound effects and music for HyperFrames: real CC0 recordings, placed so each one lands on its picture.
//   sound place cues.json --project dir [--volume 1] [--replace] [--busy]
//   sound music track.mp3 --project dir [--drop 12.4] [--from 0] [--no-voice] [--credit "title, artist, link, licence"]
//   sound level export.mp4 [-o out.mp4] [--lufs -14]
//   sound list
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { openProject, readJson, round, runTool, UserError } from '../../scripts/kit.mjs'
import { attribute, clock, density, findRoot, handEdits, LEVEL, LIBRARY, musicClips, plan, readCues, SOUNDS, takesOf, toListen, writeTags } from './timeline.mjs'

// Music is set by its measured loudness: well under a voice at -16 LUFS, or carrying a video with no voice.
const MUSIC_LUFS = { voice: -30, alone: -18 }

function projectTimes(project) {
  const { open } = findRoot(project.html)
  const duration = Number(attribute(open, 'data-duration'))
  if (!(duration > 0)) throw new UserError('The root element in index.html has no data-duration')
  return { duration, fps: Number(attribute(open, 'data-fps')) || 30 }
}

function guardEdits(project, group, replace) {
  const edits = replace ? [] : handEdits(project.html, group)
  if (edits.length) throw new UserError(`The person changed these by hand: ${edits.join(', ')}. Edit index.html directly, or ask them and run again with --replace.`)
}

function add(project, folder, from, name) {
  const target = join(project.dir, 'assets', folder)
  mkdirSync(target, { recursive: true })
  copyFileSync(from, join(target, name))
  return `assets/${folder}/${name}`
}

// Room tone has to run the whole stretch: copies of the recording are crossfaded so the seam is not heard.
function roomBed(project, name, seconds) {
  const rate = 48000
  const decoded = spawnSync('ffmpeg', ['-v', 'error', '-nostdin', '-i', join(LIBRARY, `${name}.ogg`), '-ac', '1', '-ar', String(rate), '-f', 's16le', '-'], { maxBuffer: 32 * 1024 * 1024, windowsHide: true })
  if (decoded.status !== 0) throw new UserError('ffmpeg could not read the room tone. Run setup again.')
  const loop = decoded.stdout
  const length = Math.ceil(seconds * rate)
  const overlap = Math.min(rate, loop.length >> 3)
  const step = loop.length / 2 - overlap
  const mix = new Float64Array(length)
  for (let offset = 0; offset < length; offset += step) {
    for (let i = 0; i < loop.length / 2 && offset + i < length; i++) {
      const fadeIn = offset && i < overlap ? Math.sin((i / overlap) * Math.PI / 2) : 1
      const fadeOut = i > step ? Math.cos(((i - step) / overlap) * Math.PI / 2) : 1
      mix[offset + i] += loop.readInt16LE(i * 2) * fadeIn * fadeOut
    }
  }
  const data = Buffer.alloc(length * 2)
  mix.forEach((value, i) => data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(value))), i * 2))
  const header = Buffer.alloc(44)
  header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22); header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(rate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34)
  header.write('data', 36); header.writeUInt32LE(data.length, 40)
  const folder = join(project.dir, 'assets', 'sfx')
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'room-bed.wav'), Buffer.concat([header, data]))
  return 'assets/sfx/room-bed.wav'
}

function place(args) {
  const { values, positionals: [file] } = parseArgs({
    args, allowPositionals: true,
    options: { project: { type: 'string', default: '.' }, volume: { type: 'string', default: '1' }, replace: { type: 'boolean' }, busy: { type: 'boolean' } },
  })
  if (!file) throw new UserError('Usage: sound place cues.json --project <dir>')
  const scale = Number(values.volume)
  if (!(scale > 0 && scale <= 3)) throw new UserError('--volume multiplies every effect, between 0.1 and 3')
  const project = openProject(values.project)
  const { duration, fps } = projectTimes(project)
  const cues = readCues(readJson(resolve(file)), duration)
  const warnings = density(cues, duration, values.busy)
  guardEdits(project, 'sfx', values.replace)
  const clips = plan(cues, duration, { fps, volume: scale }).map(clip => ({
    ...clip,
    label: clip.name,
    src: clip.bed ? roomBed(project, clip.name, clip.duration) : add(project, 'sfx', join(LIBRARY, `${clip.name}.ogg`), `${clip.name}.ogg`),
  }))
  writeFileSync(join(project.dir, 'index.html'), writeTags(project.html, 'sfx', clips))
  if (!clips.length) return console.log('All sound effects removed from index.html.')
  const credits = [...new Set(clips.map(clip => clip.name))].map(name => `${SOUNDS[name].title} by ${SOUNDS[name].author}, ${SOUNDS[name].licence}, ${SOUNDS[name].source}`)
  writeFileSync(join(project.dir, 'assets', 'sfx', 'CREDITS.txt'), `Sound effects (no credit required; keep as proof of source)\n${credits.join('\n')}\n`)
  for (const clip of clips) console.log(`${clock(clip.cue.at).padStart(7)}  ${clip.name.padEnd(12)} volume ${String(clip.volume).padEnd(5)}  ${clip.cue.why}`)
  console.log(`\nWritten ${clips.length} audio clips into index.html. You cannot hear them. Ask the person to listen at:`)
  for (const cue of toListen(cues)) console.log(`  ${clock(cue.at)}  ${cue.kind}: ${cue.why}`)
  for (const warning of warnings) console.error(`WARNING: ${warning}`)
}

function loudness(file) {
  const result = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', '-i', file, '-vn', '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true })
  const lufs = Number(/Integrated loudness:\s+I:\s+(-?[\d.]+) LUFS/.exec(result.stderr ?? '')?.[1])
  const seconds = /Duration: (\d+):(\d+):([\d.]+)/.exec(result.stderr ?? '')
  if (result.status !== 0 || !seconds || !Number.isFinite(lufs) || lufs <= -70) throw new UserError(`${file} has no sound ffmpeg can measure`)
  return { lufs, seconds: seconds[1] * 3600 + seconds[2] * 60 + Number(seconds[3]) }
}

function music(args) {
  const { values, positionals: [file] } = parseArgs({
    args, allowPositionals: true,
    options: {
      project: { type: 'string', default: '.' }, drop: { type: 'string' }, from: { type: 'string', default: '0' },
      'no-voice': { type: 'boolean' }, credit: { type: 'string' }, volume: { type: 'string', default: '1' }, replace: { type: 'boolean' },
    },
  })
  if (!file || !existsSync(file)) throw new UserError(`Music file not found: ${file ?? ''}. Usage: sound music track.mp3 --project <dir>`)
  const project = openProject(values.project)
  const { duration } = projectTimes(project)
  const drop = values.drop === undefined ? undefined : Number(values.drop)
  if (drop !== undefined && !(drop > 1 && drop < duration)) throw new UserError(`--drop is the second of the reveal, between 1 and ${duration}`)
  const { lufs, seconds } = loudness(file)
  const from = Number(values.from)
  if (!(from >= 0 && from < seconds)) throw new UserError(`--from must be inside the track (${round(seconds, 1)}s)`)
  guardEdits(project, 'music', values.replace)
  const target = MUSIC_LUFS[values['no-voice'] ? 'alone' : 'voice']
  const volume = round(Math.min(10 ** ((target - lufs) / 20) * (Number(values.volume) || 1), 2))
  const name = (basename(file, extname(file)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'track').slice(0, 40)
  const src = add(project, 'music', file, `${name}${extname(file).toLowerCase()}`)
  const clips = musicClips({ duration, track: seconds, from, drop, volume }).map(clip => ({ ...clip, src, label: name }))
  writeFileSync(join(project.dir, 'index.html'), writeTags(project.html, 'music', clips))
  writeFileSync(join(project.dir, 'assets', 'music', 'CREDITS.txt'), `${values.credit || `${basename(file)}: SOURCE AND LICENCE NOT RECORDED`}\n`)
  console.log(`Music written: ${clips.length} clip(s), volume ${volume} (track ${lufs} LUFS, brought to about ${target}).`)
  if (drop !== undefined) console.log(`It stops at ${clock(drop - 1)} and returns on ${clock(drop)}. Ask them to listen there.`)
  if (!values.credit) console.error('WARNING: licence not recorded. Ask where the track is from and run again with --credit "title, artist, link, licence".')
}

/** A copy of an export brought to the social level; the picture is not re-encoded. */
function level(args) {
  const { values, positionals: [file] } = parseArgs({
    args, allowPositionals: true,
    options: { output: { type: 'string', short: 'o' }, lufs: { type: 'string', default: '-14' } },
  })
  if (!file || !existsSync(file)) throw new UserError(`Video not found: ${file ?? ''}. Usage: sound level export.mp4`)
  const target = Number(values.lufs)
  if (!(target >= -24 && target <= -10)) throw new UserError('--lufs is between -24 and -10')
  const output = values.output || join(dirname(file), `${basename(file, extname(file))}-leveled${extname(file)}`)
  if (resolve(output) === resolve(file)) throw new UserError('Choose another name for the output; the original stays as it is')
  const goal = `loudnorm=I=${target}:TP=-1.5:LRA=11`
  const ffmpeg = extra => {
    const result = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', '-y', '-i', resolve(file), ...extra], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true })
    if (result.status !== 0) throw new UserError(`ffmpeg could not process ${file}. Does it have sound?`)
    return result.stderr
  }
  // Two passes: the first measures, the second applies one steady gain where the peaks allow it.
  const report = ffmpeg(['-vn', '-af', `${goal}:print_format=json`, '-f', 'null', '-'])
  const heard = JSON.parse(report.slice(report.lastIndexOf('{'), report.lastIndexOf('}') + 1))
  if (!Number.isFinite(Number(heard.input_i))) throw new UserError(`${file} is silent; there is nothing to level`)
  const measured = `measured_I=${heard.input_i}:measured_TP=${heard.input_tp}:measured_LRA=${heard.input_lra}:measured_thresh=${heard.input_thresh}:offset=${heard.target_offset}`
  ffmpeg(['-map', '0:v?', '-map', '0:a:0', '-c:v', 'copy', '-af', `${goal}:${measured}:linear=true`, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', resolve(output)])
  console.log(`${output}: was ${heard.input_i} LUFS, now about ${target} with peaks under -1.5 dBTP. Check it with check-video.`)
}

function list() {
  for (const kind of Object.keys(LEVEL)) {
    for (const name of takesOf(kind)) {
      const sound = SOUNDS[name]
      console.log(`${name.padEnd(13)} ${String(sound.seconds).padStart(6)}s  hits at ${String(sound.hit).padEnd(5)}  ${sound.title} (${sound.author})`)
    }
  }
}

await runTool('sound', { place, music, level, list })
