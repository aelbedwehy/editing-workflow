// Offline: a fake codex. What would hurt: paying twice, a wrong account, or a fake checkerboard passed off as a cut-out.
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { crc32, deflateSync } from 'node:zlib'
import { isCutout, reason } from '../skills/codex-images/checks.mjs'

const tool = fileURLToPath(new URL('../skills/codex-images/codex-image.mjs', import.meta.url))
const sandbox = mkdtempSync(join(tmpdir(), 'codex-test-'))
const noFfmpeg = spawnSync('ffmpeg', ['-version']).status !== 0 && 'FFmpeg is not on PATH'
after(() => rmSync(sandbox, { recursive: true, force: true }))

function png(alpha) {
  const chunk = (name, data) => {
    const out = Buffer.alloc(data.length + 12)
    out.writeUInt32BE(data.length, 0); out.write(name, 4); data.copy(out, 8)
    out.writeUInt32BE(crc32(out.subarray(4, data.length + 8)) >>> 0, data.length + 8)
    return out
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(8, 0); head.writeUInt32BE(8, 4); head[8] = 8; head[9] = 6
  // 8x8 RGBA; the left half takes the given alpha.
  const row = Buffer.from([0, ...Array.from({ length: 8 }, (_, x) => [200, 40, 40, x < 4 ? alpha : 255]).flat()])
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head),
    chunk('IDAT', deflateSync(Buffer.concat(Array(8).fill(row)))), chunk('IEND', Buffer.alloc(0))])
}

const fake = join(sandbox, 'codex.mjs')
writeFileSync(fake, `
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const args = process.argv.slice(2)
if (args[0] === 'login') {
  console.error(process.env.FAKE_LOGIN === 'api' ? 'Logged in using an API key - sk-secret' : 'Logged in using ChatGPT')
  process.exit(process.env.FAKE_LOGIN === 'out' ? 1 : 0)
}
const input = readFileSync(0, 'utf8')
appendFileSync(process.env.FAKE_LOG, JSON.stringify({ args, input, keys: [process.env.OPENAI_API_KEY, process.env.CODEX_API_KEY] }) + '\\n')
console.log(JSON.stringify({ type: 'thread.started', thread_id: 'thread-1' }))
if (process.env.FAKE_SAY) console.log(JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: process.env.FAKE_SAY } }))
else {
  const folder = join(process.env.CODEX_HOME, 'generated_images', 'thread-1')
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'exec-1.png'), Buffer.from(process.env.FAKE_PNG, 'base64'))
}
`)

let work, env
beforeEach(() => {
  work = mkdtempSync(join(sandbox, 'work-'))
  env = {
    PATH: process.env.PATH, CODEX_BIN: fake, CODEX_HOME: join(work, 'home'), FAKE_LOG: join(work, 'log'),
    FAKE_PNG: png(255).toString('base64'), OPENAI_API_KEY: 'sk-env', CODEX_API_KEY: 'sk-env',
  }
})

function run(args, extra = {}) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, [tool, ...args], { cwd: work, env: { ...env, ...extra } })
    let text = ''
    child.stdout.on('data', data => { text += data })
    child.stderr.on('data', data => { text += data })
    child.on('close', code => {
      assert.ok(!/sk-(secret|env)/.test(text), 'a key was printed')
      resolve({ code, text })
    })
  })
}
const execs = () => existsSync(env.FAKE_LOG) ? readFileSync(env.FAKE_LOG, 'utf8').trim().split('\n').map(JSON.parse) : []

test('references are attached under safe names, on the plan and not an API key', async () => {
  writeFileSync(join(work, 'me, smiling.png'), png(255))
  const result = await run(['make', 'خلفية', '--ref', 'me, smiling.png', '--transparent', '-o', 'out/a.png'], { FAKE_PNG: png(0).toString('base64') })
  assert.equal(result.code, 0, result.text)
  const [{ args, input, keys }] = execs()
  assert.deepEqual(keys, [null, null])
  const attached = args[args.indexOf('-i') + 1]
  assert.match(attached, /ref-1\.png$/)
  const request = JSON.parse(input.slice(input.indexOf('{'), input.lastIndexOf('}') + 1))
  assert.deepEqual(request, { prompt: 'خلفية', referenced_image_paths: [attached], transparent_background: true })
  assert.ok(existsSync(join(work, 'out', 'a.png')))
  assert.ok(!existsSync(join(work, 'out', 'a.png.codex.json')))
})

test('a painted checkerboard is reported, a real cut-out passes', { skip: noFfmpeg }, async () => {
  const opaque = await run(['make', 'x', '--transparent', '-o', 'a.png'])
  assert.equal(opaque.code, 8)
  assert.match(opaque.text, /NOT TRANSPARENT/)
  assert.ok(existsSync(join(work, 'a.png')), 'the paid picture is kept')
  writeFileSync(join(work, 'clear.png'), png(0))
  assert.match((await run(['check', 'clear.png'])).text, /Real transparent background: 50%/)
  assert.ok(!isCutout({ clear: 0, solid: 1 }))
  assert.ok(!isCutout({ clear: 1, solid: 0 }))
})

test('a picture made by a run that was cut off is collected, not made again', async () => {
  assert.equal((await run(['make', 'x', '-o', 'a.png'])).code, 0)
  const sent = execs().length
  const { createHash } = await import('node:crypto')
  const hash = createHash('sha256').update(JSON.stringify(['x\nOutput aspect ratio: 9:16 (portrait).', false])).digest('hex').slice(0, 16)
  writeFileSync(join(work, 'b.png.codex.json'), JSON.stringify({ hash, pid: 0, started: 0, thread: 'thread-1' }))
  const again = await run(['make', 'x', '-o', 'b.png'])
  assert.equal(again.code, 0)
  assert.match(again.text, /already made/)
  assert.equal(execs().length, sent)
})

test('nothing runs inside Codex, logged out, or on an API key without a yes', async () => {
  assert.equal((await run(['make', 'x', '-o', 'a.png'], { CODEX_THREAD_ID: 't' })).code, 2)
  assert.equal((await run(['make', 'x', '-o', 'a.png'], { FAKE_LOGIN: 'out' })).code, 4)
  assert.equal((await run(['make', 'x', '-o', 'a.png'], { FAKE_LOGIN: 'api' })).code, 5)
  assert.equal(execs().length, 0)
  assert.equal((await run(['make', 'x', '-o', 'a.png', '--api-approved'], { FAKE_LOGIN: 'api' })).code, 0)
})

test('no picture gives a reason and an exit code', async () => {
  const limited = await run(['make', 'x', '-o', 'a.png'], { FAKE_SAY: 'You have hit your usage limit.' })
  assert.equal(limited.code, 6, limited.text)
  assert.ok(!existsSync(join(work, 'a.png.codex.json')))
  assert.equal(reason('blocked by our content policy', false).exit, 5)
  assert.equal(reason('', true).exit, 7)
  assert.match(reason('something odd', false).message, /something odd/)
})
