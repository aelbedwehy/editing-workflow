// Arabic captions for HyperFrames: hear the words, fix them, draw them in one of eight styles.
//   captions listen <video> -o words.json [--script text.txt] [--language ar] [--download]
//   captions align <words.json> --script text.txt
//   captions build <words.json> --style word-pop [--project dir] [--keywords "840, Claude"] [--accent "#FFD23F"]
//                  [--hook word-stack [--hook-until 3.2]]   (another style for the opening line)
//   captions styles
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { parseArgs } from 'node:util'
import { escapeHtml, openProject, readJson, round, runTool, seeded, useFonts, UserError, writeScene } from '../../scripts/kit.mjs'
import { contrast, readLook } from '../../scripts/look.mjs'
import { STYLES, placeOf } from './styles.mjs'
import { alignToScript, isLatin, markKeys, openingLine, readWords, snapToSilence, toCards, toSingleWords } from './words.mjs'

// The base model that setup installs garbles Egyptian speech. This one heard about three words in four
// on a real 89 s recording, and only with the prompt: without it, it rewrites the dialect as formal Arabic.
const MODEL = {
  file: 'ggml-large-v3-turbo-q5_0.bin',
  bytes: 574_041_195,
  sha256: '394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2',
  url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-large-v3-turbo-q5_0.bin',
}
const EGYPTIAN = 'ده تسجيل بالعامية المصرية. أنا مش عارف ليه، بس ده اللي حصل، وعشان كده قلت لك إن إحنا هنعمل كده دلوقتي. يعني إيه؟ بص، الموضوع بسيط قوي.'
const NEEDS_DOWNLOAD = 3

const options = (args, spec) => parseArgs({ args, options: spec, allowPositionals: true })
const SHOWN = 150

function saveWords(path, words) {
  mkdirSync(dirname(resolve(path)), { recursive: true })
  writeFileSync(path, JSON.stringify({ words }, null, 1) + '\n')
}

function run(program, args, cwd) {
  const result = spawnSync(program, args, { cwd, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024 })
  if (result.error || result.status !== 0) {
    throw new UserError(`${program} failed: ${result.error?.message || result.stderr.trim().split('\n').at(-1)}`)
  }
  return result
}

async function ensureModel(download) {
  const folder = join(process.env.HYPERFRAMES_CACHE_DIR || join(homedir(), '.cache', 'hyperframes'), 'whisper', 'models')
  const path = join(folder, MODEL.file)
  if (statSync(path, { throwIfNoEntry: false })?.size === MODEL.bytes) return path
  if (!download) {
    console.error('MODEL MISSING: the accurate Arabic speech model is a one-time 547 MB download. Ask the user, then run again with --download.')
    process.exitCode = NEEDS_DOWNLOAD
    return null
  }
  mkdirSync(folder, { recursive: true })
  const partial = `${path}.${process.pid}.part`
  try {
    const response = await fetch(MODEL.url)
    if (!response.ok) throw new UserError(`Model download failed (HTTP ${response.status})`)
    let seen = 0
    let told = 0
    const meter = new Transform({
      transform(chunk, _encoding, done) {
        seen += chunk.length
        const percent = Math.floor(seen / MODEL.bytes * 10) * 10
        if (percent > told) console.error(`Speech model: ${told = percent}%`)
        done(null, chunk)
      },
    })
    await pipeline(Readable.fromWeb(response.body), meter, createWriteStream(partial))
    const hash = createHash('sha256')
    for await (const chunk of createReadStream(partial)) hash.update(chunk)
    if (hash.digest('hex') !== MODEL.sha256) throw new UserError('Model download was damaged. Run again with --download.')
    renameSync(partial, path)
  } finally { rmSync(partial, { force: true }) }
  return path
}

