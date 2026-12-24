// The pure part of the sound tool: cue checks, hit placement, levels and the audio tags in index.html.
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readJson, round, UserError } from '../../scripts/kit.mjs'

export const LIBRARY = fileURLToPath(new URL('./sfx/', import.meta.url))
export const SOUNDS = readJson(join(LIBRARY, 'sounds.json')).sounds

// Loudest moment each kind should reach in the mix, in dBFS. A voice peaks around -8, so effects stay
// under it and every take of a kind ends up equally loud. Room tone is an average level, not a peak.
export const LEVEL = { whoosh: -19, transition: -19, pop: -18, click: -19, tick: -25, riser: -16, impact: -11, typing: -27, ding: -20, room: -50 }
const CEILING = -6
export const takesOf = kind => Object.keys(SOUNDS).filter(name => SOUNDS[name].kind === kind)

export function volumeFor(name, scale = 1) {
  const { kind, loud, peak } = SOUNDS[name]
  const volume = Math.min(10 ** ((LEVEL[kind] - loud) / 20), 10 ** ((CEILING - peak) / 20), 1)
  return round(Math.min(volume * scale, 1))
}

export const clock = seconds => `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, '0')}`

/** Checks the cue list and returns it sorted, or throws one line that says what to fix. */
export function readCues(data, duration) {
  const list = Array.isArray(data) ? data : data?.cues
  if (!Array.isArray(list)) throw new UserError('The cue file must be {"cues": [{"at": 2.4, "kind": "pop", "why": "what appears"}]}')
  const kinds = Object.keys(LEVEL)
  return list.map((cue, i) => {
    const where = `Cue ${i + 1}`
    const at = Number(cue?.at)
    if (cue?.at === undefined || !Number.isFinite(at) || at < 0) throw new UserError(`${where}: "at" must be the second where the picture changes`)
    if (!kinds.includes(cue.kind)) throw new UserError(`${where}: "kind" must be one of ${kinds.join(', ')}`)
    if (String(cue.why ?? '').trim().length < 3) throw new UserError(`${where} (${cue.kind} at ${at}s): write in "why" what happens on screen at that moment. No picture, no sound.`)
    if (at >= duration) throw new UserError(`${where}: ${at}s is after the video ends (${duration}s)`)
    const until = cue.until === undefined ? (cue.kind === 'room' ? duration : undefined) : Math.min(Number(cue.until), duration)
    if ((cue.kind === 'typing' || cue.kind === 'room') && !(until > at)) throw new UserError(`${where}: ${cue.kind} needs "until", the second where it stops`)
    if (cue.take !== undefined && !SOUNDS[`${cue.kind}-${cue.take}`]) throw new UserError(`${where}: ${cue.kind} has takes 1 to ${takesOf(cue.kind).length}`)
    const volume = cue.volume === undefined ? 1 : Number(cue.volume)
    if (!(volume > 0 && volume <= 3)) throw new UserError(`${where}: "volume" multiplies the normal level, between 0.1 and 3`)
    return { at, until, kind: cue.kind, why: String(cue.why).trim(), take: cue.take, volume }
  }).sort((a, b) => a.at - b.at)
}

/** Too many sounds reads as a cheap template. Returns warnings; throws when it is clearly too much. */
export function density(cues, duration, busy = false) {
  const effects = cues.filter(cue => cue.kind !== 'room')
  const limit = Math.max(6, Math.ceil(duration / 1.5))
  if (effects.length > limit && !busy) {
    throw new UserError(`${effects.length} sounds in ${round(duration, 1)}s is too many. Keep the ones on the biggest moments, about one every 3 seconds (at most ${limit}).`)
  }
  const warnings = []
  const comfortable = Math.max(4, Math.ceil(duration / 3))
  if (effects.length > comfortable) warnings.push(`${effects.length} sounds is a lot for ${round(duration, 1)}s. Around ${comfortable} usually lands better.`)
  for (let i = 1; i < effects.length; i++) {
    const [a, b] = [effects[i - 1], effects[i]]
    if (b.at - a.at < 0.3 && ![a.kind, b.kind].includes('riser') && a.kind !== 'typing') warnings.push(`${a.kind} and ${b.kind} at ${round(b.at, 2)}s will blur into one noise. Keep one.`)
  }
  if (effects.filter(cue => cue.kind === 'riser').length > 1) warnings.push('More than one riser. Keep it for the single biggest reveal.')
  return warnings
}

