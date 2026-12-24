// What a finished run is judged by: is the cut-out real, and if nothing came out, why.
import { spawnSync } from 'node:child_process'
import { UserError } from '../../scripts/kit.mjs'

export class Stop extends UserError {
  constructor(message, exit) {
    super(message)
    this.exit = exit
  }
}

/** Why no picture came out, from what Codex said. */
export function reason(text, timedOut) {
  if (timedOut) return new Stop('Codex took too long and was stopped. Run the same command again: a finished picture is picked up without making a new one.', 7)
  const said = text.replace(/\s+/g, ' ').trim().slice(-300)
  if (/not logged in|not signed in|unauthori[sz]ed|\b401\b/i.test(said)) return new Stop('Codex is not logged in. The person runs "codex login".', 4)
  if (/\b429\b|rate.?limit|usage.?limit|quota|too many requests/i.test(said)) {
    return new Stop(`The Codex usage limit is reached. Wait for it to reset (type /status inside codex to see when). ${said}`, 6)
  }
  if (/moderat|content.?polic|safety|refus|violat/i.test(said)) return new Stop(`The request was refused. Change what is asked, not just the wording. ${said}`, 5)
  return new Stop(`Codex made no picture. It said: ${said || 'nothing'}  (A free ChatGPT plan cannot make pictures in Codex; that needs Plus or higher.)`, 1)
}

/** Share of the picture that is see-through and solid, read from the file itself. Null without FFmpeg. */
export function alphaOf(file) {
  const result = spawnSync('ffmpeg', ['-v', 'error', '-nostdin', '-i', file, '-frames:v', '1',
    '-vf', 'format=rgba,alphaextract,format=gray', '-f', 'rawvideo', '-'], { maxBuffer: 256 * 1024 * 1024, windowsHide: true })
  if (result.error || result.status !== 0 || !result.stdout.length) return null
  let clear = 0
  let solid = 0
  for (const value of result.stdout) {
    if (value < 16) clear++
    else if (value > 239) solid++
  }
  return { clear: clear / result.stdout.length, solid: solid / result.stdout.length }
}

// A real cut-out has see-through pixels and something left in it. A painted checkerboard has no alpha at all.
export const isCutout = alpha => alpha.clear >= 0.02 && alpha.solid >= 0.01
