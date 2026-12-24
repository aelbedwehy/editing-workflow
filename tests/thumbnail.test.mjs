import test from 'node:test'
import assert from 'node:assert/strict'
import { headFromAlpha, lineChoices, placePerson, placePhoto, SIZES, splitTitle, titleBox } from '../skills/thumbnail/layouts.mjs'

const lines = (title, key) => lineChoices(splitTitle(title, key))
  .map(choice => choice.map(line => (line.key ? `[${line.words.join(' ')}]` : line.words.join(' '))).join(' / '))

test('a title is one to four words and the key words stand on their own line', () => {
  assert.deepEqual(lines('وشك طالع ضلمة؟'), ['وشك / طالع / [ضلمة؟]', 'وشك طالع / [ضلمة؟]'])
  assert.ok(lines('3 غلطات في التصوير', 'غلطات').includes('[3 غلطات] / في التصوير'), 'a number stays with its noun')
  assert.ok(lines('أول عميل ليك', 'أول عميل').includes('[أول عميل] / ليك'))
  assert.deepEqual(lines('وشك طالع | ضلمة؟'), ['وشك طالع / [ضلمة؟]'])
  assert.throws(() => splitTitle('ليه وشك طالع ضلمة أوي'), /at most 4/i)
  assert.throws(() => splitTitle('  '), /title/)
  assert.throws(() => splitTitle('وشك ضلمة', 'نور'), /not in the title/)
})

test('vertical title boxes stay where every Instagram crop shows them', () => {
  for (const layout of ['side', 'top', 'full', 'strip']) {
    const box = titleBox(layout, 'vertical', false)
    assert.ok(box.x >= 120 && box.x + box.w <= 960, layout)
    assert.ok(box.y >= 288 && box.y + box.h <= 1248, layout)
    const wide = titleBox(layout, 'youtube', false)
    assert.ok(wide.x >= 0 && wide.x + wide.w <= 1280 && wide.y + wide.h <= 610, `${layout} keeps clear of the duration badge`)
    assert.equal(titleBox(layout, 'youtube', true).x, 1280 - wide.x - wide.w)
  }
})

// A head (narrow) on shoulders (wide), reaching the bottom edge.
function mask(width = 100, height = 200) {
  const pixels = Buffer.alloc(width * height)
  for (let y = 40; y < height; y++) {
    const [from, to] = y < 90 ? [35, 65] : [10, 90]
    pixels.fill(255, y * width + from, y * width + to)
  }
  return pixels
}

test('finds the head of a cut-out, and nothing in an empty one', () => {
  const head = headFromAlpha(mask(), 100, 200)
  assert.equal(Math.round(head.x), 50)
  assert.equal(head.top, 40)
  assert.ok(head.head > 35 && head.head < 60)
  assert.equal(headFromAlpha(Buffer.alloc(20_000), 100, 200), null)
})

test('a cut-out always reaches the bottom, and in "top" its head stays under the title', () => {
  const image = { width: 1000, height: 2000 }
  const face = { x: 500, y: 600, head: 400, top: 380, bottom: 1800, left: 0, right: 1000 }
  for (const layout of ['side', 'top']) {
    for (const size of Object.keys(SIZES)) {
      const place = placePerson(layout, size, image, face, false)
      const k = place.width / image.width
      assert.ok(place.top + face.bottom * k >= SIZES[size].height - 1, `${layout} ${size}`)
      if (layout === 'top') {
        const box = titleBox(layout, size, false)
        assert.ok(place.top + face.top * k >= box.y + box.h - 12, `${size} head covers the words`)
      }
    }
  }
  const tall = placePerson('side', 'vertical', image, face, false)
  assert.ok(tall.left <= 0 && tall.left + tall.width >= 1080, 'both cut edges are off the cover')
})

test('the whole picture always fills the cover, or sits against one side of a wide one', () => {
  const face = { x: 500, y: 600, head: 500 }
  const wide = placePhoto('full', 'youtube', { width: 1080, height: 1920 }, face, false)
  assert.equal(wide.framed, 'left')
  assert.equal(wide.left, 0)
  const tall = placePhoto('strip', 'vertical', { width: 1920, height: 1080 }, { x: 1400, y: 300, head: 300 }, false)
  assert.ok(tall.left <= 0 && tall.left + tall.width >= 1080 && tall.top <= 0 && tall.top + tall.height >= 1920)
})
