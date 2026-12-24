// What to keep: measured silence decides where a cut may fall, the words only say what is being cut.
import { round, UserError } from '../../scripts/kit.mjs'
import { plain } from '../captions/words.mjs'

// maxPause: longer silences are shortened. lead and tail: breath left before and after speech.
export const PACES = {
  tight: { maxPause: 0.35, lead: 0.08, tail: 0.14 },
  natural: { maxPause: 0.55, lead: 0.14, tail: 0.22 },
  relaxed: { maxPause: 1.1, lead: 0.25, tail: 0.45 },
}

const HOP = 0.01
const frame = (db, time) => Math.min(db.length - 1, Math.max(0, Math.round(time / HOP)))
export const loudest = (db, from, to) => db.slice(frame(db, from), frame(db, to) + 1).reduce((max, value) => Math.max(max, value), -90)

// Silences are sorted: skip straight past the ones that ended before this time (hours of audio have thousands).
function endingAfter(silences, time) {
  let low = 0
  let high = silences.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (silences[middle][1] < time) low = middle + 1
    else high = middle
  }
  return low
}

/** Loudness in dB every 10 ms, from mono 16-bit samples. */
export function envelope(samples, rate) {
  const step = Math.round(rate * HOP)
  const size = step * 2
  const db = new Float32Array(Math.max(1, Math.ceil(samples.length / step)))
  for (let i = 0; i < db.length; i++) {
    const end = Math.min(samples.length, i * step + size)
    let sum = 0
    for (let at = i * step; at < end; at++) sum += samples[at] * samples[at]
    db[i] = Math.max(-90, 10 * Math.log10(sum / Math.max(1, end - i * step) / 32768 ** 2 + 1e-12))
  }
  return db
}

/** The line between silence and sound, taken from this recording's own floor and voice. */
export function levels(db) {
  const sorted = [...db].sort((a, b) => a - b)
  const at = share => sorted[Math.floor(share * (sorted.length - 1))]
  const floor = at(0.05)
  const voice = at(0.95)
  const range = voice - floor
  const threshold = Math.min(floor + Math.min(18, Math.max(6, range * 0.33)), voice - 10)
  return { floor, voice, threshold: Math.max(threshold, voice - 40), noisy: range < 18 }
}

/** Keeps the order of the text and makes the times run forward. Whisper sometimes does not. */
export function tidyWords(words) {
  const starts = words.map(word => word.start)
  for (let i = starts.length - 2; i >= 0; i--) starts[i] = Math.min(starts[i], starts[i + 1])
  return words.map((word, i) => ({ ...word, start: starts[i], end: Math.max(word.end, starts[i] + 0.02) }))
}

/** Stretches with sound, as [start, end] in seconds. */
export function speechRegions(db, threshold, floor, words) {
  const runs = []
  for (let i = 0; i < db.length; i++) {
    if (db[i] <= threshold) continue
    const last = runs.at(-1)
    // Stop consonants leave short holes inside a word.
    if (last && i * HOP - last[1] < 0.12) last[1] = (i + 1) * HOP
    else runs.push([i * HOP, (i + 1) * HOP])
  }
  // A click, a lip noise or a breath in the middle of a pause is not speech.
  const solid = runs.filter(([a, b]) => {
    const peak = loudest(db, a, b)
    return peak > threshold + 10 || (b - a >= 0.06 && (peak > threshold + 6 || b - a >= 0.25))
  })
  // A word said very quietly sits just under the line for most of its length: never treat it as a pause.
  for (const word of words) {
    const to = Math.min(word.end, word.start + 0.5)
    if (solid.some(([a, b]) => a < to && b > word.start)) continue
    const span = db.slice(frame(db, word.start), frame(db, to) + 1)
    if (span.filter(value => value > Math.max(threshold - 3, floor + 6)).length > span.length / 2) solid.push([word.start, to])
  }
  return solid.sort((a, b) => a[0] - b[0]).reduce((out, [a, b]) => {
    const last = out.at(-1)
    if (last && a <= last[1]) last[1] = Math.max(last[1], b)
    else out.push([a, b])
    return out
  }, []).map(([a, b]) => [round(a), round(b)])
}

/**
 * Whisper can be a second or more out, mostly around repeats. The pauses are measured, so decide which
 * two words each pause falls between: punctuation, repeats, speaking speed and Whisper's guess all vote.
 */
