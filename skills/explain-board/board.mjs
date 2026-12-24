// A board the presenter explains on: it writes each point as it is said.
//   board build <board.json> [--project dir] [--words words.json] [--footage assets/video.mp4]
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { escapeHtml, openProject, readJson, round, runTool, seeded, useFonts, UserError, writeScene } from '../../scripts/kit.mjs'
import { readLook } from '../../scripts/look.mjs'
import { readWords } from '../captions/words.mjs'
import { cameraHtml, findFootage, shiftFootage } from './footage.mjs'
import { HAND } from './hand.mjs'
import { planBoards, readSpec, TIMING } from './plan.mjs'
import { paintGrain, paintSurface } from './surface.mjs'
import { propsSvg, THEMES_LOOK } from './themes.mjs'

const OVERLAP = 0.5
const OPERATOR_INK = { '+': 'plus', '-': 'minus', '×': 'times', '÷': 'divide', '=': 'equals' }

// Where the board sits, in pixels of a 1080 px short side. `area` is where words may go:
// inside the area every app leaves clear, and above the captions.
function geometry(layout, theme, vertical, faceX) {
  const paper = theme === 'notebook'
  if (vertical) {
    const sheet = layout === 'top' ? { x: 0, y: 0, w: 1080, h: 1060 } : { x: 0, y: 0, w: 1080, h: 1920 }
    const object = paper
      ? { x: 24, y: layout === 'top' ? -24 : 30, w: 1030, h: layout === 'top' ? 1056 : 1600 }
      : { x: 12, y: 12, w: 1056, h: layout === 'top' ? 1000 : 1624 }
    const area = { x: 120, y: 300, w: paper ? 822 : 840, h: layout === 'top' ? 660 : 678 }
    return { sheet, object, area, from: 'top' }
  }
  if (layout === 'side') {
    const side = faceX >= 0.5 ? 'left' : 'right'
    const sheet = { x: side === 'left' ? 0 : 700, y: 0, w: 1220, h: 1080 }
    const object = paper ? { x: side === 'left' ? 30 : 34, y: 28, w: 1150, h: 1040 } : { x: 16, y: 16, w: 1188, h: 1026 }
    const area = { x: 80, y: 80, w: paper ? 990 : 1060, h: 710 }
    return { sheet, object, area, from: side }
  }
  const sheet = { x: 0, y: 0, w: 1920, h: 1080 }
  const object = paper ? { x: 80, y: 30, w: 1750, h: 1050 } : { x: 24, y: 18, w: 1872, h: 1022 }
  const area = { x: 170, y: 84, w: paper ? 1500 : 1580, h: 710 }
  return { sheet, object, area, from: 'top' }
}

const isLtr = text => /[A-Za-z0-9]/.test(text) && !/[؀-ۿ]/.test(text)

// Each word is written on its own; neighbouring English words and numbers stay in reading order.
function words(written, start) {
  const span = word => `<span class="w"${isLtr(word.text) ? ' dir="ltr" data-ltr' : ''} data-at="${round(start + word.at)}" data-dur="${word.dur}">${escapeHtml(word.text)}</span>`
  const out = []
  for (let i = 0; i < written.length; i++) {
    let end = i
    while (isLtr(written[i].text) && written[end + 1] && isLtr(written[end + 1].text)) end++
    out.push(end > i ? `<span dir="ltr" class="run">${written.slice(i, end + 1).map(span).join(' ')}</span>` : span(written[i]))
    i = end
  }
  return out.join(' ')
}

const ink = (kind, at, dur, color) => ` data-ink="${kind}" data-at="${round(Math.max(0.02, at))}" data-dur="${dur}" data-color="${color}"`

const MARK_COLOR = { tick: 'good', cross: 'bad', strike: 'bad', circle: 'accent', underline: 'accent', highlight: 'marker' }
const BADGES = ['tick', 'cross']

