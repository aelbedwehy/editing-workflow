import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { detectScenes } from './scenes.mjs'
import { grade, measure } from './look.mjs'
import { compare, digest, probe, render, sample } from './media.mjs'

const read = file => JSON.parse(readFileSync(file, 'utf8'))
const write = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2) + '\n', { flag: 'wx' })
const library = join(process.env.EDITING_PRESETS_HOME, 'colors')
const limits = { brightness: [-.2, .2], warmth: [-.2, .2], tint: [-.2, .2], contrast: [.5, 1.5], saturation: [.5, 1.5] }

function preset(name) {
  if (typeof name !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) throw new Error('Use a lowercase preset slug')
  return join(library, `${name}.json`)
}

function validate(look) {
  for (const [key, value] of Object.entries(look)) {
    if (key === 'reference' && value?.pixels > 0 && ['luma', 'rgb', 'wb', 'sat'].every(group =>
      value[group] && Object.values(value[group]).every(Number.isFinite))) continue
    if (!Object.hasOwn(limits, key) || !Number.isFinite(value) || value < limits[key][0] || value > limits[key][1]) {
      throw new Error(`Invalid look setting: ${key}`)
    }
  }
  return look
}

function creative(recipe) {
  const look = recipe.preset ? read(preset(recipe.preset)) : {}
  if (recipe.reference) look.reference = measure(sample(resolve(recipe.reference), process.cwd(), recipe.referenceTime))
  if (!recipe.reference && !recipe.preset && !recipe.description?.trim() && !Object.keys(recipe.look ?? {}).length) {
    throw new Error('Ask for a description, reference or preset first')
  }
  if (recipe.description && !recipe.look && !recipe.reference && !recipe.preset) throw new Error('Translate the description into look settings first')
  return validate({ ...look, ...recipe.look })
}

async function reviewId(dir) {
  const file = join(dir, 'review.json')
  const hash = createHash('sha256').update(await digest(file))
  for (const source of read(file).sources) {
    hash.update(await digest(source.input))
    if (source.lut) hash.update(await digest(join(dir, source.lut)))
    for (const scene of source.scenes) hash.update(await digest(join(dir, scene.image)))
  }
  return hash.digest('hex').slice(0, 20)
}

async function preview(recipe, dir) {
  const look = creative(recipe)
  if (!Array.isArray(recipe.sources) || !recipe.sources.length) throw new Error('Missing sources')
  mkdirSync(dir)
  const sources = []
  for (const [index, item] of recipe.sources.entries()) {
    const input = resolve(item.input)
    const { duration, fps, transfer } = probe(input)
    if (['smpte2084', 'arib-std-b67'].includes(transfer) && !item.lut) throw new Error('HDR requires an explicit conversion LUT or SDR source')
    const id = `clip-${index + 1}`
    const lut = item.lut ? `${id}.cube` : undefined
    if (lut) copyFileSync(resolve(item.lut), join(dir, lut))
    const base = lut ? `lut3d=file=${lut}` : 'null'
    console.error(`Analyzing ${index + 1}/${recipe.sources.length}: ${input}`)
    const cuts = item.cuts ?? await detectScenes(input, duration, fps)
    if (!Array.isArray(cuts)) throw new Error('Expected an array of cut times')
    for (const key of Object.keys(item.overrides ?? {})) {
      if (!/^[1-9]\d*$/.test(key) || Number(key) > cuts.length + 1) throw new Error(`Unknown scene: ${key}`)
    }
    const boundaries = [0, ...cuts, duration]
    const scenes = []
    for (const [number, start] of boundaries.slice(0, -1).entries()) {
      const end = boundaries[number + 1]
      if (!Number.isFinite(end) || end <= start) throw new Error('Cuts must increase inside the clip')
      const at = fraction => Math.min(start + (end - start) * fraction, Math.max(start, end - 1 / fps))
      const stats = measure(Buffer.concat([.2, .5, .8].map(fraction => sample(input, dir, at(fraction), base))))
      const settings = validate({ ...look, ...item.overrides?.[number + 1] })
      const scene = { start, end, time: at(.5), stats, settings, filter: grade(stats, settings), image: `${id}-scene-${number + 1}.png` }
      compare(input, dir, scene, `${base},${scene.filter}`)
      console.log(`${scene.image}  ${start.toFixed(3)}–${end.toFixed(3)}s`)
      scenes.push(scene)
    }
    sources.push({ input, id, lut, scenes })
  }
  write(join(dir, 'review.json'), { description: recipe.description, look, sources })
  console.log(`Before: left | After: right. STOP for approval. Review ID: ${await reviewId(dir)}`)
}

async function apply(dir, approval) {
  if (!approval || approval !== await reviewId(dir)) throw new Error('Missing approval or modified review. Preview again.')
  for (const [index, source] of read(join(dir, 'review.json')).sources.entries()) {
    const id = `clip-${index + 1}`
    const mixers = source.lut ? [`lut3d=file=${id}.cube`] : []
    const levels = []
    for (const [number, scene] of source.scenes.entries()) {
      const filter = grade(scene.stats, validate(scene.settings))
      if (filter !== scene.filter) throw new Error('Grade changed; preview again')
      const range = `gte(t,${scene.start})` + (number + 1 === source.scenes.length ? '' : `*lt(t,${scene.end})`)
      for (const part of filter.split(',')) {
        const group = part.startsWith('eq=') ? levels : mixers
        group.push(`${part}:enable='${range}'`)
      }
    }
    const graph = `${id}.filters`
    writeFileSync(join(dir, graph), [...mixers, ...levels].join(',\n'), { flag: 'wx' })
    render(source.input, dir, graph, `${id}-graded.mp4`)
    console.log(join(dir, `${id}-graded.mp4`))
  }
}

try {
  const [action, file, argument, approval] = process.argv.slice(2)
  if (action === 'preview' && argument) await preview(read(file), resolve(argument))
  else if (action === 'apply' && argument === '--approved') await apply(resolve(file), approval)
  else if (action === 'save' && argument) {
    const path = preset(argument)
    const look = creative(read(file))
    mkdirSync(library, { recursive: true })
    write(path, look)
    console.log(path)
  } else throw new Error('color preview <recipe.json> <new-dir> | apply <dir> --approved <review-id> | save <recipe.json> <slug>')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
