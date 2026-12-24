// Rebuilds the numbered picker people choose a style from: node maintain/styles-preview.mjs
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { allGuides, root } from './guides.mjs'

const COLUMNS = 7
const TILE = 206
const styles = allGuides().find(guide => guide.id === 'video-styles').looks
  .map(look => ({ ...look, picture: join(root, `maintain/pdf-art/video-styles-${look.number}.jpg`) })).filter(look => existsSync(look.picture))
const [width, height] = [COLUMNS * (TILE + 10) + 10, Math.ceil(styles.length / COLUMNS) * 372 + 10]
const url = path => pathToFileURL(path).href
const html = `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>
@font-face { font-family: Rubik; src: url("${url(join(root, 'references/fonts/rubik.woff2'))}"); font-weight: 300 900; }
body { margin: 0; padding: 10px; width: ${width - 20}px; background: #0c0f12; color: #fff; font-family: Rubik; display: grid; grid-template-columns: repeat(${COLUMNS}, ${TILE}px); gap: 10px; }
img { width: 100%; height: 306px; object-fit: cover; object-position: 50% 30%; border-radius: 12px; display: block; } .wide img { object-view-box: inset(3% 12% 22% 60%); }
p { margin: 8px 0 0; height: 48px; display: flex; gap: 8px; align-items: center; font-size: 21px; font-weight: 700; line-height: 1.1; } b { flex: none; width: 38px; height: 38px; border-radius: 50%; background: #ffd43b; color: #111; display: grid; place-items: center; font-weight: 900; font-size: 20px; }
</style>${styles.map(look => `<div${look.number === 5 ? ' class="wide"' : ''}><img src="${url(look.picture)}" alt=""><p><b>${look.number}</b>${look.name}</p></div>`).join('')}</html>`

const run = (program, args) => {
  const result = spawnSync(program, args, { encoding: 'utf8' })
  if (result.status !== 0) throw new Error(result.stderr || result.error?.message)
  return result.stdout
}
const temp = mkdtempSync(join(tmpdir(), 'styles-preview-'))
const browser = run('bash', [join(root, 'setup.sh'), '--run', 'hyperframes', 'browser', 'path']).trim().split('\n').at(-1)
writeFileSync(join(temp, 'page.html'), html)
run(browser, ['--headless', '--disable-gpu', '--allow-file-access-from-files', '--hide-scrollbars', `--window-size=${width},${height}`,
  '--virtual-time-budget=4000', `--screenshot=${join(temp, 'page.png')}`, url(join(temp, 'page.html'))])
const target = join(root, 'skills/video-styles/preview.jpg')
run('ffmpeg', ['-v', 'error', '-y', '-i', join(temp, 'page.png'), '-q:v', '16', target])
rmSync(temp, { recursive: true, force: true })
console.log(`${styles.length} styles, ${Math.round(statSync(target).size / 1024)} KB`)