// A mark on the words themselves (circle, underline, ...) goes on the text; a tick or cross sits beside it.
function onWords(board, item) {
  if (!item.mark || BADGES.includes(item.mark)) return ''
  // A highlighter means nothing on a chalk board; a teacher draws two lines.
  const [kind, color] = item.mark === 'highlight' && board.theme === 'chalk' ? ['double', 'accent'] : [item.mark, MARK_COLOR[item.mark]]
  return ink(kind, board.start + item.markAt, item.markDur, color)
}
const marked = (board, item) => `<span class="tx"${onWords(board, item)}>${words(item.words, board.start)}</span>`
const badge = (board, item, fallback = '') => BADGES.includes(item.mark)
  ? `<span class="mk"${ink(item.mark, board.start + item.markAt, item.markDur, MARK_COLOR[item.mark])}></span>`
  : fallback

// One builder per kind. Times handed to the page are seconds of the finished video.
const KIND_HTML = {
  steps: board => `<ol class="steps">${board.items.map((item, i) => {
    const at = board.start + item.at
    return `<li><span class="num"${ink('ring', at - 0.22, 0.26, 'second')}><span class="w" dir="ltr" data-ltr data-at="${round(Math.max(0.02, at - 0.16))}" data-dur="0.14">${i + 1}</span></span>`
      + `${marked(board, item)}${badge(board, item)}</li>`
  }).join('')}</ol>`,

  flow: board => `<div class="flow">${board.items.map((item, i) => {
    const at = board.start + item.at
    const arrow = i ? `<span class="link"${ink('arrow', at - 0.46, 0.3, 'second')}></span>` : ''
    return `${arrow}<span class="node"${ink('box', at - 0.2, 0.42, 'ink')}>${marked(board, item)}${badge(board, item)}</span>`
  }).join('')}</div>`,

  compare: board => {
    const columns = [0, 1].map(c => board.items.filter(item => item.column === c))
    const color = (heading, i) => board.columns[i].mark === 'tick' ? 'good' : board.columns[i].mark === 'cross' ? 'bad' : i ? 'second' : 'accent'
    const html = columns.map(([heading, ...items], i) => `<section><h3${ink('underline', board.start + heading.done, 0.34, color(heading, i))}>${words(heading.words, board.start)}</h3><ul>${items.map(item =>
      `<li>${badge(board, item, `<span class="mk dot"${ink('dot', board.start + item.at - 0.12, 0.12, 'ink')}></span>`)}${marked(board, item)}</li>`).join('')}</ul></section>`)
    const at = board.start + Math.max(0.1, columns[0][0].at - 0.35)
    return `<div class="compare">${html[0]}<span class="divider"${ink('divider', at, 0.5, 'ink')}></span>${html[1]}</div>`
  },

  number: board => {
    const [big, label] = board.items
    // "3 ثواني": the figure is huge and what it counts stands small beside it.
    const [figure, ...unit] = big.words
    const text = /\d/.test(figure.text) && unit.length ? `${words([figure], board.start)} <span class="unit">${words(unit, board.start)}</span>` : words(big.words, board.start)
    const number = `<div class="big${/\d/.test(figure.text) ? '' : ' said'}"><span class="tx"${onWords(board, big)}>${text}</span>${badge(board, big)}</div>`
    return `<div class="number">${number}${label ? `<div class="label">${marked(board, label)}${badge(board, label)}</div>` : ''}</div>`
  },

  equation: board => `<div class="equation">${board.items.map((item, i) => {
    const op = i ? item.item.op || (i === board.items.length - 1 ? '=' : '+') : null
    const sign = op ? `<span class="op"${ink(OPERATOR_INK[op], board.start + item.at - 0.3, 0.26, 'second')}></span>` : ''
    return `<span class="term">${sign}<span class="value">${marked(board, item)}${badge(board, item)}</span></span>`
  }).join('')}</div>`,
}

