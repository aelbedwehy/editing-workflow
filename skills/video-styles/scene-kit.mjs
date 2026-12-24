// Turns a sample file into a scene of the project. A sample is plain HTML with a JSON header, drawn for
// 1080x1920 (and 1920x1080 through .wide), whose words, colours and pictures are fields.
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { basename, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { escapeHtml, FONTS, round, useFonts, UserError, writeScene } from '../../scripts/kit.mjs'
import { findFootage } from '../explain-board/footage.mjs'
import { findPhrase } from './vox-plan.mjs'
import { CUTOUTS } from './vox-pieces.mjs'

const folder = fileURLToPath(new URL('./samples/', import.meta.url))
const cutouts = fileURLToPath(new URL('./cutouts/', import.meta.url))
const LEAD = 0.12
const COLOR_LABELS = { bg: 'لون الخلفية', panel: 'لون الكارت', ink: 'لون الكلام', soft: 'لون الكلام الهادي', accent: 'اللون المميز', accent2: 'اللون التاني' }

export const sampleNames = () => existsSync(folder)
  ? readdirSync(folder).filter(name => name.endsWith('.html')).map(name => name.slice(0, -5)).sort() : []

export function loadSample(name) {
  const file = join(folder, `${name}.html`)
  if (!/^[a-z0-9-]+$/.test(name ?? '') || !existsSync(file)) throw new UserError(`No sample called "${name}". "scene list" names them.`)
  const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  const [whole, header] = /^<!--sample\s*([\s\S]+?)-->\n/.exec(text) ?? []
  if (!header) throw new Error(`${name}.html has no sample header`)
  const rest = text.slice(whole.length)
  const css = /<style>([\s\S]*?)<\/style>/.exec(rest)?.[1] ?? ''
  const script = /<script>([\s\S]*?)<\/script>/.exec(rest)?.[1] ?? ''
  const body = rest.replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, '').trim()
  return { kind: 'full', fields: [], colors: {}, fonts: {}, sounds: [], ...JSON.parse(header), name, css, script, body }
}

const isTime = value => value !== undefined && value !== '' && Number.isFinite(Number(value))

function spokenAt(words, phrase, from, what) {
  if (!words) throw new UserError(`${what} names spoken words, so the project needs words.json (RUN captions listen makes it). Or give seconds.`)
  const found = findPhrase(words, phrase, from)
  if (!found) throw new UserError(`${what}: «${phrase}» is not in words.json. Copy the words exactly as they are written there, or give seconds.`)
  return { start: Math.max(0, words[found.first].start - LEAD), end: words[found.last].end }
}

/** Where a scene sits on the video. `at` and `until` are seconds or words that are said. */
export function timeShot(shot, sample, words) {
  const start = shot.at === undefined ? 0 : isTime(shot.at) ? Number(shot.at) : spokenAt(words, shot.at, 0, `${shot.id} "at"`).start
  const from = words ? Math.max(0, words.findIndex(word => word.end > start)) : 0
  const length = shot.duration ? Number(shot.duration)
    : shot.until !== undefined ? (isTime(shot.until) ? Number(shot.until) : spokenAt(words, shot.until, from, `${shot.id} "until"`).end + 0.35) - start
      : sample.seconds
  if (!(length >= 0.6)) throw new UserError(`${shot.id} would last ${round(length, 2)}s. Check its --duration or --until`)
  return { start: round(start), length: round(length) }
}

// "كلام = 40 @بعد كده" is the text "كلام", the value "40", and the moment those words are said.
function listOf(value, shot, words) {
  const items = Array.isArray(value) ? value : String(value).split('|')
  return items.map(item => {
    if (typeof item === 'object') return item
    const [, head, anchor] = /^([\s\S]*?)(?:\s*@\s*([^@]+))?$/.exec(String(item).trim())
    const split = head.indexOf('=')
    const out = split > 0 ? { text: head.slice(0, split).trim(), value: head.slice(split + 1).trim() } : { text: head.trim() }
    if (!anchor) return out
    const from = words ? Math.max(0, words.findIndex(word => word.end > shot.start)) : 0
    const at = isTime(anchor) ? Number(anchor) : spokenAt(words, anchor, from, `${shot.id} "${out.text}"`).start - shot.start
    if (at < -0.2 || at > shot.length - 0.2) throw new UserError(`${shot.id}: «${anchor.trim()}» is said outside this scene (${shot.start}s to ${round(shot.start + shot.length, 2)}s)`)
    return { ...out, at: round(Math.max(0, at)) }
  }).filter(item => item.text || item.value)
}

const PICTURE = /\.(png|jpe?g|webp|gif|svg)$/i

/** A picture field is a shipped cut-out's name, a file in the project, or any file on the computer (copied in). */
function pictureOf(value, project, what) {
  if (!value) return ''
  if (Object.hasOwn(CUTOUTS, value)) return bring(join(cutouts, `${value}.webp`), project)
  if (!PICTURE.test(value)) throw new UserError(`${what}: "${value}" is not a picture. Use a PNG, JPG or WebP, or one of: ${Object.keys(CUTOUTS).join(', ')}`)
  const inside = join(project.dir, value)
  if (existsSync(inside)) return value.replaceAll('\\', '/')
  const outside = resolve(value)
  if (!existsSync(outside)) throw new UserError(`${what}: picture not found: ${value}`)
  return bring(outside, project)
}

