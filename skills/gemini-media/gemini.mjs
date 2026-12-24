// Gemini speech, pictures, music and video with the person's own key.
//   gemini key [--check] [--change] [--billing on|off]
//   gemini voices [--gender male|female] [--all]
//   gemini speak <script.txt> -o voice.wav [--voice id] [--style "calm"] [--lite] [--redo 2,3] [--back 2]
//   gemini image "prompt" -o bg.png [--aspect 9:16] [--size 2K] [--ref photo.jpg] [--transparent]
//   gemini music "prompt" -o bed.mp3 [--short]
//   gemini video "prompt" -o shot.mp4 [--seconds 5] [--aspect 9:16] [--res 720p] [--ref first.png] [--last end.png]
// Anything that costs money prints its price and stops with exit code 3 until --approved.
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import { parseArgs } from 'node:util'
import { readJson, runTool, UserError } from '../../scripts/kit.mjs'
import * as account from './account.mjs'
import { BASE, download, EXIT, interact, mediaIn, patiently, shortHash, Stop } from './api.mjs'
import { asWav, joinWavs, plan, seconds as duration } from './speech.mjs'

const VOICE = 'ar-eg-podcaster-3'
// The Egyptian podcast voices, for choosing before there is a key.
const PODCASTERS = [
  [1, 'male', 'low'], [3, 'male', 'low'], [5, 'male', 'low'], [6, 'male', 'low'], [8, 'male', 'medium'], [12, 'male', 'low'],
  [2, 'female', 'high'], [4, 'female', 'medium'], [7, 'female', 'high'], [9, 'female', 'medium'], [10, 'female', 'high'], [11, 'female', 'low'],
].map(([n, gender, pitch]) => ({ id: `ar-eg-podcaster-${n}`, gender, pitch }))
const ASPECTS = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9']

function options(args, spec) {
  try { return parseArgs({ args, options: spec, allowPositionals: true }) }
  catch (error) { throw new UserError(error.message) }
}

const PAID = {
  output: { type: 'string', short: 'o' }, approved: { type: 'boolean', default: false },
  again: { type: 'boolean', default: false }, 'prompt-file': { type: 'string' },
}

const readText = path => {
  if (!existsSync(path)) throw new UserError(`File not found: ${path}`)
  return readFileSync(path, 'utf8').replace(/^﻿/, '').trim()
}

function askFirst(what) {
  console.error(`Not sent. ${what} Tell the person the price and what they get, wait for a yes, then run the same command with --approved.`)
  process.exitCode = EXIT.approval
}

function key(args) {
  const { values } = options(args, {
    check: { type: 'boolean' }, change: { type: 'boolean' }, billing: { type: 'string' }, 'no-open': { type: 'boolean' },
  })
  let found = account.findKey()
  if (values.billing) {
    if (!['on', 'off'].includes(values.billing)) throw new UserError('Use --billing on or --billing off')
    if (!found?.ok) throw new UserError('Add the key first with "gemini key"')
    account.rememberBilling(found.key, values.billing === 'on')
  }
  if (!values.check && !values.billing && (values.change || !found?.ok)) {
    const file = account.createKeyFile()
    const opened = !values['no-open'] && account.openInEditor(file)
    console.log(`${opened ? 'Opened' : 'Open this file'}: ${file}`)
    console.log('The person pastes the key after GEMINI_API_KEY= , saves and closes. Then run "gemini key --check". Never open or print that file yourself.')
    return
  }
  found = account.findKey()
  if (!found) console.log('Key: missing. Run "gemini key" to open the file.')
  else if (!found.ok) console.log(`Key: present in ${found.from} but it does not look like a key. Run "gemini key --change".`)
  else {
    const billing = account.billingOf(found.key)
    console.log(`Key: present (in ${found.from}).`)
    console.log(billing === null
      ? 'Billing: unknown. Ask the person whether they set up billing (added a card) in AI Studio, then run "gemini key --billing on" or "--billing off".'
      : billing ? 'Billing: on. Speech is charged too, so it also needs approval.' : 'Billing: off. Speech is free; pictures, music and video will not work.')
  }
}

async function voices(args) {
  const { values } = options(args, { gender: { type: 'string' }, all: { type: 'boolean' } })
  let list = PODCASTERS
  const found = account.findKey()
  if (values.all) {
    const response = await fetch(`${BASE}/voices?type=prebuilt&language_code=ar-EG&page_size=1000`,
      { headers: { 'x-goog-api-key': account.needKey() }, signal: AbortSignal.timeout(30_000) }).catch(() => null)
    if (!response?.ok) throw new UserError(`Could not get the voice list${response ? ` (HTTP ${response.status})` : ''}. Run "gemini voices" without --all.`)
    list = (await response.json()).voices ?? []
  }
  for (const voice of list.filter(item => !values.gender || item.gender === values.gender)) {
    console.log(`${voice.id.padEnd(22)} ${voice.gender.padEnd(7)} ${String(voice.pitch).padEnd(7)}${voice.id === VOICE ? 'default' : ''}`)
  }
  if (!values.all) console.log(`These are the podcast voices. --all lists every Egyptian voice (about 90)${found ? '' : ', once there is a key'}.`)
}