function themeCss(theme) {
  const look = THEMES_LOOK[theme]
  return `.t-${theme} { --ink: ${look.ink}; --accent: ${look.accent}; --second: ${look.second}; --good: ${look.good}; --bad: ${look.bad}; --marker: ${look.marker}; --pen: ${look.pen}px; }
    .t-${theme} .bd-area { color: var(--ink); font-weight: ${look.weight}; mix-blend-mode: ${look.blend}; }
    .t-${theme} .title, .t-${theme} h3, .t-${theme} .big { font-weight: ${look.heavy}; }`
}

const BASE_CSS = `
    .bd-sheet { position: absolute; }
    .bd-move, .bd-unit { position: absolute; left: 0; top: 0; }
    .bd-unit { transform-origin: 0 0; }
    .bd-face, .bd-props { position: absolute; left: 0; top: 0; display: block; }
    .bd-grain { position: absolute; width: 1px; height: 1px; opacity: 0; }
    .bd-area { position: absolute; box-sizing: border-box; padding: 60px; display: flex; align-items: center; justify-content: center; font-family: "Playpen Sans Arabic"; direction: rtl; text-align: center; -webkit-mask-size: 240px; mask-size: 240px; }
    .bd-body { flex: none; width: max-content; display: flex; flex-direction: column; align-items: center; gap: 40px; }
    .w { display: inline-block; position: relative; white-space: nowrap; }
    .run { display: inline-block; }
    ol, ul { list-style: none; margin: 0; padding: 0; }
    h2, h3 { margin: 0; }
    [data-ink] { position: relative; }
    .tx { display: inline-block; line-height: 1.34; text-wrap: balance; }
    .bd-pen { position: absolute; left: 0; top: 0; width: 1px; height: 1px; overflow: visible; fill: none; stroke: currentColor; stroke-width: var(--pen); stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
    .bd-pen.highlight { stroke-linecap: butt; }
    .bd-pen.tick, .bd-pen.cross { stroke-width: calc(var(--pen) * 1.35); }
    .bd-pen.dot { stroke-width: calc(var(--pen) * 1.2); }
    .title { display: inline-block; font-size: 104px; line-height: 1.32; max-width: var(--wide); text-wrap: balance; }
    .steps { display: flex; flex-direction: column; gap: 22px; align-self: stretch; align-items: flex-start; }
    .steps li { display: flex; align-items: center; gap: 36px; font-size: 86px; text-align: right; }
    .steps .tx { max-width: calc(var(--wide) - 200px); }
    .num { flex: none; width: 100px; height: 100px; display: flex; align-items: center; justify-content: center; font-size: 58px; color: var(--ink); }
    .mk { flex: none; width: 82px; height: 76px; }
    .flow { display: flex; flex-direction: row; align-items: center; gap: 16px; font-size: 76px; font-weight: 700; }
    .flow.col { flex-direction: column; gap: 4px; }
    .flow.col .tx { line-height: 1.18; }
    .node { display: flex; align-items: center; justify-content: center; min-width: 210px; min-height: 140px; padding: 8px 40px; box-sizing: border-box; }
    .node .tx { max-width: 320px; }
    .flow.col .node { min-width: 520px; min-height: 0; padding: 11px 60px 1px; }
    .flow.col .node .tx { max-width: 640px; }
    .node .mk { position: absolute; left: -26px; top: -30px; }
    .link { flex: none; width: 108px; height: 46px; }
    .flow.col .link { width: 54px; height: 64px; }
    .compare { display: grid; grid-template-columns: 1fr auto 1fr; gap: 20px; }
    .compare section { display: flex; flex-direction: column; align-items: center; gap: 30px; min-width: 260px; max-width: var(--column); }
    .compare h3 { display: inline-block; font-size: 80px; line-height: 1.36; max-width: 100%; }
    .compare ul { display: flex; flex-direction: column; gap: 20px; align-self: stretch; }
    .compare li { display: flex; align-items: center; gap: 16px; font-size: 62px; text-align: right; }
    .compare .mk { width: 48px; height: 46px; }
    .compare .dot { width: 26px; height: 46px; }
    .divider { width: 24px; }
    .number { display: flex; flex-direction: column; align-items: center; gap: 44px; }
    .big { display: flex; align-items: center; gap: 40px; font-size: 310px; line-height: 1.12; margin: 34px 70px 0; }
    .big .tx { line-height: 1.12; padding: 0 20px; white-space: nowrap; }
    .unit { font-size: .42em; }
    .big.said { font-size: 210px; }
    .label { display: flex; align-items: center; gap: 26px; font-size: 86px; }
    .label .tx { max-width: calc(var(--wide) - 100px); }
    .equation { display: flex; flex-direction: row; align-items: center; gap: 34px; font-size: 90px; }
    .term { display: flex; flex-direction: inherit; align-items: center; gap: inherit; }
    .value { display: flex; align-items: center; gap: 18px; padding: 0 16px; }
    .value .tx { max-width: 360px; }
    .equation.col { flex-direction: column; gap: 24px; }
    .equation.col .value .tx { max-width: 700px; }
    .op { flex: none; width: 74px; height: 70px; }`

