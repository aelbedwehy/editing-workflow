import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { seeded } from '../scripts/kit.mjs'
import { cameraHtml, findFootage, shiftFootage } from '../skills/explain-board/footage.mjs'
import { HAND, inkPaths } from '../skills/explain-board/hand.mjs'
import { findPhrase, planBoards, readSpec, TIMING } from '../skills/explain-board/plan.mjs'

const say = (text, from = 0.3) => text.split(' ').map((word, i) => ({ text: word, start: from + i, end: from + i + 0.8 }))
const WORDS = say('بص محتاج تلات حاجات أول حاجة هوك قوي تاني حاجة الكلام من غير حشو تالت صوت واضح ٣ ثواني')
const steps = (items, extra = {}) => readSpec({ kind: 'steps', items, ...extra })
const absolute = board => board.items.map(item => Number((board.start + item.at).toFixed(2)))

test('a phrase is found despite hamza, the article and one filler word', () => {
  assert.equal(findPhrase(WORDS, 'اول حاجه').start, 4.3)
  assert.equal(findPhrase(WORDS, 'كلام من غير').start, 10.3)
  assert.equal(findPhrase(WORDS, 'هوك تاني').start, 6.3)
  assert.equal(findPhrase(WORDS, '3 ثواني').start, 17.3)
  assert.equal(findPhrase(WORDS, 'برمجة'), null)
})

test('a repeated phrase takes the next place, and says when it had to look back', () => {
  assert.equal(findPhrase(WORDS, 'حاجة', 7).start, 9.3)
  assert.equal(findPhrase(WORDS, 'بص', 7).wentBack, true)
})

test('each item starts just before its words are heard', () => {
  const { boards: [board], notes } = planBoards(steps([{ text: 'هوك', at: 'هوك قوي' }, { text: 'من غير حشو' }, { text: 'صوت', at: 15.3 }]), WORDS)
  assert.deepEqual(absolute(board), [6.3, 11.3, 15.3].map(at => Number((at - TIMING.lead).toFixed(2))))
  assert.deepEqual(notes, [])
  assert.ok(board.start < 6.3 - 0.5 && board.end >= board.start + board.finished + TIMING.read - 0.01)
})

test('writing is squeezed so it never runs into the next item', () => {
  const { boards: [board] } = planBoards(steps([{ text: 'كلمة طويلة جدا جدا جدا', at: 5 }, { text: 'التانية', at: 6 }]), [])
  const last = board.items[0].words.at(-1)
  assert.ok(last.at + last.dur <= board.items[1].at)
})

test('a board that opens the video starts at zero, and close boards slide one over the other', () => {
  const boards = readSpec({ boards: [
    { kind: 'steps', items: [{ text: 'أ', at: 0.5 }, { text: 'ب', at: 3 }] },
    { kind: 'flow', items: [{ text: 'ج', at: 7 }, { text: 'د', at: 9 }] },
  ] })
  const { boards: [first, second] } = planBoards(boards, [], 30)
  assert.equal(first.start, 0)
  assert.equal(first.end, second.start)
  assert.ok(first.joinedNext && second.joinedPrev)
})

test('a missing phrase names what was actually said', () => {
  assert.throws(() => planBoards(steps([{ text: 'أ', at: 'صوت عالي' }, 'ب']), WORDS), /صوت واضح/)
  assert.throws(() => planBoards(steps(['أ', 'ب']), []), /add "at"/)
})

test('bad input is one readable error', () => {
  assert.throws(() => readSpec({ kind: 'pie', items: [] }), /"kind" must be one of/)
  assert.throws(() => steps(['1', '2', '3', '4', '5', '6']), /Split it into two boards/)
  assert.throws(() => readSpec({ kind: 'compare', columns: [{ title: 'أ', items: ['ب'] }] }), /two "columns"/)
  assert.throws(() => readSpec({ kind: 'compare', columns: [null, null] }), /has no "text"/)
  assert.throws(() => steps(['أ', 'ب'], { layout: 'split' }), /"layout"/)
})

test('every mark and limit the SKILL promises is accepted', () => {
  const skill = readFileSync(new URL('../skills/explain-board/SKILL.md', import.meta.url), 'utf8')
  const marks = [...skill.split('- `mark`:')[1].split('`markAt`')[0].matchAll(/`(\w+)`/g)].map(match => match[1])
  assert.ok(marks.includes('strike') && marks.length >= 6)
  for (const mark of marks) assert.doesNotThrow(() => steps([{ text: 'أ', mark }, 'ب']), mark)
  const example = JSON.parse(/```json\n([\s\S]*?)```/.exec(skill)[1])
  assert.equal(readSpec(example).length, 2)
})

test('a column mark applies to everything under it', () => {
  const [board] = readSpec({ kind: 'compare', columns: [
    { title: 'صح', mark: 'tick', items: ['أ', { text: 'ب', mark: 'circle' }] },
    { title: 'غلط', mark: 'cross', items: ['ج'] },
  ] })
  assert.deepEqual(board.columns.map(column => column.items.map(item => item.mark)), [['tick', 'circle'], ['cross']])
})

test('the hand runs on its own inside the page, the same way every time', () => {
  // The scene gets these functions as source text, so they must not lean on anything else.
  const page = new Function(`${seeded}\n${HAND.join('\n')}\nreturn (kind, key) => inkPaths(kind, 320, 90, seeded(key))`)()
  for (const kind of ['underline', 'strike', 'highlight', 'circle', 'ring', 'dot', 'box', 'tick', 'cross', 'arrow-down', 'arrow-left', 'divider', 'plus', 'minus', 'equals', 'times', 'divide']) {
    const paths = page(kind, 'board-1')
    assert.ok(paths.length && paths.every(d => d.startsWith('M') && !/NaN|undefined|Infinity/.test(d)), kind)
    assert.deepEqual(paths, inkPaths(kind, 320, 90, seeded('board-1')))
  }
})

