import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { alignToPauses, analyse, atFrame, checkJoins, choose, inSource, keepRanges, moveWords, parsePicks, sentences, suggest, timeline } from '../skills/clean-cut/analyze.mjs'
import { hdrToSdr } from '../skills/clean-cut/media.mjs'
import { focusPieces, openTarget, parseFocus, position, writeProject } from '../skills/clean-cut/project.mjs'

const RATE = 16000

// A tone where someone "speaks", faint hiss where they do not.
function recording(spoken, duration) {
  const samples = new Int16Array(duration * RATE)
  for (let i = 0; i < samples.length; i++) {
    const time = i / RATE
    const loud = spoken.some(([a, b]) => time >= a && time < b)
    samples[i] = loud ? Math.round(6000 * Math.sin(i * 0.3)) : (i * 7919 % 41) - 20
  }
  return samples
}

const say = (text, from, to) => {
  const list = text.split(' ')
  const each = (to - from) / list.length
  return list.map((word, i) => ({ text: word, start: from + i * each, end: from + (i + 1) * each }))
}

// 1 s silence, sentence, 2 s pause, sentence, 0.3 s breath, sentence.
const SPOKEN = [[1, 3], [5, 7], [7.3, 9]]
const WORDS = [...say('أول جملة هنا.', 1, 3), ...say('تاني جملة أهي.', 5, 7), ...say('وآخر واحدة خالص.', 7.3, 9)]
const model = () => analyse(recording(SPOKEN, 10), RATE, WORDS)
const all = m => m.words.map((_, i) => i)

test('long pauses are shortened, breaths are kept, speech is never cut into', () => {
  const m = model()
  const ranges = keepRanges(m, all(m), 'natural')
  assert.equal(ranges.length, 2)
  for (const [a, b] of SPOKEN) assert.ok(ranges.some(r => r.in <= a - 0.05 && r.out >= b + 0.05), `speech ${a}-${b} is inside a piece`)
  assert.ok(ranges[0].in > 0.7 && ranges[0].out < 3.4, 'only a little air is left around speech')
  assert.ok(ranges[1].in > 4.7 && ranges[1].out < 9.4)
})

test('joins are measured: silence is clean, a cut through sound is reported', () => {
  const m = model()
  const clean = timeline(keepRanges(m, all(m), 'natural'), 30)
  assert.deepEqual(checkJoins(m, clean).map(j => j.clean), [true])
  const forced = [{ in: 1.2, out: 2.0, start: 0 }, { in: 5.5, out: 6, start: 0.8 }]
  assert.equal(checkJoins(m, forced)[0].clean, false)
})

test('removing a sentence removes its sound and moves the other words to the new clock', () => {
  const m = model()
  const list = sentences(m)
  assert.equal(list.length, 3)
  const order = choose(m, list, { wanted: [1, 2, 3], dropped: parsePicks('2', 3), cutouts: [] })
  const pieces = timeline(keepRanges(m, order, 'natural'), 30)
  assert.ok(pieces.every(p => p.out < 5.2 || p.in > 6.8), 'nothing of the removed sentence is left')
  const { words, lost } = moveWords(m, order, pieces)
  assert.equal(lost, 0)
  assert.deepEqual(words.map(w => w.text), [...WORDS.slice(0, 3), ...WORDS.slice(6)].map(w => w.text))
  const end = pieces.at(-1).start + pieces.at(-1).duration
  assert.ok(words.every((w, i) => w.end <= end + 0.001 && (!i || w.start >= words[i - 1].start)))
})

test('sentences can be played in the order asked for', () => {
  const m = model()
  const list = sentences(m)
  const order = choose(m, list, { wanted: [3, 1], dropped: parsePicks('', 3), cutouts: [] })
  const { words } = moveWords(m, order, timeline(keepRanges(m, order, 'natural'), 30))
  assert.equal(words[0].text, 'وآخر')
  assert.equal(words.at(-1).text, 'هنا.')
  assert.ok(words.every((w, i) => !i || w.start >= words[i - 1].start))
})

test('a second take that Whisper timed on top of the first is put back after the pause', () => {
  // Take one 0-2.7, pause, take two from 3.4. Whisper starts take two inside take one.
  const heard = [
    ...say('أول حاجة لازم تعملها.', 0, 1.7), ...say('أول حاجة', 1.7, 2.7),
    ...say('لازم تعملها إنك تكتب المهام.', 3.4, 7),
  ]
  const fixed = alignToPauses(heard, [[2.7, 3.4]], 7)
  assert.ok(fixed.slice(0, 4).every(w => w.end <= 2.7), 'take one stays before the pause')
  assert.ok(fixed.slice(4).every(w => w.start >= 3.4), 'take two starts after it')
})

