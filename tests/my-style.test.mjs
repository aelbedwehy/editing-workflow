import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { checkLook, contrast } from '../scripts/look.mjs'
import {
  buildThreeLooks, colorDistance, ensureContrast, extractColorsFromBuffers, hexToRgb,
  normalizeHex, pickStudyTimes, presetsHome, slugOf,
} from '../skills/my-style/style.mjs'

const ROOT = resolve(fileURLToPath(new URL('../', import.meta.url)))
const STYLE_CLI = fileURLToPath(new URL('../skills/my-style/style.mjs', import.meta.url))
const CAPTIONS_CLI = fileURLToPath(new URL('../skills/captions/captions.mjs', import.meta.url))
const BOARD_CLI = fileURLToPath(new URL('../skills/explain-board/board.mjs', import.meta.url))
const VOX_CLI = fileURLToPath(new URL('../skills/video-styles/vox.mjs', import.meta.url))
const THUMB_CLI = fileURLToPath(new URL('../skills/thumbnail/thumb.mjs', import.meta.url))
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0

function runNode(script, args, { cwd, env } = {}) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd, encoding: 'utf8', windowsHide: true,
    env: { ...process.env, ...env },
  })
}

function rgbaBlock(entries) {
  const total = entries.reduce((sum, [, count]) => sum + count, 0)
  const buf = Buffer.alloc(total * 4)
  let offset = 0
  for (const [hex, count, alpha = 255] of entries) {
    const [r, g, b] = hexToRgb(hex)
    for (let i = 0; i < count; i++) {
      buf[offset++] = r
      buf[offset++] = g
      buf[offset++] = b
      buf[offset++] = alpha
    }
  }
  return buf
}

test('color extraction ignores white, black, grey and transparent pixels and reports true shares', () => {
  const buf = rgbaBlock([
    ['#FFFFFF', 500, 255],
    ['#000000', 400, 255],
    ['#808080', 400, 255],
    ['#FF00FF', 300, 0],
    ['#1B8A7A', 150, 255],
    ['#E4572E', 50, 255],
  ])
  const found = extractColorsFromBuffers([buf], { max: 5 })
  assert.equal(found.length, 2)
  assert.equal(found[0].hex, '#1B8A7A')
  assert.equal(found[0].share, 75)
  assert.equal(found[1].hex, '#E4572E')
  assert.equal(found[1].share, 25)
  assert.equal(found.reduce((sum, item) => sum + item.share, 0), 100)
})

