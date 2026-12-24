// One picture from Codex's built-in image tool, for agents that are not Codex.
//   codex-image make "prompt" -o bg.png [--prompt-file p.txt] [--aspect 9:16] [--ref photo.png] [--transparent]
//   codex-image check [picture.png]   (no picture: is Codex ready; with one: is its background really clear)
// Exit: 0 ok, 1 failed, 2 no Codex, 4 not logged in, 5 refused or billed by API key, 6 limit,
// 7 timed out, 8 the picture came out without real transparency.
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { constants, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { delimiter, dirname, extname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { readJson, runTool, UserError } from '../../scripts/kit.mjs'
import { alphaOf, isCutout, reason, Stop } from './checks.mjs'

const windows = process.platform === 'win32'
const PROMPT_LIMIT = 32000
const INSTALL = windows
  ? 'powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"'
  : 'curl -fsSL https://chatgpt.com/codex/install.sh | sh'

const codexHome = () => process.env.CODEX_HOME || join(homedir(), '.codex')
// An API key left in the environment would bill the person's OpenAI account instead of their plan.
const childEnv = () => Object.fromEntries(Object.entries(process.env).filter(([name]) => !['CODEX_API_KEY', 'OPENAI_API_KEY'].includes(name)))

/** [program, ...leading arguments]. Node cannot start the npm codex.cmd shim without a shell. */
export function findCodex() {
  const usual = windows
    ? [join(process.env.LOCALAPPDATA ?? '', 'Programs', 'OpenAI', 'Codex', 'bin'), join(process.env.APPDATA ?? '', 'npm')]
    : [join(homedir(), '.local', 'bin'), '/opt/homebrew/bin', '/usr/local/bin']
  const folders = [...(process.env.PATH ?? '').split(delimiter).filter(Boolean), ...usual]
  const files = process.env.CODEX_BIN ? [process.env.CODEX_BIN]
    : folders.flatMap(folder => (windows ? ['codex.exe', 'codex.cmd'] : ['codex']).map(name => join(folder, name)))
  for (const file of files) {
    if (!existsSync(file)) continue
    if (/\.m?js$/i.test(file)) return [process.execPath, file]
    if (!/\.(cmd|bat)$/i.test(file)) return [file]
    const script = join(dirname(file), 'node_modules', '@openai', 'codex', 'bin', 'codex.js')
    if (existsSync(script)) return [process.execPath, script]
  }
  throw new Stop(`Codex CLI is not installed. Ask the person, then install it with: ${INSTALL}  Then open a new terminal and run "codex login".`, 2)
}

/** Which account pays: 'plan' (ChatGPT sign-in) or 'api' (an API key, charged per picture). */
function account([program, ...lead]) {
  const status = spawnSync(program, [...lead, 'login', 'status'], { encoding: 'utf8', timeout: 30_000, env: childEnv(), windowsHide: true })
  if (status.status !== 0) throw new Stop('Codex is not logged in. The person runs "codex login" in a terminal and signs in with ChatGPT.', 4)
  // The status line shows part of the key, so it is read and never printed.
  return /api key/i.test(`${status.stdout}${status.stderr}`) ? 'api' : 'plan'
}

function stopTree(child) {
  if (windows) return spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true })
  // Its own process group, so the model's helper processes stop with it.
  try { process.kill(-child.pid, 'SIGKILL') } catch { child.kill('SIGKILL') }
}

function exec([program, ...lead], args, input, seconds, onEvent) {
  return new Promise(done => {
    const child = spawn(program, [...lead, ...args], { windowsHide: true, detached: !windows, env: childEnv() })
    let buffer = ''
    let errors = ''
    let timedOut = false
    const timer = setTimeout(() => { timedOut = true; stopTree(child) }, seconds * 1000)
    // Some agents give up on a command that stays silent for minutes.
    const beat = setInterval(() => console.error('codex-image: still working...'), 15_000)
    const interrupted = () => { stopTree(child); process.exit(1) }
    process.once('SIGINT', interrupted).once('SIGTERM', interrupted)
    child.stdout.setEncoding('utf8').on('data', data => {
      buffer += data
      const lines = buffer.split('\n')
      buffer = lines.pop()
      for (const line of lines) {
        try { onEvent(JSON.parse(line)) } catch { /* not an event line */ }
      }
    })
    child.stderr.setEncoding('utf8').on('data', data => { errors = (errors + data).slice(-4000) })
    child.on('error', error => { errors += error.message })
    child.on('exit', () => setTimeout(() => { child.stdout.destroy(); child.stderr.destroy() }, 2000).unref())
    child.on('close', status => {
      clearTimeout(timer)
      clearInterval(beat)
      process.off('SIGINT', interrupted).off('SIGTERM', interrupted)
      done({ errors, status, timedOut })
    })
    child.stdin.on('error', () => {})
    child.stdin.end(input) // codex exec waits forever on an open stdin
  })
}