async function speak(args) {
  const { values, positionals: [script] } = options(args, {
    output: { type: 'string', short: 'o' }, voice: { type: 'string' }, style: { type: 'string' }, lite: { type: 'boolean' },
    redo: { type: 'string' }, back: { type: 'string' }, approved: { type: 'boolean' },
  })
  const out = values.output
  if (!script || !out || extname(out).toLowerCase() !== '.wav') throw new UserError('Usage: gemini speak script.txt -o voice.wav')
  const text = readText(script)
  if (!text) throw new UserError(`The script file is empty: ${script}`)

  const folder = `${out.slice(0, -4)}-parts`
  const record = join(folder, 'parts.json')
  const last = existsSync(record) ? readJson(record) : null
  if (!last && existsSync(out)) throw new UserError(`${out} already exists. Choose another name.`)
  // A later run keeps the voice it started with, so redoing one piece cannot change the others.
  const voice = values.voice ?? last?.voice ?? VOICE
  const style = values.style ?? last?.style ?? ''
  const model = values.lite === undefined ? last?.model ?? account.SPEECH_MODELS.full : account.SPEECH_MODELS.lite
  const takes = last?.takes ?? {}
  const pieces = plan(text, last?.pieces)
  const signature = piece => shortHash(JSON.stringify([piece.join('\n\n'), voice, style, model]))

  const numbers = value => (value ?? '').split(',').filter(Boolean).map(item => {
    const n = Number(item)
    if (!pieces[n - 1]) throw new UserError(`There is no piece ${item}. This script has ${pieces.length}.`)
    return n - 1
  })
  for (const i of numbers(values.back)) {
    const list = takes[signature(pieces[i])]
    if (!list || list.length < 2) throw new UserError(`Piece ${i + 1} has only one take`)
    list.unshift(list.pop())
  }
  const current = piece => takes[signature(piece)]?.at(-1)
  const redo = new Set(numbers(values.redo))
  const todo = pieces.map((piece, i) => i).filter(i => redo.has(i) || !current(pieces[i]) || !existsSync(join(folder, current(pieces[i]))))

  if (todo.length) {
    const secret = account.needKey()
    const billed = account.billingOf(secret)
    const characters = todo.reduce((sum, i) => sum + pieces[i].join(' ').length, 0)
    const price = account.speechPrice(model, characters)
    console.error(`${todo.length} of ${pieces.length} piece(s) to record, about ${Math.ceil(price.seconds)} s of sound. `
      + `Price: free on the free tier; ${account.money(price.usd)} with billing on (${model}, prices checked ${account.CHECKED}).`)
    if (!values.approved && billed === true) return askFirst(`Billing is on for this key, so this speech is charged ${account.money(price.usd)}.`)
    if (!values.approved && billed === null) {
      console.error('Not sent. Ask once: did they set up billing (add a card) in AI Studio? Then run "gemini key --billing off" or "--billing on".')
      process.exitCode = EXIT.approval
      return
    }
    if (!billed) console.error('On a free key Google may use this text and people there may read it. No private information.')
    mkdirSync(folder, { recursive: true })
    for (const i of todo) {
      const words = pieces[i].join('\n\n')
      const reply = await patiently('gemini', () => interact(secret, {
        model, store: false,
        input: [{ type: 'user_input', content: [{ type: 'text', text: words, ...(style && { annotations: [{ type: 'speech_metadata', style }] }) }] }],
        response_format: { type: 'audio' },
        generation_config: { speech_config: [{ voice }] },
      }, { billed: billed === true }))
      const sound = mediaIn(reply, 'audio')
      const list = takes[signature(pieces[i])] ??= []
      let take = list.length + 1
      const name = () => `${String(i + 1).padStart(2, '0')}-${signature(pieces[i])}-${take}.wav`
      while (existsSync(join(folder, name()))) take++
      writeFileSync(join(folder, name()), asWav(Buffer.from(sound.data, 'base64'), sound.mime_type), { flag: 'wx' })
      list.push(name())
      // Saved after every piece: a limit reached halfway loses nothing.
      writeFileSync(record, JSON.stringify({ voice, style, model, pieces, takes }, null, 1) + '\n')
      console.error(`piece ${i + 1} of ${pieces.length} done`)
    }
  } else {
    writeFileSync(record, JSON.stringify({ voice, style, model, pieces, takes }, null, 1) + '\n')
  }

  const files = pieces.map(piece => readFileSync(join(folder, current(piece))))
  const joined = joinWavs(files)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, joined)
  console.log(`${out}  ${duration(joined).toFixed(1)} s  ${voice}`)
  pieces.forEach((piece, i) => {
    const start = piece.join(' ').replace(/\s+/g, ' ')
    console.log(`  ${i + 1}. ${duration(files[i]).toFixed(1).padStart(5)} s  ${start.length > 44 ? `${start.slice(0, 44)}…` : start}  [${join(basename(folder), current(piece))}]`)
  })
}