test('style colors extracts real hexes from an FFmpeg-generated logo and an SVG logo', { skip: !hasFfmpeg && 'ffmpeg missing' }, t => {
  const dir = mkdtempSync(join(tmpdir(), 'mystyle-colors-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const logo = join(dir, 'logo.png')
  const mk = spawnSync('ffmpeg', [
    '-v', 'error', '-nostdin', '-y', '-f', 'lavfi', '-i', 'color=c=#FFFFFF:s=240x240',
    '-vf', 'drawbox=x=20:y=20:w=120:h=200:color=#1B8A7A:t=fill,drawbox=x=150:y=20:w=60:h=200:color=#E4572E:t=fill',
    '-frames:v', '1', logo,
  ], { encoding: 'utf8' })
  assert.equal(mk.status, 0, mk.stderr)

  const res = runNode(STYLE_CLI, ['colors', logo, '--json'])
  assert.equal(res.status, 0, res.stderr)
  const { colors } = JSON.parse(res.stdout)
  assert.equal(colors.length, 2)
  assert.ok(colors[0].share >= 60 && colors[0].share <= 72, `expected ~67%, got ${colors[0].share}`)
  assert.ok(colors[1].share >= 28 && colors[1].share <= 40, `expected ~33%, got ${colors[1].share}`)

  const svg = join(dir, 'mark.svg')
  writeFileSync(svg, '<svg><rect fill="#ffffff"/><circle fill="#2563EB"/><circle fill="#2563EB"/><path stroke="#F59E0B"/></svg>')
  const svgRes = runNode(STYLE_CLI, ['colors', svg, '--json'])
  assert.equal(svgRes.status, 0, svgRes.stderr)
  const svgColors = JSON.parse(svgRes.stdout).colors
  assert.deepEqual(svgColors.map(c => c.hex), ['#2563EB', '#F59E0B'])
})

test('buildThreeLooks produces three distinct, contrast-passing looks for every mood and colour seed', () => {
  const cases = [
    {},
    { colors: ['#1B8A7A'] },
    { colors: ['#1B8A7A', '#E4572E'] },
    { colors: ['#FFD23F'], mood: 'calm' },
    { colors: ['#111827'], mood: 'bold' },
    { colors: ['#C2410C', '#0F766E'], mood: 'warm' },
  ]
  for (const input of cases) {
    const looks = buildThreeLooks(input)
    assert.equal(looks.length, 3)
    assert.equal(new Set(looks.map(l => l.title)).size, 3)
    assert.equal(new Set(looks.map(l => l.captions.style)).size, 3)
    assert.equal(new Set(looks.map(l => l.board.theme)).size, 3)
    for (const look of looks) {
      checkLook(look)
      assert.ok(contrast(look.colors.ink, look.colors.bg) >= 7, `${look.title}: ink on bg`)
      assert.ok(contrast(look.colors.ink, look.colors.panel) >= 7, `${look.title}: ink on panel`)
      assert.ok(contrast(look.colors.soft, look.colors.bg) >= 4.5, `${look.title}: soft on bg`)
      assert.ok(contrast(look.colors.soft, look.colors.panel) >= 4.5, `${look.title}: soft on panel`)
      assert.ok(contrast(look.colors.accent, look.colors.bg) >= 4.5, `${look.title}: accent on bg`)
      assert.ok(contrast(look.colors.accent, look.colors.panel) >= 4.5, `${look.title}: accent on panel`)
      assert.ok(contrast(look.thumbnail.accentInk, look.thumbnail.accent) >= 4.5, `${look.title}: thumb accentInk`)
      const capBg = look.captions.style === 'paper-strip' ? '#F5ECDB' : '#0b0c0f'
      assert.ok(contrast(look.captions.ink, capBg) >= 7, `${look.title}: caption ink`)
      const capAccentSurface = look.captions.style === 'paper-strip' ? '#1C1A17' : '#0b1014'
      assert.ok(contrast(look.captions.accent, capAccentSurface) >= 4.5, `${look.title}: caption accent`)
      const boardBg = look.board.theme === 'chalk' ? '#1E3A2C' : look.board.theme === 'notebook' ? '#F8F2E2' : '#F5F6F8'
      assert.ok(contrast(look.board.accent, boardBg) >= 4.5, `${look.title}: board accent`)
    }
  }
  assert.throws(() => buildThreeLooks({ mood: 'neon' }), /calm, bold, warm/)
  assert.throws(() => normalizeHex('not-a-color'), /hex colour/)
  assert.ok(contrast(ensureContrast('#888888', '#FFFFFF', 4.5), '#FFFFFF') >= 4.5)
})

test('style study measures cuts, length and colours on a multi-cut video and a still picture', { skip: !hasFfmpeg && 'ffmpeg missing' }, t => {
  const dir = mkdtempSync(join(tmpdir(), 'mystyle-study-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const vid = join(dir, 'sample.mp4')
  const mk = spawnSync('ffmpeg', [
    '-v', 'error', '-nostdin', '-y',
    '-f', 'lavfi', '-i', 'color=c=#1E3A8A:s=240x320:d=1.5',
    '-f', 'lavfi', '-i', 'color=c=#E4572E:s=240x320:d=1.5',
    '-f', 'lavfi', '-i', 'color=c=#147D64:s=240x320:d=1.5',
    '-filter_complex', '[0:v][1:v][2:v]concat=n=3:v=1:a=0[v]', '-map', '[v]', '-r', '24', vid,
  ], { encoding: 'utf8' })
  assert.equal(mk.status, 0, mk.stderr)

  const outVid = join(dir, 'out-vid')
  // Run with EDITING_WORKFLOW_CLI unset to exercise the offline FFmpeg tile fallback too.
  const res = runNode(STYLE_CLI, ['study', vid, '-o', outVid], { env: { EDITING_WORKFLOW_CLI: '', EDITING_PRESETS_HOME: join(dir, 'presets') } })
  assert.equal(res.status, 0, res.stderr)
  const report = JSON.parse(res.stdout)
  assert.equal(report.kind, 'video')
  assert.equal(report.cuts, 2)
  assert.ok(report.duration >= 4.2 && report.duration <= 5.0)
  assert.ok(report.secondsPerCut >= 1.3 && report.secondsPerCut <= 1.8)
  assert.equal(report.colors.length, 3)
  assert.ok(existsSync(report.sheet))
  assert.ok(statSync(report.sheet).size > 500)

  const pic = join(dir, 'ref.png')
  spawnSync('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-f', 'lavfi', '-i', 'color=c=#2563EB:s=200x200', '-frames:v', '1', pic])
  const picRes = runNode(STYLE_CLI, ['study', pic, '-o', join(dir, 'out-pic')], { env: { EDITING_WORKFLOW_CLI: '', EDITING_PRESETS_HOME: join(dir, 'presets') } })
  assert.equal(picRes.status, 0, picRes.stderr)
  const picReport = JSON.parse(picRes.stdout)
  assert.equal(picReport.kind, 'picture')
  assert.ok(colorDistance(hexToRgb(picReport.colors[0].hex), hexToRgb('#2563EB')) < 15, `got ${picReport.colors[0].hex}`)
  assert.ok(existsSync(picReport.sheet))

  const times = pickStudyTimes(20, [2.0, 2.1, 6.5, 11.2, 16.0], 8)
  assert.ok(times.length >= 4 && times.every((val, i) => !i || val > times[i - 1]))
})

test('personal library refuses the workflow folder and runs save, list, edit, use end to end', t => {
  const dir = mkdtempSync(join(tmpdir(), 'mystyle-lib-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const presets = join(dir, 'presets')
  const project = join(dir, 'proj')
  mkdirSync(join(presets, '.drafts'), { recursive: true })
  mkdirSync(project, { recursive: true })

  // Never allow saving inside the workflow folder.
  const prev = process.env.EDITING_PRESETS_HOME
  try {
    process.env.EDITING_PRESETS_HOME = join(ROOT, 'skills')
    assert.throws(() => presetsHome(), /cannot live inside the workflow folder/)
    process.env.EDITING_PRESETS_HOME = ROOT
    assert.throws(() => presetsHome(), /cannot live inside the workflow folder/)
  } finally {
    if (prev === undefined) delete process.env.EDITING_PRESETS_HOME
    else process.env.EDITING_PRESETS_HOME = prev
  }

  assert.match(slugOf('طارق السعدني'), /^[a-z0-9-]+$/)
  assert.equal(slugOf('Work Channel 01'), 'work-channel-01')
  assert.match(slugOf('سارة'), /a$/)

  // Seed a draft looks.json and a fake logo file, then exercise save -> list -> edit -> use.
  const logo = join(dir, 'brand.png')
  writeFileSync(logo, 'fake-png-bytes')
  const looks = buildThreeLooks({ colors: ['#1B8A7A', '#E4572E'], name: 'طارق' })
  writeFileSync(join(presets, '.drafts', 'looks.json'), JSON.stringify({ name: 'طارق', job: 'مدرب جيم', logo, looks }, null, 1))

  const env = { EDITING_PRESETS_HOME: presets }
  const saved = runNode(STYLE_CLI, ['save', '2', '--as', 'طارق السعدني', '--who', 'مدرب جيم', '--audience', 'مبتدئين'], { env })
  assert.equal(saved.status, 0, saved.stderr)
  const saveOut = JSON.parse(saved.stdout)
  assert.ok(existsSync(saveOut.look))
  assert.ok(existsSync(saveOut.module))
  assert.ok(existsSync(saveOut.logo))
  const modText = readFileSync(saveOut.module, 'utf8')
  assert.match(modText, /مدرب جيم/)
  assert.match(modText, /مبتدئين/)
  assert.match(modText, /What stays fixed/)
  assert.match(modText, /What changes from video to video/)

  const listed = runNode(STYLE_CLI, ['list', '--json'], { env })
  assert.equal(listed.status, 0, listed.stderr)
  assert.equal(JSON.parse(listed.stdout).styles.length, 1)

  const edited = runNode(STYLE_CLI, [
    'edit', 'طارق السعدني', 'accent=#2563EB', 'captions=word-pop', 'y=1060', 'size=0.9', 'board=white',
    '--note', 'خلّي الكلام أهدى',
  ], { env })
  assert.equal(edited.status, 0, edited.stderr)
  const editedLook = JSON.parse(readFileSync(saveOut.look, 'utf8'))
  assert.equal(editedLook.colors.accent, '#2563EB')
  assert.equal(editedLook.captions.style, 'word-pop')
  assert.equal(editedLook.captions.y, 1060)
  assert.equal(editedLook.captions.size, 0.9)
  assert.equal(editedLook.board.theme, 'white')
  assert.match(readFileSync(saveOut.module, 'utf8'), /«خلّي الكلام أهدى»/)

  const used = runNode(STYLE_CLI, ['use', 'طارق السعدني', '--project', project], { env })
  assert.equal(used.status, 0, used.stderr)
  assert.ok(existsSync(join(project, 'look.json')))
  assert.ok(existsSync(join(project, 'assets', 'logo.png')))
  assert.equal(JSON.parse(readFileSync(join(project, 'look.json'), 'utf8')).colors.accent, '#2563EB')
})

test('captions, board, vox and thumb obey look.json when flags are omitted, and explicit flags still win', { skip: !hasFfmpeg && 'ffmpeg missing' }, t => {
  const dir = mkdtempSync(join(tmpdir(), 'mystyle-builders-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const presets = join(dir, 'presets')
  const project = join(dir, 'proj')
  mkdirSync(join(presets, 'modules', 'demo'), { recursive: true })
  mkdirSync(project, { recursive: true })

  const look = {
    name: 'ديمو',
    slug: 'demo',
    display: 'lalezar',
    body: 'readex',
    colors: { bg: '#10141C', panel: '#1A202D', ink: '#F7F8FA', soft: '#B0B8C8', accent: '#E4572E', accent2: '#38BDF8' },
    captions: { style: 'word-pop', accent: '#FF7A52', ink: '#FFF8EC', y: 1080, size: 0.85 },
    board: { theme: 'chalk', accent: '#7DD3FC' },
    thumbnail: { layout: 'full', theme: 'dark', accent: '#FF7A52', accentInk: '#101214', font: 'lalezar' },
  }
  writeFileSync(join(presets, 'modules', 'demo', 'look.json'), JSON.stringify(look, null, 1))
  writeFileSync(join(project, 'look.json'), JSON.stringify(look, null, 1))
  writeFileSync(join(project, 'index.html'), '<div id="root" data-composition-id="main" data-duration="12" data-width="1080" data-height="1920"></div>')
  writeFileSync(join(project, 'words.json'), JSON.stringify({
    words: [
      { text: 'ابدأ', start: 0.2, end: 0.6 },
      { text: 'في', start: 0.6, end: 0.9 },
      { text: '3', start: 0.9, end: 1.3 },
      { text: 'خطوات', start: 1.3, end: 1.9 },
    ],
  }))

  // 1. captions.mjs without --style, --accent, --y obeys look.json
  const capRes = runNode(CAPTIONS_CLI, ['build', 'words.json', '--project', project], { cwd: project })
  assert.equal(capRes.status, 0, capRes.stderr)
  assert.equal(JSON.parse(capRes.stdout).style, 'word-pop')
  const capHtml = readFileSync(join(project, 'compositions', 'captions.html'), 'utf8')
  assert.ok(capHtml.includes('#FF7A52'), 'captions accent from look.json')
  assert.ok(capHtml.includes('#FFF8EC'), 'captions ink from look.json')
  assert.ok(capHtml.includes('top: 1080px'), 'captions y from look.json')

  // Explicit --style and --accent win over look.json
  const capOverride = runNode(CAPTIONS_CLI, ['build', 'words.json', '--project', project, '--style', 'word-highlight', '--accent', '#22D3EE'], { cwd: project })
  assert.equal(capOverride.status, 0, capOverride.stderr)
  assert.equal(JSON.parse(capOverride.stdout).style, 'word-highlight')
  assert.ok(readFileSync(join(project, 'compositions', 'captions.html'), 'utf8').includes('#22D3EE'))

  // A light-panel look.json with dark colors.ink and no captions.ink keeps light ink on dark-pill captions.
  const darkInkProj = join(dir, 'dark-ink-proj')
  mkdirSync(darkInkProj, { recursive: true })
  writeFileSync(join(darkInkProj, 'index.html'), '<div id="root" data-composition-id="main" data-duration="5" data-width="1080" data-height="1920"></div>')
  writeFileSync(join(darkInkProj, 'words.json'), readFileSync(join(project, 'words.json')))
  writeFileSync(join(darkInkProj, 'look.json'), JSON.stringify({ colors: { panel: '#FFFFFF', ink: '#14171C', accent: '#11796A' }, captions: { style: 'word-highlight' } }))
  const capSafe = runNode(CAPTIONS_CLI, ['build', 'words.json', '--project', darkInkProj], { cwd: darkInkProj })
  assert.equal(capSafe.status, 0, capSafe.stderr)
  assert.ok(readFileSync(join(darkInkProj, 'compositions', 'captions.html'), 'utf8').includes('#FFFFFF'), 'keeps readable white ink on dark caption pill')

  // 2. board.mjs without theme/accent obeys look.json
  writeFileSync(join(project, 'board.json'), JSON.stringify({ layout: 'full', kind: 'steps', items: [{ text: 'أول خطوة', at: 1 }, { text: 'تاني خطوة', at: 3 }] }))
  const boardRes = runNode(BOARD_CLI, ['build', 'board.json', '--project', project], { cwd: project })
  assert.equal(boardRes.status, 0, boardRes.stderr)
  const boardHtml = readFileSync(join(project, 'compositions', 'board.html'), 'utf8')
  assert.ok(boardHtml.includes('t-chalk'), 'board theme from look.json')
  assert.ok(boardHtml.includes('#7DD3FC'), 'board accent from look.json')

  // Explicit theme/accent in board.json wins over look.json
  writeFileSync(join(project, 'board-own.json'), JSON.stringify({ theme: 'notebook', accent: '#14773F', layout: 'full', kind: 'steps', items: [{ text: 'أول', at: 1 }, { text: 'تاني', at: 3 }] }))
  const boardOwn = runNode(BOARD_CLI, ['build', 'board-own.json', '--project', project], { cwd: project })
  assert.equal(boardOwn.status, 0, boardOwn.stderr)
  const boardOwnHtml = readFileSync(join(project, 'compositions', 'board.html'), 'utf8')
  assert.ok(boardOwnHtml.includes('t-notebook') && boardOwnHtml.includes('#14773F'))

  // 3. vox.mjs obeys look.json accent
  writeFileSync(join(project, 'vox.json'), JSON.stringify({ scenes: [{ type: 'number', at: 0, duration: 3, value: '3', unit: 'خطوات' }] }))
  const voxRes = runNode(VOX_CLI, ['build', 'vox.json', '--project', project], { cwd: project })
  assert.equal(voxRes.status, 0, voxRes.stderr)
  const voxHtml = readFileSync(join(project, 'compositions', 'vox-01.html'), 'utf8')
  assert.ok(voxHtml.includes('#E4572E'), 'vox accent from look.json')

  // 4. thumb.mjs --look rejects unknown look with one readable line (no stack trace)
  const pic = join(dir, 'pic.png')
  spawnSync('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-f', 'lavfi', '-i', 'color=c=#223344:s=640x360', '-frames:v', '1', pic])
  const badLook = runNode(THUMB_CLI, ['make', pic, '--title', 'تجربة سريعة', '--look', 'does-not-exist'], { env: { EDITING_PRESETS_HOME: presets } })
  assert.equal(badLook.status, 1)
  assert.match(badLook.stderr, /Look not found/)
  assert.ok(!badLook.stderr.includes('at '), 'no stack trace')

  // Verify --look applies accent and font when the HyperFrames CLI is present, and explicit flags override it.
  const runtimeCli = process.env.EDITING_WORKFLOW_CLI || join(process.env.HOME || '', 'Library', 'Application Support', 'Editing Workflow', 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs')
  if (existsSync(runtimeCli)) {
    const thumbProj = join(dir, 'thumb-proj')
    const thumbOut = join(dir, 'thumb-out')
    const okLook = runNode(THUMB_CLI, [
      'make', pic, '--title', 'تجربة سريعة', '--look', 'demo', '--layout', 'full', '--size', 'youtube',
      '--face', '50,35', '--project', thumbProj, '-o', thumbOut,
    ], { env: { EDITING_PRESETS_HOME: presets, EDITING_WORKFLOW_CLI: runtimeCli } })
    assert.equal(okLook.status, 0, okLook.stderr)
    const coverHtml = readFileSync(join(thumbProj, 'youtube', 'compositions', 'cover.html'), 'utf8')
    assert.ok(coverHtml.includes('#FF7A52'), 'thumb --look accent applied')
    assert.ok(coverHtml.includes('"Lalezar"'), 'thumb --look font applied')

    // --look also accepts a direct path to look.json, and explicit --accent/--font win.
    const thumbProj2 = join(dir, 'thumb-proj-2')
    const okOverride = runNode(THUMB_CLI, [
      'make', pic, '--title', 'تجربة سريعة', '--look', join(project, 'look.json'), '--layout', 'full',
      '--size', 'youtube', '--face', '50,35', '--accent', '#22D3EE', '--font', 'rubik',
      '--project', thumbProj2, '-o', thumbOut,
    ], { env: { EDITING_PRESETS_HOME: presets, EDITING_WORKFLOW_CLI: runtimeCli } })
    assert.equal(okOverride.status, 0, okOverride.stderr)
    const coverHtml2 = readFileSync(join(thumbProj2, 'youtube', 'compositions', 'cover.html'), 'utf8')
    assert.ok(coverHtml2.includes('#22D3EE'), 'explicit --accent wins over --look')
    assert.ok(coverHtml2.includes('"Rubik"'), 'explicit --font wins over --look')
  }
})

test('SKILL.md stays under 100 lines with valid links, and PDF art ships at 1200px under 200 KB', () => {
  const skillFile = join(ROOT, 'skills', 'my-style', 'SKILL.md')
  const text = readFileSync(skillFile, 'utf8')
  assert.ok(text.startsWith('---\nname: my-style\n'), 'frontmatter preserved')
  assert.ok(text.trimEnd().split('\n').length < 100, `SKILL.md has ${text.trimEnd().split('\n').length} lines`)
  for (const [, target] of text.replace(/```[\s\S]*?```/g, '').matchAll(/\]\(([^)#]+)\)/g)) {
    assert.ok(existsSync(resolve(dirname(skillFile), target)), `broken link: ${target}`)
  }
  const art = join(ROOT, 'maintain', 'pdf-art', 'my-style.jpg')
  assert.ok(existsSync(art), 'maintain/pdf-art/my-style.jpg exists')
  assert.ok(statSync(art).size < 200_000, `PDF art too big: ${statSync(art).size}`)
  if (hasFfmpeg) {
    const dim = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width', '-of', 'csv=p=0', art], { encoding: 'utf8' })
    assert.equal(dim.stdout.trim(), '1200')
  }
})
