// Turns the small board JSON plus word timings into exact times. No files, no HTML.
import { round, UserError } from '../../scripts/kit.mjs'
import { plain } from '../captions/words.mjs'

export const KINDS = {
  steps: { title: 'قائمة بتتكتب', max: 5 },
  flow: { title: 'مربعات وأسهم', max: 4 },
  compare: { title: 'مقارنة عمودين', max: 4 },
  number: { title: 'رقم كبير', max: 2 },
  equation: { title: 'معادلة', max: 4 },
}
export const MARKS = ['tick', 'cross', 'circle', 'underline', 'highlight', 'strike']
export const THEMES = ['white', 'chalk', 'notebook']
const OPERATORS = { '+': '+', '-': '-', '=': '=', x: '×', '*': '×', '×': '×', '/': '÷', '÷': '÷' }

// Seconds. A word starts a little before it is heard, so it is readable as it is said.
export const TIMING = { lead: 0.12, enter: 0.55, exit: 0.5, hold: 2.2, read: 2.2, titleDelay: 0.45, join: 1.2 }

const loose = token => token.replace(/^[وف](?=.{3})/, '').replace(/^[بل](?=.{3})/, '').replace(/^ال(?=.{2})/, '')
const similar = (a, b) => a === b || loose(a) === loose(b)
  || (Math.min(a.length, b.length) >= 4 && (loose(a).startsWith(loose(b)) || loose(b).startsWith(loose(a))))
// "٣" and "3" are the same word to a listener.
const comparable = text => plain(text).replace(/[٠-٩]/g, digit => digit.charCodeAt(0) - 0x0660)
const tokensOf = text => String(text).split(/\s+/).map(comparable).filter(Boolean)

function matchAt(heard, tokens, at, same, gap) {
  let i = at
  for (let t = 0; t < tokens.length; t++) {
    let skipped = 0
    while (t && skipped < gap && heard[i] !== undefined && !same(heard[i], tokens[t])) { i++; skipped++ }
    if (heard[i] === undefined || !same(heard[i], tokens[t])) return null
    i++
  }
  return { index: at, last: i - 1 }
}

/** First place the phrase is said at or after word `from`; earlier places only if there is none later. */
export function findPhrase(words, phrase, from = 0) {
  const tokens = tokensOf(phrase)
  if (!tokens.length) return null
  const heard = words.map(word => comparable(word.text))
  for (const start of from ? [from, 0] : [0]) {
    for (const [same, gap] of [[(a, b) => a === b, 0], [similar, 1]]) {
      for (let i = start; i < heard.length; i++) {
        const hit = matchAt(heard, tokens, i, same, gap)
        if (hit) return { ...hit, start: words[hit.index].start, end: words[hit.last].end, wentBack: start < from }
      }
    }
  }
  return null
}

function closest(words, phrase) {
  const tokens = tokensOf(phrase)
  let best = { score: 0 }
  for (let i = 0; i < words.length; i++) {
    const window = words.slice(i, i + Math.max(2, tokens.length))
    // A window that starts where the phrase starts is the better guess.
    const score = tokens.filter(token => window.some(word => similar(comparable(word.text), token))).length
      + (similar(comparable(window[0].text), tokens[0]) ? 0.5 : 0)
    if (score > best.score) best = { score, text: window.map(word => word.text).join(' '), at: words[i].start }
  }
  return best.score ? ` Closest: «${best.text}» at ${best.at.toFixed(1)}s.` : ''
}

const isTime = value => typeof value === 'number' && Number.isFinite(value) && value >= 0

function readItem(raw, where) {
  const item = typeof raw === 'string' || typeof raw === 'number' ? { text: String(raw) } : { ...raw }
  if (!item || !String(item.text ?? '').trim()) throw new UserError(`${where} has no "text"`)
  if (item.mark && !MARKS.includes(item.mark)) throw new UserError(`${where}: mark must be one of ${MARKS.join(', ')}`)
  if (item.op && !OPERATORS[item.op]) throw new UserError(`${where}: op must be one of + - × ÷ =`)
  return { ...item, text: String(item.text).trim(), ...(item.op ? { op: OPERATORS[item.op] } : {}) }
}

function readList(list, where, min, max) {
  if (!Array.isArray(list) || list.length < min) throw new UserError(`${where} needs "items" with at least ${min}`)
  if (list.length > max) throw new UserError(`${where} has ${list.length} items and fits ${max}. Split it into two boards.`)
  return list.map((raw, i) => readItem(raw, `${where}, item ${i + 1}`))
}

