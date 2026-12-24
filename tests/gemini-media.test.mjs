// Offline: a fake Google on this computer. What matters most is that nothing costs money by surprise.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { keyIn, speechPrice, SPEECH_MODELS } from '../skills/gemini-media/account.mjs'
import { explain } from '../skills/gemini-media/api.mjs'
import { asWav, joinWavs, plan, seconds } from '../skills/gemini-media/speech.mjs'

const tool = fileURLToPath(new URL('../skills/gemini-media/gemini.mjs', import.meta.url))
const KEY = 'AIzaTestKey_0123456789abcdefghij'
const sandbox = mkdtempSync(join(tmpdir(), 'gemini-test-'))
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex')
const second = asWav(Buffer.alloc(48000), 'audio/l16;rate=24000')

let server, base, calls, reply, home, work
const media = (type, data, extra = {}) => [200, { steps: [{ type: 'model_output', content: [{ type, data: data.toString('base64'), ...extra }] }] }]

before(async () => {
  server = http.createServer((request, response) => {
    const chunks = []
    request.on('data', chunk => chunks.push(chunk))
    request.on('end', () => {
      const body = chunks.length ? JSON.parse(Buffer.concat(chunks)) : null
      calls.push({ path: request.url, body, key: request.headers['x-goog-api-key'] })
      const answer = reply(request.url, body)
      if (!answer) return request.socket.destroy()
      const [status, payload] = answer
      response.writeHead(status)
      response.end(Buffer.isBuffer(payload) ? payload : JSON.stringify(payload))
    })
  })
  await new Promise(done => server.listen(0, '127.0.0.1', done))
  base = `http://127.0.0.1:${server.address().port}`
})
after(() => { server.close(); rmSync(sandbox, { recursive: true, force: true }) })
beforeEach(() => {
  calls = []
  home = mkdtempSync(join(sandbox, 'home-'))
  work = mkdtempSync(join(sandbox, 'work-'))
  reply = () => media('audio', second)
})

function gemini(args, env = {}) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, [tool, ...args], {
      cwd: work,
      env: { PATH: process.env.PATH, EDITING_WORKFLOW_HOME: home, GEMINI_BASE_URL: base, GEMINI_WAIT_SCALE: '0', GEMINI_API_KEY: KEY, ...env },
    })
    let text = ''
    child.stdout.on('data', data => { text += data })
    child.stderr.on('data', data => { text += data })
    child.on('close', code => {
      assert.ok(!text.includes(KEY), 'the key was printed')
      resolve({ code, text })
    })
  })
}

test('the key file is private and survives the ways editors save it', async () => {
  const none = { GEMINI_API_KEY: '' }
  assert.equal((await gemini(['key', '--no-open'], none)).code, 0)
  const file = join(home, 'keys.txt')
  if (process.platform !== 'win32') assert.equal(statSync(file).mode & 0o777, 0o600)
  assert.match((await gemini(['key', '--check'], none)).text, /Key: missing/)
  writeFileSync(file, readFileSync(file, 'utf8').replace('GEMINI_API_KEY=', `GEMINI_API_KEY= ‏“${KEY}” `))
  assert.match((await gemini(['key', '--check'], none)).text, /Key: present \(in the keys file\)/)
  // Running "key" again must not open or wipe a file that already holds a key.
  assert.match((await gemini(['key', '--no-open'], none)).text, /Key: present/)
  assert.equal(keyIn(Buffer.from(`﻿GEMINI_API_KEY=${KEY}\r\n`, 'utf16le')), KEY)
  assert.equal(keyIn(Buffer.from(`# note\n${KEY}\n`)), KEY)
  assert.equal(keyIn(Buffer.from('# AIza in a comment\nGEMINI_API_KEY=\n')), '')
})