/**
 * Turns cues into audio clips on the film timeline. A one-shot starts early by its own hit time, so the
 * hit lands one frame after the picture (late reads better than early).
 */
export function plan(cues, duration, { fps = 30, volume = 1 } = {}) {
  const clips = []
  const seen = {}
  const next = (cue) => {
    const takes = takesOf(cue.kind)
    if (cue.take) return `${cue.kind}-${cue.take}`
    seen[cue.kind] = (seen[cue.kind] ?? -1) + 1
    return takes[seen[cue.kind] % takes.length]
  }
  for (const cue of cues) {
    const level = volume * cue.volume
    if (cue.kind === 'room') {
      clips.push({ cue, name: next(cue), start: cue.at, mediaStart: 0, duration: cue.until - cue.at, hit: cue.at, volume: volumeFor('room-1', level), bed: true, fadeIn: 0.2, fadeOut: 0.3 })
      continue
    }
    if (cue.kind === 'typing') {
      // Longer typing than one recording: the takes follow each other with no gap.
      for (let from = cue.at; from < cue.until - 0.05;) {
        const name = next(cue)
        const length = Math.min(SOUNDS[name].seconds, cue.until - from)
        const last = from + length >= cue.until - 0.05
        clips.push({ cue, name, start: from, mediaStart: 0, duration: length, hit: cue.at, volume: volumeFor(name, level), ...(last ? { fadeOut: 0.08 } : {}) })
        from += length
      }
      continue
    }
    const name = next(cue)
    const sound = SOUNDS[name]
    const hit = cue.at + 1 / fps
    const mediaStart = Math.max(0, sound.hit - hit)
    const start = Math.max(0, hit - sound.hit)
    // A riser's tail would smear over the reveal it announces.
    const wanted = cue.kind === 'riser' ? sound.hit + 0.06 - mediaStart : sound.seconds - mediaStart
    const length = Math.min(wanted, duration - start)
    const fadeOut = cue.kind === 'riser' ? 0.05 : length > 1 ? Math.min(0.6, length / 2) : undefined
    clips.push({ cue, name, start, mediaStart, duration: length, hit, volume: volumeFor(name, level), fadeOut })
  }
  clips.sort((a, b) => a.start - b.start)
  // One lane for effects; a second only where two really overlap. A tail that has already been heard is cut short.
  const lanes = []
  for (const clip of clips) {
    if (clip.bed) continue
    let lane = lanes.findIndex(previous => previous.start + previous.duration <= clip.start + 0.001)
    if (lane < 0) {
      lane = lanes.findIndex(previous => clip.start >= previous.hit + 0.15 && previous.cue.kind !== 'typing')
      if (lane >= 0) Object.assign(lanes[lane], { duration: clip.start - lanes[lane].start, fadeOut: 0.04 })
    }
    if (lane < 0) lane = lanes.length
    lanes[lane] = clip
    clip.lane = lane
  }
  for (const clip of clips) if (clip.bed) clip.lane = lanes.length
  return clips.map(clip => ({ ...clip, start: round(clip.start), mediaStart: round(clip.mediaStart), duration: round(clip.duration) }))
}

/** The root composition's opening tag and where its closing tag starts. */
export function findRoot(html) {
  const masked = html.replace(/<!--[\s\S]*?-->|<(script|style|template)\b[\s\S]*?<\/\1\s*>/gi, found => ' '.repeat(found.length))
  const open = /<([a-zA-Z][\w-]*)\b[^>]*\sdata-composition-id\s*=[^>]*>/.exec(masked)
  if (open) {
    const tags = new RegExp(`<(/?)${open[1]}\\b[^>]*?(/?)>`, 'gi')
    tags.lastIndex = open.index + open[0].length
    let depth = 1
    for (let tag; (tag = tags.exec(masked));) {
      depth += tag[1] ? -1 : tag[2] ? 0 : 1
      if (!depth) return { open: open[0], closeAt: tag.index }
    }
  }
  throw new UserError('index.html has no root element with data-composition-id')
}

