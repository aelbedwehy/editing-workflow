// Word timings: read them, fix them against the script and the silences, split them into cards.
import { round, UserError } from '../../scripts/kit.mjs'

/** Comparable form of a word: no diacritics, one shape per letter family, no punctuation. */
export const plain = text => String(text).toLowerCase()
  .replace(/[ً-ٰٟـ]/g, '')
  .replace(/[إأآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .replace(/[^\p{L}\p{N}]/gu, '')

/** Accepts this tool's words file, a HyperFrames transcript, or whisper.cpp JSON. */
export function readWords(data) {
  const list = Array.isArray(data) ? data : data.words || data.transcription
  if (!Array.isArray(list)) throw new UserError('No word list in that file')
  const words = list.map(item => ({
    text: String(item.text ?? '').trim(),
    start: item.offsets ? item.offsets.from / 1000 : Number(item.start),
    end: item.offsets ? item.offsets.to / 1000 : Number(item.end),
    ...(item.key ? { key: true } : {}),
  })).filter(word => word.text)
  const broken = words.find(word => !(word.start >= 0 && word.end >= word.start))
  if (broken) throw new UserError(`Word "${broken.text}" has no usable start and end`)
  // A lone comma or question mark belongs to the word before it.
  return words.reduce((out, word) => {
    if (plain(word.text) || !out.length) return [...out, word]
    const last = out.at(-1)
    return [...out.slice(0, -1), { ...last, text: last.text + word.text }]
  }, [])
}

const SHORTEST = 0.06

/** Whisper guesses word edges. Where the audio is silent, the edge is known: use it. */
export function snapToSilence(words, silences) {
  const timed = words.map(word => ({ ...word }))
  for (const [from, to] of silences) {
    const inside = timed.filter(word => word.start >= from - 0.05 && word.start < to)
    // A word timed just into a pause, and over before it ends, was the last one said before it.
    const before = inside.filter(word => from > 0.1 && word.end < to && word.start - from < 0.35 * (to - from))
    for (const word of before) {
      word.start = from - Math.min(0.3, word.end - word.start)
      word.end = from
    }
    const pushed = inside.filter(word => !before.includes(word))
    const next = timed[timed.indexOf(pushed.at(-1)) + 1]
    if (pushed.length) {
      const until = Math.max(to + SHORTEST * pushed.length, next?.start ?? pushed.at(-1).end)
      share(pushed.map(word => word.text), to, until).forEach((slot, i) => Object.assign(pushed[i], slot))
    } else {
      // The first word after a pause starts when the sound does.
      const first = timed.find(word => word.start >= to)
      if (first && first.start <= to + 0.25) first.start = to
    }
    const cutOff = timed.findLast(word => word.start < from - 0.05)
    if (cutOff && cutOff.end > from) cutOff.end = from
  }
  // Keep the order, and never let two words claim the same moment.
  timed.forEach((word, i) => { if (i) word.start = Math.max(word.start, timed[i - 1].start + SHORTEST) })
  return timed.map((word, i) => {
    const end = Math.max(word.start + SHORTEST, Math.min(word.end, timed[i + 1]?.start ?? Infinity))
    return { ...word, start: round(word.start), end: round(end) }
  })
}

/** The approved script's spelling on the timing we heard. */
export function alignToScript(heard, script) {
  const tokens = script.replace(/[*_#`]/g, ' ').split(/\s+/).filter(token => plain(token))
  if (!tokens.length) throw new UserError('The script file is empty')
  const pairs = commonWords(heard.map(word => plain(word.text)), tokens.map(plain))
  const out = []
  let h = 0
  let t = 0
  for (const [hNext, tNext] of [...pairs, [heard.length, tokens.length]]) {
    const between = heard.slice(h, hNext)
    const fresh = tokens.slice(t, tNext)
    const until = heard[hNext]?.start ?? Infinity
    if (between.length === fresh.length) out.push(...between.map((word, i) => ({ ...word, text: fresh[i] })))
    else if (between.length) out.push(...share(fresh, between[0].start, Math.min(until, between.at(-1).end)))
    else out.push(...unheard(out, fresh, until))
    if (tNext < tokens.length) out.push({ ...heard[hNext], text: tokens[tNext] })
    h = hNext + 1
    t = tNext + 1
  }
  return { words: out, matched: pairs.length / tokens.length }
}

// Longer words get more of the time.
function share(texts, from, to) {
  const total = texts.reduce((sum, text) => sum + text.length, 0)
  let at = from
  return texts.map(text => {
    const start = at
    at += (to - from) * text.length / total
    return { text, start: round(start), end: round(at) }
  })
}

// Script words nobody heard: into the pause that follows, or into the slot of the word before them.
function unheard(out, texts, until) {
  const last = out.at(-1)
  if (!last) return share(texts, Number.isFinite(until) ? Math.max(0, until - 0.25 * texts.length) : 0, Number.isFinite(until) ? until : 0.25 * texts.length)
  const end = Math.min(until, last.end + 0.3 * texts.length)
  if (end - last.end >= 0.12 * texts.length) return share(texts, last.end, end)
  out.pop()
  return share([last.text, ...texts], last.start, Math.max(last.end, end))
}

// Longest common subsequence, as index pairs.
function commonWords(a, b) {
  const width = b.length + 1
  const best = new Uint16Array((a.length + 1) * width)
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      best[i * width + j] = a[i] === b[j]
        ? best[(i + 1) * width + j + 1] + 1
        : Math.max(best[(i + 1) * width + j], best[i * width + j + 1])
    }
  }
  const pairs = []
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (a[i] === b[j]) pairs.push([i++, j++])
    else if (best[(i + 1) * width + j] >= best[i * width + j + 1]) i++
    else j++
  }
  return pairs
}

// These lean on the next word, so a card never ends with one: "أول 3 ثواني | في الفيديو".
const LEANING = new Set(['في', 'من', 'على', 'عن', 'الى', 'مع', 'ان', 'لو', 'لما', 'اللي', 'يا', 'زي', 'كل', 'مش', 'ما', 'لا',
  'ولا', 'او', 'عشان', 'علشان', 'بس', 'بين', 'غير', 'قبل', 'بعد', 'عند', 'the', 'a', 'of', 'to', 'in', 'and'].map(plain))

const endsSentence = word => /[.!?؟…:]["»)]*$/.test(word.text)
const endsClause = word => /[,،؛]["»)]*$/.test(word.text)
const lengthOf = words => words.reduce((sum, word) => sum + word.text.length + 1, -1)

/** Splits words into cards: at sentence ends and pauses first, then into even pieces that fit. */
export function toCards(words, { maxWords, maxChars, pause = 0.45, hold = 0.35 }) {
  const phrases = [[]]
  words.forEach((word, i) => {
    const phrase = phrases.at(-1)
    phrase.push(word)
    const next = words[i + 1]
    const breath = next && next.start - word.end >= pause
    if (next && (endsSentence(word) || breath || (endsClause(word) && phrase.length >= 3))) phrases.push([])
  })
  const cards = phrases.flatMap(phrase => splitEvenly(phrase, maxWords, maxChars))
  return cards.map((card, i) => {
    const start = card[0].start
    const next = cards[i + 1]?.[0].start ?? Infinity
    const spoken = Math.max(card.at(-1).end, start + 0.2)
    // Short gaps stay covered so the line does not blink between two cards.
    return { start: round(start), end: round(next - spoken < hold ? next : spoken + hold), words: card }
  })
}

/** How many words make up the opening line: up to the first full stop or real pause. */
export function openingLine(words, { pause = 0.45, seconds = 6 } = {}) {
  const end = words.findIndex((word, i) => i >= 2 && (endsSentence(word) || !words[i + 1]
    || words[i + 1].start - word.end >= pause || words[i + 1].start - words[0].start > seconds))
  return end + 1
}

export const isLatin = word => /[a-z]/i.test(word.text)

// "Google Sheets" and "3 أيام" stay on one card.
const sticks = (word, next) => isLatin(word) && isLatin(next) || /^\d+$/.test(word.text) && !isLatin(next)

// Even pieces read better than full lines followed by one leftover word.
function splitEvenly(phrase, maxWords, maxChars) {
  const units = []
  phrase.forEach((word, i) => i && sticks(phrase[i - 1], word) ? units.at(-1).push(word) : units.push([word]))
  const total = lengthOf(phrase)
  for (let pieces = Math.max(1, Math.ceil(phrase.length / maxWords), Math.ceil(total / maxChars)); ; pieces++) {
    const out = Array.from({ length: pieces }, () => [])
    let at = 0
    for (const unit of units) {
      out[Math.min(pieces - 1, Math.floor((at + lengthOf(unit) / 2) / total * pieces))].push(unit)
      at += lengthOf(unit) + 1
    }
    const cards = out.filter(card => card.length)
    const fits = cards.every(card => card.length === 1 || card.flat().length <= maxWords && lengthOf(card.flat()) <= maxChars)
    if (fits || pieces >= units.length) return pushLeaning(cards.map(card => card.flat()), maxWords)
  }
}

function pushLeaning(cards, maxWords) {
  return cards.reduceRight((after, card) => {
    const next = after[0]
    const leans = next && card.length > 1 && next.length < maxWords && LEANING.has(plain(card.at(-1).text))
    return leans ? [card.slice(0, -1), [card.at(-1), ...next], ...after.slice(1)] : [card, ...after]
  }, [])
}

/** One word per card, but a very short word rides with the next one: alone it only flickers. */
export function toSingleWords(words, { hold = 0.25 }) {
  const cards = []
  for (const word of words) {
    const last = cards.at(-1)
    const carried = last && last.length === 1 && last[0].end - last[0].start < 0.2
      && plain(last[0].text).length <= 3 && !endsSentence(last[0]) && word.start - last[0].end < 0.15
    if (carried) last.push(word)
    else cards.push([word])
  }
  return cards.map((card, i) => {
    const next = cards[i + 1]?.[0].start ?? Infinity
    const spoken = card.at(-1).end
    return { start: card[0].start, end: round(next - spoken < hold ? next : spoken + hold), words: card }
  })
}

/** Numbers and product names stand out by themselves; the caller can name more. */
export function markKeys(words, named) {
  const wanted = new Set((named || '').split(/[,،]/).flatMap(text => text.trim().split(/\s+/)).map(plain).filter(Boolean))
  return words.map(word => {
    const form = plain(word.text)
    const key = word.key || (wanted.size ? wanted.has(form) : /\d/.test(form) || /^[a-z][a-z0-9]{1,}$/.test(form))
    return key ? { ...word, key: true } : word
  })
}
