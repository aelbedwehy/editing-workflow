// A person's own look: <project>/look.json. Every builder reads it, so one file dresses the whole video.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { FONTS, readJson, UserError } from './kit.mjs'

export const COLORS = ['bg', 'panel', 'ink', 'soft', 'accent', 'accent2']
const HEX = /^#[0-9a-f]{6}$/i

/** Checked look, or null when the project has none. */
export function readLook(dir) {
  const file = join(dir, 'look.json')
  return existsSync(file) ? checkLook(readJson(file)) : null
}

export function checkLook(look) {
  for (const [name, value] of Object.entries(look.colors ?? {})) {
    if (!COLORS.includes(name)) throw new UserError(`look.json: "${name}" is not a colour name. Use ${COLORS.join(', ')}`)
    if (!HEX.test(value)) throw new UserError(`look.json: ${name} is a colour like "#E4572E"`)
  }
  for (const role of ['display', 'body']) {
    if (look[role] && !FONTS[look[role]]) throw new UserError(`look.json: "${role}" is one of ${Object.keys(FONTS).join(', ')}`)
  }
  return look
}

const channel = value => value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
export const luminance = hex => {
  const [r, g, b] = [1, 3, 5].map(i => channel(parseInt(hex.slice(i, i + 2), 16) / 255))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a, b) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}
/** Black or white, whichever reads better on a colour. */
export const readableOn = hex => contrast(hex, '#101214') >= contrast(hex, '#ffffff') ? '#101214' : '#ffffff'