/** Accepts one board, or { theme, layout, face, boards: [...] }. */
export function readSpec(data) {
  if (!data || typeof data !== 'object') throw new UserError('The board file is empty')
  const list = Array.isArray(data?.boards) ? data.boards : [data]
  if (!list.length) throw new UserError('The board file has no boards')
  return list.map((raw, n) => {
    const where = `Board ${n + 1}`
    const board = {
      theme: 'white', layout: 'full',
      ...Object.fromEntries(['theme', 'layout', 'face', 'zoom'].filter(key => data[key] !== undefined).map(key => [key, data[key]])),
      ...raw,
    }
    if (!KINDS[board.kind]) throw new UserError(`${where}: "kind" must be one of ${Object.keys(KINDS).join(', ')}`)
    if (!THEMES.includes(board.theme)) throw new UserError(`${where}: "theme" must be one of ${THEMES.join(', ')}`)
    if (!['full', 'top', 'side'].includes(board.layout)) throw new UserError(`${where}: "layout" must be full, top or side`)
    if (board.face && !(Array.isArray(board.face) && board.face.length === 2 && board.face.every(v => v >= 0 && v <= 1))) {
      throw new UserError(`${where}: "face" is [x, y] as parts of the frame, for example [0.5, 0.27]`)
    }
    const { max } = KINDS[board.kind]
    if (board.kind === 'compare') {
      if (!Array.isArray(board.columns) || board.columns.length !== 2) throw new UserError(`${where}: compare needs exactly two "columns", the right one first`)
      return {
        ...board,
        columns: board.columns.map((column, i) => ({
          ...readItem({ ...column, text: column?.title ?? column?.text }, `${where}, column ${i + 1}`),
          // A tick or cross named on the column is for each thing under it.
          items: readList(column?.items, `${where}, column ${i + 1}`, 1, max).map(item => column.mark ? { mark: column.mark, ...item } : item),
        })),
      }
    }
    return { ...board, items: readList(board.items, where, board.kind === 'number' ? 1 : 2, max) }
  })
}

/** How long a hand takes to write one word. */
export const writeTime = word => Math.min(0.46, Math.max(0.16, 0.08 + 0.05 * [...plain(word)].length))

// Words one after another from `at`, squeezed when the next thing is due before they would finish.
function write(text, at, until = Infinity) {
  const words = String(text).split(/\s+/).filter(Boolean)
  const natural = words.reduce((sum, word) => sum + writeTime(word), 0)
  const room = Math.max(0.3, until - at)
  const squeeze = Math.min(1, room / natural)
  let t = at
  return words.map(word => {
    const dur = writeTime(word) * squeeze
    const out = { text: word, at: round(t), dur: round(dur) }
    t += dur
    return out
  })
}
const endOf = written => written.length ? written.at(-1).at + written.at(-1).dur : 0

/** Every entry of one board, in the order it is written, each with the key it can be anchored by. */
function entries(board) {
  if (board.kind !== 'compare') return board.items.map((item, i) => ({ item, where: `item ${i + 1}` }))
  return board.columns.flatMap((column, c) => [
    { item: column, where: `column ${c + 1} title`, heading: true, column: c },
    ...column.items.map((item, i) => ({ item, where: `column ${c + 1}, item ${i + 1}`, column: c })),
  ])
}

function anchorBoard(board, n, words, cursor, notes) {
  // The two sides of a comparison are often said in turns, so the second one may well start earlier.
  let secondColumn = false
  const resolve = (value, where, from) => {
    if (isTime(value)) return { start: value, end: value, last: from - 1 }
    if (!words.length) throw new UserError(`Board ${n + 1}, ${where}: there is no words file, so give seconds: "at": 12.5`)
    const hit = findPhrase(words, value, from)
    if (!hit) {
      throw new UserError(`Board ${n + 1}, ${where}: «${value}» is not in words.json. Copy the words as they are written there, or give seconds: "at": 12.5.${closest(words, value)}`)
    }
    if (hit.wentBack && !secondColumn) notes.push(`Board ${n + 1}, ${where}: «${value}» was only found earlier (${hit.start.toFixed(1)}s). Check the order.`)
    return hit
  }
  let from = cursor
  const list = entries(board).map(entry => {
    secondColumn = entry.column === 1
    const given = entry.item.at
    let hit = null
    if (given !== undefined) hit = resolve(given, entry.where, from)
    else if (words.length) hit = findPhrase(words, entry.item.text, from)
    if (hit?.wentBack && given === undefined) hit = null
    if (hit) from = hit.last + 1
    const anchored = { ...entry, spoken: hit?.start ?? null }
    if (entry.item.markAt !== undefined) anchored.markSpoken = resolve(entry.item.markAt, `${entry.where} markAt`, hit ? hit.index ?? from : from).start
    return anchored
  })
  // Column titles lead their first item; anything else without a time follows what was written before it.
  list.forEach((entry, i) => {
    if (entry.spoken === null && entry.heading) {
      const first = list.slice(i + 1).find(other => other.spoken !== null)
      if (first) entry.spoken = Math.max(0, first.spoken - 0.7)
    }
  })
  list.forEach((entry, i) => {
    if (entry.spoken !== null) return
    if (!i) throw new UserError(`Board ${n + 1}, ${entry.where}: add "at" with the words that are said when «${entry.item.text}» should appear, or seconds`)
    const before = list[i - 1]
    entry.spoken = round(before.spoken + write(before.item.text, 0).reduce((sum, word) => sum + word.dur, 0) + 0.5)
    notes.push(`Board ${n + 1}, ${entry.where}: no "at", so it follows the one before it (${entry.spoken.toFixed(1)}s).`)
  })
  list.forEach((entry, i) => {
    const before = list[i - 1]
    if (before && before.column === entry.column && entry.spoken < before.spoken) notes.push(`Board ${n + 1}, ${entry.where} is said before the one above it. It will appear out of order.`)
  })
  secondColumn = false
  const at = board.at === undefined ? null : resolve(board.at, 'board "at"', cursor).start
  const until = board.until === undefined ? null : resolve(board.until, 'board "until"', from).end
  return { list, at, until, cursor: from }
}

