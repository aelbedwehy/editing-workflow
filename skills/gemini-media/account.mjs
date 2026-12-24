// The person's key, whether their project pays, and what each request costs.
import { spawn, spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { UserError } from '../../scripts/kit.mjs'
import { shortHash } from './api.mjs'

const windows = process.platform === 'win32'
const workflow = fileURLToPath(new URL('../../', import.meta.url))
const NAMES = /^\s*(?:export\s+)?(GEMINI_API_KEY|GOOGLE_API_KEY)\s*=(.*)$/

const TEMPLATE = `\uFEFF# مفتاح Gemini
# 1) هاته من الصفحة دي: https://aistudio.google.com/apikey
# 2) الصقه بعد علامة = في آخر سطر، من غير مسافات.
# 3) احفظ الملف (Command+S على الماك، Ctrl+S على ويندوز) واقفله.
# المفتاح ده سر: ما تبعتوش لحد، وما تكتبوش في الشات.

GEMINI_API_KEY=
`

export function keyPath() {
  const home = process.env.EDITING_WORKFLOW_HOME
  if (!home) throw new UserError('Run this through the launcher (RUN gemini ...), which says where private files live.')
  if (`${resolve(home)}${sep}`.startsWith(resolve(workflow) + sep)) throw new UserError('EDITING_WORKFLOW_HOME is inside the workflow folder. Keys must stay outside it.')
  return join(home, 'keys.txt')
}

/** The key inside a keys file, however TextEdit or Notepad saved it. Never log what this returns. */
export function keyIn(buffer) {
  const wide = buffer[0] === 0xff && buffer[1] === 0xfe
  const lines = buffer.toString(wide ? 'utf16le' : 'utf8').split(/\r?\n|\r/)
    // Arabic keyboards and editors add invisible direction marks and curly quotes around pasted text.
    .map(line => line.replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF"'\u201C\u201D\u2018\u2019]/g, '').trim())
    .filter(line => line && !line.startsWith('#'))
  const named = lines.map(line => NAMES.exec(line)?.[2].trim()).find(Boolean)
  // Some people replace the whole line with the key.
  return named || lines.find(line => /^(AIza|AQ\.)[\w.-]{20,}$/.test(line)) || ''
}

const looksRight = key => /^[\w.-]{20,}$/.test(key)

/** The keys file wins over a variable left on the computer by another program. */
export function findKey() {
  const file = process.env.EDITING_WORKFLOW_HOME ? keyPath() : ''
  if (file && existsSync(file)) {
    if (!windows) chmodSync(file, 0o600)
    const key = keyIn(readFileSync(file))
    if (key) return { key, from: 'the keys file', ok: looksRight(key) }
  }
  const key = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim()
  return key ? { key, from: 'an environment variable', ok: looksRight(key) } : null
}

export function needKey() {
  const found = findKey()
  if (!found) throw new UserError('No Gemini key yet. Run "gemini key", let the person paste it into the file that opens, then try again.')
  if (!found.ok) throw new UserError(`The key in ${found.from} does not look like a key. Run "gemini key --change" and paste only the key.`)
  return found.key
}

export function createKeyFile() {
  const file = keyPath()
  mkdirSync(process.env.EDITING_WORKFLOW_HOME, { recursive: true, mode: 0o700 })
  if (!existsSync(file)) writeFileSync(file, TEMPLATE, { mode: 0o600, flag: 'wx' })
  if (!windows) chmodSync(file, 0o600)
  return file
}

export function openInEditor(file) {
  if (process.platform === 'darwin') return spawnSync('open', ['-e', file]).status === 0
  if (!windows) return false
  const child = spawn(join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'notepad.exe'), [file], { detached: true, stdio: 'ignore' })
  child.on('error', () => console.error('gemini: Notepad did not open. Open the file by hand.'))
  child.unref()
  return true
}

// Google does not say whether a key's project pays, so this is remembered: true after a paid request
// worked, or what the person answered. The file holds a fingerprint, never the key.
const billingFile = () => process.env.EDITING_WORKFLOW_HOME && join(process.env.EDITING_WORKFLOW_HOME, 'gemini-billing.json')

function billingRecords() {
  try { return JSON.parse(readFileSync(billingFile(), 'utf8')) } catch { return {} }
}

/** true: this key pays. false: the person said it is free. null: nobody has said. */
export const billingOf = key => billingRecords()[shortHash(key, 16)] ?? null

export function rememberBilling(key, paid) {
  const file = billingFile()
  if (!file) return
  mkdirSync(process.env.EDITING_WORKFLOW_HOME, { recursive: true, mode: 0o700 })
  writeFileSync(file, JSON.stringify({ ...billingRecords(), [shortHash(key, 16)]: paid }) + '\n', { mode: 0o600 })
}

// US dollars from https://aistudio.google.com/docs/pricing. A change with a date takes over by itself.
export const CHECKED = '2026-12-24'
export const SPEECH_MODELS = { full: 'gemini-3.8-flash-tts', lite: 'gemini-3.8-flash-lite-tts' }
// Per million tokens: [first day, text in, audio out].
const SPEECH = {
  [SPEECH_MODELS.full]: [['', 0.5, 9], ['2027-01-01', 1, 18]],
  [SPEECH_MODELS.lite]: [['', 0.5, 6], ['2027-01-01', 1, 12]],
}
export const IMAGE = { '1K': 0.0336, '2K': 0.0504, '4K': 0.113 }
export const REFERENCE = 0.002
export const MUSIC = { 'lyria-4': 0.10, 'lyria-3-clip-preview': 0.04 }
export const VIDEO_SECOND = { '360p': 0.023, '720p': 0.07, '1080p': 0.104 }
// Measured on one Egyptian reading; a slow style runs longer.
const CHARS_PER_SECOND = 13

export function speechPrice(model, characters, today = new Date().toISOString().slice(0, 10)) {
  const [, textRate, audioRate] = SPEECH[model].filter(([from]) => from <= today).at(-1)
  const seconds = characters / CHARS_PER_SECOND
  return { seconds, usd: (seconds * 25 * audioRate + characters / 2 * textRate) / 1e6 }
}

export const money = usd => usd < 0.01 ? 'under $0.01' : `about $${usd.toFixed(usd < 0.1 ? 3 : 2)}`