test('footage is read from index.html, with its trim and colour grade', () => {
  const html = `<!-- <video src="old.mp4"> -->
    <video class="clip" src="assets/a.mp4" data-start="2" data-media-start="10" data-duration="5" data-track-index="0"
      data-color-grading='{"preset":"warm-daylight"}'></video>
    <video src="assets/broll.mp4" data-start="3" data-duration="2" data-track-index="1"></video>
    <video src="assets/hidden.mp4" data-hidden></video>`
  const list = findFootage(html, 20)
  assert.deepEqual(list.map(item => item.src), ['assets/a.mp4', 'assets/broll.mp4'])
  const copy = cameraHtml({ n: 1 }, list, 4, 12, { x: 0, y: 900, scale: 1 })
  assert.match(copy, /data-start="4" data-duration="3"[^>]*data-color-grading='\{"preset"[^>]*data-media-start="12"/)
  assert.doesNotMatch(copy, /broll/)
  assert.equal(cameraHtml({ n: 1 }, list, 8, 12, { x: 0, y: 0, scale: 1 }), null)
})

test('the moved picture always fills the room the board leaves', () => {
  const vertical = { width: 1080, height: 1920, scale: 1 }
  const wide = { width: 1920, height: 1080, scale: 1 }
  for (const face of [0.1, 0.3, 0.5, 0.8]) {
    for (const zoom of [1, 1.3]) {
      const top = shiftFootage('top', vertical, { sheet: { h: 1060 } }, [face, face], zoom)
      assert.ok(top.y <= 1060 && top.y + 1920 * zoom >= 1920 && top.x <= 0 && top.x + 1080 * zoom >= 1080)
      const left = shiftFootage('side', wide, { from: 'left', sheet: { x: 0, w: 1220 } }, [face, face], zoom)
      assert.ok(left.x <= 1220 && left.x + 1920 * zoom >= 1920 && left.y <= 0 && left.y + 1080 * zoom >= 1080)
      const right = shiftFootage('side', wide, { from: 'right', sheet: { x: 700, w: 1220 } }, [face, face], zoom)
      assert.ok(right.x <= 0 && right.x + 1920 * zoom >= 700)
    }
  }
})

const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0

test('a shape the board is not drawn for is refused', () => {
  const dir = mkdtempSync(join(tmpdir(), 'board-'))
  try {
    writeFileSync(join(dir, 'index.html'), '<div data-composition-id="main" data-width="1080" data-height="1080" data-duration="20"></div>')
    writeFileSync(join(dir, 'b.json'), JSON.stringify({ kind: 'steps', items: [{ text: 'أ', at: 2 }, { text: 'ب', at: 4 }] }))
    const tool = fileURLToPath(new URL('../skills/explain-board/board.mjs', import.meta.url))
    const run = spawnSync(process.execPath, [tool, 'build', join(dir, 'b.json'), '--project', dir], { encoding: 'utf8' })
    assert.equal(run.status, 1)
    assert.match(run.stderr, /^board: The board is drawn for 9:16 or 16:9/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('an equation draws the signs that were asked for', { skip: !hasFfmpeg && 'ffmpeg is not on PATH' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'board-'))
  try {
    writeFileSync(join(dir, 'index.html'), '<div data-composition-id="main" data-width="1920" data-height="1080" data-duration="20"></div>')
    const items = [{ text: '100', at: 2 }, { text: '40', op: '-', at: 3 }, { text: '2', op: 'x', at: 4 }, { text: '3', op: '/', at: 5 }]
    writeFileSync(join(dir, 'b.json'), JSON.stringify({ kind: 'equation', items }))
    const tool = fileURLToPath(new URL('../skills/explain-board/board.mjs', import.meta.url))
    const run = spawnSync(process.execPath, [tool, 'build', join(dir, 'b.json'), '--project', dir], { encoding: 'utf8' })
    assert.equal(run.status, 0, run.stderr)
    const scene = readFileSync(join(dir, 'compositions', 'board.html'), 'utf8')
    const signs = [...scene.matchAll(/class="op" data-ink="(\w+)"/g)].map(match => match[1])
    assert.deepEqual(signs, ['minus', 'times', 'divide'])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('the built scene is valid script and mounts once', { skip: !hasFfmpeg && 'ffmpeg is not on PATH' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'board-'))
  try {
    writeFileSync(join(dir, 'index.html'), '<div data-composition-id="main" data-width="1080" data-height="1920" data-duration="20">'
      + '<video class="clip" src="assets/a.mp4" data-start="0" data-duration="20"></video></div>')
    writeFileSync(join(dir, 'b.json'), JSON.stringify({ layout: 'top', kind: 'steps', title: '<3', items: [{ text: 'أ', at: 2 }, { text: 'ب', at: 4 }] }))
    const tool = fileURLToPath(new URL('../skills/explain-board/board.mjs', import.meta.url))
    const run = spawnSync(process.execPath, [tool, 'build', join(dir, 'b.json'), '--project', dir], { encoding: 'utf8' })
    assert.equal(run.status, 0, run.stderr)
    assert.match(JSON.parse(run.stdout).mount, /compositions\/board\.html/)
    const scene = readFileSync(join(dir, 'compositions', 'board.html'), 'utf8')
    assert.match(scene, /&lt;3/)
    assert.doesNotThrow(() => new Function(/<script>([\s\S]*)<\/script>/.exec(scene)[1]))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
