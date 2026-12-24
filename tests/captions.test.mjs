import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { alignToScript, markKeys, plain, readWords, snapToSilence, toCards, toSingleWords } from '../skills/captions/words.mjs'
import { STYLES } from '../skills/captions/styles.mjs'

const tool = fileURLToPath(new URL('../skills/captions/captions.mjs', import.meta.url))
const spoken = (text, pace = 0.3) => text.split(' ').map((word, i) => ({ text: word, start: +(i * pace).toFixed(3), end: +(i * pace + pace - 0.02).toFixed(3) }))
const lines = cards => cards.map(card => card.words.map(word => word.text).join(' '))

test('Arabic spelling variants compare as the same word', () => {
  assert.equal(plain('أُستاذة،'), plain('استاذه'))
  assert.equal(plain('مــرّة'), plain('مره'))
  assert.notEqual(plain('مش'), plain('مشي'))
})

test('reads its own file, a transcript list and whisper output, and glues loose punctuation', () => {
  const whisper = { transcription: [{ text: ' أهلا', offsets: { from: 100, to: 400 } }, { text: '،', offsets: { from: 400, to: 410 } }] }
  assert.deepEqual(readWords(whisper), [{ text: 'أهلا،', start: 0.1, end: 0.4 }])
  assert.equal(readWords({ words: spoken('واحد اتنين') }).length, 2)
  assert.throws(() => readWords([{ text: 'x' }]), /no usable start/)
})

test('the script fixes spelling, missing words and extra words without moving the matched ones', () => {
  const heard = spoken('ليه سيبت هندسة بالحقيقة انا كملت')
  const { words, matched } = alignToScript(heard, 'ليه سبت هندسة؟ الحقيقة أنا كملت')
  assert.deepEqual(words.map(word => word.text), ['ليه', 'سبت', 'هندسة؟', 'الحقيقة', 'أنا', 'كملت'])
  assert.deepEqual(words.map(word => word.start), heard.map(word => word.start))
  assert.ok(matched > 0.6)

  const longer = alignToScript(spoken('أول عميل جه من بوست'), 'أول عميل حقيقي ومهم جه من بوست').words
  assert.equal(longer.length, 7)
  assert.ok(longer.every((word, i) => !i || word.start >= longer[i - 1].start), 'times go forward')
})

test('word edges move to where the silence really is', () => {
  const words = [{ text: 'أ', start: 0, end: 1.4 }, { text: 'ب', start: 1.4, end: 2 }]
  const [first, second] = snapToSilence(words, [[1, 1.6]])
  assert.equal(first.end, 1)
  assert.equal(second.start, 1.6)

  // Whisper often starts the first words during the silence before anyone speaks.
  const early = snapToSilence([{ text: 'ليه', start: 0, end: 0.27 }, { text: 'سبت', start: 0.27, end: 0.72 }, { text: 'هندسة', start: 1, end: 1.4 }], [[0, 0.5]])
  assert.equal(early[0].start, 0.5)
  assert.ok(early[1].start > 0.5 && early[1].start < 1)
  assert.equal(early[2].start, 1)

  // A last word that landed just inside the pause goes back before it.
  const late = snapToSilence([{ text: 'كده', start: 0.4, end: 0.8 }, { text: 'خلاص', start: 1.02, end: 1.2 }, { text: 'وبعدين', start: 2.1, end: 2.5 }], [[1, 2]])
  assert.ok(late[1].start < 1 && late[1].end <= 1)
  assert.equal(late[2].start, 2)
  for (const list of [early, late]) list.forEach((word, i) => i && assert.ok(word.start > list[i - 1].start && list[i - 1].end <= word.start))
})

