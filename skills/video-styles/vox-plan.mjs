// Turns scenes.json into timed scenes: spoken anchors become seconds, gaps and overlaps are resolved.
import { round, UserError } from '../../scripts/kit.mjs'
import { plain } from '../captions/words.mjs'

export const TYPES = ['collage', 'document', 'photo', 'number']
export const TRANSITION = 0.3
const LEAD = 0.2
const DEFAULT_LENGTH = 4

/** Index range of a spoken phrase, searching forward so a repeated phrase resolves in order. */
export function findPhrase(words, phrase, from = 0) {
  const wanted = String(phrase).split(/\s+/).map(plain).filter(Boolean)
  if (!wanted.length) return null
  const heard = words.map(word => plain(word.text))
  const matchesAt = i => wanted.every((form, k) => heard[i + k] === form)
  for (let i = from; i <= heard.length - wanted.length; i++) if (matchesAt(i)) return { first: i, last: i + wanted.length - 1 }
  for (let i = 0; i < from; i++) if (matchesAt(i)) return { first: i, last: i + wanted.length - 1 }
  return null
}

function spoken(words, phrase, from, what) {
  if (!words) throw new UserError(`${what} names spoken words, so scenes.json needs "words": "words.json" (RUN captions listen makes it)`)
  const found = findPhrase(words, phrase, from)
  if (!found) throw new UserError(`${what}: «${phrase}» is not in the words file. Copy the words exactly as they are written there`)
  return { ...found, start: words[found.first].start, end: words[found.last].end }
}

const isTime = value => typeof value === 'number' && Number.isFinite(value) && value >= 0

export function planScenes(spec, words) {
  const list = spec?.scenes
  if (!Array.isArray(list) || !list.length) throw new UserError('scenes.json needs a "scenes" list with at least one scene')
  list.forEach((scene, i) => {
    if (!TYPES.includes(scene.type)) throw new UserError(`Scene ${i + 1}: "type" must be one of ${TYPES.join(', ')}`)
  })

  let cursor = 0
  const anchors = list.map((scene, i) => {
    if (scene.at === undefined) return null
    if (isTime(scene.at)) return scene.at
    const found = spoken(words, scene.at, cursor, `Scene ${i + 1} "at"`)
    cursor = found.first
    const start = Math.max(0, found.start - LEAD)
    // Frame 0 is the thumbnail: a scene that opens the video must already be there.
    return start < 0.45 ? 0 : start
  })

  const timed = []
  for (let i = 0; i < list.length; i++) {
    const scene = list[i]
    const previous = timed[i - 1]
    const start = anchors[i] ?? previous?.end ?? 0
    const tooClose = (a, b, n) => new UserError(`Scene ${n + 1} starts at ${round(b, 2)}s, too close to scene ${n} (${round(a, 2)}s). Give scenes at least 0.6s each`)
    if (previous && start < previous.start + 0.6) throw tooClose(previous.start, start, i)
    if (anchors[i + 1] !== undefined && anchors[i + 1] !== null && anchors[i + 1] < start + 0.6) throw tooClose(start, anchors[i + 1], i + 1)
    let end
    if (scene.duration !== undefined) {
      if (!(Number(scene.duration) > 0)) throw new UserError(`Scene ${i + 1}: "duration" must be a number of seconds`)
      end = start + Number(scene.duration)
    } else if (scene.until !== undefined) {
      end = isTime(scene.until) ? scene.until : spoken(words, scene.until, cursor, `Scene ${i + 1} "until"`).end + 0.35
    } else {
      end = anchors[i + 1] ?? start + DEFAULT_LENGTH
    }
    if (end - start < 0.6) throw new UserError(`Scene ${i + 1} would last under 0.6s. Check its "until" or "duration"`)
    timed.push({ ...scene, start: round(start), end: round(end) })
  }

  return timed.map((scene, i) => {
    const next = timed[i + 1]
    const end = next ? Math.min(scene.end, next.start) : scene.end
    const touchesNext = next && next.start - end < 0.05
    const touchesPrevious = i > 0 && scene.start - timed[i - 1].end < 0.05
    return {
      ...scene,
      id: `vox-${String(i + 1).padStart(2, '0')}`,
      end: round(end),
      length: round(end - scene.start),
      // A scene the next one slides over stays up underneath until the slide is done.
      slot: round(end - scene.start + (touchesNext ? TRANSITION : 0)),
      enter: scene.start === 0 ? 'none' : ['right', 'up', 'left', 'down'][i % 4],
      exit: touchesNext ? 'none' : (next || !touchesPrevious || scene.start > 0 ? 'out' : 'none'),
    }
  })
}

/** Seconds inside a scene at which something said or numbered should land. */
export function localTime(value, scene, words, what) {
  if (value === undefined) return undefined
  const at = isTime(value)
    ? value - scene.start
    : spoken(words, value, words ? Math.max(0, words.findIndex(word => word.end > scene.start)) : 0, what).start - scene.start - LEAD
  if (at > scene.length - 0.3 || at < -0.6) {
    throw new UserError(`${what}: that moment (${round(at + scene.start, 2)}s) is outside its scene (${scene.start}s to ${scene.end}s)`)
  }
  return round(Math.max(0, at))
}

// The sound tool refuses a wall of effects, so keep the biggest moments, about one every 2.5 seconds.
export function pickSounds(cues, duration) {
  const room = Math.max(4, Math.floor(duration / 2.5))
  const chosen = []
  for (const cue of [...cues].sort((a, b) => b.weight - a.weight || a.at - b.at)) {
    if (chosen.length < room && cue.at < duration && chosen.every(other => Math.abs(other.at - cue.at) >= 0.4)) chosen.push(cue)
  }
  return chosen.sort((a, b) => a.at - b.at).map(({ at, kind, why }) => ({ at, kind, why }))
}
