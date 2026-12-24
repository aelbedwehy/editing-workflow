// The cover layouts: where the person and the title sit at 1280x720 and 1080x1920.
import { escapeHtml, round, UserError } from '../../scripts/kit.mjs'

export const SIZES = {
  youtube: { width: 1280, height: 720, file: 'youtube-1280x720' },
  vertical: { width: 1080, height: 1920, file: 'cover-1080x1920' },
}

// bg is [light, deep]; ink is the plain words; accent is the key word's block and accentInk its letters.
export const THEMES = {
  blue: { bg: ['#2B62E3', '#0A1747'], ink: '#FFFFFF', accent: '#FFD60A', accentInk: '#10131A' },
  red: { bg: ['#EC4A32', '#6E0F0A'], ink: '#FFFFFF', accent: '#FFD60A', accentInk: '#10131A' },
  green: { bg: ['#119C78', '#03362A'], ink: '#FFFFFF', accent: '#C9FF45', accentInk: '#0B1F18' },
  dark: { bg: ['#343A46', '#08090C'], ink: '#FFFFFF', accent: '#FF5436', accentInk: '#FFFFFF' },
  yellow: { bg: ['#FFE03A', '#F59F00'], ink: '#111216', accent: '#111216', accentInk: '#FFE03A' },
  cream: { bg: ['#FBF5E9', '#E6D7BB'], ink: '#17181C', accent: '#E0432A', accentInk: '#FFFFFF' },
}

export const LAYOUTS = {
  side: { needsPerson: true, theme: 'blue', title: 'الشخص مقصوص في ناحية والعنوان في الناحية التانية' },
  top: { needsPerson: true, theme: 'red', title: 'عنوان ضخم فوق والشخص تحته' },
  full: { needsPerson: false, theme: 'dark', accent: '#FFD60A', accentInk: '#10131A', title: 'الصورة كلها والعنوان على تدريج غامق' },
  strip: { needsPerson: false, theme: 'cream', title: 'الصورة كلها والعنوان على شرايط مقصوصة' },
}

// Title boxes. Vertical ones stay inside y 420-1250, which every Instagram crop (3:4, 4:5 and square) shows;
// wide ones stay above the bottom-right corner where YouTube prints the duration.
const BOXES = {
  side: { youtube: [580, 60, 650, 540], vertical: [120, 776, 840, 448] },
  top: { youtube: [50, 16, 1180, 370], vertical: [120, 320, 840, 510] },
  full: { youtube: [600, 90, 630, 500], vertical: [120, 776, 840, 448] },
  strip: { youtube: [610, 100, 620, 490], vertical: [120, 776, 840, 448] },
}

export function titleBox(layout, size, mirrored) {
  const [x, y, w, h] = BOXES[layout][size]
  return { x: mirrored ? SIZES[size].width - x - w : x, y, w, h }
}

/**
 * Up to four words; "|" forces a line break. The key words get their own, bigger line: the last word unless
 * named, and a number right before it comes along ("3 غلطات").
 */
export function splitTitle(title, key) {
  const rows = String(title ?? '').split('|').map(row => row.trim().split(/\s+/).filter(Boolean)).filter(row => row.length)
  const words = rows.flat()
  if (!words.length) throw new UserError('Give a title: --title "وشك طالع ضلمة؟"')
  if (words.length > 4) throw new UserError(`The title has ${words.length} words. Use at most 4: it has to be read on a phone.`)
  const bare = text => text.replace(/[^\p{L}\p{N}]/gu, '')
  let from = words.length - 1
  let length = 1
  if (key === '') length = 0
  else if (key !== undefined) {
    const wanted = key.trim().split(/\s+/).map(bare)
    from = words.findIndex((_, i) => wanted.every((word, n) => bare(words[i + n] ?? '') === word))
    if (from < 0) throw new UserError(`--key "${key}" is not in the title`)
    length = wanted.length
  }
  if (length && from > 0 && /^\p{N}+%?$/u.test(words[from - 1])) { from--; length++ }
  return { words, key: length ? [from, from + length] : null, forced: rows.length > 1 ? rows.map(row => row.length) : null }
}

/** Every way to lay the words out: the key words alone on their line, the others grouped in order. */
export function lineChoices({ words, key, forced }) {
  if (forced) {
    let from = 0
    return [forced.map(length => ({ words: words.slice(from, from + length), key: Boolean(key) && key[0] < (from += length) && key[1] > from - length }))]
  }
  const groups = list => !list.length ? [[]] : list.flatMap((_, i) =>
    groups(list.slice(i + 1)).map(rest => [{ words: list.slice(0, i + 1), key: false }, ...rest]))
  if (!key) return groups(words)
  const own = { words: words.slice(...key), key: true }
  return groups(words.slice(0, key[0])).flatMap(before => groups(words.slice(key[1])).map(after => [...before, own, ...after]))
}