// Runs in the scene once the fonts are in: fits each board, then gives the hand its strokes.
const PAGE = `
const NS = "http://www.w3.org/2000/svg";
const rows = element => {
  const lines = [];
  element.querySelectorAll(".w").forEach(word => {
    const at = lines.find(line => Math.abs(line[1] - word.offsetTop) < word.offsetHeight / 2);
    const right = word.offsetLeft + word.offsetWidth;
    if (!at) lines.push([word.offsetLeft, word.offsetTop, word.offsetWidth, word.offsetHeight]);
    else { const left = Math.min(at[0], word.offsetLeft); at[2] = Math.max(at[0] + at[2], right) - left; at[0] = left; }
  });
  return lines;
};
document.querySelectorAll(".bd-sheet").forEach(sheet => {
  const area = sheet.querySelector(".bd-area"), body = sheet.querySelector(".bd-body");
  const wide = area.clientWidth - 120, tall = area.clientHeight - 120;
  // A board that has to shrink gets longer lines back, so fewer words wrap and the type stays larger.
  let fit = 1;
  const turns = body.querySelector(".flow, .equation");
  const texts = body.querySelectorAll(".title, .tx");
  for (let pass = 0; pass < 4; pass++) {
    texts.forEach(text => text.style.width = "");
    const shrunk = Math.min(1, fit);
    area.style.setProperty("--wide", (wide - 20) / shrunk + "px");
    area.style.setProperty("--column", Math.min(600, (wide / shrunk - 64) / 2) + "px");
    if (turns && !pass && body.offsetWidth > wide * 1.18) turns.classList.add("col");
    // A title that nearly fits gets a little smaller instead of breaking onto two lines.
    const head = body.querySelector(".title");
    if (head && !pass) {
      let size = 104;
      while (size > 80 && head.offsetHeight > size * 2) head.style.fontSize = (size -= 6) + "px";
      if (head.offsetHeight > size * 2) head.style.fontSize = "96px";
    }
    // A wrapped block keeps its whole max-width; give it the width of its longest line instead.
    texts.forEach(text => {
      const lines = rows(text);
      if (lines.length > 1) text.style.width = Math.max(...lines.map(line => line[2])) + 4 + "px";
    });
    fit = Math.min(wide / body.offsetWidth, tall / body.offsetHeight, 1.3);
  }
  body.style.transform = "scale(" + fit + ")";

  sheet.querySelectorAll("[data-ink]").forEach((element, n) => {
    const kind = element.dataset.ink, at = Number(element.dataset.at), total = Number(element.dataset.dur);
    const name = kind === "arrow" ? (element.closest(".col") ? "arrow-down" : "arrow-left") : kind;
    const lines = rows(element);
    const paths = inkPaths(name, element.offsetWidth, element.offsetHeight, seeded(sheet.id + n), lines);
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "bd-pen " + name);
    svg.style.color = "var(--" + element.dataset.color + ")";
    // Painted before the words, so a highlighter sits under them.
    element.prepend(svg);
    const drawn = paths.map(d => {
      const path = document.createElementNS(NS, "path");
      path.setAttribute("d", d);
      if (name === "highlight") path.style.strokeWidth = Math.max(30, (lines[0] ? lines[0][3] : element.offsetHeight) * 0.56) + "px";
      svg.appendChild(path);
      return [path, path.getTotalLength()];
    });
    const all = drawn.reduce((sum, pair) => sum + pair[1], 0) || 1;
    let time = at;
    drawn.forEach(([path, length]) => {
      const dur = Math.max(0.04, total * length / all);
      path.style.strokeDasharray = length + " " + (length + 40);
      path.style.opacity = 0;
      tl.set(path, { opacity: 1 }, time);
      tl.fromTo(path, { strokeDashoffset: length }, { strokeDashoffset: 0, duration: dur, ease: "power1.inOut" }, time);
      time += dur;
    });
  });

  // Arabic is written right to left, numbers and English left to right.
  sheet.querySelectorAll(".w").forEach(word => {
    const ltr = word.hasAttribute("data-ltr");
    tl.fromTo(word, { clipPath: ltr ? "inset(-30% 114% -30% -14%)" : "inset(-30% -14% -30% 114%)" },
      { clipPath: "inset(-30% -14% -30% -14%)", duration: Number(word.dataset.dur), ease: "sine.inOut" }, Number(word.dataset.at));
  });

  const move = sheet.querySelector(".bd-move"), cam = document.getElementById(sheet.dataset.cam);
  const start = Number(sheet.dataset.start), leave = Number(sheet.dataset.leave);
  const away = { x: Number(sheet.dataset.fromX), y: Number(sheet.dataset.fromY) };
  // Nothing is written while the board is still arriving.
  if (sheet.dataset.enter !== "none") tl.fromTo(body, { opacity: 0 }, { opacity: 1, duration: 0.01 }, start + ${TIMING.enter * 0.75});
  const rest = { x: 0, y: 0, scale: 1 };
  const there = cam && { x: Number(cam.dataset.x), y: Number(cam.dataset.y), scale: Number(cam.dataset.scale) };
  // immediateRender stays off: a board parked off screen before its entrance is sometimes still missing
  // from the frame the HyperFrames check grabs right after seeking.
  if (sheet.dataset.enter === "join") {
    // The next board slides over the last one; beside the presenter it comes from its own edge.
    tl.fromTo(move, { x: away.x || -sheet.offsetWidth - 60 }, { x: 0, duration: ${OVERLAP}, ease: "power3.inOut", immediateRender: false }, start);
    if (cam) gsap.set(cam, there);
  } else if (sheet.dataset.enter === "slide") {
    tl.fromTo(move, away, { x: 0, y: 0, duration: ${TIMING.enter}, ease: "power3.inOut", immediateRender: false }, start);
    if (cam) tl.fromTo(cam, rest, { ...there, duration: ${TIMING.enter}, ease: "power3.inOut" }, start);
  } else if (cam) gsap.set(cam, there);
  if (leave > 0) {
    tl.fromTo(move, { x: 0, y: 0 }, { x: away.x, y: away.y, duration: ${TIMING.exit}, ease: "power3.inOut", immediateRender: false }, leave);
    if (cam) tl.fromTo(cam, there, { ...rest, duration: ${TIMING.exit}, ease: "power3.inOut", immediateRender: false }, leave);
  }
});`