function bring(source, project) {
  const plain = basename(source, extname(source)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'picture'
  const name = `${plain}${extname(source).toLowerCase()}`
  mkdirSync(join(project.dir, 'assets', 'shots'), { recursive: true })
  copyFileSync(source, join(project.dir, 'assets', 'shots', name))
  return `assets/shots/${name}`
}

function valueOf(field, given, shot, project, words) {
  const value = given ?? field.default
  const what = `${shot.id} "${field.id}"`
  switch (field.type) {
    case 'list': {
      const items = listOf(value, shot, words)
      if (field.max && items.length > field.max) throw new UserError(`${what} takes ${field.max} at most, there are ${items.length}`)
      return JSON.stringify(items)
    }
    case 'pictures': return JSON.stringify((Array.isArray(value) ? value : String(value).split('|')).map(item => item.trim()).filter(Boolean).map(item => pictureOf(item, project, what)))
    case 'picture': return pictureOf(value, project, what)
    case 'number': {
      if (!Number.isFinite(Number(value))) throw new UserError(`${what} is a number`)
      return Number(value)
    }
    case 'moment': return String(isTime(value) || value === '' ? value : round(spokenAt(words, value, 0, what).start - shot.start))
    case 'choice': {
      if (!field.options.includes(value)) throw new UserError(`${what} is one of ${field.options.join(', ')}`)
      return value
    }
    default: return String(value)
  }
}

const NATIVE = { number: 'number', color: 'color' }

// The presenter's own footage for the seconds of this scene, silent, for samples that place it somewhere new.
function footageHtml(project, shot) {
  const from = shot.start
  const to = shot.start + shot.length
  const inside = findFootage(project.html, to).filter(item => item.start < to && item.start + item.duration > from)
  if (!inside.length) return ''
  const lane = Math.min(...inside.map(item => item.lane))
  return inside.filter(item => item.lane === lane).map((item, i) => {
    const start = Math.max(from, item.start)
    const common = `id="${shot.id}-cam-${i + 1}" class="clip" src="${escapeHtml(item.src)}" data-start="${round(start - from)}" `
      + `data-duration="${round(Math.min(to, item.start + item.duration) - start)}" data-track-index="${i % 2}" data-hf-media-start-basis="local"`
      + (item.grade ? ` data-color-grading=${item.grade}` : '')
    return item.still ? `<img ${common} alt="" />`
      : `<video ${common} data-media-start="${round(item.media + (start - item.start) * item.rate)}"${item.rate === 1 ? '' : ` data-playback-rate="${item.rate}"`} muted playsinline></video>`
  }).join('')
}

// One frame of the footage at the scene's first moment, for samples that stop the picture and draw on it.
function freezeHtml(project, shot) {
  const item = findFootage(project.html, shot.start + shot.length).filter(clip => clip.start <= shot.start && clip.start + clip.duration > shot.start)
    .sort((a, b) => a.lane - b.lane)[0]
  if (!item) return ''
  if (item.still) return `<img src="${escapeHtml(item.src)}" alt="" />`
  const target = `assets/shots/${shot.id}-frame.jpg`
  mkdirSync(join(project.dir, 'assets', 'shots'), { recursive: true })
  const result = spawnSync('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-ss', String(round(item.media + (shot.start - item.start) * item.rate)),
    '-i', join(project.dir, item.src), '-frames:v', '1', '-q:v', '2', join(project.dir, target)], { encoding: 'utf8', windowsHide: true })
  if (result.status !== 0) throw new UserError(`Could not take a frame from ${item.src}: ${(result.error?.message || result.stderr || '').trim().split('\n').at(-1)}`)
  return `<img src="${target}" alt="" />`
}

// What every sample's script can use. Text is measured on a canvas: a scene that has not started has no layout.
const PRELUDE = `const root = document.querySelector('[data-composition-id="__ID__"]');
const $ = selector => root.querySelector(selector), $$ = selector => [...root.querySelectorAll(selector)];
const vars = { ...DEFAULTS, ...window.__hyperframes.getVariables() };
LISTS.forEach(id => { vars[id] = JSON.parse(vars[id] || "[]"); });
const accentText = colour => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? "#101214" : "#ffffff";
};
if (vars.accent) root.style.setProperty("--on-accent", accentText(vars.accent));
if (vars.accent2) root.style.setProperty("--on-accent2", accentText(vars.accent2));
const pen = document.createElement("canvas").getContext("2d");
const widthOf = (element, text, size) => {
  const style = getComputedStyle(element);
  pen.font = style.fontWeight + " " + (size || parseFloat(style.fontSize)) + "px " + style.fontFamily;
  return pen.measureText(text).width;
};
// Shrinks text until it takes at most this many lines of this width.
const fit = (element, { width, lines = 1, min = 0.45, text = element.textContent.trim() }) => {
  const size = parseFloat(getComputedStyle(element).fontSize);
  const count = at => text.split(/\\s+/).reduce((state, word) => {
    const line = state.line ? state.line + " " + word : word;
    return state.line && widthOf(element, line, at) > width ? { rows: state.rows + 1, line: word } : { rows: state.rows, line };
  }, { rows: 1, line: "" }).rows;
  const longest = at => Math.max(...text.split(/\\s+/).map(word => widthOf(element, word, at)));
  let at = size;
  while (at > size * min && (count(at) > lines || longest(at) > width)) at -= size * 0.02;
  if (at < size) element.style.fontSize = at + "px";
  return at;
};
const make = (tag, className, parent, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  if (parent) parent.append(element);
  return element;
};
// The moment an item lands: its own, or evenly spread over the first part of the scene.
const when = (item, i, all, { from = 0.4, to = LENGTH * 0.62 } = {}) => item.at ?? from + (all.length > 1 ? (to - from) * i / (all.length - 1) : 0);
`