/** Head position and size from a person cut-out's alpha mask (grey pixels, one byte each). */
export function headFromAlpha(mask, width, height) {
  const rows = []
  let left = width
  let right = 0
  let covered = 0
  for (let y = 0; y < height; y++) {
    let count = 0
    let sum = 0
    for (let x = 0; x < width; x++) {
      if (mask[y * width + x] < 128) continue
      count++
      sum += x
      if (x < left) left = x
      if (x > right) right = x
    }
    covered += count
    if (count > width * 0.02) rows.push({ y, count, mid: sum / count })
  }
  if (covered < width * height * 0.03 || !rows.length) return null
  const top = rows[0].y
  const bottom = rows.at(-1).y + 1
  const upper = rows.filter(row => row.y < top + (bottom - top) * 0.2)
  const widths = upper.map(row => row.count).sort((a, b) => a - b)
  // The widest tenth is left out: raised hands and shoulders are not the head.
  const headWidth = widths[Math.floor(widths.length * 0.85)]
  const head = Math.min(headWidth * 1.45, (bottom - top) * 0.6)
  return {
    x: upper.reduce((total, row) => total + row.mid, 0) / upper.length,
    y: top + head * 0.55, head, top, bottom, left, right: right + 1,
  }
}

const clamp = (value, low, high) => Math.min(high, Math.max(low, value))

// Where the face should land and how tall the head should be. "top" pins the top of the head instead,
// just under the title: a head that rises into the words hides Arabic letters and dots.
const PERSON = {
  side: { youtube: { x: 320, y: 300, head: 440 }, vertical: { x: 540, y: 505, head: 500 } },
  top: { youtube: { x: 640, headTop: 380, head: 305 }, vertical: { x: 540, headTop: 832, head: 550 } },
}

/** The cut-out, scaled by head size. Its cut bottom edge is always pushed to the bottom of the canvas. */
export function placePerson(layout, size, image, face, mirrored) {
  const { width: W, height: H } = SIZES[size]
  const goal = PERSON[layout][size]
  const x = mirrored ? W - goal.x : goal.x
  const anchor = goal.headTop === undefined ? { from: face.y, to: goal.y } : { from: face.top, to: goal.headTop }
  let scale = Math.max(goal.head / face.head, (H - anchor.to) / Math.max(1, face.bottom - anchor.from))
  const cutLeft = face.left <= image.width * 0.005
  const cutRight = face.right >= image.width * 0.995
  // On a tall cover a body cut on both sides has to span the width, or two straight edges show.
  if (cutLeft && cutRight && H > W) scale = Math.max(scale, W / image.width)
  let left = x - face.x * scale
  const top = anchor.to - anchor.from * scale
  // A body cut by the source frame must not show that straight edge in the middle of the cover.
  if (cutLeft && cutRight && image.width * scale >= W) left = clamp(left, W - image.width * scale, 0)
  else if (cutLeft && !cutRight && x < W / 2) left = Math.min(left, 0)
  else if (cutRight && !cutLeft && x > W / 2) left = Math.max(left, W - image.width * scale)
  return { left: round(left, 1), top: round(top, 1), width: round(image.width * scale, 1), height: round(image.height * scale, 1), cutLeft, cutRight }
}

const PHOTO = {
  full: { youtube: { x: 360, y: 310, head: 390 }, vertical: { x: 540, y: 540, head: 500 } },
  strip: { youtube: { x: 350, y: 310, head: 390 }, vertical: { x: 540, y: 540, head: 500 } },
}

/**
 * The whole picture, moved so the face lands away from the title. A tall picture on a wide cover is shown
 * full height at one side instead: filling the width would leave only a giant forehead.
 */
export function placePhoto(layout, size, image, face, mirrored) {
  const { width: W, height: H } = SIZES[size]
  const goal = PHOTO[layout][size]
  const x = mirrored ? W - goal.x : goal.x
  if (W > H && image.height > image.width) {
    const scale = Math.max(H / image.height, Math.min(goal.head / face.head, H * 1.3 / image.height))
    const width = image.width * scale
    const height = image.height * scale
    const top = clamp(goal.y - face.y * scale, H - height, 0)
    const right = x > W / 2
    return { left: round(right ? W - width : 0, 1), top: round(top, 1), width: round(width, 1), height: round(height, 1), framed: right ? 'right' : 'left' }
  }
  const cover = Math.max(W / image.width, H / image.height)
  const scale = cover * clamp(goal.head / (face.head * cover), 1.04, 1.5)
  const width = image.width * scale
  const height = image.height * scale
  return {
    left: round(clamp(x - face.x * scale, W - width, 0), 1), top: round(clamp(goal.y - face.y * scale, H - height, 0), 1),
    width: round(width, 1), height: round(height, 1), framed: false,
  }
}