const KINDS = [
  { type: 'image/png', ext: '.png', test: data => data.subarray(1, 4).toString('latin1') === 'PNG' },
  { type: 'image/jpeg', ext: '.jpg', test: data => data[0] === 0xff && data[1] === 0xd8 },
  { type: 'image/webp', ext: '.webp', test: data => data.subarray(8, 12).toString('latin1') === 'WEBP' },
]

function references(paths) {
  const list = paths.map(path => {
    if (!existsSync(path)) throw new UserError(`Picture not found: ${path}`)
    const data = readFileSync(path)
    const kind = KINDS.find(item => item.test(data))
    if (!kind) throw new UserError(`${path} must be a PNG, JPG or WEBP picture`)
    return { type: 'image', mime_type: kind.type, data: data.toString('base64') }
  })
  if (list.reduce((sum, item) => sum + item.data.length, 0) > 18_000_000) throw new UserError('The pictures are too big together. Make them smaller than 13 MB in total.')
  return list
}

// Keeps the name honest (a JPEG is never saved as .png) and never loses a paid result to a taken name.
function save(out, data) {
  const kind = KINDS.find(item => item.test(data))
  const given = extname(out)
  const ext = kind && given.toLowerCase().replace('jpeg', 'jpg') !== kind.ext ? kind.ext : given
  const stem = out.slice(0, out.length - given.length)
  let path = stem + ext
  for (let n = 2; existsSync(path); n++) path = `${stem}-${n}${ext}`
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, data, { flag: 'wx' })
  return path
}

/**
 * The shared path for everything that costs money: price, approval, then one request.
 * <out>.request.json exists while the outcome is unknown, so a killed or broken run is not paid twice.
 */
async function paid(values, { words, price, what, make }) {
  const out = values.output
  if (!out) throw new UserError('Say where to save it with -o <file>')
  if (existsSync(out)) throw new UserError(`${out} already exists. Choose another name.`)
  const marker = `${out}.request.json`
  const pending = existsSync(marker) ? readJson(marker) : null
  if (pending?.uri) {
    console.error('This video was already made and paid for. Downloading it, at no cost.')
    const data = await patiently('gemini', () => download(account.needKey(), pending.uri))
    console.log(save(out, data))
    rmSync(marker)
    return
  }
  if (pending && !values.again) {
    throw new UserError(`A request for ${out} was sent ${pending.sent} and its result never arrived, so it may have been charged. `
      + 'Check usage in AI Studio and ask the person. Only then add --again --approved.')
  }
  const prompt = values['prompt-file'] ? readText(values['prompt-file']) : words.join(' ').trim()
  if (!prompt) throw new UserError('Describe what to make: a text in quotes, or --prompt-file prompt.txt')
  console.error(`Price: ${account.money(price)} for ${what} (prices checked ${account.CHECKED}).`)
  const secret = account.findKey()
  // Said now, so nobody is asked for a yes to something that cannot run.
  if (!secret) console.error('There is no key yet: run "gemini key" first.')
  else if (account.billingOf(secret.key) === false) console.error('Their key is recorded as free. This needs billing first ("gemini key --billing on" once they add it).')
  if (!values.approved) return askFirst('This costs money.')
  account.needKey()
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(marker, JSON.stringify({ sent: new Date().toISOString() }) + '\n')
  const billed = account.billingOf(secret.key) === true
  try {
    await patiently('gemini', () => make({
      prompt, key: secret.key, billed,
      // Called once Google has produced the result: from here on this key is known to pay.
      charged: () => account.rememberBilling(secret.key, true),
      remember: uri => writeFileSync(marker, JSON.stringify({ sent: new Date().toISOString(), uri }) + '\n'),
      write: data => console.log(save(out, data)),
    }))
  } catch (error) {
    // Google answered and there is nothing left to fetch, so a new attempt is a normal one.
    if (error.answered && !(existsSync(marker) && readJson(marker).uri)) rmSync(marker, { force: true })
    throw error
  }
  rmSync(marker, { force: true })
}

