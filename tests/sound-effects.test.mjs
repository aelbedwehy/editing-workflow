import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { density, findRoot, handEdits, LEVEL, musicClips, plan, readCues, SOUNDS, volumeFor, writeTags } from '../skills/sound-effects/timeline.mjs'

const library = fileURLToPath(new URL('../skills/sound-effects/sfx/', import.meta.url))
const tool = fileURLToPath(new URL('../skills/sound-effects/sound.mjs', import.meta.url))
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0
const cue = (at, kind, extra = {}) => ({ at, kind, why: 'card appears', ...extra })

test('every bundled sound is CC0, sourced, present and small', () => {
  const files = readdirSync(library).filter(name => name.endsWith('.ogg'))
  assert.deepEqual(files.map(name => name.slice(0, -4)).sort(), Object.keys(SOUNDS).sort())
  for (const [name, sound] of Object.entries(SOUNDS)) {
    assert.equal(sound.licence, 'CC0 1.0', name)
    assert.ok(sound.title && sound.author, name)
    assert.match(sound.source, /^https:\/\/(freesound\.org\/people\/[^/]+\/sounds\/\d+\/|kenney\.nl\/assets\/)/, name)
    assert.ok(sound.hit >= 0 && sound.hit <= sound.seconds, name)
    assert.ok(sound.kind in LEVEL, name)
  }
  assert.ok(files.reduce((sum, name) => sum + statSync(join(library, name)).size, 0) < 500_000)
})

test('the stored hit is where the file is loud', { skip: !hasFfmpeg }, () => {
  for (const [name, sound] of Object.entries(SOUNDS)) {
    if (['typing', 'room'].includes(sound.kind)) continue
    const pcm = spawnSync('ffmpeg', ['-v', 'error', '-i', join(library, `${name}.ogg`), '-ac', '1', '-ar', '48000', '-f', 's16le', '-'], { maxBuffer: 1 << 26 }).stdout
    const energy = from => {
      let sum = 0
      for (let i = Math.max(0, from); i < Math.min(pcm.length / 2, from + 2400); i++) sum += pcm.readInt16LE(i * 2) ** 2
      return sum
    }
    let loudest = 0
    for (let i = 0; i < pcm.length / 2; i += 480) loudest = Math.max(loudest, energy(i))
    const atHit = Math.max(...[-2400, -1920, -1440, -960, -480, 0].map(shift => energy(Math.round(sound.hit * 48000) + shift)))
    assert.ok(atHit > loudest * 0.2, `${name}: quiet at its hit`)
  }
})

test('cues need a cause on screen and a time inside the film', () => {
  assert.throws(() => readCues({ cues: [{ at: 1, kind: 'pop' }] }, 10), /No picture, no sound/)
  assert.throws(() => readCues([cue(11, 'pop')], 10), /after the video ends/)
  assert.throws(() => readCues([cue(1, 'boom')], 10), /must be one of/)
  assert.throws(() => readCues([cue(1, 'typing')], 10), /until/)
  assert.throws(() => readCues([cue(1, 'pop', { take: 9 })], 10), /takes 1 to/)
  assert.equal(readCues([cue(5, 'pop'), cue(1, 'whoosh')], 10)[0].kind, 'whoosh')
})

test('too many sounds are refused, a lot are warned about', () => {
  const many = count => readCues(Array.from({ length: count }, (_, i) => cue(i * 0.6, 'pop')), 12)
  assert.throws(() => density(many(12), 12), /too many/)
  assert.ok(density(many(12), 12, true).length)
  assert.ok(density(many(6), 12).length)
  assert.deepEqual(density(readCues([cue(1, 'pop'), cue(6, 'whoosh')], 12), 12), [])
  assert.deepEqual(density(readCues([cue(6, 'impact'), cue(6, 'riser')], 12), 12), [])
})

test('each hit lands one frame after its picture', () => {
  const clips = plan(readCues([cue(4, 'whoosh'), cue(8, 'pop'), cue(12, 'impact'), cue(16, 'riser')], 30), 30)
  for (const clip of clips) assert.ok(Math.abs(clip.start - clip.mediaStart + SOUNDS[clip.name].hit - (clip.cue.at + 1 / 30)) < 0.002, clip.name)
})

