// Ready scenes for the video styles: pick a sample, give it your words, and it lands in the project.
//   scene list [style]
//   scene show <sample>
//   scene add <sample> --project <dir> [--at 6.2 | --at "spoken words"] [--duration 4 | --until "spoken words"]
//         [--set name=value ...] [--data fields.json] [--id shot-02] [--down 300]
//         (--down moves a card or label that sits over the footage; a minus sign moves it up)
//   scene build --project <dir>        (again from shots.json: after a new cut, a new look or an edit to that file)
//   scene remove <id> --project <dir>
//   scene still <sample> -o out.png [--set name=value ...] [--photo behind.jpg] [--time 2.5] [--wide]
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { openProject, readJson, round, runTool, UserError } from '../../scripts/kit.mjs'
import { readLook } from '../../scripts/look.mjs'
import { readWords } from '../captions/words.mjs'
import { drawShot, loadSample, sampleNames, timeShot } from './scene-kit.mjs'
import { mountScenes } from './vox-mount.mjs'
import { pickSounds } from './vox-plan.mjs'

const options = (args, spec) => {
  try { return parseArgs({ args, options: spec, allowPositionals: true }) }
  catch (error) { throw new UserError(error.message.split(/\.?\s*(?:\n|To specify)/)[0]) }
}

const shotsFile = project => join(project.dir, 'shots.json')
const readShots = project => existsSync(shotsFile(project)) ? readJson(shotsFile(project)).shots ?? [] : []
const saveShots = (project, shots) => writeFileSync(shotsFile(project), JSON.stringify({ shots }, null, 1) + '\n')

function readWordsOf(project, named) {
  const file = named ? resolve(named) : join(project.dir, 'words.json')
  if (named && !existsSync(file)) throw new UserError(`File not found: ${file}`)
  return existsSync(file) ? readWords(readJson(file)) : null
}

/** "--set title=كلام" and a JSON file end up as one object. Names are checked against the sample. */
function readFields(values, sample) {
  const given = values.data ? readJson(resolve(values.data)) : {}
  for (const item of values.set ?? []) {
    const at = item.indexOf('=')
    if (at < 1) throw new UserError(`--set looks like name=value, not "${item}"`)
    given[item.slice(0, at).trim()] = item.slice(at + 1)
  }
  const known = [...sample.fields.map(field => field.id), ...Object.keys(sample.colors)]
  const wrong = Object.keys(given).find(name => !known.includes(name))
  if (wrong) throw new UserError(`"${wrong}" is not a field of ${sample.name}. It has: ${known.join(', ')}`)
  return given
}

// Draws the given shots again and writes the sound list for all of them.
function build(project, shots, wanted, words) {
  const look = readLook(project.dir)
  const done = []
  const drawn = shots.map(shot => {
    const sample = loadSample(shot.sample)
    const timing = timeShot(shot, sample, words)
    if (!wanted.has(shot.id)) return { shot, timing, cues: shot.cues ?? [] }
    const { mount, cues } = drawShot(project, sample, { ...shot, ...timing }, { look, words })
    const mounted = mountScenes(project, [mount], round(timing.start + timing.length), new RegExp(`compositions/${shot.id}\\.html`))
    if (!mounted.ok) throw new UserError('index.html has no root composition to put the scene in')
    done.push({ id: shot.id, sample: shot.sample, from: timing.start, to: round(timing.start + timing.length) })
    return { shot: { ...shot, cues }, timing, cues }
  })
  saveShots(project, drawn.map(item => item.shot))
  const end = Math.max(...drawn.map(item => item.timing.start + item.timing.length))
  const cues = drawn.flatMap(item => item.cues.map(cue => ({ weight: 1, ...cue, at: round(item.timing.start + cue.at, 2) })))
  writeFileSync(join(project.dir, 'shot-cues.json'), JSON.stringify({ cues: pickSounds(cues, end + 1) }, null, 1) + '\n')
  return done
}

function report(done) {
  console.log(JSON.stringify({ added: done, sounds: 'shot-cues.json, for: RUN sound place <project>/shot-cues.json --project <project>' }, null, 1))
}

function add(args) {
  const { values, positionals: [name] } = options(args, {
    project: { type: 'string', default: '.' }, at: { type: 'string' }, duration: { type: 'string' }, until: { type: 'string' },
    set: { type: 'string', multiple: true }, data: { type: 'string' }, id: { type: 'string' }, words: { type: 'string' }, down: { type: 'string' },
  })
  const down = values.down === undefined ? undefined : Number(values.down)
  if (down !== undefined && !(Math.abs(down) <= 1500)) throw new UserError('--down is a distance like 300, or --down=-200 to move up')
  if (!name) throw new UserError('Usage: scene add <sample> --project <dir> --at <second or spoken words>. "scene list" names the samples.')
  const project = openProject(values.project)
  const sample = loadSample(name)
  if (down && sample.kind === 'full') throw new UserError(`${name} fills the frame, so --down does not apply`)
  const shots = readShots(project)
  const id = values.id ?? `shot-${String(Math.max(0, ...shots.map(shot => Number(shot.id.slice(5)))) + 1).padStart(2, '0')}`
  if (!/^shot-\d{2,}$/.test(id)) throw new UserError('--id looks like shot-02')
  const previous = shots.find(shot => shot.id === id)
  const kept = previous?.sample === name ? previous : {}
  const shot = {
    ...kept, id, sample: name,
    ...(values.at !== undefined && { at: values.at }),
    ...(values.duration !== undefined && { duration: Number(values.duration), until: undefined }),
    ...(values.until !== undefined && { until: values.until, duration: undefined }),
    ...(down !== undefined && { down }),
    set: { ...kept.set, ...readFields(values, sample) },
  }
  const next = previous ? shots.map(item => item.id === id ? shot : item) : [...shots, shot]
  report(build(project, next, new Set([id]), readWordsOf(project, values.words)))
}

