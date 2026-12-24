// Rebuilds the two books from the skills' guides: node maintain/skills-pdf.mjs
// docs/skills-guide.pdf is everything and ships. dist/styles-catalogue.pdf is the styles and the order page alone, to send to people.
// Brand fonts come from the private site repo beside this one; without them the bundled open fonts are used.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { allGuides, GROUPS, root } from './guides.mjs'
import { startPages } from './start-pages.mjs'

const guides = allGuides()
const byId = Object.fromEntries(guides.map(guide => [guide.id, guide]))
const version = JSON.parse(readFileSync(join(root, '.claude-plugin/plugin.json'), 'utf8')).version

const brandFonts = join(root, '../claude-workflow-kareem/public/assets/fonts')
const branded = existsSync(join(brandFonts, 'hacen-saudi-arabia-xl.woff2'))
const font = (family, path, weight = '400') => `@font-face { font-family: "${family}"; src: url("${pathToFileURL(path)}"); font-weight: ${weight}; }`
const bundled = name => join(root, 'references/fonts', name)
const faces = [
  branded ? font('Display', join(brandFonts, 'hacen-saudi-arabia-xl.woff2')) : font('Display', bundled('lalezar.woff2')),
  branded ? font('Body', join(brandFonts, 'hacen-saudi-arabia.woff2')) : font('Body', bundled('readex-pro.woff2'), '160 700'),
  font('Latin', bundled('readex-pro.woff2'), '160 700'),
].join('\n')

