// Talking to the Gemini API: one request helper and one readable line for every way it can fail.
import { createHash } from 'node:crypto'
import http from 'node:http'
import https from 'node:https'
import { UserError } from '../../scripts/kit.mjs'

// The override is for tests. It only accepts this computer, so the key cannot be sent anywhere else.
const override = process.env.GEMINI_BASE_URL || ''
export const BASE = /^http:\/\/127\.0\.0\.1:\d+/.test(override) ? override : 'https://generativelanguage.googleapis.com/v1beta'

export const EXIT = { approval: 3, refused: 4, noCredit: 5, limit: 6, noAnswer: 7 }

/** `answered` is true when Google replied, so the request is known not to be running any more. */
export class Stop extends UserError {
  constructor(message, exit = 1, answered = true) {
    super(message)
    this.exit = exit
    this.answered = answered
  }
}

const BLOCKED = /^(safety|jailbreak|prohibited_content|blocklist|recitation|language|spii|content_blocked)$/i
const WAITS = [5, 10, 20, 40, 60]

/** Turns an error reply into what to tell the person, the exit code, and whether waiting would help. */
export function explain(status, reply, { paid = false, billed = false } = {}) {
  const error = reply?.error ?? {}
  const code = String(typeof error.code === 'string' ? error.code : error.status ?? '')
  const detail = String(error.message ?? '').replace(/\s+/g, ' ').slice(0, 300)
  const needsBilling = 'This needs billing: in AI Studio open the project, press "Set up billing" and add credit (usually $5 minimum). Speech stays free without it.'
  if (BLOCKED.test(code)) return { exit: EXIT.refused, message: `Google blocked this request (${code}). Change the wording or the picture; the same request will be blocked again.` }
  if (status === 402) return { exit: EXIT.noCredit, message: `No credit left on the Google project. Add credit in AI Studio, Billing. ${detail}` }
  if (/VERIFICATION_REQUIRED/i.test(`${code} ${detail}`)) return { exit: 1, message: 'Google wants this project verified: in AI Studio open Projects, press "Verify project" and scan the code with the phone.' }
  if (status === 401 || status === 403 || /api.?key/i.test(detail)) {
    if (paid && !billed && status === 403) return { exit: EXIT.noCredit, message: `${needsBilling} ${detail}` }
    return { exit: 1, message: `Google rejected the key (HTTP ${status}). A new key needs a minute before it works. Otherwise run "gemini key --change" and paste it again. ${detail}` }
  }
  if (status === 429) {
    // A free key asking for a paid model is told its quota is used up, or is zero.
    if (paid && !billed && /quota_exceeded|RESOURCE_EXHAUSTED|limit: 0\b|free.?tier/i.test(`${code} ${detail}`)) return { exit: EXIT.noCredit, message: `${needsBilling} ${detail}` }
    if (code === 'quota_exceeded' || /per ?day|daily/i.test(detail)) return { exit: EXIT.limit, message: `Today's limit is used up. It resets at midnight US Pacific time, about 10 am in Egypt. ${detail}` }
    return { exit: EXIT.limit, again: true, message: `Too many requests right now. Wait a minute and run it again. ${detail}` }
  }
  // A paid request is never sent twice on its own.
  if (status >= 500 || status === 408) return { exit: 1, again: !paid, message: `Google had a problem (HTTP ${status}). Try again later. ${detail}` }
  return { exit: 1, message: `Google refused the request (HTTP ${status} ${code}). ${detail}` }
}

// node:https instead of fetch: fetch gives up after 300 s without headers, and video can take longer.
function send(path, key, body, seconds) {
  const url = new URL(`${BASE}/${path}`)
  const payload = Buffer.from(JSON.stringify(body))
  return new Promise((resolve, reject) => {
    const request = (url.protocol === 'http:' ? http : https).request(url, {
      method: 'POST', signal: AbortSignal.timeout(seconds * 1000),
      headers: { 'Content-Type': 'application/json', 'Content-Length': payload.length, 'x-goog-api-key': key },
    }, response => {
      const chunks = []
      response.on('data', chunk => chunks.push(chunk))
      response.on('error', reject)
      response.on('end', () => resolve({ status: response.statusCode, retryAfter: Number(response.headers['retry-after']), text: Buffer.concat(chunks).toString('utf8') }))
    })
    request.on('error', reject)
    request.end(payload)
  })
}

