import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { at, judge, reportText, stillStretches } from '../skills/pre-publish/judge.mjs'

const tool = fileURLToPath(new URL('../skills/pre-publish/check-video.mjs', import.meta.url))
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0

const good = {
  width: 1080, height: 1920, duration: 30, fps: 30, variableFps: false, videoCodec: 'h264', pixelFormat: 'yuv420p', hdr: false,
  container: 'mov,mp4,m4a', damaged: false, black: [], frozen: [], firstFrame: { mean: 120, spread: 50 },
  audio: { codec: 'aac', duration: 30, lufs: -14, truePeak: -1.5, silences: [] },
}
const sound = extra => ({ ...good, audio: { ...good.audio, ...extra } })

test('a good file passes with nothing to fix', () => {
  const result = judge(good, 'reels')
  assert.deepEqual([result.fix, result.watch], [[], []])
})

test('each defect is named', () => {
  const first = (media, target = 'reels') => judge(media, target).fix.join(' ')
  assert.match(first({ ...good, audio: null }), /مفيش صوت/)
  assert.match(first(sound({ lufs: -70 })), /ساكت/)
  assert.match(first(sound({ truePeak: 2 })), /أعلى حد/)
  assert.match(first({ ...good, width: 1920, height: 1080 }), /المقاس/)
  assert.match(first(good, 'youtube'), /16:9/)
  assert.match(first({ ...good, frozen: [[5, 30]] }), /واقفة تمامًا 25 ثانية/)
  assert.match(first({ ...good, firstFrame: { mean: 2, spread: 1 }, black: [[0, 1.5]], frozen: [[0, 1.5]] }), /أسود/)
  assert.match(first({ ...good, duration: 200 }), /3 دقايق/)
})

test('a black stretch is not also reported as a still picture', () => {
  const result = judge({ ...good, black: [[10, 14]], frozen: [[10, 14]] }, 'reels')
  assert.equal(result.watch.length, 1)
  assert.match(result.watch[0], /سودا/)
})

test('report wording and times', () => {
  assert.equal(at(8.33), '0:08.3')
  assert.equal(at(125), '2:05')
  assert.match(reportText('a.mp4', 'reels', { fix: ['1', '2'], watch: [], ok: [] }, true), /حاجتين/)
})

test('still pictures are found, slow movement is not one', () => {
  const size = 1000
  const film = (count, pixel) => Buffer.from(Array.from({ length: count }, (_, f) => Array.from({ length: size }, (_, i) => pixel(f, i))).flat())
  assert.deepEqual(stillStretches(film(20, () => 90), size, 5), [[0, 4]])
  // Ten pixels more light up every frame: little between neighbours, a lot over a second.
  assert.deepEqual(stillStretches(film(30, (f, i) => i < f * 10 ? 200 : 0), size, 5), [])
})

test('check-video reports a silent, black-start file and writes both sheets', { skip: !hasFfmpeg }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'check video '))
  try {
    const video = join(dir, 'bad.mp4')
    const made = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=540x960:r=30:d=4', '-f', 'lavfi', '-i', 'anullsrc=r=48000',
      '-vf', "drawbox=color=black:t=fill:enable='lt(t,1)',format=yuv420p", '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', '-t', '4', video])
    if (made.status !== 0) return
    const result = spawnSync(process.execPath, [tool, video], { encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /ساكت/)
    assert.match(result.stdout, /أول فريم أسود/)
    assert.ok(existsSync(join(dir, 'bad-check', 'first-3s.jpg')) && existsSync(join(dir, 'bad-check', 'whole.jpg')))
    writeFileSync(join(dir, 'no.mp4'), 'text')
    const broken = spawnSync(process.execPath, [tool, join(dir, 'no.mp4')], { encoding: 'utf8' })
    assert.equal(broken.status, 1)
    assert.equal(broken.stderr.trim().split('\n').length, 1)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
