// Shared by the caption, board and collage builders. They all write HyperFrames scene files.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const fontDir = fileURLToPath(new URL('../references/fonts/', import.meta.url))

// Open Font License files in references/fonts, subset to Arabic and Latin.
export const FONTS = {
  rubik: { family: 'Rubik', file: 'rubik.woff2', weight: '300 900' },
  readex: { family: 'Readex Pro', file: 'readex-pro.woff2', weight: '160 700' },
  lalezar: { family: 'Lalezar', file: 'lalezar.woff2', weight: '400' },
  playpen: { family: 'Playpen Sans Arabic', file: 'playpen-sans-arabic.woff2', weight: '100 800' },
  amiri: { family: 'Amiri', file: 'amiri-bold.woff2', weight: '700' },
  alexandria: { family: 'Alexandria', file: 'alexandria.woff2', weight: '100 900' },
  kufi: { family: 'Reem Kufi', file: 'reem-kufi.woff2', weight: '400 700' },
  ruqaa: { family: 'Aref Ruqaa', file: 'aref-ruqaa-bold.woff2', weight: '700' },
}

export class UserError extends Error {}

export const escapeHtml = text => String(text)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const round = (value, digits = 3) => Number(Number(value).toFixed(digits))

export function readJson(path) {
  if (!existsSync(path)) throw new UserError(`File not found: ${path}`)
  try { return JSON.parse(readFileSync(path, 'utf8').replace(/^﻿/, '')) }
  catch (error) { throw new UserError(`${path} is not valid JSON: ${error.message}`) }
}

/** Canvas of the project's root composition, so nobody has to type 1080x1920. */
export function openProject(dir) {
  const project = resolve(dir || '.')
  const index = join(project, 'index.html')
  if (!existsSync(index)) throw new UserError(`No HyperFrames project in ${project} (index.html is missing)`)
  const html = readFileSync(index, 'utf8')
  const size = name => Number(new RegExp(`data-${name}="(\\d+)"`).exec(html)?.[1])
  const width = size('width') || 1080
  const height = size('height') || 1920
  return { dir: project, html, width, height, vertical: height > width, scale: Math.min(width, height) / 1080 }
}

/** Copies the fonts a scene uses into the project and returns their @font-face rules. */
export function useFonts(project, names) {
  const target = join(project.dir, 'assets', 'fonts')
  mkdirSync(target, { recursive: true })
  return names.map(name => {
    const { family, file, weight } = FONTS[name]
    if (!existsSync(join(target, file))) copyFileSync(join(fontDir, file), join(target, file))
    return `@font-face { font-family: "${family}"; src: url("assets/fonts/${file}") format("woff2"); font-weight: ${weight}; }`
  }).join('\n    ')
}

/** Same seed, same numbers: every render of a scene has to be identical. */
export function seeded(text) {
  let state = [...String(text)].reduce((sum, char) => (sum * 31 + char.codePointAt(0)) >>> 0, 7)
  return (min = 0, max = 1) => {
    state = (state * 1664525 + 1013904223) >>> 0
    return min + (state / 2 ** 32) * (max - min)
  }
}

/** Writes compositions/<id>.html and returns the line that mounts it in index.html. */
export function writeScene(project, { id, css, body, script, faces, start, duration, track, kind = 'graphics', layer = 10, variables = [] }) {
  const declared = variables.length ? ` data-composition-variables='${JSON.stringify(variables).replace(/'/g, '&#39;')}'` : ''
  // Text is measured to fit, so the timeline is built once the fonts are in.
  const html = `<template>
  <style>
    #root { position: absolute; inset: 0; }
    ${css.trim()}
  </style>
  <div id="root" data-composition-id="${id}" data-width="${project.width}" data-height="${project.height}"${declared}>
${body}
  </div>
  <script>
    Promise.all(${JSON.stringify(faces)}.map(face => document.fonts.load(face, "سجل Aa1"))).then(() => {
      const tl = gsap.timeline({ paused: true });
      ${script.trim().replace(/\n/g, '\n      ')}
      window.__timelines["${id}"] = tl;
    });
  </script>
</template>
`
  const file = join(project.dir, 'compositions', `${id}.html`)
  mkdirSync(join(project.dir, 'compositions'), { recursive: true })
  writeFileSync(file, html)
  const mount = `<div id="${id}" data-composition-id="${id}" data-composition-src="compositions/${id}.html" `
    + `data-start="${round(start)}" data-duration="${round(duration)}" data-track-index="${track}" data-track-kind="${kind}" `
    + `data-width="${project.width}" data-height="${project.height}" style="z-index: ${layer}"></div>`
  return { file, mount, mounted: project.html.includes(`data-composition-id="${id}"`) }
}

/** Runs a builder and turns bad input into one readable line instead of a stack trace. */
export async function runTool(name, commands) {
  const [command, ...args] = process.argv.slice(2)
  try {
    if (!commands[command]) throw new UserError(`Usage: ${name} <${Object.keys(commands).join('|')}> [options]`)
    await commands[command](args)
  } catch (error) {
    if (!(error instanceof UserError) && error.code !== 'ERR_PARSE_ARGS_UNKNOWN_OPTION') throw error
    console.error(`${name}: ${error.message}`)
    process.exitCode = 1
  }
}