const picturesOf = thread => {
  const folder = thread && join(codexHome(), 'generated_images', thread)
  return folder && existsSync(folder)
    ? readdirSync(folder).filter(name => /\.(png|gif|jpe?g|webp)$/i.test(name)).map(name => join(folder, name))
      .sort((a, b) => statSync(a).mtimeMs - statSync(b).mtimeMs)
    : []
}

function sizeOf(file) {
  const head = readFileSync(file).subarray(0, 24)
  return head.subarray(1, 4).toString('latin1') === 'PNG' ? `${head.readUInt32BE(16)}x${head.readUInt32BE(20)}` : ''
}

function report(file, wantClear) {
  const alpha = alphaOf(file)
  console.log([file, sizeOf(file)].filter(Boolean).join('  '))
  if (!alpha) {
    console.error('Could not read the transparency (FFmpeg did not run). Start this through the launcher.')
    if (wantClear) process.exitCode = 8
    return
  }
  const share = `${Math.round(alpha.clear * 100)}% see-through`
  if (isCutout(alpha)) console.error(`Real transparent background: ${share}.`)
  else if (wantClear) {
    console.error(`NOT TRANSPARENT (${share}). This is not a cut-out, even if it shows a checkerboard. The file is kept. `
      + 'For a person, cut it out for free with: RUN hyperframes remove-background <picture> -o cutout.png. '
      + 'Otherwise tell the person, and only then ask for a new one.')
    process.exitCode = 8
  }
}

function deliver(source, out, wantClear) {
  // The name follows the file: Codex makes PNG (GIF when animated).
  const real = extname(source).toLowerCase()
  const stem = out.slice(0, out.length - extname(out).length)
  let path = stem + real
  for (let n = 2; existsSync(path); n++) path = `${stem}-${n}${real}`
  mkdirSync(dirname(path), { recursive: true })
  copyFileSync(source, path, constants.COPYFILE_EXCL)
  report(path, wantClear)
}

const alive = pid => {
  try { process.kill(pid, 0); return true } catch (error) { return error.code === 'EPERM' }
}