function rebuild(args) {
  const { values } = options(args, { project: { type: 'string', default: '.' }, words: { type: 'string' } })
  const project = openProject(values.project)
  const shots = readShots(project)
  if (!shots.length) throw new UserError('This project has no scenes yet. Add one with: scene add <sample> --project <dir>')
  report(build(project, shots, new Set(shots.map(shot => shot.id)), readWordsOf(project, values.words)))
}

function remove(args) {
  const { values, positionals: [id] } = options(args, { project: { type: 'string', default: '.' } })
  const project = openProject(values.project)
  const shots = readShots(project)
  if (!shots.some(shot => shot.id === id)) throw new UserError(`No scene called ${id ?? ''}. There are: ${shots.map(shot => `${shot.id} (${shot.sample})`).join(', ') || 'none'}`)
  mountScenes(project, [], 0, new RegExp(`compositions/${id}\\.html`))
  rmSync(join(project.dir, 'compositions', `${id}.html`), { force: true })
  saveShots(project, shots.filter(shot => shot.id !== id))
  console.log(`Removed ${id}`)
}

function list([style]) {
  const samples = sampleNames().map(loadSample).filter(sample => !style || sample.style === style || sample.name === style)
  if (!samples.length) throw new UserError(`No samples for "${style}"`)
  for (const sample of samples) console.log(`${sample.name.padEnd(18)} ${sample.style.padEnd(18)} ${sample.kind.padEnd(5)} ${sample.title}`)
}

function show([name]) {
  if (!name) throw new UserError('Usage: scene show <sample>')
  const sample = loadSample(name)
  console.log(`${sample.name}: ${sample.title}. ${sample.kind === 'full' ? 'Fills the frame' : 'Sits over the footage'}, usually ${sample.seconds}s.${sample.about ? ` ${sample.about}` : ''}`)
  for (const field of sample.fields) console.log(`  ${field.id.padEnd(12)} ${field.type.padEnd(7)} ${field.label}. Now: ${JSON.stringify(field.default)}`)
  console.log(`  colours      ${Object.entries(sample.colors).map(([id, value]) => `${id}=${value}`).join('  ')}`)
}

const STILL = `<!doctype html>
<html lang="ar"><head><meta charset="UTF-8" /><meta name="viewport" content="width=WIDE, height=TALL" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>html,body{margin:0;width:WIDEpx;height:TALLpx;overflow:hidden;background:#0d0f12}#photo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}</style></head>
<body><div id="root" data-composition-id="main" data-start="0" data-duration="SECONDS" data-width="WIDE" data-height="TALL">
PHOTO</div><script>window.__timelines["main"] = gsap.timeline({ paused: true });</script></body></html>
`

function still(args) {
  const { values, positionals: [name] } = options(args, {
    output: { type: 'string', short: 'o' }, set: { type: 'string', multiple: true }, data: { type: 'string' },
    photo: { type: 'string' }, time: { type: 'string' }, wide: { type: 'boolean' }, look: { type: 'string' }, keep: { type: 'string' },
  })
  if (!name || !values.output) throw new UserError('Usage: scene still <sample> -o out.png [--photo behind.jpg] [--time 2.5]')
  const cli = process.env.EDITING_WORKFLOW_CLI
  if (!cli || !existsSync(cli)) throw new UserError('Start this with the workflow launcher (RUN scene ...). If it still fails, run setup.')
  const sample = loadSample(name)
  const [width, height] = values.wide ? [1920, 1080] : [1080, 1920]
  const dir = values.keep ? resolve(values.keep) : mkdtempSync(join(tmpdir(), 'scene-still-'))
  try {
    mkdirSync(join(dir, 'assets'), { recursive: true })
    if (values.photo) {
      if (!existsSync(values.photo)) throw new UserError(`Picture not found: ${values.photo}`)
      copyFileSync(values.photo, join(dir, 'assets', 'photo.jpg'))
    }
    writeFileSync(join(dir, 'hyperframes.json'), '{}\n')
    writeFileSync(join(dir, 'index.html'), STILL.replaceAll('WIDE', width).replaceAll('TALL', height).replaceAll('SECONDS', sample.seconds)
      .replace('PHOTO', values.photo ? `<img id="photo" class="clip" src="assets/photo.jpg" alt="" data-start="0" data-duration="${sample.seconds}" data-track-index="0" />\n` : ''))
    const project = openProject(dir)
    const { mount } = drawShot(project, sample, { id: 'shot-01', set: readFields(values, sample), start: 0, length: sample.seconds },
      { look: values.look ? readJson(resolve(values.look)) : null, words: null })
    mountScenes(project, [mount], sample.seconds, /compositions\/shot-01\.html/)
    const shots = join(dir, 'shot')
    const time = String(values.time ?? sample.still ?? round(sample.seconds * 0.7, 2))
    const result = spawnSync(process.execPath, [cli, 'snapshot', dir, '--at', time, '--no-end', '-o', shots], { encoding: 'utf8', windowsHide: true })
    const png = existsSync(shots) && readdirSync(shots).find(file => file.endsWith('.png'))
    if (!png) throw new UserError(`The picture did not render: ${(result.stderr || result.stdout || '').trim().split('\n').at(-1)}`)
    mkdirSync(dirname(resolve(values.output)), { recursive: true })
    copyFileSync(join(shots, png), resolve(values.output))
    console.log(resolve(values.output))
  } finally { if (!values.keep) rmSync(dir, { recursive: true, force: true }) }
}

await runTool('scene', { list, show, add, build: rebuild, remove, still })