test('speech asks about billing once, then runs free, and asks again when billing is on', async () => {
  writeFileSync(join(work, 's.txt'), 'أهلا بيك')
  assert.equal((await gemini(['speak', 's.txt', '-o', 'v.wav'])).code, 3)
  assert.equal(calls.length, 0)
  await gemini(['key', '--billing', 'off'])
  assert.equal((await gemini(['speak', 's.txt', '-o', 'v.wav'])).code, 0)
  assert.deepEqual(calls[0].body, {
    model: SPEECH_MODELS.full, store: false,
    input: [{ type: 'user_input', content: [{ type: 'text', text: 'أهلا بيك' }] }],
    response_format: { type: 'audio' },
    generation_config: { speech_config: [{ voice: 'ar-eg-podcaster-3' }] },
  })
  assert.equal(seconds(readFileSync(join(work, 'v.wav'))), 1)

  await gemini(['key', '--billing', 'on'])
  const refused = await gemini(['speak', 's.txt', '-o', 'other.wav'])
  assert.equal(refused.code, 3)
  assert.match(refused.text, /charged/)
  assert.equal(calls.length, 1)
  assert.equal((await gemini(['speak', 's.txt', '-o', 'other.wav', '--approved'])).code, 0)
  // Nothing new to record: rejoining is free and needs no approval.
  assert.equal((await gemini(['speak', 's.txt', '-o', 'other.wav'])).code, 0)
  assert.equal(calls.length, 2)
})

test('one piece of a long script can be redone, and only that one is sent', async () => {
  await gemini(['key', '--billing', 'off'])
  const paragraphs = ['الأولى', 'التانية', 'التالتة'].map(name => `${name} ${'كلام '.repeat(90)}`.trim())
  writeFileSync(join(work, 's.txt'), paragraphs.join('\n\n'))
  const out = ['speak', 's.txt', '-o', 'v.wav']
  assert.equal((await gemini([...out, '--voice', 'ar-eg-podcaster-2', '--style', 'calm'])).code, 0)
  assert.equal(calls.length, 3)

  calls = []
  assert.equal((await gemini([...out, '--redo', '2'])).code, 0)
  assert.equal(calls.length, 1)
  const [part] = calls[0].body.input[0].content
  assert.equal(part.text, paragraphs[1])
  assert.equal(part.annotations[0].style, 'calm')
  assert.equal(calls[0].body.generation_config.speech_config[0].voice, 'ar-eg-podcaster-2')
  const takes = readdirSync(join(work, 'v-parts')).filter(name => name.startsWith('02-'))
  assert.equal(takes.length, 2)

  calls = []
  assert.match((await gemini([...out, '--back', '2'])).text, /-1\.wav\]/)
  assert.equal(calls.length, 0)

  writeFileSync(join(work, 's.txt'), [paragraphs[0], `${paragraphs[1]} زيادة`, paragraphs[2]].join('\n\n'))
  assert.equal((await gemini(out)).code, 0)
  assert.equal(calls.length, 1)
})

test('a limit reached halfway keeps the finished pieces', async () => {
  await gemini(['key', '--billing', 'off'])
  writeFileSync(join(work, 's.txt'), [1, 2].map(n => `${n} ${'كلام '.repeat(90)}`).join('\n\n'))
  reply = () => calls.length === 1 ? media('audio', second) : [429, { error: { code: 'quota_exceeded', message: 'daily' } }]
  assert.equal((await gemini(['speak', 's.txt', '-o', 'v.wav'])).code, 6)
  calls = []
  reply = () => media('audio', second)
  assert.equal((await gemini(['speak', 's.txt', '-o', 'v.wav'])).code, 0)
  assert.equal(calls.length, 1)
})

test('pictures, music and video send nothing until approved', async () => {
  for (const [command, out] of [['image', 'a.png'], ['music', 'a.mp3'], ['video', 'a.mp4']]) {
    const result = await gemini([command, 'x', '-o', out])
    assert.equal(result.code, 3, result.text)
    assert.match(result.text, /Price: about \$\d/)
  }
  assert.equal(calls.length, 0)
  assert.deepEqual(readdirSync(work), [])
})