async function make(args) {
  let parsed
  try {
    parsed = parseArgs({ args, allowPositionals: true, options: {
      output: { type: 'string', short: 'o' }, 'prompt-file': { type: 'string' }, aspect: { type: 'string' },
      ref: { type: 'string', multiple: true, default: [] }, transparent: { type: 'boolean', default: false },
      'api-approved': { type: 'boolean', default: false }, timeout: { type: 'string', default: '420' },
    } })
  } catch (error) { throw new UserError(error.message) }
  const { values, positionals } = parsed
  if (process.env.CODEX_THREAD_ID) {
    throw new Stop('You are Codex: do not run this. Call your own image_gen tool (transparent_background for cut-outs), '
      + 'copy the file from ~/.codex/generated_images into the project, then run "codex-image check <file>".', 2)
  }
  const out = values.output
  if (!out) throw new UserError('Say where to save it: -o assets/name.png')
  if (existsSync(out)) throw new UserError(`${out} already exists. Choose another name.`)

  const file = values['prompt-file']
  if (file && !existsSync(file)) throw new UserError(`File not found: ${file}`)
  let prompt = (file ? readFileSync(file, 'utf8').replace(/^﻿/, '') : positionals.join(' ')).trim()
  if (!prompt) throw new UserError('Describe the picture: a text in quotes, or --prompt-file prompt.txt')
  const refs = values.ref.map(path => resolve(path))
  for (const path of refs) if (!existsSync(path) || !statSync(path).isFile()) throw new UserError(`Picture not found: ${path}`)
  if (refs.length > 5) throw new UserError('At most 5 reference pictures')
  // Upright unless told otherwise. With a reference the photo's own shape is kept.
  const aspect = values.aspect ?? (refs.length ? '' : '9:16')
  if (aspect) {
    const match = /^([1-9]\d?):([1-9]\d?)$/.exec(aspect)
    if (!match) throw new UserError('--aspect looks like 9:16')
    const [, w, h] = match.map(Number)
    // The image tool has no size setting, so the shape goes in the words.
    prompt += `\nOutput aspect ratio: ${aspect} (${w === h ? 'square' : w > h ? 'landscape' : 'portrait'}).`
  }
  if (prompt.length > PROMPT_LIMIT) throw new UserError(`The description is too long (${prompt.length} of ${PROMPT_LIMIT} characters)`)
  const seconds = Number(values.timeout)
  if (!(seconds > 0)) throw new UserError('--timeout is a number of seconds')

  const digest = createHash('sha256').update(JSON.stringify([prompt, values.transparent]))
  for (const path of refs) digest.update(readFileSync(path))
  const hash = digest.digest('hex').slice(0, 16)
  const marker = `${out}.codex.json`
  if (existsSync(marker)) {
    const last = readJson(marker)
    const made = picturesOf(last.thread)
    if (last.hash === hash && made.length) {
      console.error('The last run already made this picture. Using it, nothing new is generated.')
      rmSync(marker)
      return deliver(made.at(-1), out, values.transparent)
    }
    if (last.pid !== process.pid && alive(last.pid) && Date.now() - last.started < seconds * 1000) {
      throw new Stop(`${out} is still being made by another run. Wait for it.`, 7)
    }
  }

  const codex = findCodex()
  if (account(codex) === 'api' && !values['api-approved']) {
    throw new Stop('Codex is signed in with an API key, so this picture is billed to their OpenAI account (price set by OpenAI). '
      + 'Ask first, then add --api-approved. Or run "codex login" and sign in with ChatGPT to use the plan.', 5)
  }

  mkdirSync(dirname(resolve(out)), { recursive: true })
  const record = { hash, pid: process.pid, started: Date.now() }
  writeFileSync(marker, JSON.stringify(record) + '\n')
  // An empty folder, so no project instructions are loaded.
  const work = mkdtempSync(join(tmpdir(), 'codex-image-'))
  let thread
  const said = []
  let result
  console.error('codex-image: asking Codex, usually under 2 minutes.')
  try {
    // Plain names: Codex splits its -i list on commas.
    const copies = refs.map((path, i) => {
      const copy = join(work, `ref-${i + 1}${extname(path).toLowerCase()}`)
      copyFileSync(path, copy)
      return copy
    })
    const request = { prompt, ...(copies.length && { referenced_image_paths: copies }), ...(values.transparent && { transparent_background: true }) }
    const instruction = 'Do not read files or skills and do not run commands. '
      + (copies.length ? 'The reference pictures are attached; you may open those same files with view_image if the image tool needs it. ' : '')
      + 'Call `image_gen` exactly once with exactly these JSON arguments:\n'
      + `${JSON.stringify(request, null, 1)}\n`
      + 'Copy the prompt string byte-for-byte: do not rewrite, translate, expand, shorten or fix it. '
      + 'Afterwards reply DONE, or the exact error text if the call failed.'
    // A reference that is not attached cannot be used: the image tool refuses a file the model has not seen.
    result = await exec(codex, ['exec', ...copies.flatMap(copy => ['-i', copy]), '--json', '--ignore-user-config', '--ignore-rules',
      '--skip-git-repo-check', '--sandbox', 'read-only', '-c', 'model_reasoning_effort="low"', '-C', work, '-'], instruction, seconds, event => {
      if (event.type === 'thread.started') {
        thread = event.thread_id
        // Saved at once: if this process is killed, the next run finds the picture.
        writeFileSync(marker, JSON.stringify({ ...record, thread }) + '\n')
      }
      if (event.type === 'error' || event.type === 'turn.failed') said.push(event.message ?? event.error?.message ?? '')
      if (event.item?.type === 'error') said.push(event.item.message ?? '')
      if (event.item?.type === 'agent_message' && event.item.phase !== 'commentary') said.push(event.item.text ?? '')
    })
  } finally {
    try { rmSync(work, { recursive: true, force: true, maxRetries: 3 }) } catch { /* locked on Windows */ }
  }

  const made = picturesOf(thread)
  if (!made.length) {
    rmSync(marker, { force: true })
    throw reason(thread ? said.join('\n') : `${result.errors}\n${said.join('\n')}`, result.timedOut)
  }
  deliver(made.at(-1), out, values.transparent)
  rmSync(marker, { force: true })
}

function check([file]) {
  if (file) {
    if (!existsSync(file)) throw new UserError(`File not found: ${file}`)
    return report(file, true)
  }
  const kind = account(findCodex())
  console.log(kind === 'api'
    ? 'Codex is ready, signed in with an API key: every picture is billed to their OpenAI account.'
    : 'Codex is ready, signed in with ChatGPT. Pictures count against the plan limits (Plus or higher).')
}

const stopping = command => async args => {
  try { await command(args) }
  catch (error) {
    if (!(error instanceof Stop)) throw error
    console.error(`codex-image: ${error.message}`)
    process.exitCode = error.exit
  }
}

await runTool('codex-image', { make: stopping(make), check: stopping(check) })