export function alignToPauses(words, silences, duration) {
  const pauses = silences.filter(([a, b]) => b - a >= 0.2 && a > 0 && b < duration - 0.01)
  const opening = silences[0]?.[0] === 0 ? silences[0][1] : 0
  const closing = silences.at(-1)?.[1] >= duration - 0.01 ? silences.at(-1)[0] : duration
  const spoken = [...pauses, [closing, duration]].map(([a], j) => [j ? pauses[j - 1][1] : opening, a])
  if (!words.length || !pauses.length) return words
  const chars = [0]
  for (const word of words) chars.push(chars.at(-1) + word.text.length + 1)
  const speed = chars.at(-1) / Math.max(1, spoken.reduce((sum, [a, b]) => sum + b - a, 0))
  const mismatch = (j, from, to) => 0.45 * Math.abs((chars[to] - chars[from]) / speed - (spoken[j][1] - spoken[j][0]))
  const guess = k => {
    const end = words[Math.max(0, k - 1)].end
    const start = words[Math.min(words.length - 1, k)].start
    return [Math.min(end, start), Math.max(end, start)]
  }
  // Saying a sentence's opening words again is how a second take starts.
  const retake = k => k + 1 < words.length && words.slice(Math.max(0, k - 14), Math.max(0, k - 1)).some((_, at) => {
    const j = Math.max(0, k - 14) + at
    return (!j || endsSentence(words[j - 1])) && plain(words[j].text) === plain(words[k].text)
      && plain(words[j + 1].text) === plain(words[k + 1].text)
  })
  const place = (k, [a, b], bonus) => {
    const [low, high] = guess(k)
    const weight = !k ? 0 : endsSentence(words[k - 1]) ? 1 : endsClause(words[k - 1]) ? 0.4 : 0
    // Whisper heard a gap of its own right there.
    const heard = k && k < words.length && words[k].start - words[k - 1].end > 0.1 && low < b && high > a ? 0.15 : 0
    return 0.8 * Math.max(0, a - high, low - b) + 0.25 * Math.abs((a + b - low - high) / 2)
      - (bonus ? weight * Math.min(1, (b - a) / 0.4) + heard + (retake(k) ? 0.4 : 0) : 0)
  }

  // Only boundaries Whisper put within a few seconds of the pause are in the running.
  let low = 0
  let high = 0
  const layers = []
  let previous = new Map([[0, { cost: 0 }]])
  pauses.forEach((pause, j) => {
    while (low < words.length && guess(low)[1] < pause[0] - 3) low++
    high = Math.max(high, low)
    while (high < words.length && guess(high + 1)[0] <= pause[1] + 3) high++
    const layer = new Map()
    for (let k = Math.max(low, previous.keys().next().value); k <= high; k++) {
      let best = null
      for (const [from, state] of previous) {
        if (from > k) break
        // One full stop explains one pause, not two.
        const cost = state.cost + mismatch(j, from, k) + place(k, pause, from < k)
        if (!best || cost < best.cost) best = { cost, from }
      }
      if (best) layer.set(k, best)
    }
    if (!layer.size) layer.set(previous.keys().next().value, { cost: 0, from: previous.keys().next().value })
    layers.push(previous = layer)
  })

  let k = [...previous].reduce((best, [at, state]) => {
    const cost = state.cost + mismatch(pauses.length, at, words.length)
    return cost < best.cost ? { at, cost } : best
  }, { cost: Infinity }).at
  const edges = [words.length]
  for (let j = pauses.length - 1; j >= 0; j--) {
    edges.unshift(k)
    k = layers[j].get(k).from
  }
  edges.unshift(0)

  return spoken.flatMap(([a, b], j) => {
    const group = words.slice(edges[j], edges[j + 1])
    const stray = group.some(word => {
      const middle = (word.start + Math.min(word.end, word.start + 0.8)) / 2
      return middle < a - 0.15 || middle > b + 0.15
    })
    if (!stray) return group.map(word => ({ ...word, start: Math.min(Math.max(word.start, a), b), end: Math.min(Math.max(word.end, a), b) }))
    // Whisper's times for this stretch are unusable: share it out by word length.
    const total = group.reduce((sum, word) => sum + word.text.length + 1, 0)
    let at = a
    return group.map(word => {
      const start = at
      at += (b - a) * (word.text.length + 1) / total
      return { ...word, start: round(start), end: round(at) }
    })
  })
}

