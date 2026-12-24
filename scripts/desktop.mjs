import { spawnSync } from 'node:child_process'
import { statSync } from 'node:fs'
import { join, resolve } from 'node:path'

const file = name => statSync(name, { throwIfNoEntry: false })?.isFile()

export function desktopReady(executable, archive) {
  const binary = statSync(executable, { throwIfNoEntry: false })
  const resources = statSync(archive, { throwIfNoEntry: false })
  return Boolean(binary?.isFile() && binary.size > 0 && (process.platform === 'win32' || (binary.mode & 0o111))
    && resources?.isFile() && resources.size > 0)
}

// The CLI handles project registration, background preview locks and catch-up history.
// Keep its JSON off stdout so render --json remains machine-readable.
function openProject(cli, dir, desktop) {
  if (!desktop) {
    console.error('HyperFrames desktop is missing or incomplete. Run setup, then retry review:', dir)
    return 1
  }
  const result = spawnSync(process.execPath, [cli, 'open', dir, '--json'], {
    encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'inherit']
  })
  let info
  try { info = JSON.parse(result.stdout) } catch { /* CLI may fail before producing JSON */ }
  // A freshly unpacked ~/Applications bundle may not be registered by Launch Services yet.
  if (process.platform === 'darwin' && ['not-installed', 'open-failed'].includes(info?.reason)
      && info.preview?.state !== 'left-running') {
    const app = resolve(desktop, '../../..')
    if (spawnSync('/usr/bin/open', ['-a', app, dir]).status === 0) {
      console.error('HyperFrames desktop requested:', dir)
      return 0
    }
  }
  if (result.status !== 0 || !info?.opened || info.preview?.state === 'left-running') {
    console.error('Desktop handoff incomplete:', dir, result.error?.message || result.stdout)
    return 1
  }
  console.error('HyperFrames desktop requested:', dir)
  return 0
}

export function runHyperFrames(cli, args, desktop) {
  const [action, ...rest] = args
  const help = rest.some(arg => ['--help', '-h', '--version'].includes(arg))
  const review = action === 'review'
  // Preserve explicit preview management/inspection commands for diagnostics.
  const diagnostics = ['--status', '--list', '--stop', '--kill-all', '--selection', '--context']
  const preview = action === 'preview' && !help && !rest.some(arg => diagnostics.includes(arg))
  if (review || preview) {
    const valueFlags = ['--port', '--browser-path', '--user-data-dir', '--remote-debugging-port']
    const dirs = review ? rest : rest.filter((arg, i) => !arg.startsWith('-') && !valueFlags.includes(rest[i - 1]))
    if (dirs.length > 1 || dirs[0]?.startsWith('-')) {
      console.error('Usage: --run hyperframes review [project-directory]')
      return 1
    }
    return openProject(cli, resolve(dirs[0] || '.'), desktop)
  }
  const result = spawnSync(process.execPath, [cli, ...args], { stdio: 'inherit', windowsHide: true })
  if (result.error) console.error(result.error.message)
  if (result.status !== 0 || action !== 'render' || help) return result.status ?? 1
  // Render accepts a project before or after options. The output MP4 is never the editor input.
  const dir = rest.find(arg => !arg.startsWith('-') && file(join(arg, 'index.html')))
  const status = openProject(cli, resolve(dir || '.'), desktop)
  if (status) console.error('Render succeeded. Retry review only, without rendering again.')
  return status
}