test('a sound that would start before the film is trimmed, not delayed', () => {
  const [riser] = plan(readCues([cue(1, 'riser')], 10), 10)
  assert.equal(riser.start, 0)
  assert.ok(riser.mediaStart > 0.5)
})

test('repeats rotate takes, long typing is continuous, one lane unless they overlap', () => {
  const clips = plan(readCues([cue(1, 'pop'), cue(3, 'pop'), cue(5, 'pop'), cue(8, 'typing', { until: 13 })], 20), 20)
  assert.equal(new Set(clips.slice(0, 3).map(clip => clip.name)).size, 3)
  const typing = clips.filter(clip => clip.cue.kind === 'typing')
  assert.equal(typing.length, 2)
  assert.ok(Math.abs(typing[0].start + typing[0].duration - typing[1].start) < 0.002)
  assert.deepEqual(new Set(clips.map(clip => clip.lane)), new Set([0]))
  const stacked = plan(readCues([cue(10, 'riser'), cue(10, 'impact')], 20), 20)
  assert.deepEqual(stacked.map(clip => clip.lane).sort(), [0, 1])
})

test('effects stay under a voice', () => {
  for (const name of Object.keys(SOUNDS)) {
    const volume = volumeFor(name)
    assert.ok(volume > 0.02 && volume <= 1, `${name}: ${volume}`)
    assert.ok(SOUNDS[name].peak + 20 * Math.log10(volume) <= -5.9, `${name} peaks too high`)
  }
})

const page = `<!doctype html><html><body>
<!-- <div data-composition-id="fake"></div> -->
<div id="root" data-composition-id="main" data-duration="10" data-width="1080" data-height="1920">
  <div data-track-index="3"><div>nested</div></div>
</div><script>const t = "</div>"</script></body></html>`
const clip = { label: 'pop-1', src: 'assets/sfx/pop-1.ogg', start: 2, duration: 0.1, mediaStart: 0, volume: 0.2, lane: 0 }

test('tags go inside the root, above other lanes, and rewriting does not pile up', () => {
  const once = writeTags(page, 'sfx', [clip])
  assert.ok(once.indexOf('<audio') < findRoot(once).closeAt)
  assert.match(once, /data-track-index="4"/)
  assert.equal(writeTags(once, 'sfx', [clip]), once)
  assert.equal(writeTags(once, 'sfx', []), page)
  assert.match(writeTags(once, 'music', [clip]), /data-sound="sfx"[\s\S]*data-sound="music"/)
})

test('a sound the person moved or deleted is noticed', () => {
  const written = writeTags(page, 'sfx', [clip, { ...clip, start: 5 }])
  assert.deepEqual(handEdits(written, 'sfx'), [])
  assert.deepEqual(handEdits(written.replace('data-start="5"', 'data-start="5.4"'), 'sfx'), ['sfx-2-pop-1'])
  assert.deepEqual(handEdits(written.replace(/.*id="sfx-2.*\n/, ''), 'sfx'), ['1 removed'])
  // The CLI adds its own ids to tags; that is not an edit.
  assert.deepEqual(handEdits(written.replace(/<audio /g, '<audio data-hf-id="hf-ab12" '), 'sfx'), [])
})

test('music stops for the second before a drop and a short track repeats', () => {
  const clips = musicClips({ duration: 20, track: 8, drop: 12, volume: 0.2 })
  assert.ok(clips.every(item => item.start + item.duration <= 11.001 || item.start >= 12))
  assert.ok(clips.every(item => item.mediaStart + item.duration <= 8.001))
  assert.equal(clips.find(item => item.start === 12).mediaStart, 4)
  assert.ok(clips.at(-1).fadeOut > 0.5)
})

test('place writes a project end to end', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sound-'))
  try {
    writeFileSync(join(dir, 'index.html'), page)
    writeFileSync(join(dir, 'cues.json'), JSON.stringify({ cues: [cue(2, 'pop')] }))
    const result = spawnSync(process.execPath, [tool, 'place', join(dir, 'cues.json'), '--project', dir], { encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr)
    assert.ok(existsSync(join(dir, 'assets', 'sfx', 'pop-1.ogg')))
    assert.match(readFileSync(join(dir, 'index.html'), 'utf8'), /src="assets\/sfx\/pop-1.ogg"/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