function scheduleBoard(board, n, anchored, length) {
  const { list, at, until } = anchored
  const first = Math.min(...list.map(entry => entry.spoken))
  const lead = board.title ? 1.25 : 0.8
  let start = at === null ? first - lead : Math.min(at - 0.15, first - 0.5)
  // A blink of footage before the board is worse than opening on the board.
  if (start < 0.6) start = 0
  const rel = seconds => seconds - start
  const ready = start === 0 ? 0.05 : TIMING.enter * 0.8
  const due = list.map(entry => Math.max(ready, rel(entry.spoken) - TIMING.lead))

  const title = board.title
    ? write(board.title, start === 0 ? 0.1 : TIMING.titleDelay, Math.max(TIMING.titleDelay + 0.5, due[0] - 0.15))
    : []
  const titleDone = endOf(title)

  const items = list.map((entry, i) => {
    const { item } = entry
    const when = i ? due[i] : Math.max(due[0], Math.min(titleDone, due[0] + 0.3))
    const written = write(item.text, when, due[i + 1] === undefined ? Infinity : due[i + 1] - 0.05)
    const done = endOf(written)
    const mark = item.mark ?? (board.kind === 'number' && i === 0 ? 'circle' : board.kind === 'equation' && i === list.length - 1 ? 'circle' : null)
    const markAt = entry.markSpoken === undefined ? done + 0.08 : Math.max(when, rel(entry.markSpoken) - TIMING.lead)
    const markDur = { circle: 0.55, highlight: 0.4, underline: 0.35, strike: 0.35, tick: 0.3, cross: 0.36 }[mark] ?? 0
    return {
      ...entry, words: written, at: round(when), done: round(done), mark, markAt: round(markAt), markDur,
      finished: Math.max(done, mark ? markAt + markDur : 0),
    }
  })

  const finished = Math.max(titleDone, ...items.map(item => item.finished))
  // Never leave before the last thing written can be read.
  let end = until === null ? start + finished + TIMING.hold : Math.max(until + 0.4, start + finished + TIMING.read)
  end = Math.min(end, length)
  return {
    ...board, n: n + 1, id: `board-${n + 1}`, start: round(start), end: round(end), title,
    items, finished: round(finished), hasUntil: until !== null,
  }
}

/** The whole video's boards with absolute start and end, and item times relative to each start. */
export function planBoards(boards, words, length = Infinity) {
  const notes = []
  let cursor = 0
  let planned = boards.map((board, n) => {
    const anchored = anchorBoard(board, n, words, cursor, notes)
    cursor = anchored.cursor
    return scheduleBoard(board, n, anchored, length)
  })
  planned = [...planned].sort((a, b) => a.start - b.start)
  planned = planned.map((board, i) => {
    const next = planned[i + 1]
    if (!next || next.start - board.end >= TIMING.join) return board
    if (next.start < board.start + board.finished) {
      notes.push(`Board ${next.n} starts at ${next.start.toFixed(1)}s before board ${board.n} has finished writing. Give board ${next.n} a later "at".`)
    }
    return { ...board, end: next.start, joinedNext: true }
  }).map((board, i, all) => ({ ...board, joinedPrev: Boolean(all[i - 1]?.joinedNext) }))
  for (const board of planned) {
    if (board.end - board.start < 1) throw new UserError(`Board ${board.n} would only show for ${(board.end - board.start).toFixed(1)}s. Check its times against the video length.`)
    if (board.start + board.finished > board.end - 0.6) notes.push(`Board ${board.n}: the last thing is still being written when it leaves. Give it a later "until".`)
  }
  return { boards: planned, notes }
}