test('an approved picture is sent once, saved under an honest name, and marks the key as paying', async () => {
  reply = () => media('image', PNG)
  writeFileSync(join(work, 'ref.png'), PNG)
  const result = await gemini(['image', 'قطة', '-o', 'cat.jpg', '--transparent', '--ref', 'ref.png', '--approved'])
  assert.equal(result.code, 0, result.text)
  assert.ok(existsSync(join(work, 'cat.png')))
  assert.equal(calls.length, 1)
  assert.equal(calls[0].body.store, false)
  assert.deepEqual(calls[0].body.response_format, { type: 'image', mime_type: 'image/png', image_size: '1K', background: 'transparent' })
  assert.deepEqual(calls[0].body.input.map(part => part.type), ['image', 'text'])
  assert.match((await gemini(['key', '--check'])).text, /Billing: on/)
  assert.ok(!existsSync(join(work, 'cat.jpg.request.json')))
})

test('each failure has its own exit code and paid requests are never repeated alone', async () => {
  const run = async (status, code) => {
    calls = []
    reply = () => [status, { error: { code, message: 'no' } }]
    const result = await gemini(['image', 'x', '-o', `${status}-${code}.png`, '--approved'])
    return [result.code, calls.length]
  }
  assert.deepEqual(await run(400, 'safety'), [4, 1])
  assert.deepEqual(await run(402, 'payment_required'), [5, 1])
  assert.deepEqual(await run(500, 'api_error'), [1, 1])
  assert.deepEqual(await run(429, 'quota_exceeded'), [5, 1])
  assert.match(explain(429, { error: { code: 'quota_exceeded' } }, { paid: true }).message, /needs billing/)
  assert.equal(explain(429, { error: { code: 'rate_limit_exceeded' } }, { paid: true }).again, true)
  assert.equal(explain(429, { error: { code: 'quota_exceeded' } }, { paid: true, billed: true }).exit, 6)
  assert.equal(readdirSync(work).length, 0)
})

test('a request with no answer is not sent again without saying so', async () => {
  reply = () => null
  assert.equal((await gemini(['image', 'x', '-o', 'a.png', '--approved'])).code, 7)
  calls = []
  const again = await gemini(['image', 'x', '-o', 'a.png', '--approved'])
  assert.equal(again.code, 1)
  assert.match(again.text, /may have been charged/)
  assert.equal(calls.length, 0)
  reply = () => media('image', PNG)
  assert.equal((await gemini(['image', 'x', '-o', 'a.png', '--again', '--approved'])).code, 0)
})

test('a paid video whose download broke is downloaded later for nothing', async () => {
  const uri = 'https://example.invalid/v1beta/files/abc123:download?alt=media'
  reply = path => path === '/interactions' ? [200, { steps: [{ type: 'model_output', content: [{ type: 'video', uri }] }] }] : [503, {}]
  assert.notEqual((await gemini(['video', 'x', '-o', 'a.mp4', '--approved'])).code, 0)
  calls = []
  reply = path => path === '/files/abc123' ? [200, { state: 'ACTIVE' }] : [200, Buffer.from('film')]
  const result = await gemini(['video', 'x', '-o', 'a.mp4'])
  assert.equal(result.code, 0, result.text)
  assert.equal(readFileSync(join(work, 'a.mp4'), 'utf8'), 'film')
  assert.ok(calls.every(call => call.path.startsWith('/files/')))
})

test('speech doubles in price on the first day of 2027', () => {
  const before = speechPrice(SPEECH_MODELS.full, 6000, '2026-12-31').usd
  const after = speechPrice(SPEECH_MODELS.full, 6000, '2027-01-01').usd
  assert.ok(Math.abs(after / before - 2) < 0.001)
})

test('script pieces keep every word, and WAV pieces join', () => {
  const long = `${'جملة قصيرة. '.repeat(120)}\n\nفقرة تانية`
  const pieces = plan(long)
  assert.ok(pieces.length > 1 && pieces.every(piece => piece.join('\n\n').length <= 600))
  assert.equal(pieces.flat().join(' ').split(/\s+/).join(' '), long.trim().split(/\s+/).join(' '))
  assert.equal(seconds(joinWavs([second, second])), 2.25)
})