const sleep = seconds => new Promise(done => setTimeout(done, seconds * 1000 * Number(process.env.GEMINI_WAIT_SCALE ?? 1)))

/** Long calls print a line now and then, so an agent's shell does not treat them as hung. */
export async function patiently(label, work) {
  const beat = setInterval(() => console.error(`${label}: still working...`), 15_000)
  try { return await work() } finally { clearInterval(beat) }
}

export async function interact(key, body, { paid = false, billed = false, seconds = 300 } = {}) {
  for (let attempt = 0; ; attempt++) {
    let answer
    try { answer = await send('interactions', key, body, seconds) }
    catch (error) {
      throw new Stop(`No answer from Google (${error.cause?.code ?? error.code ?? error.name}). Check the internet. `
        + (paid ? 'The request may have run and been charged: check usage in AI Studio before trying again.' : 'Then run it again.'), EXIT.noAnswer, false)
    }
    let reply = null
    try { reply = JSON.parse(answer.text) } catch { /* an HTML error page */ }
    if (answer.status < 300 && reply) return reply
    const failure = explain(answer.status, reply, { paid, billed })
    if (!failure.again || attempt >= WAITS.length) throw new Stop(failure.message.replaceAll(key, '***').trim(), failure.exit)
    const wait = answer.retryAfter || WAITS[attempt]
    console.error(`gemini: busy, waiting ${wait} s (try ${attempt + 2} of ${WAITS.length + 1})`)
    await sleep(wait)
  }
}

/** The last picture, sound or video in a reply. */
export function mediaIn(reply, type) {
  const blocks = (reply.steps ?? []).filter(step => step.type === 'model_output').flatMap(step => step.content ?? [])
  const found = blocks.filter(block => block.type === type && (block.data || block.uri)).at(-1)
  if (found) return found
  const said = blocks.map(block => block.text).filter(Boolean).join(' ').slice(0, 300)
  const code = reply.errors?.[0]?.code ?? reply.status ?? 'no reason given'
  throw new Stop(`No ${type} came back (${said || code}). It may still have been charged, so change something before asking again.`, EXIT.refused)
}

/** Waits for a generated video to be ready, then downloads it. Costs nothing, so it can be repeated. */
export async function download(key, uri, { minutes = 10 } = {}) {
  const id = /files\/([\w-]+)/.exec(uri)?.[1]
  if (!id) throw new Stop(`Google sent a video address this tool does not know: ${uri.slice(0, 120)}`)
  const get = async path => {
    let response
    try { response = await fetch(`${BASE}/${path}`, { headers: { 'x-goog-api-key': key }, signal: AbortSignal.timeout(280_000) }) }
    catch { throw new Stop('The video is made but the download broke. Run the same command again: it only downloads, at no cost.', EXIT.noAnswer, false) }
    if (!response.ok) throw new Stop(`The video could not be downloaded (HTTP ${response.status}). Run the same command again later; files stay about two days.`, 1, false)
    return response
  }
  const deadline = Date.now() + minutes * 60_000
  for (;;) {
    const state = (await (await get(`files/${id}`)).json()).state
    if (state === 'ACTIVE') break
    if (state === 'FAILED') throw new Stop('Google could not finish this video. Change the prompt before asking again.', EXIT.refused)
    if (Date.now() > deadline) throw new Stop('The video is still being prepared. Run the same command again in a few minutes: it only downloads.', EXIT.noAnswer, false)
    await sleep(5)
  }
  return Buffer.from(await (await get(`files/${id}:download?alt=media`)).arrayBuffer())
}

export const shortHash = (text, length = 8) => createHash('sha256').update(text).digest('hex').slice(0, length)
