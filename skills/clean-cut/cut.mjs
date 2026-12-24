// Cut a talking video: remove long pauses, list what else could go, build an editable project.
//   cut plan <video> <words.json> [-o cuts.json] [--pace tight|natural|relaxed]
//   cut build <cuts.json> --project <dir> [--drop "4,7,x2,1:02-1:05"] [--punch] [--focus 0.6] [--fit] [--force]
//   cut clip <cuts.json> --project <dir> (--sentences "40-52" | --from 12:30 --to 13:15) [same options] [--wide]
//   cut frame <video> --at "12,1:05" [-o frame.jpg]
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { readJson, round, runTool, UserError } from '../../scripts/kit.mjs'
import { readWords } from '../captions/words.mjs'
import { analyse, checkJoins, choose, keepRanges, moveWords, PACES, parsePicks, seconds, sentences, suggest, timeline, wordless } from './analyze.mjs'
import { backdrop, copySize, grid, makeCopy, outputFps, probe, readAudio } from './media.mjs'
import { canvasFor, focusPieces, openTarget, parseFocus, sizing, writeProject } from './project.mjs'

const HANDLE = 2
const SHOWN = 150

function options(args, spec) {
  try { return parseArgs({ args, options: spec, allowPositionals: true }) }
  catch (error) { throw new UserError(error.message.split(/\.?\s*(?:\n|To specify)/)[0]) }
}