export const attribute = (tag, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1]
const tagsOf = group => new RegExp(`[ \\t]*<audio\\b[^>]*\\sdata-sound="${group}"[^>]*>\\s*</audio>[ \\t]*(\\r?\\n)?`, 'g')

/** What the person changed by hand in the desktop app since these tags were written. */
export function handEdits(html, group) {
  const tags = html.match(tagsOf(group)) ?? []
  const moved = tags.filter(tag => {
    const [start, volume] = (attribute(tag, 'data-placed') ?? '').split(' ').map(Number)
    return Math.abs(Number(attribute(tag, 'data-start')) - start) > 0.005 || Math.abs(Number(attribute(tag, 'data-volume')) - volume) > 0.005
  }).map(tag => attribute(tag, 'id'))
  const expected = Number(attribute(tags[0] ?? '', 'data-of') ?? tags.length)
  if (expected > tags.length) moved.push(`${expected - tags.length} removed`)
  return moved
}

/** Replaces one group of audio tags (effects or music) inside the root composition. */
export function writeTags(html, group, clips) {
  const clean = html.replace(tagsOf(group), '')
  const used = [...clean.matchAll(/data-track-index="(\d+)"/g)].map(match => Number(match[1]))
  const base = used.length ? Math.max(...used) + 1 : 1
  const lines = clips.map((clip, i) => {
    const extra = (clip.fadeIn ? ` data-fade-in="${round(clip.fadeIn)}"` : '') + (clip.fadeOut ? ` data-fade-out="${round(clip.fadeOut)}"` : '')
    return `      <audio id="${group}-${i + 1}-${clip.label}" class="clip" src="${clip.src}" data-start="${clip.start}" data-duration="${clip.duration}"`
      + ` data-media-start="${clip.mediaStart}" data-track-index="${base + (clip.lane ?? 0)}" data-volume="${clip.volume}"${extra}`
      + ` data-sound="${group}" data-placed="${clip.start} ${clip.volume}" data-of="${clips.length}"></audio>\n`
  }).join('')
  const { closeAt } = findRoot(clean)
  const lineStart = clean.lastIndexOf('\n', closeAt - 1) + 1
  // The closing tag may share its line with the last element; only then do the clips need a new line.
  const shared = clean.slice(lineStart, closeAt).trim()
  const at = shared ? closeAt : lineStart
  return clean.slice(0, at) + (shared && lines ? '\n' : '') + lines + clean.slice(at)
}

/** The moments worth a human ear: the big ones first, then the rest of the film in order. */
export function toListen(cues, most = 6) {
  const rank = { riser: 0, impact: 0, typing: 1, room: 2 }
  return [...cues].sort((a, b) => (rank[a.kind] ?? 3) - (rank[b.kind] ?? 3) || a.at - b.at)
    .slice(0, most).sort((a, b) => a.at - b.at)
}

/**
 * Music as one or more clips. A drop cuts it one second before the reveal and brings it back on the
 * reveal, at the point the track would have reached. A short track starts over.
 */
export function musicClips({ duration, track, from = 0, drop, volume }) {
  const windows = drop === undefined ? [[0, duration]] : [[0, Math.max(0, drop - 1)], [drop, duration]]
  const clips = []
  for (const [index, [start, end]] of windows.entries()) {
    for (let at = start; at < end - 0.05;) {
      const mediaStart = (from + at) % track
      const length = Math.min(end - at, track - mediaStart)
      clips.push({ start: round(at), mediaStart: round(mediaStart), duration: round(length), volume, window: index })
      at += length
    }
  }
  clips.forEach((clip, i) => {
    if (i === 0) clip.fadeIn = Math.min(0.5, clip.duration / 2)
    else if (clip.window !== clips[i - 1].window) clip.fadeIn = 0.02
    const next = clips[i + 1]
    if (!next) clip.fadeOut = Math.min(1.5, clip.duration / 2)
    else if (next.window !== clip.window) clip.fadeOut = Math.min(0.15, clip.duration / 2)
  })
  return clips.map(({ window, ...clip }) => clip)
}