test('repeats and fillers are suggestions; emphasis is left alone', () => {
  const heard = [
    ...say('النهارده هنتكلم عن.', 1, 2), ...say('النهارده هنتكلم عن الوقت.', 3, 4.5),
    ...say('آآآ', 5, 5.4), ...say('مهم جدا جدا.', 6, 7),
  ]
  const m = analyse(recording([[1, 2], [3, 4.5], [5, 5.4], [6, 7]], 8), RATE, heard)
  const found = suggest(m, sentences(m))
  assert.deepEqual(found.map(f => f.kind), ['retake', 'filler'])
  assert.deepEqual(found[0].words, [0, 2])
  const kept = choose(m, sentences(m), { wanted: sentences(m).map(s => s.n), dropped: parsePicks('', 9), cutouts: [] })
  assert.equal(kept.length, heard.length, 'nothing leaves unless it is named')
})

test('picks are read the way they are typed', () => {
  const found = [{ id: 'x1' }]
  assert.deepEqual(parsePicks('4 و7', 9).numbers, [4, 7])
  assert.deepEqual(parsePicks('٤، ٧-٩ X1', 9, found), { numbers: [4, 7, 8, 9], ids: found, ranges: [] })
  assert.deepEqual(parsePicks('1:02-1:05', 9).ranges, [[62, 65]])
  for (const bad of ['0', '12', 'x2', 'abc', '5-3']) assert.throws(() => parsePicks(bad, 9, found))
})

test('clip times never make the renderer take the neighbouring frame', () => {
  for (const fps of [24, 25, 30]) {
    for (let n = 0; n < 200000; n += 1) {
      if (Math.floor(inSource(n, fps) * fps) !== n || atFrame(n, fps) > n / fps + 1e-9) assert.fail(`frame ${n} at ${fps} fps`)
    }
  }
})

test('the face focus becomes a crop that stays inside the picture', () => {
  const source = { width: 1920, height: 1080 }
  const canvas = { width: 1080, height: 1920 }
  assert.equal(position(0.5, source, canvas), 50)
  assert.equal(position(0, source, canvas), 0)
  assert.equal(position(1, source, canvas), 100)
  assert.ok(position(0.75, source, canvas) > 80 && position(0.75, source, canvas) < 95)
  assert.deepEqual(parseFocus('0.7,1:00=0.3'), [{ from: 0, value: 0.7 }, { from: 60, value: 0.3 }])
  assert.throws(() => parseFocus('70'))
  const pieces = focusPieces([{ in: 50, a: 1500, b: 2100, frame: 0, mediaStart: 50, start: 0, duration: 20 }], parseFocus('0.7,1:00=0.3'), 30)
  assert.deepEqual(pieces.map(p => [p.focus, p.duration]), [[0.7, 10], [0.3, 10]])
})

test('HDR paper white stays near white and brighter never gets darker', () => {
  assert.deepEqual(hdrToSdr([0, 0, 0], 'hlg'), [0, 0, 0])
  assert.ok(hdrToSdr([0.75, 0.75, 0.75], 'hlg')[0] > 0.85)
  for (const kind of ['hlg', 'pq']) {
    let last = 0
    for (let v = 0; v <= 1; v += 0.02) {
      const [out] = hdrToSdr([v, v, v], kind)
      assert.ok(out >= last - 1e-9 && out <= 1)
      last = out
    }
  }
})

test('a rebuild keeps added scenes and refuses to overwrite work done in the app', t => {
  const dir = mkdtempSync(join(tmpdir(), 'cut-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const piece = (start, duration) => ({ start, duration, mediaStart: start, focus: 0.5, contiguous: false })
  const options = { canvas: { width: 1080, height: 1920 }, info: { width: 1080, height: 1920 }, objectFit: 'cover', copy: {} }
  const index = join(dir, 'index.html')
  writeProject(dir, openTarget(dir, {}), { ...options, pieces: [piece(0, 4)] })

  const scene = '<div id="captions" data-composition-src="compositions/captions.html" data-start="0" data-duration="4"></div>'
  const stamped = readFileSync(index, 'utf8')
    .replace('<!-- cut:end -->', `<!-- cut:end -->\n${scene}`)
    .replace(/<(div|video) /g, '<$1 data-hf-id="hf-abcd" ')
  writeFileSync(index, stamped)

  const result = writeProject(dir, openTarget(dir, {}), { ...options, pieces: [piece(0, 2.5)] })
  const after = readFileSync(index, 'utf8')
  assert.equal(result.kept, true)
  assert.match(after, /id="root"[^>]*data-duration="2\.5"/)
  assert.match(after, /data-composition-src="compositions\/captions\.html" data-start="0" data-duration="2\.5"/)

  writeFileSync(index, after.replace('data-duration="2.5" data-media-start', 'data-duration="1" data-media-start'))
  assert.throws(() => openTarget(dir, {}), /changed after the last cut/)
  assert.doesNotThrow(() => openTarget(dir, { force: true }))
  writeFileSync(index, '<html></html>')
  assert.throws(() => openTarget(dir, { force: true }), /Build into a new folder/)
})
