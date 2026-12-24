import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, symlinkSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { autoUpdate } from '../scripts/auto-update.mjs'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const manifest = files => JSON.stringify(Object.fromEntries(Object.entries(files).map(([n,b]) => [n,sha(b)])))
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'buyer workflow '))
  t.after(() => rmSync(root, {recursive:true, force:true}))
  const write = (name,data) => writeFileSync(join(root,name),data)
  const read = name => readFileSync(join(root,name),'utf8')
  for (const folder of ['scripts','projects','exports','inbox','presets']) mkdirSync(join(root,folder))
  const files = {'scripts/setup.mjs':'old','scripts/auto-update.mjs':'updater','README.md':'guide'}
  for (const [n,data] of Object.entries(files)) write(n,data)
  write('workflow-manifest.json',manifest(files))
  write('.workflow-access','a'.repeat(36)+'.'+'a'.repeat(64))
  const serve = next => async (url,options) => {
    assert.equal(new URL(url).host,'claudeworkflow.kariemhanafy.com')
    const bytes = manifest(next)
    if (options.headers['If-None-Match'] === '"'+sha(bytes)+'"') return new Response(null,{status:304})
    return Response.json({version:'test', digest:sha(bytes),manifest:Buffer.from(bytes).toString('base64'),
      files:Object.fromEntries(Object.entries(next).map(([n,d]) => [n, Buffer.from(d).toString('base64')]))})
  }
  return {write,read,root,files,serve}
}

test('update once per revision, preserve local materials and skip when offline',async t=>{
  const {root,write,read,files,serve} = fixture(t)
  const personal = ['projects/a','inbox/a','exports/a','presets/a']
  for (const n of personal) write(n,'personal')
  delete files['README.md']
  const next = serve({...files,'scripts/setup.mjs':'next','docs/notice.md':'new'})
  assert.equal(await autoUpdate(root,next),true)
  assert.equal(read('scripts/setup.mjs'),'next')
  assert.equal(read('docs/notice.md'),'new')
  assert.equal(existsSync(join(root,'README.md')),false)
  assert.equal(await autoUpdate(root,next),false)
  assert.equal(await autoUpdate(root,async()=>{throw Error('offline')}),false)
  assert.equal(read('scripts/setup.mjs'),'next')
  for (const n of personal) assert.equal(read(n),'personal')
})
test('modified files, protected folders, traversal and symlinks block the whole update',async t=>{
  const {root,read,write,files,serve}=fixture(t)
  write('README.md','mine')
  symlinkSync(join(root,'projects'),join(root,'docs'),'dir')
  for (const n of ['README.md','projects/a','scripts/../exports/file','docs/file']) {
    assert.equal(await autoUpdate(root,serve({...files,'scripts/setup.mjs':'next',[n]:'change'})),false)
    assert.equal(read('scripts/setup.mjs'),'old')
    assert.equal(read('README.md'),'mine')
  }
})
test('invalid bytes, network errors and revoked licenses leave disk untouched',async t=>{
  const {root,read,files,serve}=fixture(t)
  const bad=async(...args)=>{
    const payload=await (await serve({...files,'scripts/setup.mjs':'new'})(...args)).json()
    payload.files['scripts/setup.mjs']=''
    return Response.json(payload)
  }
  for (const request of [bad,async()=>new Response(null,{status:401})]) {
    assert.equal(await autoUpdate(root,request),false)
    assert.equal(read('scripts/setup.mjs'),'old')
  }
})
