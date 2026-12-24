import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { desktopReady, runHyperFrames } from '../scripts/desktop.mjs'

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'desktop test '))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const cli = join(dir, 'fixture.mjs')
  const log = join(dir, 'calls')
  writeFileSync(log, '')
  writeFileSync(join(dir, 'index.html'), '<html></html>')
  writeFileSync(cli, `
    import {appendFileSync} from 'node:fs'
    const args = process.argv.slice(2)
    appendFileSync(${JSON.stringify(log)}, JSON.stringify(args)+'\\n')
    if (args[0] === 'open') console.log(JSON.stringify({opened:true}))
    if (args.includes('--fail')) process.exitCode = 7
  `)
  return {dir, cli, calls: () => readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map(a => JSON.parse(a))}
}

test('review and legacy previews launch desktop, preserving spaces', t => {
  const {dir, cli, calls} = fixture(t)
  runHyperFrames(cli, ['review', dir], true)
  runHyperFrames(cli, ['preview', '--port', '3030', dir, '--background', '--no-open'], true)
  runHyperFrames(cli, ['preview', '--status'], true)
  assert.deepEqual(calls(), [['open', dir, '--json'], ['open', dir, '--json'], ['preview', '--status']])
})
test('only a successful render reopens its source project', t => {
  const {dir, cli, calls} = fixture(t)
  const render = ['render', '-o', 'a film.mp4', dir]
  assert.equal(runHyperFrames(cli, render, true), 0)
  assert.equal(runHyperFrames(cli, ['render','--fail'], true), 7)
  runHyperFrames(cli, ['render','--help'], true)
  assert.deepEqual(calls(), [render, ['open', dir, '--json'], ['render','--fail'], ['render','--help']])
})
test('missing or broken app is never reported ready', t => {
  const {dir, cli, calls} = fixture(t)
  assert.equal(desktopReady(process.execPath,join(dir,'missing')),false)
  assert.equal(desktopReady(process.execPath,cli),true)
  assert.equal(runHyperFrames(cli, ['review',dir], undefined),1)
  assert.deepEqual(calls(),[])
  writeFileSync(cli, 'console.log(JSON.stringify({opened:false}))')
  assert.equal(runHyperFrames(cli, ['review',dir], true),1)
})