/** Writes compositions/<id>.html for one shot and returns its mount line and sound cues. */
export function drawShot(project, sample, shot, { look, words }) {
  const set = shot.set ?? {}
  const shape = project.vertical ? 'tall' : 'wide'
  if (sample.shapes && !sample.shapes.includes(shape)) throw new UserError(`${sample.name} is made for ${shape === 'wide' ? 'vertical' : 'wide'} video only`)
  const colors = Object.fromEntries(Object.entries(sample.colors).map(([id, value]) => [id, set[id] ?? look?.colors?.[id] ?? value]))
  const wrong = Object.entries(colors).find(([, value]) => !/^#[0-9a-f]{6}$/i.test(value))
  if (wrong) throw new UserError(`${shot.id}: ${wrong[0]} is a colour like "#E4572E"`)
  const values = Object.fromEntries(sample.fields.map(field => [field.id, valueOf(field, set[field.id], shot, project, words)]))
  const lists = sample.fields.filter(field => ['list', 'pictures'].includes(field.type)).map(field => field.id)

  const display = look?.display ?? sample.fonts.display ?? 'rubik'
  const bodyFont = look?.body ?? sample.fonts.body ?? 'readex'
  const faces = [...new Set([display, bodyFont, ...(sample.fonts.extra ?? [])])]
  const k = project.scale
  const size = project.vertical ? [1080, round(project.height / k)] : [round(project.width / k), 1080]
  const fill = text => text.replaceAll('__ID__', shot.id)
  const prelude = PRELUDE.replace('...DEFAULTS', `...${JSON.stringify({ ...colors, ...values })}`).replace('LISTS.', `${JSON.stringify(lists)}.`)

  const scene = writeScene(project, {
    id: shot.id, start: shot.start, duration: shot.length, kind: 'graphics',
    track: sample.kind === 'full' ? 6 : 8, layer: (sample.kind === 'full' ? 12 : 30) + Number(shot.id.slice(5)) % 10,
    faces: faces.map(name => `${FONTS[name].weight.split(' ').at(-1)} 100px "${FONTS[name].family}"`),
    variables: [
      ...Object.entries(colors).map(([id, value]) => ({ id, type: 'color', label: COLOR_LABELS[id] ?? id, default: value })),
      ...sample.fields.map(field => ({ id: field.id, type: NATIVE[field.type] ?? 'string', label: field.label, default: values[field.id] })),
    ],
    css: fill(`${useFonts(project, faces)}
    .stage { position: absolute; left: 0; top: ${round((shot.down ?? 0) * k)}px; width: ${size[0]}px; height: ${size[1]}px; transform: scale(${k}); transform-origin: 0 0; overflow: hidden; direction: rtl; --display: "${FONTS[display].family}"; --body: "${FONTS[bodyFont].family}"; font-family: var(--body); color: var(--ink); }
    .stage [data-footage] { overflow: hidden; } .stage [data-footage] > * { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: inherit; }
    ${sample.css.trim()}`),
    body: `    <div class="stage ${shape} ${sample.kind}">${fill(sample.body).replace(/(<div\b[^>]*\bdata-footage\b[^>]*>)\s*(<\/div>)/g, (_, open, close) => open + (/data-footage="freeze"/.test(open) ? freezeHtml : footageHtml)(project, shot) + close)}</div>`,
    script: `const LENGTH = ${shot.length}, TALL = ${project.vertical};\n${fill(prelude)}${fill(sample.script).trim()}`,
  })

  const cues = sample.sounds.flatMap(sound => {
    if (!sound.each) return sound.at < shot.length ? [sound] : []
    const items = JSON.parse(values[sound.each])
    return items.map((item, i) => {
      const spread = items.length > 1 ? (shot.length * 0.62 - 0.4) * i / (items.length - 1) : 0
      return { kind: sound.kind, why: `${sound.why}: ${item.text ?? i + 1}`.slice(0, 60), at: round(item.at ?? 0.4 + spread, 2), ...(sound.weight && { weight: sound.weight }) }
    })
  })
  return { ...scene, cues }
}
