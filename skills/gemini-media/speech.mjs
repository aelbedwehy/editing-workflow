// Cutting a script into pieces that can be redone alone, and putting their sound back together.
import { UserError } from '../../scripts/kit.mjs'

export const PIECE = 600
const GAP_SECONDS = 0.25

// Breaks a long paragraph at the biggest pause that fits: sentence, then comma, then space.
function fit(paragraph, max) {
  if (paragraph.length <= max) return [paragraph]
  for (const pause of [/(?<=[.!?؟…])\s+|\n/, /(?<=[،,؛:])\s+/, /\s+/]) {
    const parts = paragraph.split(pause).filter(Boolean)
    if (parts.length < 2) continue
    const joined = []
    for (const part of parts) {
      if (joined.length && joined.at(-1).length + part.length < max) joined[joined.length - 1] += ` ${part}`
      else joined.push(part)
    }
    return joined.flatMap(piece => fit(piece, max))
  }
  return [paragraph]
}

/**
 * Pieces as lists of blocks (paragraphs). Pieces from the last run are kept as they were wherever
 * their text is unchanged, so fixing one line does not move the cuts, and pay for, all the rest.
 */
export function plan(script, previous = [], max = PIECE) {
  const blocks = script.replace(/\r\n?/g, '\n').split(/\n\s*\n/).map(block => block.trim()).filter(Boolean)
    .flatMap(block => fit(block, max))
  const oldAt = i => previous.find(piece => piece.every((block, k) => blocks[i + k] === block))
  const pieces = []
  for (let i = 0; i < blocks.length;) {
    let piece = oldAt(i)
    if (!piece) {
      piece = [blocks[i]]
      while (i + piece.length < blocks.length && !oldAt(i + piece.length)
        && piece.join('\n\n').length + blocks[i + piece.length].length + 2 <= max) piece = [...piece, blocks[i + piece.length]]
    }
    pieces.push(piece)
    i += piece.length
  }
  return pieces
}

function header(bytes, rate) {
  const head = Buffer.alloc(44)
  head.write('RIFF', 0); head.writeUInt32LE(36 + bytes, 4); head.write('WAVE', 8)
  head.write('fmt ', 12); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22)
  head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34)
  head.write('data', 36); head.writeUInt32LE(bytes, 40)
  return head
}

/** Sample rate and samples of a 16-bit mono WAV. */
export function readWav(file) {
  if (file.subarray(0, 4).toString('latin1') !== 'RIFF') throw new UserError('That sound file is not a WAV')
  let rate = 0
  for (let at = 12; at + 8 <= file.length;) {
    const name = file.subarray(at, at + 4).toString('latin1')
    const size = file.readUInt32LE(at + 4)
    if (name === 'fmt ') {
      if (file.readUInt16LE(at + 10) !== 1 || file.readUInt16LE(at + 22) !== 16) throw new UserError('Expected 16-bit mono sound')
      rate = file.readUInt32LE(at + 12)
    }
    // A size past the end means a streamed file: take what is there.
    if (name === 'data') return { rate, samples: file.subarray(at + 8, Math.min(at + 8 + size, file.length)) }
    at += 8 + size + (size % 2)
  }
  throw new UserError('That WAV file has no sound in it')
}

/** The API answers with a WAV file, or with bare samples when asked for raw audio. */
export function asWav(data, mime = '') {
  if (data.subarray(0, 4).toString('latin1') === 'RIFF') return data
  if (!/l16|pcm/i.test(mime)) throw new UserError(`Unexpected kind of sound from Google: ${mime || 'none'}`)
  return Buffer.concat([header(data.length, Number(/rate=(\d+)/i.exec(mime)?.[1] ?? 24000)), data])
}

export const seconds = file => {
  const { rate, samples } = readWav(file)
  return samples.length / 2 / rate
}

export function joinWavs(files) {
  const parts = files.map(readWav)
  const { rate } = parts[0]
  if (parts.some(part => part.rate !== rate)) throw new UserError('The pieces have different sample rates. Redo them with one model.')
  const gap = Buffer.alloc(Math.round(rate * GAP_SECONDS) * 2)
  const samples = Buffer.concat(parts.flatMap((part, i) => i ? [gap, part.samples] : [part.samples]))
  return Buffer.concat([header(samples.length, rate), samples])
}
