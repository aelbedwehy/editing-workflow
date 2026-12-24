// The paper-collage ("Vox") scene builder: a short JSON in, editable HyperFrames scenes out.
//   vox build scenes.json [--project dir] [--words words.json] [--no-captions]
//   vox pieces
import { existsSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { openProject, readJson, round, runTool, UserError, useFonts, writeScene } from '../../scripts/kit.mjs'
import { readLook } from '../../scripts/look.mjs'
import { readWords } from '../captions/words.mjs'
import { mountScenes } from './vox-mount.mjs'
import { writePaper } from './vox-paper.mjs'
import { CUTOUTS } from './vox-pieces.mjs'
import { pickSounds, planScenes } from './vox-plan.mjs'
import { drawScene } from './vox-scenes.mjs'

const MARK = '<!-- vox scene -->\n'

// Scenes from an earlier, longer build would stay on disk and confuse the next person to look.
function removeStale(project, keep) {
  const folder = join(project.dir, 'compositions')
  if (!existsSync(folder)) return
  for (const name of readdirSync(folder)) {
    const file = join(folder, name)
    if (/^vox-\d+\.html$/.test(name) && !keep.has(name) && readFileSync(file, 'utf8').startsWith(MARK)) unlinkSync(file)
  }
}

function build(args) {
  const { values, positionals: [file] } = parseArgs({
    args, allowPositionals: true,
    options: { project: { type: 'string', default: '.' }, words: { type: 'string' }, 'no-captions': { type: 'boolean', default: false } },
  })
  if (!file) throw new UserError('Usage: vox build scenes.json --project <project folder>')
  const project = openProject(values.project)
  const look = readLook(project.dir)
  const spec = readJson(resolve(file))
  const folders = [dirname(resolve(file)), project.dir, process.cwd()]
  const wordsFile = values.words ? resolve(values.words)
    : spec.words && folders.map(folder => resolve(folder, spec.words)).find(path => existsSync(path))
  if (spec.words && !values.words && !wordsFile) throw new UserError(`Words file not found: ${spec.words}`)
  const words = wordsFile ? readWords(readJson(wordsFile)) : null
  const captions = !values['no-captions'] && spec.captions !== false
  const scenes = planScenes(spec, words)

  writePaper(project)
  const fontCss = useFonts(project, ['lalezar', 'rubik', 'readex', 'playpen'])
  const cues = []
  // Every scene is drawn before any is written, so a mistake in the last one leaves the old build whole.
  const sheets = scenes.map((scene, index) => drawScene(scene, { project, words, captions, folders, index }))
  const built = scenes.map((scene, index) => {
    const drawn = sheets[index]
    const accent = scene.accent || spec.accent || look?.colors?.accent
    if (accent && !/^#[0-9a-f]{6}$/i.test(accent)) throw new UserError(`Scene ${scene.id}: "accent" is a colour like "#E4572E"`)
    const variables = accent
      ? drawn.variables.map(item => item.id === 'accent' ? { ...item, default: accent } : item)
      : drawn.variables
    cues.push(...drawn.cues)
    const written = writeScene(project, {
      id: scene.id, css: `${fontCss}\n    ${drawn.css}`, body: drawn.body, script: drawn.script, faces: drawn.faces,
      variables, start: scene.start, duration: scene.slot,
      track: 5 + index % 2, layer: Math.min(49, 10 + index),
    })
    writeFileSync(written.file, MARK + readFileSync(written.file, 'utf8'))
    return { ...written, scene }
  })
  removeStale(project, new Set(scenes.map(scene => `${scene.id}.html`)))

  const end = round(Math.max(...scenes.map(scene => scene.start + scene.slot)))
  const mounted = mountScenes(project, built.map(item => item.mount), end)
  const length = Math.max(end, Number(/data-duration="([\d.]+)"/.exec(project.html)?.[1]) || 0)
  const sounds = pickSounds(cues, length)
  writeFileSync(join(project.dir, 'vox-cues.json'), JSON.stringify({ cues: sounds }, null, 1) + '\n')
  console.log(JSON.stringify({
    scenes: scenes.map(scene => ({ id: scene.id, type: scene.type, start: scene.start, end: scene.end })),
    mounted: mounted.ok ? 'index.html updated' : 'NOT mounted: paste these lines inside the root element of index.html',
    ...(mounted.ok ? {} : { mount: built.map(item => item.mount) }),
    sounds: `${sounds.length} cues in vox-cues.json, for: RUN sound place <project>/vox-cues.json --project <project>`,
  }, null, 1))
  if (mounted.duration) console.error(`NOTE: the video was made longer, to ${mounted.duration}s, so the last scene plays.`)
  const spokenTo = words?.at(-1)?.end ?? 0
  if (scenes[0].start === 0 && spokenTo - end > 1) {
    console.error(`NOTE: the speech goes on to ${round(spokenTo, 1)}s but the scenes stop at ${end}s. Give the last scene "until" or add scenes.`)
  }
}

function pieces() {
  for (const [name, what] of Object.entries(CUTOUTS)) console.log(`${name.padEnd(11)} ${what}`)
}

await runTool('vox', { build, pieces })