const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
// Latin runs get the Latin face and their own direction, so "reel.mp4" never flips inside an Arabic line.
const text = value => escape(value)
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/`(.+?)`/g, '$1')
  .replace(/#?[A-Za-z0-9](?:[A-Za-z0-9.:/_%+-]*[A-Za-z0-9%+])?(?: [A-Za-z0-9](?:[A-Za-z0-9.:/_%+-]*[A-Za-z0-9%+])?)*(?![^<]*>)/g, run => /[A-Za-z]/.test(run) ? `<bdi>${run}</bdi>` : run)
  .replace(/\$\d+/g, '<bdi dir="ltr">$&</bdi>')
const image = path => pathToFileURL(join(root, path)).href
// Frames of the real tools' output, one per style, larger than the preview sheets the skills ship.
const art = name => `<img src="${image(`maintain/pdf-art/${name}.jpg`)}" alt="">`

const logo = `<svg class="logo" viewBox="0 0 30 27" aria-hidden="true"><rect x="0" y="2" width="30" height="6" rx="1.6" fill="#62D8CF"/><rect x="0" y="11" width="18" height="5" rx="1.5" fill="#FFECD1"/><rect x="20" y="11" width="10" height="5" rx="1.5" fill="#827865"/><rect x="0" y="19" width="30" height="4" rx="1.4" fill="#15616D"/><path d="M19 0v27" stroke="#FF965D" stroke-width="1.8"/></svg>`

const pages = []
// Pages between these two calls also go into the catalogue.
let inCatalogue = false
const page = (chapter, body, { cls = '', id = '' } = {}) => pages.push({ chapter, body, cls, id, catalogue: inCatalogue })
const cost = value => `<span class="cost c${['ببلاش', 'مجاني بحدود', 'اشتراك', 'رصيد مدفوع'].indexOf(value)}">${value}</span>`
const says = (list, count) => `<ul class="say">${list.slice(0, count).map(item => `<li>${text(item)}</li>`).join('')}</ul>`

const card = (guide, { steps = true, examples = 3 } = {}) => `
  <article class="skill" id="s-${guide.id}">
    <header><h2>${text(guide.title)}</h2>${cost(guide.cost)}<code>${guide.id}</code></header>
    <p class="what">${text(guide.what)}</p>
    ${guide.needs === 'مفيش' ? '' : `<p class="needs"><b>محتاجة:</b> ${text(guide.needs)}</p>`}
    ${steps ? `<ol>${guide.steps.map(step => `<li>${text(step)}</li>`).join('')}</ol>` : ''}
    <h3>قول له</h3>${says(guide.say, examples)}
  </article>`

page('الدليل', `
  <h1>اطلب اللي<br>في دماغك</h1>
  <p class="sub">${text('جهّزنالك 25 ستايل وأدوات تبدأ بيهم. ولو فكرتك مختلفة، احكيها والـ agent يعملهالك.')}</p>
  <div class="cover-shot">${[2, 6, 8, 25].map(n => art(`video-styles-${n}`)).join('')}</div>
  <div class="ruler"></div><div class="tracks"><i></i><i></i><i></i></div>
  <p class="by"><bdi>Kareem Hanafy</bdi><span>نسخة ${version}</span></p>`, { cls: 'cover' })

startPages({ page, text, image })

const ROUTES = [
  ['فيديو ليا وأنا بتكلم', ['clean-cut', 'captions', 'pre-publish']],
  ['فيديو طويل أو بودكاست', ['long-to-shorts', 'captions']],
  ['فكرة ومن غير كاميرا', ['script-writer', 'gemini-media', 'video-styles']],
  ['حاجة عايز أشرحها', ['script-writer', 'explain-board']],
  ['فيديو عجبني وعايز أتعلّم منه', ['video-transcript']],
]
page('ابدأ من هنا', `
  <h1>مش لازم تحفظ حاجة</h1>
  <p class="sub">${text('بتكتب بالمصري عايز إيه، والـ agent بيختار الـ skill لوحده. التلات جمل دول يكفّوك:')}</p>
  <div class="phrases">
    <div><b>1</b><p>«إيه اللي أقدر أعمله هنا؟»</p><span>بيقولك عندك إيه، وإيه يناسب اللي في إيدك.</span></div>
    <div><b>2</b><p>«إزاي أستعمل الكابشن؟»</p><span>${text('بيشرحلك أي skill أو ستايل خطوة خطوة، على فيديو بتاعك.')}</span></div>
    <div><b>3</b><p>«اعملها معايا دلوقتي»</p><span>بيبدأ، وبيوريك النتيجة قبل ما يكمّل.</span></div>
  </div>
  <h2 class="mid">معاك إيه؟</h2>
  <table class="route"><tbody>
    ${ROUTES.map(([have, ids]) => `<tr><th>${have}</th><td>${ids.map((id, i) => `<span>${i ? '<i></i>' : ''}<a href="#s-${id}">${text(byId[id].title)}</a></span>`).join(' ')}</td></tr>`).join('')}
  </tbody></table>`)

const STEPS = [
  ['جهّز', '«setup»', 'مرة واحدة بس، وتستنى كلمة READY.'],
  ['قص', '«شيل السكتات من الفيديو reel.mp4»', 'بيوريك الكلام بالأرقام، وإنت تختار يشيل إيه.'],
  ['اختار شكل', '«اعمله ستايل رقم 1»', 'أو «وريني أشكال الفيديو» وتختار من الصورة.'],
  ['كابشن', '«اعمل كابشن رقم 2»', 'صحّح الأسماء والأرقام قبل ما يركّبه.'],
  ['اشرح', '«اشرح التلات خطوات على سبورة»', 'لو فيه حاجة محتاجة تتشاف مكتوبة.'],
  ['صوت', '«ضيف مؤثرات على الحاجات المهمة بس»', 'هيقولك تسمع أنهي ثانية.'],
  ['راجع', '«بص على الفيديو قبل ما أنزله»', 'هيقولك إيه يتصلح، ويكتبلك كلام البوست.'],
  ['صدّر', '«صدّر MP4»', 'وإنت اللي بتنشر من التطبيق.'],
]
page('ابدأ من هنا', `
  <h1>الفيديو بيمشي كده</h1>
  <p class="sub">${text('حط الفيديو في فولدر Downloads، وامشي بالترتيب ده. كل خطوة جملة واحدة.')}</p>
  <ol class="path">${STEPS.map(([name, say, note], i) => `<li><b>${i + 1}</b><h2>${name}</h2><div><p>${text(say)}</p><span>${text(note)}</span></div></li>`).join('')}</ol>
  <div class="note"><h3>الطلب الكويس فيه 3 حاجات</h3><p>${text('اسم الملف، ورقم الشكل، والحاجة اللي تهمّك: «الفيديو reel.mp4، ستايل رقم 1، كابشن رقم 2، ولوّن كلمة خصم».')}</p></div>`)

const badge = look => `<b class="n">${look.number}</b>`
const quotes = list => `<ul class="say">${list.map(item => `<li>${text(item)}</li>`).join('')}</ul>`
const looks = id => byId[id].looks
const rules = look => `<h3>القواعد</h3><ul class="rules">${look.rules.map(item => `<li>${text(item)}</li>`).join('')}</ul>`
const WIDE = [5]
const stylePage = (id, look) => {
  const wide = WIDE.includes(look.number)
  const say = `<h3>${text('قول للـ agent')}</h3>${quotes(look.say.slice(0, 4))}`
  const intro = `<h1 class="named">${badge(look)}<span>${text(look.name)}</span></h1><p class="when">${text(look.when)}</p>`
  page(byId[id].title, `
    ${wide ? `${intro}<div class="wide">${art(`${id}-${look.number}`)}</div>${say}` : `<div class="duo"><section>${intro}${say}</section>${art(`${id}-${look.number}`)}</div>`}
    <div class="halves"><section><h3>هيعمل إيه</h3><ol>${look.does.map(item => `<li>${text(item)}</li>`).join('')}</ol></section><section>${rules(look)}</section></div>`,
  { cls: 'style', id: `${id}-${look.number}` })
}
const rowsPage = (id, title, sub, from, to, { shape, after = '' }) => page(byId[id].title, `
  <h1>${title}</h1><p class="sub">${text(sub)}</p>
  <div class="rows ${shape}">${looks(id).filter(look => look.number >= from && look.number <= to).map(look => `
    <article><div><h2>${badge(look)}<span>${text(look.name)}</span></h2><p>${text(look.when)}</p><p class="ask">${text(look.say[0])}</p>${look.rules[0] ? `<p class="rule">${text(look.rules[0])}</p>` : ''}</div>
      <figure>${shape === 'both' ? art(`${id}-${look.number}-wide`) : ''}${art(`${id}-${look.number}`)}</figure></article>`).join('')}</div>${after}`, { cls: 'tight', id: `${id}-${from}` })

const styles = looks('video-styles').filter(look => existsSync(join(root, `maintain/pdf-art/video-styles-${look.number}.jpg`)))
const PER_PAGE = 15
// 3 to 10 take the plural in Arabic, 11 and up the singular.
const counted = n => `${n} ${n > 10 ? 'ستايل' : 'ستايلات'}`
inCatalogue = true
for (let i = 0; i < styles.length; i += PER_PAGE) {
  page(byId['video-styles'].title, `
    <h1>${i ? 'وكمان دول' : `${counted(styles.length)} للفيديو كله`}</h1>
    <p class="sub">${text(i ? 'دوس على أي صورة تروح لصفحتها.' : 'دي بداية جاهزة، مش كل اللي تقدر عليه. قول له: «اعمل الفيديو reel.mp4 ستايل رقم 2».')}</p>
    <div class="gallery">${styles.slice(i, i + PER_PAGE).map(look => `<a href="#video-styles-${look.number}" ${WIDE.includes(look.number) ? 'class="flat"' : ''}>${art(`video-styles-${look.number}`)}<span>${badge(look)}<b>${text(look.name)}</b></span></a>`).join('')}</div>`,
  { cls: 'tight', id: i ? '' : 's-video-styles' })
}
const IDEAS = ['«عايز كلامي يطلع على لافتات محلات في شارع»', '«اعمل الفيديو كأنه لعبة فيديو قديمة، وكل نصيحة مرحلة»', '«خلّي الأرقام تتبني بمكعبات زي لعبة الأطفال»', '«خد كارت ستايل 11 وألوان ستايل 20، ونهاية من عندك»', '«شوف الفيديو ده، واعملّي حاجة بنفس الروح»']
page(byId['video-styles'].title, `
  <h1>وفي دماغك حاجة تانية؟</h1>
  <p class="sub">${text('الستايلات دي بداية جاهزة، مش آخرك. أي فكرة تقدر توصفها، قولها زي ما بتحكيها لصاحبك.')}</p>
  <h3>أفكار من برّه القايمة</h3>${quotes(IDEAS)}
  <h3 class="mid">هتمشي كده</h3>
  <ol>${['احكي الفكرة: هنشوف إيه، ويتحرّك إزاي، وعايز الناس تحس بإيه.', 'لو عندك صورة أو لينك شبهها، ابعته.', 'هيعملّك صورة واحدة الأول. قول «أيوه» أو قول تغيّر إيه.', 'هيكمّل الفيديو، ويفتحهولك تعدّل فيه.', 'عجبك؟ قول «احفظه باسمي»، وبعد كده يبقى ستايلك.'].map(step => `<li>${text(step)}</li>`).join('')}</ol>
  <div class="note"><h3>مش لازم تعرف اسم أي أداة</h3><p>${text('وصّف النتيجة بس. لو فيه جزء صعب يتعمل، هيقولك أنهي جزء ويديك أقرب حل.')}</p></div>`, { cls: 'style', id: 'ideas' })
for (const look of styles) stylePage('video-styles', look)

const GIVE = [
  ['إنت مين', 'شغلك وبتكلم مين', '«أنا مدرب جيم وبكلم ناس أول مرة تتمرن»'],
  ['لوجو أو لون', 'بياخد منه الألوان', '«خد الألوان من logo.png»'],
  ['صورتك', 'بيجرّب عليها الأشكال', '«دي صورتي me.jpg»'],
  ['حاجة عاجباك', 'صورة أو فيديو أو لينك', '«عاجبني شكل الفيديو ده»'],
]
const mine = byId['my-style']
page(mine.title, `
  <h1>${text('اعمل ستايل باسمك')}</h1>
  <p class="sub">${text('مش عاجبك ولا واحد فيهم؟ احكيله عن نفسك، وهو يعمل الستايل المناسب ليك ويحفظه.')}</p>
  <h3>ادّيله اللي عندك</h3>
  <div class="give">${GIVE.map(([name, why, say]) => `<div><h2>${name}</h2><p>${text(why)}</p><span>${text(say)}</span></div>`).join('')}</div>
  <h3 class="mid">هيمشي معاك كده</h3><ol>${mine.steps.map(step => `<li>${text(step)}</li>`).join('')}</ol>
  <h3>${text('قول للـ agent')}</h3>${quotes(mine.say)}`, { cls: 'style own', id: 's-my-style' })
page(mine.title, `
  <h1>${text('هيوريك 3 أشكال كده')}</h1>
  <p class="sub">${text('كل شكل فيه الكابشن والكارت والمشهد والغلاف. قول الرقم، وبعدها: «احفظه باسمي».')}</p>
  <img class="shot" src="${image('maintain/pdf-art/my-style.jpg')}" alt="">`, { cls: 'tight' })

rowsPage('captions', 'كابشن الريلز', 'كلمة بكلمة مع صوتك. قول الرقم، وهيوريك الكلام مكتوب تصحّحه قبل ما يركّبه.', 1, 4, { shape: 'tall' })
rowsPage('captions', 'كابشن الفيديو الطويل', 'سطر كبير وهادي تحت. ومعاه ملف ترجمة لليوتيوب لو قلت: «طلّعلي ملف ترجمة».', 5, 8, { shape: 'flat' })
rowsPage('explain-board', 'السبورة: اختار شكلها', 'السبورة بتكتب النقطة وإنت بتقولها. اختار الشكل، وقول له إنت تبقى فين.', 1, 3, { shape: 'board', after: `
  <h3 class="mid">إنت فين والسبورة شغالة؟</h3>
  <table class="where"><tbody><tr><th>فيديو بالطول</th><td>«أنا ظاهر تحت السبورة»</td></tr><tr><th>فيديو بالعرض</th><td>«أنا جنب السبورة»</td></tr><tr><th>أي فيديو</th><td>«السبورة على الشاشة كلها في الحتة دي بس»</td></tr></tbody></table>` })
rowsPage('explain-board', 'السبورة: بتكتب إيه؟', 'النقطة من كلمتين لأربعة. اكتبله الكلام بنفسك، أو سيبه يطلّعه من كلامك وتوافق عليه.', 4, 8, { shape: 'kind' })
rowsPage('thumbnail', 'الثمبنيل وغلاف الريل', 'بيطلّعلك الاتنين مع بعض: يوتيوب بالعرض، وغلاف الريل بالطول. العنوان 4 كلمات بالكتير.', 1, 4, { shape: 'both' })

// The person fills this in and pastes it to the agent, or sends it to whoever is editing for them.
const ORDER = [
  ['الفيديو', 'اسم الملف أو اللينك'], ['المدة والشكل', 'ريل بالطول، أو يوتيوب بالعرض'], ['الستايل', 'رقم'], ['الكابشن', 'رقم'],
  ['السبورة', 'رقم، لو محتاجها'], ['الغلاف', 'رقم، والعنوان'], ['لون البراند', 'أو اللوجو'], ['كلمات تتلوّن', '3 بالكتير'],
  ['لازم يظهر', 'منتج أو سعر أو اسم'], ['فكرة من عندك', 'أي حاجة مش في الكتالوج'], ['ممنوع', 'حاجة مش عايزها'],
]
page('الطلب', `
  <h1>املا طلبك</h1>
  <p class="sub">${text('اختار الأرقام من الصفحات اللي فاتت، واملا اللي تعرفه بس. اللي هتسيبه فاضي هيختارهولك.')}</p>
  <table class="order"><tbody>${ORDER.map(([name, hint]) => `<tr><th>${text(name)}<small>${text(hint)}</small></th><td></td></tr>`).join('')}</tbody></table>
  <div class="note"><h3>${text('مثال جاهز تنسخه للـ agent')}</h3><p>${text('«الفيديو: reel.mp4 بالطول. الستايل: 1. الكابشن: 2. الغلاف: 1 والعنوان وشك طالع ضلمة؟ لون البراند: #E4572E. لوّن كلمة خصم. لازم يظهر السعر 99 جنيه. ممنوع مزيكا.»')}</p></div>`, { cls: 'tight', id: 'order' })
inCatalogue = false

const listed = group => `<section><h2>${text(group)}</h2>${guides.filter(guide => guide.group === group)
  .map(guide => `<a href="#s-${guide.id}"><b>${text(guide.title)}</b><span>${text(guide.what)}</span></a>`).join('')}</section>`
const AI = 'التوليد بالـ AI'
page('الفهرس', `
  <h1>${text('شغالة على جهازك')}</h1>
  <p class="sub">${text('مش محتاجة أي حساب. دوس على الاسم وهتروح لصفحته.')}</p>
  <div class="index">${GROUPS.filter(group => group !== AI).map(listed).join('')}</div>`, { id: 'index', cls: 'tight' })

page('الفهرس', `
  <h1>${text('أدوات ليها حساب')}</h1>
  <p class="sub">${text('بتولّد صوت وصور ولقطات. مش لازم تستعملها، ولو هتبدأ بواحدة ابدأ باللي ببلاش.')}</p>
  <table class="money"><thead><tr><th>الأداة</th><th>بتعمل إيه</th><th>محتاجة</th></tr></thead><tbody>
    ${guides.filter(guide => guide.group === AI)
    .map(guide => `<tr><th><a href="#s-${guide.id}">${text(guide.title)}</a><br>${cost(guide.cost)}</th><td>${text(guide.what)}</td><td>${text(guide.needs)}</td></tr>`).join('')}
  </tbody></table>
  <div class="note"><h3>قبل ما تدفع حاجة</h3><p>${text('الـ agent لازم يقولك السعر وفاضلك كام، ويستنى موافقتك. الموافقة لمرة واحدة بس. ولو قالك «هصرف» من غير رقم، اسأله «بكام؟».')}</p></div>`, { cls: 'tight' })

const chapterOf = list => [...new Set(list.map(guide => guide.group))].join(' · ')
const cards = guides.filter(guide => !['video-styles', 'my-style'].includes(guide.id))
for (let i = 0; i < cards.length; i += 2) {
  const pair = cards.slice(i, i + 2)
  page(chapterOf(pair), pair.map(guide => card(guide)).join(''), { cls: 'pair' })
}

const shell = ({ chapter, body, cls, id }, i, book) => `
<section class="page ${cls}"${id ? ` id="${id}"` : ''}>
  <header class="top">${logo}<bdi class="brand">Editing Flow</bdi><span>${text(chapter)}</span></header>
  <main>${body}</main>
  ${i ? `<footer><span class="no">${String(i + 1).padStart(2, '0')}<small> / ${book.length}</small></span><i class="bar"><b style="width:${(i + 1) / book.length * 100}%"></b></i><a href="#${book.some(item => item.id === 'index') ? 'index' : 's-video-styles'}">الفهرس</a></footer>` : ''}
</section>`

const htmlOf = (title, book) => `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>Editing Flow | ${title}</title><style>
${faces}
${readFileSync(new URL('skills-pdf.css', import.meta.url), 'utf8')}
</style></head><body>${book.map(shell).join('')}<script>
document.fonts.ready.then(() => {
  // A long guide shrinks instead of running into the footer. Pages of one kind share a size, so the book stays even.
  const scales = new Map()
  const pages = [...document.querySelectorAll('.page:not(.cover)')].map(page => {
    const limit = page.clientHeight - parseFloat(getComputedStyle(page).paddingBottom)
    const end = page.querySelector('main').insertAdjacentElement('afterend', document.createElement('i'))
    return { main: page.querySelector('main'), kind: page.classList.contains('pair') ? 'pair' : page, fits: () => end.offsetTop <= limit }
  })
  for (const { main, kind, fits } of pages) {
    let scale = scales.get(kind) ?? 1
    main.style.zoom = scale
    while (scale > 0.7 && !fits()) main.style.zoom = scale -= 0.01
    scales.set(kind, scale)
  }
  for (const { main, kind } of pages) main.style.zoom = scales.get(kind)
})
</script></body></html>`

const setup = join(root, process.platform === 'win32' ? 'setup.cmd' : 'setup.sh')
const found = spawnSync(process.platform === 'win32' ? setup : 'bash', [...(process.platform === 'win32' ? [] : [setup]), '--run', 'hyperframes', 'browser', 'path'], { encoding: 'utf8' })
const browser = found.stdout.trim().split('\n').at(-1)
const temp = mkdtempSync(join(tmpdir(), 'skills-pdf-'))

// The book inside the workflow downloads with every update, so its pictures are smaller copies.
function light(html) {
  const copies = new Map()
  return html.replace(/src="(file:[^"]+\.jpg)"/g, (_, url) => {
    if (!copies.has(url)) {
      const copy = join(temp, `light-${copies.size}.jpg`)
      const made = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', fileURLToPath(url), '-vf', "scale='if(gt(iw,ih),min(iw,900),min(iw,480))':-2", '-q:v', '10', copy], { encoding: 'utf8' })
      if (made.status !== 0) throw new Error(made.stderr)
      copies.set(url, pathToFileURL(copy).href)
    }
    return `src="${copies.get(url)}"`
  })
}