const at = box => `left: ${box.left}px; top: ${box.top}px; width: ${box.width}px; height: ${box.height}px;`

function titleCss(layout, size, colors) {
  const outline = `-webkit-text-stroke: 0.13em #0b0c10; paint-order: stroke fill;`
  const plain = {
    side: `color: ${colors.ink}; ${colors.ink === '#FFFFFF' ? `${outline} filter: drop-shadow(0 8px 18px rgba(0,0,0,.45));` : ''}`,
    top: `color: ${colors.ink}; ${colors.ink === '#FFFFFF' ? 'filter: drop-shadow(0 10px 24px rgba(0,0,0,.4));' : ''}`,
    full: `color: #FFFFFF; ${outline} filter: drop-shadow(0 8px 20px rgba(0,0,0,.55));`,
    strip: `color: ${colors.ink}; background: ${colors.bg[0]}; padding: 0.02em 0.24em 0.12em; box-shadow: 0 0.09em 0.22em rgba(0,0,0,.45);`,
  }[layout]
  // Outlined lettering would swallow the block's edge, so the key block is always flat.
  return `.line { display: block; white-space: nowrap; line-height: 1.26; width: max-content; ${plain} }
    .line.key { color: ${colors.accentInk}; background: ${colors.accent}; -webkit-text-stroke: 0; filter: none;
      padding: 0 0.2em 0.1em; margin: 0.04em 0; line-height: 1.22; border-radius: 0.08em; box-shadow: 0 0.07em 0.18em rgba(0,0,0,.4); }`
}

// Runs in the page: tries every line grouping and keeps the one that gives the biggest key word.
function fitScript(choices, box, max, tilt) {
  return `const title = document.querySelector("[data-composition-id=cover] .title");
const choices = ${JSON.stringify(choices)}, box = ${JSON.stringify(box)}, max = ${max};
const lines = choice => choice.map((line, i) => {
  const el = document.createElement("span");
  el.className = "line" + (line.key ? " key" : "");
  el.id = "line-" + (i + 1);
  el.textContent = line.words.join(" ");
  return el;
});
function fit(choice) {
  title.replaceChildren(...lines(choice));
  const els = [...title.children], keyed = choice.some(line => line.key);
  els.forEach(el => el.style.fontSize = "100px");
  const room = els.map(el => 100 * box.w / el.offsetWidth);
  const head = Math.min(max, ...els.filter((el, i) => !keyed || choice[i].key).map(el => room[els.indexOf(el)]));
  const sizes = choice.map((line, i) => !keyed || line.key ? head : Math.min(room[i], head * 0.66));
  els.forEach((el, i) => el.style.fontSize = sizes[i] + "px");
  const shrink = Math.min(1, box.h / els.reduce((sum, el) => sum + el.offsetHeight * 1.04, 0));
  els.forEach((el, i) => el.style.fontSize = sizes[i] * shrink + "px");
  // Readability follows the smallest line as much as the key word; extra lines cost a little.
  return Math.sqrt(Math.max(...sizes) * Math.min(...sizes)) * shrink * Math.pow(0.93, choice.length - 1);
}
const best = choices.map((choice, i) => [fit(choice), i]).sort((a, b) => b[0] - a[0])[0][1];
fit(choices[best]);
[...title.children].forEach((el, i) => { el.style.transform = "rotate(" + (${tilt}) * (el.classList.contains("key") ? 1 : 0.5) + "deg)"; });`
}