/** Whisper often starts or ends a word inside a pause. The sound says where it really is. */
export function fitToSound(words, silences) {
  let floor = 0
  return words.map(word => {
    let { start, end } = word
    const opening = silences[endingAfter(silences, start + 0.02)]
    if (opening && start >= opening[0] && start < opening[1] - 0.02 && opening[1] - start < 1.5) start = opening[1]
    const closing = silences[endingAfter(silences, end)]
    if (closing && end > closing[0] + 0.02 && closing[0] > start) end = closing[0]
    floor = start = Math.max(floor, start)
    return { ...word, start: round(start), end: round(Math.max(end, start + 0.02)) }
  })
}

/** Everything the other steps need, built once from the audio and the words. */
export function analyse(samples, rate, rawWords) {
  const db = envelope(samples, rate)
  const duration = samples.length / rate
  const sound = levels(db)
  let words = tidyWords(rawWords)
  const stray = words.find(word => word.start > duration + 1)
  if (stray) throw new UserError(`The words run past the end of the video ("${stray.text}" at ${stray.start}s). Listen to this video again.`)
  const regions = speechRegions(db, sound.threshold, sound.floor, words)
  const silences = []
  let from = 0
  for (const [a, b] of [...regions, [duration, duration]]) {
    if (a > from) silences.push([from, a])
    from = b
  }
  // Whisper adds words past the last sound; there is no video left to hold them.
  words = fitToSound(alignToPauses(words, silences, duration), silences).filter(word => word.start < duration - 0.05)
  return { db, duration, words, regions, silences, ...sound }
}

/** Where to cut between word i-1 and word i: the middle of a real silence, or the quietest instant. */
export function boundary(model, i) {
  const { words, silences, db, duration } = model
  if (i <= 0) return { at: 0, tight: false }
  if (i >= words.length) return { at: duration, tight: false }
  const before = words[i - 1]
  const after = words[i]
  const low = before.start + Math.min(0.6, before.end - before.start) / 2
  const high = Math.max(low + 0.05, after.start + Math.min(0.6, after.end - after.start) / 2)
  const near = [Math.min(before.end, after.start), Math.max(before.end, after.start)]
  let best = null
  for (const [a, b] of silences) {
    if (b <= low - 0.15 || a >= high + 0.15 || b - a < 0.05) continue
    const away = Math.max(0, near[0] - b, a - near[1])
    const score = Math.min(b - a, 0.6) - 0.6 * away
    if (!best || score > best.score) best = { score, a, b }
  }
  if (best) {
    // A breath often sits in the middle of a pause, so cut at its quietest instant.
    const pad = Math.min(0.08, (best.b - best.a) / 3)
    let quiet = frame(db, (best.a + best.b) / 2)
    for (let f = frame(db, best.a + pad); f <= frame(db, best.b - pad); f++) if (db[f] < db[quiet] - 1) quiet = f
    return { at: round(quiet * HOP), tight: best.b - best.a < 0.08 }
  }
  let at = frame(db, Math.max(low, near[0] - 0.12))
  for (let f = at; f <= frame(db, Math.min(high, near[1] + 0.12)); f++) if (db[f] < db[at]) at = f
  return { at: round((at + 1) * HOP), tight: true }
}

