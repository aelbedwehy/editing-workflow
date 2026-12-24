import test from 'node:test'
import assert from 'node:assert/strict'
import { pace, plainText, readLink, spokenOnly, timedText } from '../skills/video-transcript/text.mjs'

const word = (text, start, end = start + 0.3) => ({ text, start, end })

test('takes links of the three sites, with or without https', () => {
  for (const [given, site] of [
    ['https://vm.tiktok.com/abc/', 'tiktok'], ['https://www.instagram.com/reel/abc/', 'instagram'],
    ['youtu.be/abc', 'youtube'], ['http://m.youtube.com/watch?v=abc', 'youtube'],
  ]) {
    const link = readLink(given)
    assert.equal(link.site, site, given)
    assert.ok(link.url.startsWith('https://'))
  }
})

test('refuses other sites and look-alike hosts, and leaves file names alone', () => {
  for (const bad of ['https://tiktok.com.evil.example/x', 'https://example.com/v.mp4', 'https://user@youtube.com/x']) {
    assert.throws(() => readLink(bad), /Only TikTok/, bad)
  }
  for (const file of ['reel.mp4', '/videos/youtube.com.mp4', 'C:\\videos\\a.mp4', '--exec=x']) assert.equal(readLink(file), null)
})

test('drops sound tags without swallowing speech after a stray bracket', () => {
  const texts = list => spokenOnly(list.map((text, i) => word(text, i))).map(item => item.text).join(' ')
  assert.equal(texts(['*music*', 'أهلا', '[موسيقى', 'هادئة]', 'بص', '♪']), 'أهلا بص')
  assert.equal(texts(['موسيقى', 'music.']), '')
  assert.equal(texts(['بحب', 'موسيقى', 'العود']), 'بحب موسيقى العود')
  assert.equal(texts(['(كده', 'يعني', 'أنا', 'قلت', 'له', 'تعالى', 'بكرة']), '(كده يعني أنا قلت له تعالى بكرة')
})

test('breaks text at real stops and keeps every word once', () => {
  const words = [word('أول', 0), word('جملة', 0.35), word('تانية', 3), word('خالص', 3.35), word('بعدين', 65)]
  const text = plainText(words)
  assert.equal(text, 'أول جملة\n\nتانية خالص\n\nبعدين\n')
  assert.match(timedText(words), /1:05 {2}بعدين/)
  const stats = pace(words, 70)
  assert.equal(stats.words, 5)
  assert.equal(stats.opening, 'أول جملة')
  assert.equal(stats.pauses.length, 2)
})
