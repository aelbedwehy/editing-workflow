import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { findRoot, mountInto } from '../skills/video-styles/vox-mount.mjs'
import { loadSample, sampleNames } from '../skills/video-styles/scene-kit.mjs'
import { MOTION } from '../skills/video-styles/vox-motion.mjs'
import { CUTOUTS } from '../skills/video-styles/vox-pieces.mjs'
import { findPhrase, localTime, pickSounds, planScenes } from '../skills/video-styles/vox-plan.mjs'

const skill = fileURLToPath(new URL('../skills/video-styles/', import.meta.url))

const words = 'تخيل إنك كسبت مليون جنيه. طب وإيه المشكلة؟ المشكلة إنك صرفتهم'
  .split(' ').map((text, i) => ({ text, start: i * 0.5 + 0.1, end: i * 0.5 + 0.5 }))
const scene = extra => ({ type: 'collage', hero: 'money', ...extra })

test('a spoken anchor ignores punctuation and spelling variants, and moves forward on repeats', () => {
  assert.deepEqual(findPhrase(words, 'مليون جنيه'), { first: 3, last: 4 })
  assert.deepEqual(findPhrase(words, 'المشكله', 0), { first: 7, last: 7 })
  assert.deepEqual(findPhrase(words, 'المشكلة', 8), { first: 8, last: 8 })
  assert.equal(findPhrase(words, 'مليون دولار'), null)
})

test('scenes chain, touch and leave correctly', () => {
  const [a, b, c] = planScenes({ scenes: [
    scene({ at: 'تخيل' }),
    scene({ at: 'المشكلة', until: 'صرفتهم' }),
    scene({ at: 20, duration: 2 }),
  ] }, words)
  assert.equal(a.start, 0, 'a scene that opens the video is there from frame 0')
  assert.equal(a.enter, 'none')
  assert.equal(a.end, b.start)
  assert.equal(a.exit, 'none', 'the next sheet slides over it')
  assert.ok(a.slot > a.length, 'so it stays up during the slide')
  assert.equal(b.exit, 'out')
  assert.equal(c.exit, 'out')
  assert.equal(c.slot, 2)
})

test('a cutaway inside a talking head slides in and out', () => {
  const [only] = planScenes({ scenes: [scene({ at: 'مليون', duration: 2 })] }, words)
  assert.ok(only.start > 0)
  assert.notEqual(only.enter, 'none')
  assert.equal(only.exit, 'out')
})

test('impossible timing is refused in one readable line', () => {
  assert.throws(() => planScenes({ scenes: [scene({ at: 'كلام مش موجود' })] }, words), /not in the words file/)
  assert.throws(() => planScenes({ scenes: [scene({ at: 'تخيل' })] }, null), /"words"/)
  assert.throws(() => planScenes({ scenes: [scene({ at: 5 }), scene({ at: 5.2 })] }, null), /too close/)
  assert.throws(() => planScenes({ scenes: [{ type: 'slide' }] }, null), /"type"/)
  const [planned] = planScenes({ scenes: [scene({ at: 2, duration: 2 })] }, words)
  assert.throws(() => localTime(30, planned, words, 'Piece'), /outside its scene/)
})

const index = `<html><body>
  <!-- <div data-composition-id="not-me"> -->
  <div id="root" data-composition-id="main" data-duration="5">
    <div class="wrap"><img src="a.png"/></div>
  </div>
  <script>const s = "</div>"</script>
</body></html>`
const line = n => `<div id="vox-0${n}" data-composition-id="vox-0${n}" data-composition-src="compositions/vox-0${n}.html"></div>`

test('mounting goes inside the root, replaces the last build and lengthens a short video', () => {
  const first = mountInto(index, [line(1), line(2)], 9)
  const root = findRoot(first.html)
  assert.ok(first.html.indexOf('vox-02') < root.close && first.html.indexOf('vox-01') > root.openEnd)
  assert.match(first.html, /data-composition-id="main" data-duration="9"/)
  assert.equal(first.duration, 9)

  const second = mountInto(first.html, [line(3)], 4)
  assert.equal(second.html.match(/compositions\/vox-/g).length, 1)
  assert.equal(second.duration, null, 'never shortened')
  assert.equal(mountInto(second.html, [line(3)], 4).html, second.html, 'building twice changes nothing')
  assert.equal(mountInto('<p>no composition</p>', [line(1)], 1), null)
})

test('sound cues stay within what the sound tool accepts', () => {
  const cues = Array.from({ length: 30 }, (_, i) => ({ at: i * 0.2, kind: 'pop', why: 'x y z', weight: i % 7 === 0 ? 3 : 0 }))
  const chosen = pickSounds(cues, 10)
  assert.equal(chosen.length, 4)
  assert.ok(chosen.every((cue, i) => !i || cue.at - chosen[i - 1].at >= 0.4))
  assert.deepEqual(Object.keys(chosen[0]), ['at', 'kind', 'why'])
})

test('the scene runtime parses and keeps its escaped patterns', () => {
  assert.doesNotThrow(() => new Function('scope', 'SCENE', 'tl', 'document', 'getComputedStyle', MOTION))
  assert.ok(MOTION.includes('split(/\\s+/)'), 'a lost backslash splits text on the letter s')
})

test('every listed cut-out ships, and the set stays small to download', () => {
  const files = readdirSync(`${skill}cutouts`)
  assert.deepEqual(files.sort(), Object.keys(CUTOUTS).map(name => `${name}.webp`).sort())
  assert.ok(files.reduce((sum, file) => sum + statSync(`${skill}cutouts/${file}`).size, 0) < 900_000)
  assert.ok(statSync(`${skill}preview.jpg`).size < 250_000)
})

test('every style has a recipe, a guide, a picture and its scenes, under one number', () => {
  const rows = [...readFileSync(`${skill}SKILL.md`, 'utf8').matchAll(/^\| (\d+) \| \[([a-z-]+)\]/gm)]
  assert.deepEqual(rows.map(([, number]) => Number(number)), rows.map((_, i) => i + 1))
  const missing = rows.flatMap(([, number, id]) => [`styles/${id}.md`, `guides/${number.padStart(2, '0')}-${id}.md`, `../../maintain/pdf-art/video-styles-${number}.jpg`])
    .filter(file => !existsSync(`${skill}${file}`))
  assert.deepEqual(missing, [])
  const ids = rows.map(([, , id]) => id)
  for (const name of sampleNames()) {
    const sample = loadSample(name)
    assert.ok(ids.includes(sample.style), `${name} belongs to no style`)
    assert.ok(readFileSync(`${skill}styles/${sample.style}.md`, 'utf8').includes(name), `styles/${sample.style}.md never mentions ${name}`)
    assert.doesNotThrow(() => new Function(sample.script), name)
  }
})

test('the skill and its styles link only to files that exist', () => {
  const pages = ['SKILL.md', 'references/collage.md', ...readdirSync(`${skill}styles`).map(name => `styles/${name}`)]
  for (const page of pages) {
    const text = readFileSync(`${skill}${page}`, 'utf8').replace(/```[\s\S]*?```/g, '')
    for (const [, target] of text.matchAll(/\]\(([^)#]+)\)/g)) {
      assert.ok(existsSync(resolve(dirname(`${skill}${page}`), target)), `${page} links to missing ${target}`)
    }
  }
})