// On Windows whisper-cli reads its command line in the system code page: an Arabic prompt arrives as "????",
// and so does an Arabic user name in a path. A UTF-8 argument file with names relative to a folder
// beside the model avoids both.
function hear(folder, model, language) {
  const args = ['-m', relative(folder, model), '-l', language, '-ojf', '-of', 'heard', '-ml', '1', '-sow', '-np', '-f', 'speech.wav',
    ...(language === 'ar' ? ['--prompt', EGYPTIAN, '--carry-initial-prompt'] : [])]
  writeFileSync(join(folder, 'args.txt'), args.join('\n') + '\n')
  run('whisper-cli', ['@args.txt'], folder)
}

function silencesIn(wav) {
  const { stderr } = run('ffmpeg', ['-hide_banner', '-nostdin', '-i', wav, '-af', 'silencedetect=noise=-34dB:d=0.18', '-f', 'null', '-'])
  const starts = [...stderr.matchAll(/silence_start: (-?[\d.]+)/g)].map(match => Number(match[1]))
  const ends = [...stderr.matchAll(/silence_end: ([\d.]+)/g)].map(match => Number(match[1]))
  return starts.map((start, i) => [Math.max(0, start), ends[i] ?? Infinity])
}

function useScript(words, scriptPath) {
  if (!existsSync(scriptPath)) throw new UserError(`File not found: ${scriptPath}`)
  const { words: aligned, matched } = alignToScript(words, readFileSync(scriptPath, 'utf8'))
  console.error(`Script matched ${Math.round(matched * 100)}% of the words heard.`)
  if (matched < 0.4) console.error('WARNING: that is low. Check that this script is what the person actually says.')
  return aligned
}

function report(words) {
  const cards = toCards(words, { maxWords: 12, maxChars: 70 })
  for (const card of cards.slice(0, SHOWN)) {
    console.log(`${card.start.toFixed(2).padStart(7)}  ${card.words.map(word => word.text).join(' ')}`)
  }
  // An hour of talk is more than an agent can take in from one command.
  if (cards.length > SHOWN) console.log(`... ${cards.length - SHOWN} more lines. "cut plan <video> <words.json>" writes the whole text to a file you can read in parts.`)
}

async function listen(args) {
  const { values, positionals: [input] } = options(args, {
    output: { type: 'string', short: 'o', default: 'words.json' }, script: { type: 'string' },
    language: { type: 'string', default: 'ar' }, download: { type: 'boolean', default: false },
  })
  if (!input || !existsSync(input)) throw new UserError(`Video or audio not found: ${input ?? ''}`)
  const found = await ensureModel(values.download)
  if (!found) return
  const model = realpathSync(found)
  const temp = mkdtempSync(join(dirname(model), 'hear-'))
  try {
    const wav = join(temp, 'speech.wav')
    run('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-i', resolve(input), '-vn', '-ac', '1', '-ar', '16000', wav])
    hear(temp, model, values.language)
    const heard = readWords(readJson(join(temp, 'heard.json')))
    if (!heard.length) throw new UserError('No speech found in that file')
    const timed = snapToSilence(heard, silencesIn(wav))
    const words = values.script ? useScript(timed, values.script) : timed
    saveWords(values.output, words)
    report(words)
    console.error(`${words.length} words saved to ${values.output}. Correct names, numbers and dialect there before building.`)
  } finally { rmSync(temp, { recursive: true, force: true }) }
}

function align(args) {
  const { values, positionals: [file] } = options(args, { script: { type: 'string' }, output: { type: 'string', short: 'o' } })
  if (!file || !values.script) throw new UserError('Usage: captions align <words.json> --script text.txt')
  const words = useScript(readWords(readJson(file)), values.script)
  saveWords(values.output || file, words)
  report(words)
}

// A full stop or comma at the end of a card is noise; a question mark is not.
const trimEnd = card => ({
  ...card,
  words: card.words.map((word, i) => i < card.words.length - 1 ? word : { ...word, text: word.text.replace(/(?<=[^.])[.،,؛]$/, '') }),
})