const endsSentence = word => /[.!?؟…]["»)]*$/.test(word.text)
const endsClause = word => /[,،؛:]["»)]*$/.test(word.text)

function pauseAfter(model, i) {
  const { words, silences } = model
  const from = words[i].start + 0.05
  const to = words[i + 1].start + Math.min(0.6, words[i + 1].end - words[i + 1].start) / 2
  let longest = 0
  for (let k = endingAfter(silences, from); k < silences.length && silences[k][0] < to; k++) {
    const [a, b] = silences[k]
    if (b > from) longest = Math.max(longest, b - a)
  }
  return longest
}

/** The numbered list the person picks from. */
export function sentences(model) {
  const { words } = model
  const cuts = [0]
  for (let i = 0; i < words.length - 1; i++) {
    const length = i - cuts.at(-1) + 1
    const pause = pauseAfter(model, i)
    // One or two words before a short breath are the start of a sentence, not a sentence.
    if (endsSentence(words[i]) || pause >= 1 || (pause >= 0.5 && length >= 3) || (endsClause(words[i]) && length >= 7)) cuts.push(i + 1)
    else if (length >= 18) {
      // No full stop and no breath: break at the longest hesitation among the last words.
      let at = i
      for (let j = i - 9; j < i; j++) if (pauseAfter(model, j) > pauseAfter(model, at)) at = j
      cuts.push(at + 1)
    }
  }
  return cuts.map((from, n) => {
    const to = (cuts[n + 1] ?? words.length) - 1
    return {
      n: n + 1, from, to, start: words[from].start, end: words[to].end,
      text: words.slice(from, to + 1).map(word => word.text).join(' '),
    }
  })
}

// "آآآ" and "اااه" are the same hesitation.
const form = word => plain(word.text).replace(/(.)\1+/gu, '$1')
const FILLERS = new Set(['ا', 'ام', 'م', 'um', 'uh', 'uhm', 'er', 'erm', 'hm'])
// Said twice on purpose in Egyptian.
const EMPHASIS = new Set(['قوي', 'اوي', 'كتير', 'جدا', 'خالص', 'بسرعه', 'براحه', 'بالراحه', 'حبه', 'شويه', 'لا', 'اه', 'يلا', 'بس', 'واحد', 'يوم'].map(text => form({ text })))
const CHATTER = /(^| )(من الاول|من اول وجديد|نعيد|هنعيد|هعيد|اعيدها|نعيدها|استني هعيد)/

function common(a, b) {
  const row = new Array(b.length + 1).fill(0)
  for (const x of a) {
    let diagonal = 0
    for (let j = 1; j <= b.length; j++) {
      const kept = row[j]
      row[j] = x === b[j - 1] ? diagonal + 1 : Math.max(row[j], row[j - 1])
      diagonal = kept
    }
  }
  return row[b.length]
}

/** Things a person might want gone. None of them is removed unless they say so. */
export function suggest(model, list) {
  const { words } = model
  const forms = words.map(form)
  const out = []
  const taken = new Set()
  const add = (kind, from, to, why) => {
    for (let i = from; i <= to; i++) if (taken.has(i)) return
    for (let i = from; i <= to; i++) taken.add(i)
    out.push({ kind, words: [from, to], start: words[from].start, end: words[to].end, why, text: words.slice(from, to + 1).map(word => word.text).join(' ') })
  }

  list.forEach((first, i) => {
    const a = forms.slice(first.from, first.to + 1)
    if (a.length <= 8 && CHATTER.test(a.join(' '))) add('chatter', first.from, first.to, 'sounds like talk to the camera, not part of the video')
    for (const later of list.slice(i + 1, i + 7)) {
      if (later.start - first.end > 90) break
      const b = forms.slice(later.from, later.to + 1)
      const opening = a.length >= 2 && a.length < b.length && a.every((word, k) => word === b[k])
      const same = a.length >= 3 && common(a, b) >= Math.max(3, a.length * 0.7) && b.length >= a.length * 0.7
      if (!opening && !same) continue
      add('retake', first.from, first.to, `said again in sentence ${later.n}; keeps the later try`)
      break
    }
  })

  for (let i = 0; i < words.length; i++) {
    for (let size = 6; size >= 2; size--) {
      let again = -1
      for (let j = i + size; j <= i + size + 3 && j + size <= words.length; j++) {
        if (forms.slice(i, i + size).every((word, k) => word && word === forms[j + k])) { again = j; break }
      }
      if (again < 0) continue
      add('restart', i, again - 1, `started the same words again ("${words.slice(again, again + size).map(word => word.text).join(' ')}")`)
      i = again - 1
      break
    }
  }

  words.forEach((word, i) => {
    const next = words[i + 1]
    const pauseBefore = i > 0 && word.start - words[i - 1].end >= 0.2
    const pauseNext = next && next.start - word.end >= 0.2
    if (FILLERS.has(forms[i]) || (forms[i] === 'اه' && pauseBefore && pauseNext)) add('filler', i, i, 'filler sound')
    else if (forms[i] === 'يعني' && pauseBefore && pauseNext) add('filler', i, i, '"يعني" alone between two pauses')
    else if (next && forms[i].length >= 2 && forms[i] === forms[i + 1] && !EMPHASIS.has(forms[i]) && !/^\d+$/.test(forms[i])) {
      add('repeat', i, i, 'same word twice (may be on purpose)')
    }
  })

  // Whisper leaves out "آآآ", coughs and laughs: find sound that no word accounts for.
  for (const [a, b] of model.regions) {
    if (b - a < 0.4 || words.some(word => word.start < b + 0.15 && word.end > a - 0.15)) continue
    out.push({ kind: 'noise', words: null, start: a, end: b, text: '', why: 'sound with no words (a long "آآ", cough, laugh or bang?): listen first' })
  }

  return out.sort((x, y) => x.start - y.start).map((item, i) => ({ id: `x${i + 1}`, ...item }))
}

const overlap = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c))
const inside = (word, [from, to]) => {
  const middle = (word.start + Math.min(word.end, word.start + 0.8)) / 2
  return middle >= from && middle < to
}