function clock(time) {
  const tenths = Math.round(time * 10)
  const h = Math.floor(tenths / 36000)
  const m = Math.floor(tenths / 600) % 60
  const s = (tenths % 600 / 10).toFixed(1).padStart(4, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

function paceOf(name) {
  if (!Object.hasOwn(PACES, name)) throw new UserError(`--pace is one of: ${Object.keys(PACES).join(', ')}`)
  return name
}

const total = ranges => ranges.reduce((sum, range) => sum + range.out - range.in, 0)

function load(video, wordsFile) {
  const info = probe(video)
  const words = readWords(readJson(wordsFile)).map(word => ({ ...word, start: word.start + info.audioDelay, end: word.end + info.audioDelay }))
  if (!words.length) throw new UserError(`${wordsFile} has no words`)
  const { samples, rate } = readAudio(info)
  return { info, model: analyse(samples, rate, words) }
}

function describe(info) {
  const notes = [info.width > info.height ? 'wide' : 'vertical', `${info.width}x${info.height}`, info.codec,
    info.rotation && 'rotated', info.vfr && 'variable frame rate', info.hdr && 'HDR']
  return notes.filter(Boolean).join(', ')
}

function listing(model, list, suggestions, ranges, info) {
  const marks = sentence => suggestions
    .filter(item => item.words && item.words[0] <= sentence.to && item.words[1] >= sentence.from)
    .map(item => item.id)
  const lines = [`Video: ${clock(info.duration)} (${describe(info)}). Cutting long pauses alone: about ${clock(total(ranges))}.`, '']
  for (const sentence of list) {
    const tags = marks(sentence)
    lines.push(`${String(sentence.n).padStart(4)}  ${clock(sentence.start).padStart(7)}  ${sentence.text}${tags.length ? `   (${tags.join(', ')})` : ''}`)
  }
  if (suggestions.length) {
    lines.push('', 'Suggestions. None of these is removed unless it is named in --drop:')
    for (const item of suggestions) {
      const where = item.words ? `sentence ${list.find(s => s.to >= item.words[0]).n}` : `at ${clock(item.start)}-${clock(item.end)}`
      lines.push(`  ${item.id.padEnd(4)} ${item.kind.padEnd(8)} ${where}: ${item.text ? `«${item.text}» ` : ''}${item.why}`)
    }
  }
  return lines.join('\n')
}

function plan(args) {
  const { values, positionals: [video, wordsFile] } = options(args, {
    output: { type: 'string', short: 'o', default: 'cuts.json' }, pace: { type: 'string', default: 'natural' },
  })
  if (!video || !wordsFile) throw new UserError('Usage: cut plan <video> <words.json> [-o cuts.json]')
  const pace = paceOf(values.pace)
  const { info, model } = load(video, wordsFile)
  const list = sentences(model)
  const suggestions = suggest(model, list)
  const ranges = keepRanges(model, model.words.map((_, i) => i), pace)
  const output = resolve(values.output)
  const local = path => relative(dirname(output), resolve(path)) || '.'
  mkdirSync(dirname(output), { recursive: true })
  writeFileSync(output, JSON.stringify({
    video: local(video), words: local(wordsFile), size: info.size, count: model.words.length, pace,
    sentences: list.map(({ n, start, end, text }) => ({ n, start: round(start), end: round(end), text })),
    suggestions,
  }, null, 1) + '\n')
  const text = listing(model, list, suggestions, ranges, info)
  const textFile = output.replace(/\.json$/i, '') + '.txt'
  writeFileSync(textFile, text + '\n')
  // An hour of talk is more than an agent can take in from one command.
  const lines = text.split('\n')
  console.log(lines.length <= SHOWN ? text
    : `${lines.slice(0, SHOWN).join('\n')}\n... ${lines.length - SHOWN} more lines. Read the whole list in parts from ${textFile}`)
  console.log(`\nSaved ${output} and ${textFile}`)
  if (model.noisy) console.log('NOTE: the background is loud, so some pauses may be missed. Check the result by ear.')
}

/** The saved plan again, with the audio measured fresh so edits to words.json count. */
function reopen(file) {
  const saved = readJson(file)
  if (!saved.video || !saved.words) throw new UserError(`${file} is not a cut plan. Run cut plan first.`)
  const at = path => resolve(dirname(resolve(file)), path)
  const { info, model } = load(at(saved.video), at(saved.words))
  if (info.size !== saved.size) throw new UserError('The video changed since the plan was made. Run cut plan again.')
  const list = sentences(model)
  const moved = model.words.length !== saved.count || list.length !== saved.sentences.length
    || list.some((s, i) => Math.abs(s.start - saved.sentences[i].start) > 0.3)
  if (moved) throw new UserError('words.json changed enough to renumber the sentences. Run cut plan again and pick from the new list.')
  // The suggestion numbers the person saw, even if a spelling was fixed since.
  return { saved, info, model, list, suggestions: saved.suggestions, wordsFile: at(saved.words) }
}

function wantedSentences(values, list) {
  if (values.sentences && (values.from || values.to)) throw new UserError('Use --sentences or --from/--to, not both.')
  if (values.sentences) return parsePicks(values.sentences, list.length).numbers
  const from = values.from ? seconds(values.from) : 0
  const to = values.to ? seconds(values.to) : Infinity
  const picked = list.filter(s => (s.start + s.end) / 2 >= from && (s.start + s.end) / 2 < to).map(s => s.n)
  if (!picked.length) throw new UserError('No speech between those times. Check them against the sentence list.')
  return picked
}

function editingCopy(dir, existing, info, { from, to, reframe }) {
  const [width, height] = copySize(info, reframe)
  const fps = outputFps(info)
  const target = join(dir, 'assets', 'source.mp4')
  const there = statSync(target, { throwIfNoEntry: false })
  const source = statSync(info.file)
  if (there && there.ino === source.ino && there.dev === source.dev) {
    throw new UserError('That video is this project\'s own editing copy. Build into a new folder.')
  }
  const old = existing.notes?.copy
  const usable = old && existsSync(target) && old.size === info.size && old.mtime === info.mtime && old.width === width
    && old.height === height && old.fps === fps && old.from <= from + 0.001 && old.to >= to - 0.001
  if (usable) {
    console.error('Using the editing copy made last time.')
    return old
  }
  mkdirSync(join(dir, 'assets'), { recursive: true })
  console.error(`Preparing a light editing copy (${width}x${height}, ${fps} fps${info.hdr ? ', HDR turned into normal colour' : ''}). `
    + `The original stays as it is.${to - from > 180 ? ' A long video takes a few minutes.' : ''}`)
  makeCopy(info, target, { from, to, width, height, fps })
  return { size: info.size, mtime: info.mtime, width, height, fps, from, to }
}

function make(command, args) {
  const { values, positionals: [file] } = options(args, {
    project: { type: 'string' }, drop: { type: 'string' }, sentences: { type: 'string' }, from: { type: 'string' },
    to: { type: 'string' }, focus: { type: 'string' }, fit: { type: 'boolean' }, vertical: { type: 'boolean' },
    wide: { type: 'boolean' }, punch: { type: 'boolean' }, pace: { type: 'string' }, force: { type: 'boolean' },
  })
  if (!file || !values.project) throw new UserError(`Usage: cut ${command} <cuts.json> --project <new folder>`)
  if (command === 'clip' && !values.sentences && !values.from && !values.to) {
    throw new UserError('cut clip needs --sentences "40-52" or --from and --to')
  }
  const points = parseFocus(values.focus)
  const { saved, info, model, list, suggestions, wordsFile } = reopen(file)
  const pace = paceOf(values.pace ?? saved.pace)
  const dropped = parsePicks(values.drop, list.length, suggestions)
  const cutouts = [...dropped.ranges, ...dropped.ids.filter(item => !item.words).map(item => [item.start, item.end])]
  const order = choose(model, list, { wanted: wantedSentences(values, list), dropped, cutouts })
  if (!order.length) throw new UserError('Nothing is left after those removals.')
  const ranges = keepRanges(model, order, pace, wordless(model, cutouts))

  const landscape = info.width > info.height
  const vertical = values.vertical || values.fit || values.focus !== undefined || (command === 'clip' && landscape && !values.wide)
  if (values.wide && vertical) throw new UserError('--wide keeps the picture as it is; do not mix it with --focus, --fit or --vertical.')
  const canvas = canvasFor(info, { vertical })
  const fit = Boolean(values.fit) && landscape

  const dir = resolve(values.project)
  const existing = openTarget(dir, values)
  // The build writes <project>/words.json. If that is the listened file, keep the original under another name.
  if (wordsFile === join(dir, 'words.json') && !existing.notes) {
    const keep = join(dir, 'words.source.json')
    copyFileSync(wordsFile, keep)
    writeFileSync(file, JSON.stringify({ ...saved, words: relative(dirname(resolve(file)), keep) }, null, 1) + '\n')
  } else if (wordsFile === join(dir, 'words.json')) {
    throw new UserError('The plan points at this project\'s own words.json, which is on the new timeline. Run cut plan again with the listened words.')
  }
  // A short needs only its passage; a full cut keeps the whole video so clips can be stretched in the app.
  const passage = command === 'clip'
  const copy = editingCopy(dir, existing, info, {
    from: passage ? Math.max(0, Math.floor(Math.min(...ranges.map(r => r.in)) - HANDLE)) : 0,
    to: passage ? Math.min(info.duration, Math.ceil(Math.max(...ranges.map(r => r.out)) + HANDLE)) : info.duration,
    reframe: vertical && landscape,
  })

  const cuts = timeline(ranges, copy.fps, copy.from)
  if (!cuts.length) throw new UserError('Nothing is left after those removals.')
  const joins = checkJoins(model, cuts)
  const rough = joins.filter(join => !join.clean)
  // A short fade keeps a cut through sound from clicking.
  for (const { index } of rough) {
    cuts[index].fadeIn = true
    cuts[index - 1].fadeOut = true
  }
  const pieces = focusPieces(cuts, points, copy.fps)
  const { words, lost } = moveWords(model, order, pieces)
  if (fit) backdrop(join(dir, 'assets', 'source.mp4'), pieces[0].mediaStart + pieces[0].duration / 2, join(dir, 'assets', 'backdrop.jpg'))
  const cropAsked = values.vertical || values.focus !== undefined || (vertical && landscape)
  const objectFit = fit ? 'cover' : sizing(info, canvas, { reframe: cropAsked })
  const { duration, kept, dropped: unmounted } = writeProject(dir, existing, { canvas, pieces, info, fit, objectFit, punch: values.punch, copy })
  writeFileSync(join(dir, 'words.json'), JSON.stringify({ words }, null, 1) + '\n')

  console.log(`Project: ${dir}`)
  console.log(`${clock(duration)} in ${pieces.length} clips, ${canvas.width}x${canvas.height}. Words on the new timeline: ${join(dir, 'words.json')}`)
  console.log(`Joins measured: ${joins.length - rough.length} of ${joins.length} fall in silence.`)
  for (const item of rough) {
    console.log(`  CHECK at ${clock(item.at)}: the cut goes through sound (${item.level} dB). Play it; original ${clock(item.source[0])} to ${clock(item.source[1])}.`)
  }
  if (lost) console.log(`NOTE: ${lost} words had no sound of their own and were left out of words.json.`)
  if (pieces.length > 150) console.log('NOTE: that is a lot of clips and the app may feel slow. Cut long videos in parts with cut clip.')
  if (vertical && landscape && !fit && values.focus === undefined) {
    console.log('NOTE: the picture was cropped around the middle. Look at a snapshot; if the face is off, run cut frame and pass --focus.')
  }
  if (kept) console.log('NOTE: the timing changed. Run captions build again, and check the other scenes still sit on their sentences.')
  if (unmounted) console.log('NOTE: the shape of the video changed, so scenes added before are off the timeline. Build them again and paste their mount lines.')
  if (objectFit === 'contain') console.log('NOTE: the video is not the shape of the frame, so it shows whole with bars around it. --vertical crops it to 9:16 instead.')
}

function frame(args) {
  const { values, positionals: [video] } = options(args, { at: { type: 'string' }, output: { type: 'string', short: 'o', default: 'frame.jpg' } })
  if (!video || !values.at) throw new UserError('Usage: cut frame <video> --at "12,1:05" [-o frame.jpg]')
  const times = values.at.split(/[,،]/).map(seconds)
  if (times.length > 8) throw new UserError('Ask for 8 moments at most.')
  grid(probe(video), times, values.output)
  console.log(`Saved ${resolve(values.output)}. Stills top to bottom: ${times.map(clock).join(', ')}.`)
  console.log('Lines every 0.1 of the width, red is 0.5. Read where the face is and pass it as --focus.')
}

await runTool('cut', { plan, build: args => make('build', args), clip: args => make('clip', args), frame })