// Neighbouring English words read left to right inside the Arabic line.
function markup(words, start) {
  const span = word => `<span class="w${word.key ? ' key' : ''}" data-at="${round(Math.max(0, word.start - start))}">${escapeHtml(word.text)}</span>`
  const out = []
  for (let i = 0; i < words.length; i++) {
    let end = i
    while (isLatin(words[i]) && words[end + 1] && (isLatin(words[end + 1]) || /^[\d.]+$/.test(words[end + 1].text))) end++
    out.push(end > i ? `<span dir="ltr" class="ltr">${words.slice(i, end + 1).map(span).join(' ')}</span>` : span(words[i]))
    i = end
  }
  return out.join(' ')
}

// Key words get a row of their own; the rest share rows of up to three.
function rows(words, start) {
  const list = []
  for (const word of words) {
    const last = list.at(-1)
    if (word.key ? last?.big && isLatin(word) : last && !last.big && last.words.length < 3) last.words.push(word)
    else list.push({ big: Boolean(word.key), words: [word] })
  }
  return list.map(row => `<div class="row${row.big ? ' big' : ''}">${markup(row.words, start)}</div>`).join('')
}

function tornEdge(id) {
  const random = seeded(id)
  const top = Array.from({ length: 15 }, (_, i) => `${round(i / 14 * 100, 1)}% ${round(random(0, 7), 1)}%`)
  const bottom = Array.from({ length: 15 }, (_, i) => `${round(100 - i / 14 * 100, 1)}% ${round(random(93, 100), 1)}%`)
  return `polygon(${[...top, ...bottom].join(', ')})`
}

const cardsOf = (words, look) => {
  if (!words.length) return []
  const { single, split } = STYLES[look]
  return (single ? toSingleWords(words, {}) : toCards(words, split)).map(trimEnd).map(card => ({ ...card, look }))
}