test('cards break where a reader would', () => {
  const rules = { maxWords: 4, maxChars: 20 }
  assert.deepEqual(lines(toCards(spoken('أول 3 ثواني في الفيديو هما اللي بيقرروا.'), rules)), ['أول 3 ثواني', 'في الفيديو هما', 'اللي بيقرروا.'])
  for (const text of ['استخدم Claude Code وهتخلص في 3 أيام مش في شهر', 'فتحنا Google Sheets وكتبنا كل مصروف حتى لو 5 جنيه']) {
    const cards = lines(toCards(spoken(text), rules))
    assert.ok(!cards.some(card => /(?:^| )(?:في|من|لو|3|5)$/.test(card)), cards.join(' | '))
    assert.ok(cards.some(card => /Claude Code|Google Sheets/.test(card)), cards.join(' | '))
    assert.ok(cards.every(card => card.split(' ').length <= 4))
  }
})

test('cards never overlap and never leave a flicker between them', () => {
  for (const cards of [toCards(spoken('كلام كتير ورا بعضه من غير أي سكتة خالص لحد الآخر'), { maxWords: 3, maxChars: 18 }), toSingleWords(spoken('ده في كلام سريع جدا', 0.15), {})]) {
    cards.forEach((card, i) => {
      assert.ok(card.end > card.start)
      if (cards[i + 1]) assert.equal(card.end, cards[i + 1].start)
    })
  }
})

test('numbers and English names stand out unless the person chooses the words', () => {
  const words = spoken('خصم 50% على Canva النهارده')
  assert.deepEqual(markKeys(words).filter(word => word.key).map(word => word.text), ['50%', 'Canva'])
  assert.deepEqual(markKeys(words, 'خصم، النهارده').filter(word => word.key).map(word => word.text), ['خصم', 'النهارده'])
})

test('every style builds a scene that mounts once and escapes text', t => {
  const project = mkdtempSync(join(tmpdir(), 'captions test '))
  t.after(() => rmSync(project, { recursive: true, force: true }))
  writeFileSync(join(project, 'index.html'), '<div id="root" data-composition-id="main" data-duration="9" data-width="1080" data-height="1920"></div>')
  writeFileSync(join(project, 'words.json'), JSON.stringify({ words: spoken('جرّب <b>Canva Pro</b> بـ 50 جنيه & خلاص') }))
  for (const style of Object.keys(STYLES)) {
    const out = JSON.parse(execFileSync(process.execPath, [tool, 'build', 'words.json', '--style', style], { cwd: project, encoding: 'utf8', stdio: 'pipe' }))
    const html = readFileSync(join(project, 'compositions', 'captions.html'), 'utf8')
    assert.match(out.mount, /data-composition-src="compositions\/captions\.html".*data-duration="9"/)
    assert.ok(html.includes('&lt;b&gt;Canva') && !html.includes('<b>'), style)
    assert.ok(!/undefined|NaN/.test(html), style)
  }
  writeFileSync(join(project, 'hook.json'), JSON.stringify({ words: spoken('بطّل تصور كده. النور ورا ضهرك هو المشكلة كلها') }))
  const out = JSON.parse(execFileSync(process.execPath, [tool, 'build', 'hook.json', '--style', 'word-highlight', '--hook', 'word-stack'], { cwd: project, encoding: 'utf8', stdio: 'pipe' }))
  assert.match(out.hook, /^word-stack until [\d.]+s$/)
  const looks = [...readFileSync(join(project, 'compositions', 'captions.html'), 'utf8').matchAll(/class="clip cap look-([a-z-]+)" data-start="([\d.]+)" data-duration="([\d.]+)"/g)]
  assert.equal(looks.filter(([, look]) => look === 'word-stack').length, 1)
  looks.forEach(([, , start, length], i) => { if (looks[i + 1]) assert.ok(Number(start) + Number(length) <= Number(looks[i + 1][2]) + 0.001) })
  const wrong = spawnSync(process.execPath, [tool, 'build', 'words.json', '--style', 'nope'], { cwd: project, encoding: 'utf8' })
  assert.equal(wrong.status, 1)
  assert.match(wrong.stderr, /word-highlight/)
  assert.ok(!wrong.stderr.includes('at '), 'no stack trace')
})