async function image(args) {
  const { values, positionals } = options(args, {
    ...PAID, aspect: { type: 'string' }, size: { type: 'string', default: '1K' },
    ref: { type: 'string', multiple: true, default: [] }, transparent: { type: 'boolean' },
  })
  const size = values.size.toUpperCase()
  if (!account.IMAGE[size]) throw new UserError('--size is 1K, 2K or 4K')
  if (values.aspect && !ASPECTS.includes(values.aspect)) throw new UserError(`--aspect is one of ${ASPECTS.join(' ')}`)
  if (values.ref.length > 14) throw new UserError('At most 14 reference pictures')
  const pictures = references(values.ref)
  // An edit keeps the shape of the photo; a new picture is upright unless told otherwise.
  const aspect = values.aspect ?? (pictures.length ? undefined : '9:16')
  const jpeg = /\.jpe?g$/i.test(values.output ?? '') && !values.transparent
  await paid(values, {
    words: positionals,
    price: account.IMAGE[size] + account.REFERENCE * pictures.length,
    what: `one ${size} picture${values.transparent ? ' with a transparent background' : ''}`,
    async make({ prompt, key, billed, charged, write }) {
      const reply = await interact(key, {
        model: 'gemini-nano-banana-3', store: false,
        input: [...pictures, { type: 'text', text: prompt }],
        response_format: {
          type: 'image', mime_type: jpeg ? 'image/jpeg' : 'image/png', image_size: size,
          ...(aspect && { aspect_ratio: aspect }), ...(values.transparent && { background: 'transparent' }),
        },
      }, { paid: true, billed })
      const block = mediaIn(reply, 'image')
      charged()
      write(Buffer.from(block.data, 'base64'))
    },
  })
}

async function music(args) {
  const { values, positionals } = options(args, { ...PAID, short: { type: 'boolean' } })
  const model = values.short ? 'lyria-3-clip-preview' : 'lyria-4'
  const ext = extname(values.output ?? '').toLowerCase()
  if (values.output && !(ext === '.mp3' || (ext === '.wav' && !values.short))) throw new UserError('Save music as .mp3 (or .wav without --short)')
  await paid(values, {
    words: positionals,
    price: account.MUSIC[model],
    what: values.short ? 'one 30 second clip' : 'one full song (45 seconds or more)',
    async make({ prompt, key, billed, charged, write }) {
      const reply = await interact(key, {
        model, store: false, input: prompt,
        ...(ext === '.wav' && { response_format: { type: 'audio', mime_type: 'audio/wav' } }),
      }, { paid: true, billed, seconds: 600 })
      const block = mediaIn(reply, 'audio')
      charged()
      write(Buffer.from(block.data, 'base64'))
    },
  })
}

async function video(args) {
  const { values, positionals } = options(args, {
    ...PAID, seconds: { type: 'string', default: '5' }, aspect: { type: 'string', default: '9:16' },
    res: { type: 'string', default: '720p' }, ref: { type: 'string' }, last: { type: 'string' },
  })
  const length = Number(values.seconds)
  if (!Number.isInteger(length) || length < 3 || length > 15) throw new UserError('--seconds is a whole number from 3 to 15')
  if (values.last && !values.ref) throw new UserError('--last needs --ref as the first picture')
  if (values.last && length > 10) throw new UserError('With a first and a last picture, --seconds is at most 10')
  if (!['9:16', '16:9'].includes(values.aspect)) throw new UserError('--aspect is 9:16 or 16:9')
  if (!account.VIDEO_SECOND[values.res]) throw new UserError('--res is 360p, 720p or 1080p')
  if (values.output && extname(values.output).toLowerCase() !== '.mp4') throw new UserError('Save video as .mp4')
  const pictures = references([values.ref, values.last].filter(Boolean))
  await paid(values, {
    words: positionals,
    price: account.VIDEO_SECOND[values.res] * length,
    what: `${length} s of ${values.res} video`,
    async make({ prompt, key, billed, charged, remember, write }) {
      const reply = await interact(key, {
        model: 'gemini-omni-1.2-flash',
        // Download by address needs Google to store the result, so no store:false here.
        input: [...pictures, { type: 'text', text: prompt }],
        response_format: { type: 'video', aspect_ratio: values.aspect, duration: `${length}s`, resolution: values.res, delivery: 'uri' },
      }, { paid: true, billed, seconds: 900 })
      const block = mediaIn(reply, 'video')
      charged()
      if (block.data) return write(Buffer.from(block.data, 'base64'))
      remember(block.uri)
      write(await download(key, block.uri))
    },
  })
}

const stopping = command => async args => {
  try { await command(args) }
  catch (error) {
    if (!(error instanceof Stop)) throw error
    console.error(`gemini: ${error.message}`)
    process.exitCode = error.exit
  }
}

await runTool('gemini', Object.fromEntries(Object.entries({ key, voices, speak, image, music, video })
  .map(([name, command]) => [name, stopping(command)])))