function print(folder, name, title, book, finish = html => html) {
  const source = join(temp, `${name}.html`)
  mkdirSync(join(root, folder), { recursive: true })
  const target = join(root, folder, `${name}.pdf`)
  writeFileSync(source, finish(htmlOf(title, book)))
  const printed = spawnSync(browser, ['--headless', '--disable-gpu', '--allow-file-access-from-files', '--no-pdf-header-footer',
    '--virtual-time-budget=12000', `--print-to-pdf=${target}`, pathToFileURL(source).href], { encoding: 'utf8' })
  if (printed.status !== 0) throw new Error(printed.stderr)
  console.log(`${folder}/${name}.pdf: ${book.length} pages, ${Math.round(statSync(target).size / 1024)} KB${branded ? '' : ' (bundled fonts)'}`)
}

const [cover, ...rest] = pages
const catalogueCover = { ...cover, chapter: 'الكتالوج', body: cover.body.replace(/<h1>[\s\S]*?<\/h1>/, '<h1>كتالوج<br>الستايلات</h1>').replace(/<p class="sub">[\s\S]*?<\/p>/, `<p class="sub">${text(`${counted(styles.length)}، ومعاهم الكابشن والسبورة والغلاف. اختار رقم أو احكي فكرتك، واملا الطلب اللي في آخر صفحة.`)}</p>`) }
print('docs', 'skills-guide', 'دليل الـ skills', pages, light)
print('dist', 'styles-catalogue', 'كتالوج الستايلات', [catalogueCover, ...rest.filter(item => item.catalogue)])
if (process.argv.includes('--keep')) console.log(temp)
else rmSync(temp, { recursive: true, force: true })