/** Time ranges with no word in them (a cough, a long "آآ") are cut by their times; the rest by their words. */
export const wordless = (model, ranges) => ranges.filter(range => !model.words.some(word => inside(word, range)))

// How loud the recording is right where a piece ends (side 1) or starts (side -1).
const edgeLevel = (db, time, side) => side > 0 ? loudest(db, time - 0.03, time - 0.02) : loudest(db, time, time + 0.01)

/** An edge that lands on a breath or a tail moves to the nearest quiet instant, outwards first so nothing is clipped. */
function settle(model, time, side) {
  const { db, threshold } = model
  if (edgeLevel(db, time, side) <= threshold) return time
  for (let step = 1; step <= 12; step++) {
    const next = time + side * step / 100
    if (next < 0 || next > model.duration || db[frame(db, next)] > threshold + 8) break
    if (edgeLevel(db, next, side) <= threshold) return round(next)
  }
  for (let step = 1; step <= 6; step++) {
    const next = time - side * step / 100
    if (edgeLevel(db, next, side) <= threshold) return round(next)
  }
  return time
}

/**
 * The kept pieces of the source, in playing order.
 * order: word indices to keep, in the order they should play. cutouts: extra [from, to] source ranges to remove.
 */
export function keepRanges(model, order, pace, cutouts = []) {
  const { maxPause, lead, tail } = PACES[pace]
  const runs = []
  for (const index of order) {
    const run = runs.at(-1)
    if (run && index === run.to + 1) run.to = index
    else runs.push({ from: index, to: index })
  }
  // Breath-length gaps stay whole; only long silences are shortened.
  const phrases = model.regions.reduce((out, [a, b]) => {
    const last = out.at(-1)
    if (last && a - last[1] <= maxPause) last[1] = b
    else out.push([a, b])
    return out
  }, [])
  return runs.flatMap((run, r) => {
    const start = boundary(model, run.from)
    const end = boundary(model, run.to + 1)
    let pieces = phrases
      .map(([a, b]) => [Math.max(start.at, a - lead), Math.min(end.at, b + tail)])
      .filter(([a, b]) => b - a > 0.02)
    for (const [from, to] of cutouts) {
      pieces = pieces.flatMap(([a, b]) => [[a, Math.min(b, from)], [Math.max(a, to), b]].filter(([x, y]) => y - x > 0.02))
    }
    const spoken = model.words.slice(run.from, run.to + 1)
    return pieces
      // A crumb with no word in it is leftover from a removed neighbour.
      .filter(([a, b]) => b - a >= 0.25 || spoken.some(word => overlap(a, b, word.start, word.end) > 0))
      .map(([a, b]) => ({ in: settle(model, a, -1), out: settle(model, b, 1), run: r, from: run.from, to: run.to }))
  })
}

// The renderer takes the frame at floor(time x fps). A start rounded up, or a media start rounded down,
// shows the neighbouring frame, so timeline times round down and source times sit 0.1 ms inside the frame.
export const atFrame = (n, fps) => Math.floor(n / fps * 1e5 + 1e-6) / 1e5
export const inSource = (n, fps) => round(n / fps + 0.0001, 5)

/** Snaps pieces to whole frames of the editing copy and lays them end to end. */
export function timeline(ranges, fps, offset = 0) {
  const pieces = []
  for (const range of ranges) {
    const a = Math.max(0, Math.round((range.in - offset) * fps))
    const b = Math.round((range.out - offset) * fps)
    const last = pieces.at(-1)
    if (b <= a) continue
    if (last && last.run === range.run && a <= last.b) last.b = Math.max(last.b, b)
    else pieces.push({ ...range, a, b })
  }
  let at = 0
  return pieces.map(piece => {
    const frame = at
    at += piece.b - piece.a
    return {
      ...piece, in: piece.a / fps + offset, out: piece.b / fps + offset, mediaStart: inSource(piece.a, fps),
      frame, start: atFrame(frame, fps), duration: round(atFrame(at, fps) - atFrame(frame, fps), 5),
    }
  })
}

