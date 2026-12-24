// What each board looks like: ink colours, pen weight, type, and the things lying around it.

export const THEMES_LOOK = {
  white: {
    title: 'سبورة بيضا وماركر', ink: '#182a35', accent: '#d5382a', second: '#1763c2', good: '#14804a', bad: '#d5382a',
    marker: 'rgba(255, 206, 20, .55)', pen: 8.5, weight: 600, heavy: 800, blend: 'multiply',
  },
  chalk: {
    title: 'سبورة طباشير', ink: '#f4f1e6', accent: '#ffd666', second: '#9ed7f5', good: '#aee79c', bad: '#ff9b87',
    pen: 9.5, weight: 600, heavy: 800, blend: 'normal',
  },
  notebook: {
    title: 'كشكول وقلم', ink: '#213a86', accent: '#c92f27', second: '#213a86', good: '#14773f', bad: '#c92f27',
    marker: 'rgba(255, 224, 30, .6)', pen: 6.5, weight: 600, heavy: 800, blend: 'multiply',
  },
}

const rect = (x, y, w, h, r, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`
const cast = (x, y, w, h, r, alpha = 0.32) => rect(x + 3, y + 7, w, h, r, '#000', `opacity="${alpha}" filter="url(#soft)"`)

function marker(x, y, color, turn) {
  return `<g transform="rotate(${turn} ${x + 118} ${y + 17})">${cast(x, y, 236, 36, 15, 0.45)}`
    + rect(x + 2, y + 9, 18, 18, 5, color)
    + rect(x + 16, y, 160, 36, 11, 'url(#barrel)', 'stroke="#7d868e" stroke-width="1.5"')
    + rect(x + 58, y + 1, 74, 34, 2, color) + rect(x + 58, y + 6, 74, 6, 2, '#fff', 'opacity=".28"')
    + rect(x + 164, y - 2, 72, 40, 10, color) + rect(x + 168, y + 3, 64, 8, 4, '#fff', 'opacity=".32"')
    + rect(x + 164, y + 25, 72, 13, 7, '#000', 'opacity=".22"') + `</g>`
}

function chalkStick(x, y, w, color, turn) {
  return `<g transform="rotate(${turn} ${x + w / 2} ${y + 9})">${cast(x, y, w, 19, 7)}`
    + rect(x, y, w, 19, 6, color) + rect(x + 3, y + 3, w - 6, 5, 2, '#fff', 'opacity=".45"')
    + rect(x, y + 12, w, 7, 4, '#000', 'opacity=".13"') + `</g>`
}

function ledge(object, theme) {
  const x = object.x + 44, w = object.w - 88, y = object.y + object.h - 8
  const wooden = theme === 'chalk'
  const bar = cast(x, y + 6, w, 30, 6, 0.45)
    + rect(x, y, w, 14, 3, wooden ? 'url(#woodTop)' : 'url(#metalTop)')
    + rect(x, y + 13, w, 21, 4, wooden ? 'url(#woodLip)' : 'url(#metalLip)')
    + rect(x, y + 13, w, 2, 1, '#fff', 'opacity=".4"')
  const right = x + w, on = y - 22
  if (wooden) {
    const dust = Array.from({ length: 46 }, (_, i) => `<circle cx="${x + 20 + (i * 137.5) % (w - 40)}" cy="${y + 3 + (i * 7) % 8}" r="${1 + (i % 3) * 0.7}" fill="#eee9dc" opacity=".6"/>`).join('')
    return bar + dust + chalkStick(right - 190, on + 2, 118, '#f2efe4', -2) + chalkStick(right - 300, on + 4, 74, '#ffd666', 3)
      + chalkStick(right - 372, on + 3, 46, '#ff9b87', -5)
      + cast(x + 54, y - 34, 190, 46, 9) + rect(x + 54, y - 34, 190, 30, 9, 'url(#woodLip)') + rect(x + 58, y - 8, 182, 17, 6, '#4b4f58')
  }
  return bar + marker(right - 280, on - 4, '#1763c2', -1.2) + marker(right - 556, on - 3, '#d5382a', 0.8) + marker(right - 826, on - 4, '#1d252b', -0.4)
    + cast(x + 56, y - 38, 184, 52, 10) + rect(x + 56, y - 38, 184, 34, 10, '#2f6fb4') + rect(x + 66, y - 33, 164, 8, 4, '#fff', 'opacity=".28"') + rect(x + 60, y - 8, 176, 18, 6, '#353b42')
}

function spiral(object) {
  const bind = object.x + object.w - 34, edge = object.x + object.w
  let out = ''
  for (let y = object.y + 62; y < object.y + object.h - 30; y += 74) {
    for (const dy of [-5, 7]) {
      const d = `M${bind} ${y + dy} C${bind + 14} ${y + dy - 15} ${edge + 12} ${y + dy - 17} ${edge + 15} ${y + dy - 1}`
      out += `<path d="${d}" fill="none" stroke="#000" stroke-width="7" opacity=".28" transform="translate(2 7)" filter="url(#soft)"/>`
        + `<path d="${d}" fill="none" stroke="#8b9096" stroke-width="7" stroke-linecap="round"/>`
        + `<path d="${d}" fill="none" stroke="#eef1f4" stroke-width="2.4" stroke-linecap="round" transform="translate(0 -1.4)"/>`
    }
  }
  return out
}

function pencil(x, y, turn) {
  return `<g transform="rotate(${turn} ${x + 280} ${y + 17})">${cast(x, y + 8, 560, 34, 8, 0.45)}`
    + rect(x + 46, y, 440, 34, 3, '#eeb422') + rect(x + 46, y + 11, 440, 12, 0, '#f7c843') + rect(x + 46, y + 25, 440, 9, 0, '#c98f12')
    + rect(x + 486, y - 1, 36, 36, 3, 'url(#metalLip)') + rect(x + 520, y + 1, 40, 32, 11, '#d9817a')
    + `<path d="M${x + 46} ${y} L${x - 18} ${y + 17} L${x + 46} ${y + 34} Z" fill="#e5bd8c"/><path d="M${x + 6} ${y + 10.5} L${x - 18} ${y + 17} L${x + 6} ${y + 23.5} Z" fill="#33363a"/></g>`
}

const gradient = (id, ...colors) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">`
  + colors.map((color, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${color}"/>`).join('') + '</linearGradient>'

/** The things on and around the board, as one SVG over the painted surface. */
export function propsSvg(theme, size, object, key) {
  const parts = theme === 'notebook'
    ? spiral(object) + (size.h - object.y - object.h > 200 ? pencil(size.w / 2 - 250, object.y + object.h + 110, -7) : '')
    : ledge(object, theme)
  const defs = gradient('barrel', '#ffffff', '#e8ebee', '#b9c0c6') + gradient('metalTop', '#eef1f4', '#b6bcc3')
    + gradient('metalLip', '#d9dde2', '#8d949c', '#b9bfc6') + gradient('woodTop', '#c79660', '#8d5f36') + gradient('woodLip', '#9a6b40', '#5d3a1f')
    + '<filter id="soft" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="5"/></filter>'
  // Ids must not collide between boards on the same page.
  const svg = `<defs>${defs}</defs>${parts}`
    .replace(/id="(\w+)"/g, `id="${key}-$1"`).replace(/url\(#(\w+)\)/g, `url(#${key}-$1)`)
  return `<svg class="bd-props" width="${size.w}" height="${size.h}" viewBox="0 0 ${size.w} ${size.h}" data-layout-ignore>${svg}</svg>`
}