/** Body, style and script of one cover. `person` and `photo` are {src, place}, `backdrop` a file or null. */
export function composeCover({ layout, size, colors, font, title, person, photo, backdrop, mirrored }) {
  const { width: W, height: H } = SIZES[size]
  const wide = W > H
  const box = titleBox(layout, size, mirrored)
  // On a tall "side" cover the words sit over the darkened body, so dark lettering has to turn light.
  if (layout === 'side' && !wide && colors.ink !== '#FFFFFF') {
    const flip = colors.accent === colors.ink
    colors = { ...colors, ink: '#FFFFFF', ...(flip ? { accent: colors.accentInk, accentInk: colors.accent } : {}) }
  }
  // Right-aligned beside a picture on the left, centred when it sits above or under the person.
  const align = wide && layout !== 'top' ? (mirrored ? 'flex-end' : 'flex-start') : 'center'
  const parts = []
  const css = []
  if (backdrop) parts.push(`<img class="layer" id="backdrop" src="${escapeHtml(backdrop)}" alt="" />`)
  else if (!photo) {
    const glow = person ? person.glow : { x: W / 2, y: H / 2 }
    parts.push(`<div class="layer" id="backdrop"></div>`, `<div class="layer" id="rays" data-layout-ignore></div>`)
    css.push(`#backdrop { background: radial-gradient(circle at ${glow.x}px ${glow.y}px, ${colors.bg[0]} 0%, ${colors.bg[0]} 14%, ${colors.bg[1]} 86%); }
    #rays { background: repeating-conic-gradient(from 4deg at ${glow.x}px ${glow.y}px, rgba(255,255,255,.09) 0deg 7deg, transparent 7deg 18deg);
      -webkit-mask-image: radial-gradient(circle at ${glow.x}px ${glow.y}px, #000 8%, transparent 70%); }`)
  }
  if (photo) {
    parts.push(`<img id="photo" src="${escapeHtml(photo.src)}" alt="" data-layout-allow-overflow />`)
    // A framed picture sits against one edge and melts into the blur on the other.
    const fade = photo.place.framed
      ? ` -webkit-mask-image: linear-gradient(${photo.place.framed === 'right' ? 90 : 270}deg, transparent 0%, #000 28%);` : ''
    css.push(`#photo { position: absolute; ${at(photo.place)}${fade} }`)
  }
  if (layout === 'full') {
    const direction = wide ? (mirrored ? '90deg' : '270deg') : '0deg'
    const stops = wide ? 'rgba(6,7,10,.92) 0%, rgba(6,7,10,.74) 40%, rgba(6,7,10,0) 66%'
      : 'rgba(6,7,10,.92) 0%, rgba(6,7,10,.84) 34%, rgba(6,7,10,0) 60%'
    parts.push('<div class="layer" id="scrim"></div>')
    css.push(`#scrim { background: linear-gradient(${direction}, ${stops}); }`)
  }
  parts.push(`<div class="title" style="left: ${box.x}px; top: ${box.y}px; width: ${box.w}px; height: ${box.h}px;"></div>`)
  if (person) {
    const edge = wide ? 7 : 9
    const sticker = [[edge, 0], [-edge, 0], [0, edge], [0, -edge]]
      .map(([x, y]) => `drop-shadow(${x}px ${y}px 0 #fff)`).join(' ')
    // In "top" the person is painted over the title box, so the head can overlap the block's edge.
    parts.push(`<img id="person" src="${escapeHtml(person.src)}" alt="" data-layout-allow-overflow data-layout-allow-occlusion />`)
    // No white outline along an edge the source frame cut straight.
    const clip = `inset(-80px ${person.place.cutRight ? 0 : -80}px 0 ${person.place.cutLeft ? 0 : -80}px)`
    // A straight edge that lands inside the cover fades out instead of ending in a hard line.
    const { left, width, cutLeft, cutRight } = person.place
    const fade = cutLeft && left > 2 ? 90 : cutRight && left + width < W - 2 ? 270 : null
    const mask = fade === null ? '' : ` -webkit-mask-image: linear-gradient(${fade}deg, transparent 0, #000 9%);`
    css.push(`#person { position: absolute; ${at(person.place)} filter: ${sticker} drop-shadow(0 16px 34px rgba(0,0,0,.5)); clip-path: ${clip};${mask} }`)
    if (layout === 'side' && !wide) {
      parts.push('<div class="layer" id="foot"></div>')
      css.push(`#foot { background: linear-gradient(0deg, rgba(5,7,14,.82) 0%, rgba(5,7,14,.62) 34%, rgba(5,7,14,0) 52%); }`)
    }
  }
  const order = layout === 'top' ? 1 : 3
    css.push(`.layer { position: absolute; inset: 0; }
    #backdrop { object-fit: cover; width: 100%; height: 100%; }
    #person { z-index: 2; } #foot { z-index: 2; }
    .title { position: absolute; z-index: ${order}; display: flex; flex-direction: column; justify-content: ${wide && layout !== 'top' ? 'center' : 'flex-end'}; align-items: ${align};
      direction: rtl; font-family: "${font.family}"; font-weight: ${font.weight}; }
    ${titleCss(layout, size, colors)}`)
  const max = round(H * (wide ? 0.32 : 0.145), 0)
  const tilt = { side: -2.5, top: 0, full: -2, strip: -3 }[layout]
  return {
    body: parts.map(part => `    ${part}`).join('\n'),
    css: css.join('\n    '),
    script: fitScript(lineChoices(title), { w: box.w, h: box.h }, max, tilt),
  }
}