/** The same words on the new clock, so captions need no second listening. */
export function moveWords(model, order, pieces) {
  const out = []
  let lost = 0
  for (const index of order) {
    const word = model.words[index]
    const voiced = model.regions.filter(([a, b]) => overlap(a, b, word.start, word.end) > 0)
    // Whisper stretches a word across the pause next to it: trust the sound.
    const from = voiced.length ? Math.max(word.start, voiced[0][0]) : word.start
    const to = voiced.length ? Math.min(word.end, voiced.at(-1)[1]) : word.end
    let best = null
    for (const piece of pieces) {
      if (index < piece.from || index > piece.to) continue
      const shared = overlap(from, to, piece.in, piece.out)
      const score = shared > 0 ? shared : -Math.max(piece.in - to, from - piece.out)
      if (!best || score > best.score) best = { score, piece }
    }
    if (!best || best.score < -0.6) { lost++; continue }
    const { piece } = best
    const clamp = time => Math.min(piece.out, Math.max(piece.in, time))
    const start = Math.max(out.at(-1)?.start ?? 0, piece.start + Math.min(clamp(from) - piece.in, Math.max(0, piece.duration - 0.06)))
    const end = Math.max(start + 0.06, piece.start + clamp(to) - piece.in)
    out.push({ text: word.text, start: round(start), end: round(end), ...(word.key ? { key: true } : {}) })
  }
  return { words: out, lost }
}

/** Measures the audio on both sides of every join instead of assuming the cut is clean. */
export function checkJoins(model, pieces) {
  const joins = []
  for (let i = 1; i < pieces.length; i++) {
    const before = pieces[i - 1]
    const after = pieces[i]
    if (Math.abs(after.in - before.out) < 0.001) continue
    const level = Math.max(loudest(model.db, before.out - 0.03, before.out - 0.02), loudest(model.db, after.in, after.in + 0.01))
    joins.push({ index: i, at: after.start, source: [round(before.out), round(after.in)], level: round(level, 1), clean: level <= model.threshold })
  }
  return joins
}

const DIGITS = text => String(text).replace(/[٠-٩]/g, digit => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit))

/** "95", "1:35.5" or "1:02:03" as seconds. */
export function seconds(text) {
  const parts = DIGITS(text).trim().split(':').map(Number)
  if (!parts.length || parts.length > 3 || parts.some(part => !Number.isFinite(part) || part < 0)) {
    throw new UserError(`"${text}" is not a time. Write seconds (95) or minutes (1:35).`)
  }
  return parts.reduce((sum, part) => sum * 60 + part, 0)
}

/** "4,7-9,x2,1:02-1:05" split into sentence numbers, suggestion ids and source time ranges. */
export function parsePicks(text, sentenceCount, suggestions = []) {
  const numbers = []
  const ids = []
  const ranges = []
  // "4 و7" is how it is typed in Arabic.
  const tokens = DIGITS(text ?? '').split(/[\s,،]+/).map(item => item.replace(/^و/, '')).filter(Boolean)
  for (const token of tokens) {
    const pair = /^(\d+)(?:-(\d+))?$/.exec(token)
    if (pair) {
      const first = Number(pair[1])
      const last = Number(pair[2] ?? pair[1])
      if (first < 1 || last > sentenceCount || last < first) throw new UserError(`There is no sentence "${token}". The list has 1 to ${sentenceCount}.`)
      for (let n = first; n <= last; n++) numbers.push(n)
    } else if (/^x\d+$/i.test(token)) {
      const found = suggestions.find(item => item.id === token.toLowerCase())
      if (!found) throw new UserError(`There is no suggestion "${token}". The list has x1 to x${suggestions.length}.`)
      ids.push(found)
    } else if (/^[\d.:]+-[\d.:]+$/.test(token)) {
      const [from, to] = token.split('-').map(seconds)
      if (to <= from) throw new UserError(`The range "${token}" ends before it starts.`)
      ranges.push([from, to])
    } else throw new UserError(`Cannot read "${token}". Use sentence numbers (4,7-9), suggestions (x2) or times (1:02-1:05).`)
  }
  return { numbers, ids, ranges }
}

/** The word indices to play, in order, after the person's choices. */
export function choose(model, list, { wanted, dropped, cutouts }) {
  const gone = new Set()
  for (const n of dropped.numbers) for (let i = list[n - 1].from; i <= list[n - 1].to; i++) gone.add(i)
  for (const item of dropped.ids) if (item.words) for (let i = item.words[0]; i <= item.words[1]; i++) gone.add(i)
  model.words.forEach((word, i) => { if (cutouts.some(range => inside(word, range))) gone.add(i) })
  const picked = wanted.flatMap(n => Array.from({ length: list[n - 1].to - list[n - 1].from + 1 }, (_, k) => list[n - 1].from + k))
  return picked.filter(i => !gone.has(i))
}
