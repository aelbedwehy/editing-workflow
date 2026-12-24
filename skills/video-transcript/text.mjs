// Pure parts of the transcript tool: which links it takes, and how heard words become readable text.
import { toCards } from '../captions/words.mjs'
import { UserError } from '../../scripts/kit.mjs'

const SITES = { 'tiktok.com': 'tiktok', 'instagram.com': 'instagram', 'youtube.com': 'youtube', 'youtu.be': 'youtube' }

/** A link to one of the three sites, or null when the input is meant as a file. */
export function readLink(value) {
  const text = String(value).trim()
  const bare = /^(?:[a-z0-9-]+\.)*(?:tiktok\.com|instagram\.com|youtube\.com|youtu\.be)\//i.test(text)
  if (!bare && !/^https?:\/\//i.test(text)) return null
  const url = URL.parse(bare ? `https://${text}` : text)
  const site = url && Object.entries(SITES).find(([domain]) => url.hostname === domain || url.hostname.endsWith(`.${domain}`))?.[1]
  if (!site || url.username || url.password) throw new UserError('Only TikTok, Instagram and YouTube links work. For anything else, give a file.')
  url.protocol = 'https:'
  return { site, url: url.href }
}

const CLOSERS = { '*': '*', '[': ']', '(': ')' }
const SOUNDS = new Set(['موسيقى', 'موسيقي', 'تصفيق', 'ضحك', 'music', 'applause'])

/** Whisper writes sounds as words: *music*, [موسيقى هادئة], (تصفيق), ♪. They are not speech. */
export function spokenOnly(heard) {
  const words = heard.map(word => ({ ...word, text: word.text.replace(/[♪♫]/g, '').trim() })).filter(word => word.text)
  const out = []
  for (let i = 0; i < words.length; i++) {
    const closer = CLOSERS[words[i].text[0]]
    if (!closer) { out.push(words[i]); continue }
    if (words[i].text.slice(1).includes(closer)) continue
    // A tag of a few words ends soon; a bracket that never closes must not swallow the speech.
    const end = words.slice(i + 1, i + 5).findIndex(word => word.text.includes(closer))
    if (end >= 0) i += end + 1
    else out.push(words[i])
  }
  // A file that is only "music" has no speech, with or without brackets around it.
  return out.every(word => SOUNDS.has(word.text.toLowerCase().replace(/[^\p{L}]/gu, ''))) ? [] : out
}

export const clock = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

const phrases = words => toCards(words, { maxWords: 14, maxChars: 80, pause: 0.6 })
const line = card => card.words.map(word => word.text).join(' ')

/** One phrase per line, a blank line wherever the speaker really stopped. */
export function plainText(words) {
  const cards = phrases(words)
  return cards.map((card, i) => {
    const quiet = i && card.words[0].start - cards[i - 1].words.at(-1).end >= 0.9
    return `${quiet ? '\n' : ''}${line(card)}`
  }).join('\n') + '\n'
}

export const timedText = words => phrases(words).map(card => `${clock(card.start).padStart(5)}  ${line(card)}`).join('\n') + '\n'

/** Numbers that help explain why a video holds attention. */
export function pace(words, duration) {
  const spoken = words.length ? words.at(-1).end - words[0].start : 0
  return {
    seconds: Math.round(duration),
    words: words.length,
    wordsPerSecond: spoken ? Number((words.length / spoken).toFixed(1)) : 0,
    firstWordAt: words.length ? Number(words[0].start.toFixed(1)) : null,
    opening: words.filter(word => word.start < (words[0]?.start ?? 0) + 3).map(word => word.text).join(' '),
    pauses: words.slice(1).flatMap((word, i) => word.start - words[i].end >= 0.9 ? [clock(words[i].end)] : []),
  }
}