function build(args) {
  const { values, positionals: [file] } = options(args, {
    style: { type: 'string' }, project: { type: 'string', default: '.' }, keywords: { type: 'string' },
    accent: { type: 'string' }, size: { type: 'string' }, y: { type: 'string' },
    hook: { type: 'string' }, 'hook-until': { type: 'string' },
  })
  if (!file) throw new UserError(`Usage: captions build <words.json> --style <${Object.keys(STYLES).join('|')}>`)
  const project = openProject(values.project)
  const saved = readLook(project.dir)
  const cap = typeof saved?.captions === 'string' ? { style: saved.captions } : (saved?.captions ?? {})
  const styleName = values.style || (!project.vertical && cap.long) || cap.style
  const style = STYLES[styleName]
  if (!style) throw new UserError(`Usage: captions build <words.json> --style <${Object.keys(STYLES).join('|')}>`)
  if (values.hook && !STYLES[values.hook]) throw new UserError(`--hook is one of: ${Object.keys(STYLES).join(', ')}`)
  const accentOverride = values.accent || cap.accent || saved?.colors?.accent
  if (accentOverride && !/^#[0-9a-f]{6}$/i.test(accentOverride)) throw new UserError('--accent is a colour like "#FFD23F"')
  const surface = style.paper ? '#F5ECDB' : '#0b0c0f'
  const inkOverride = cap.ink || (saved?.colors?.ink && contrast(saved.colors.ink, surface) >= 4.5 ? saved.colors.ink : null)
  if (inkOverride && !/^#[0-9a-f]{6}$/i.test(inkOverride)) throw new UserError('look.json: captions.ink is a colour like "#FFFFFF"')
  const y = values.y ?? (project.vertical && cap.y !== undefined ? String(cap.y) : undefined)
  const words = markKeys(readWords(readJson(file)), values.keywords)
  const split = !values.hook ? 0
    : values['hook-until'] ? words.filter(word => word.start < Number(values['hook-until'])).length : openingLine(words)
  const cards = [...cardsOf(words.slice(0, split), values.hook), ...cardsOf(words.slice(split), styleName)]
  // The opening line's last card must be gone when the next style takes over.
  cards.forEach((card, i) => { if (cards[i + 1]) card.end = Math.min(card.end, cards[i + 1].start) })
  const looks = [...new Set(cards.map(card => card.look))]
  const u = project.scale * (Number(values.size ?? cap.size) || 1)
  const body = cards.map((card, i) => {
    const id = `cap-${i + 1}`
    const { rows: stacked, paper } = STYLES[card.look]
    const text = stacked ? rows(card.words, card.start) : markup(card.words, card.start)
    const line = `<div class="line"${paper ? ` style="clip-path: ${tornEdge(id)}"` : ''}>${text}</div>`
    return `    <div id="${id}" class="clip cap look-${card.look}" data-start="${card.start}" data-duration="${round(card.end - card.start)}" data-track-index="0">`
      + `${paper ? `<div class="paper">${line}</div>` : line}</div>`
  }).join('\n')
  const lookCss = look => {
    const place = { ...placeOf(STYLES[look], project.vertical), ...(y ? { top: Number(y), bottom: undefined } : {}) }
    const edge = place.top === undefined ? `bottom: ${place.bottom * project.scale}px` : `top: ${place.top * project.scale}px`
    // Colours follow the project's variables unless the opening style really has its own.
    const own = ['accent', 'ink'].filter(name => STYLES[look][name] !== style[name]
      && !(name === 'accent' && accentOverride) && !(name === 'ink' && inkOverride))
    return `.look-${look} { left: ${place.left * project.scale}px; right: ${place.right * project.scale}px; ${edge}; height: ${place.height * project.scale}px; ${own.map(name => `--${name}: ${STYLES[look][name]};`).join(' ')} }
    ${STYLES[look].css(u).replace(/(^|\n\s*)\.(?=[a-z])/g, `$1.look-${look} .`)}`
  }
  const scene = writeScene(project, {
    id: 'captions', kind: 'captions', layer: 50, track: 20, start: 0, body, faces: looks.map(look => STYLES[look].face),
    duration: Number(/data-duration="([\d.]+)"/.exec(project.html)?.[1]) || cards.at(-1).end,
    variables: [
      { id: 'accent', type: 'color', label: 'لون الكلمة المهمة', default: accentOverride || style.accent },
      { id: 'ink', type: 'color', label: 'لون الكلام', default: inkOverride || style.ink },
    ],
    css: `${useFonts(project, [...new Set(looks.map(look => STYLES[look].font))])}
    .cap { position: absolute; display: flex; align-items: center; justify-content: center; direction: rtl; }
    .line { color: var(--ink); white-space: nowrap; text-align: center; }
    .w { display: inline-block; }
    .key { color: var(--accent); }
    ${looks.map(lookCss).join('\n    ')}`,
    script: `document.querySelectorAll(".cap").forEach((card, i) => {
  const theme = getComputedStyle(card), accent = theme.getPropertyValue("--accent").trim(), ink = theme.getPropertyValue("--ink").trim();
  const line = card.querySelector(".line"), start = Number(card.dataset.start), end = start + Number(card.dataset.duration);
  const words = [...card.querySelectorAll(".w")].map(word => [word, start + Number(word.dataset.at)]);
  // A long word or line shrinks to stay inside the safe area.
  const room = card.clientWidth / line.offsetWidth;
  if (room < 1) line.style.zoom = room;
  ${looks.map(look => `if (card.classList.contains("look-${look}")) {
    ${STYLES[look].enter.replace(/\n {8}/g, '\n    ')}
  }`).join('\n  ')}
});`,
  })
  const wrongShape = (style.format === 'short') !== project.vertical
  console.log(JSON.stringify({ file: scene.file, style: styleName, ...(split && { hook: `${values.hook} until ${cards.findLast(card => card.look === values.hook)?.end}s` }), cards: cards.length, mount: scene.mounted ? 'already mounted' : scene.mount }, null, 1))
  if (wrongShape) console.error(`NOTE: ${styleName} is made for ${style.format === 'short' ? 'vertical shorts' : 'wide, long videos'}.`)
}

function styles() {
  for (const [id, style] of Object.entries(STYLES)) {
    console.log(`${id.padEnd(15)} ${style.format.padEnd(6)} ${style.title} | ${style.when}`)
  }
}

await runTool('captions', { listen, align, build, styles })