function title(board) {
  if (!board.title.length) return ''
  const done = board.title.at(-1).at + board.title.at(-1).dur
  return `<h2 class="title"${ink('underline', board.start + done, 0.34, 'accent')}>${words(board.title, board.start)}</h2>`
}

function rootLength(html) {
  const root = /<[^>]+data-composition-id="[^"]*"[^>]*data-width=[^>]*>/.exec(html)?.[0] || html
  return Number(/data-duration="([\d.]+)"/.exec(root)?.[1]) || null
}

function build(args) {
  const { values, positionals: [file] } = parseArgs({
    args, allowPositionals: true,
    options: { project: { type: 'string', default: '.' }, words: { type: 'string' }, footage: { type: 'string' } },
  })
  if (!file) throw new UserError('Usage: board build <board.json> --project <dir> [--words words.json] [--footage assets/video.mp4]')
  const project = openProject(values.project)
  const shape = project.width / project.height
  if (Math.abs(shape - 9 / 16) > 0.01 && Math.abs(shape - 16 / 9) > 0.02) {
    throw new UserError(`The board is drawn for 9:16 or 16:9 video, and this project is ${project.width}x${project.height}`)
  }
  const raw = readJson(resolve(file))
  const look = readLook(project.dir)
  const boardLook = typeof look?.board === 'string' ? { theme: look.board } : (look?.board ?? {})
  const data = {
    ...(boardLook.theme && raw.theme === undefined ? { theme: boardLook.theme } : {}),
    ...(raw.accent === undefined && (boardLook.accent || look?.colors?.accent) ? { accent: boardLook.accent || look.colors.accent } : {}),
    ...raw,
  }
  const wordsFile = values.words ? resolve(values.words) : join(project.dir, 'words.json')
  if (values.words && !existsSync(wordsFile)) throw new UserError(`File not found: ${wordsFile}`)
  const spoken = existsSync(wordsFile) ? readWords(readJson(wordsFile)) : []
  const length = rootLength(project.html)
  const { boards, notes } = planBoards(readSpec(data), spoken, length || Infinity)
  const total = length || Math.max(...boards.map(board => board.end))
  const k = project.scale
  const footage = findFootage(project.html, total, values.footage)

  const used = [...new Set(boards.map(board => board.theme))]
  for (const key of ['ink', 'accent']) {
    if (data[key] !== undefined && !/^#[0-9a-f]{6}$/i.test(data[key])) throw new UserError(`"${key}" is a colour like "#E4572E"`)
  }
  // With one look the two colours are variables, editable in the desktop app; with more they are set per board.
  const brand = used.length > 1 ? ['ink', 'accent'].filter(key => data[key]).map(key => `--${key}: ${data[key]}; `).join('') : ''
  const cameras = []
  const sheets = boards.map((board, i) => {
    const { layout } = board
    if (layout === 'top' && !project.vertical) throw new UserError(`Board ${board.n}: "top" is for vertical video. Use "side" here.`)
    if (layout === 'side' && project.vertical) throw new UserError(`Board ${board.n}: "side" is for wide video. Use "top" here.`)
    const face = board.face || (project.vertical ? [0.5, 0.28] : [0.5, 0.36])
    const geo = geometry(layout, board.theme, project.vertical, face[0])
    const joinedNext = Boolean(board.joinedNext)
    // A board that the next one slides over stays put until it is covered.
    const end = joinedNext ? Math.min(total, board.end + OVERLAP) : board.end
    const holds = !joinedNext && board.end >= total - 0.05
    const leave = joinedNext || holds ? 0 : round(board.end - TIMING.exit)
    const enter = board.joinedPrev ? 'join' : board.start === 0 ? 'none' : 'slide'
    let camId = ''
    if (layout !== 'full') {
      const shift = shiftFootage(layout, project, geo, face, Number(board.zoom) || 1)
      const element = cameraHtml(board, footage, board.start, end, shift)
      if (!element) {
        throw new UserError(`Board ${board.n}: no video found in index.html between ${board.start}s and ${end}s. Name it with --footage assets/<file>, or use "layout": "full".`)
      }
      cameras.push(element)
      camId = `bd-cam-${board.n}`
    }
    const away = {
      x: geo.from === 'left' ? -geo.sheet.w * k : geo.from === 'right' ? geo.sheet.w * k : 0,
      y: geo.from === 'top' ? -(geo.sheet.h + 40) * k : 0,
    }
    const key = `bd-${board.n}`
    const picture = paintSurface(project.dir, board.theme, { w: geo.sheet.w, h: geo.sheet.h }, geo.object, board.n)
    const grain = paintGrain(project.dir, board.theme)
    const { area } = geo
    const box = `${brand}left: ${area.x - 60}px; top: ${area.y - 60}px; width: ${area.w + 120}px; height: ${area.h + 120}px; -webkit-mask-image: url(${grain}); mask-image: url(${grain})`
    return `    <div id="${key}" class="clip bd-sheet t-${board.theme}" data-start="${board.start}" data-duration="${round(end - board.start)}" data-track-index="${i % 2}" data-leave="${leave}" data-enter="${enter}" data-from-x="${away.x}" data-from-y="${away.y}" data-cam="${camId}" style="left: ${geo.sheet.x * k}px; top: ${geo.sheet.y * k}px; width: ${geo.sheet.w * k}px; height: ${geo.sheet.h * k}px; z-index: ${100 + board.n}">
      <div class="bd-move"><div class="bd-unit" style="width: ${geo.sheet.w}px; height: ${geo.sheet.h}px; transform: scale(${k})">
        <img class="bd-face" src="${picture}" width="${geo.sheet.w}" height="${geo.sheet.h}" alt="" decoding="sync" />
        ${propsSvg(board.theme, geo.sheet, geo.object, key)}
        <div class="bd-area" style="${box}"><div class="bd-body">${title(board)}${KIND_HTML[board.kind](board)}</div></div>
      </div></div>
    </div>`
  })

  const variables = used.length === 1 ? [
    { id: 'board-ink', type: 'color', label: 'لون القلم', default: data.ink || THEMES_LOOK[used[0]].ink },
    { id: 'board-accent', type: 'color', label: 'لون التعليم', default: data.accent || THEMES_LOOK[used[0]].accent },
  ] : []
  const override = variables.length ? '\n    .bd-sheet .bd-area { --ink: var(--board-ink); --accent: var(--board-accent); }' : ''
  const scene = writeScene(project, {
    id: 'board', layer: 10, track: 10, start: 0, duration: total,
    // HyperFrames waits for images but not for CSS masks; an unloaded mask would hide the writing.
    body: [...used.map(theme => `    <img class="bd-grain" src="${paintGrain(project.dir, theme)}" alt="" data-layout-ignore />`), ...cameras, ...sheets].join('\n'),
    faces: ['600 100px "Playpen Sans Arabic"', '800 100px "Playpen Sans Arabic"'],
    variables,
    css: `${useFonts(project, ['playpen'])}
    .bd-cam { position: absolute; inset: 0; transform-origin: 0 0; }
    .bd-shot { position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; }
    ${BASE_CSS.trim()}
    ${used.map(themeCss).join('\n    ')}${override}`,
    script: `${seeded.toString()}\n${HAND.map(String).join('\n')}\n${PAGE.trim()}`,
  })

  console.log(JSON.stringify({
    file: scene.file,
    mount: scene.mounted ? 'already mounted' : scene.mount,
    boards: boards.map(board => ({
      board: board.n, kind: board.kind, from: board.start, to: board.end,
      writes: board.items.map(item => `${round(board.start + item.at, 2)} ${item.item.text}`),
    })),
  }, null, 1))
  for (const note of notes) console.error(`NOTE: ${note}`)
  for (const board of boards) {
    const long = board.items.filter(item => item.words.length > (board.kind === 'steps' ? 6 : 5))
    if (long.length) console.error(`NOTE: Board ${board.n}: «${long[0].item.text}» is long for a board. Two to four words read best.`)
  }
}

await runTool('board', { build })
