// The eight caption styles. Sizes are for a 1080 px short side; `u` scales them to the project.
// `split` decides how many words share a card, `css` is the look, `enter` runs once per card with:
//   card, line (its text block), words ([element, spoken time]), start, end, i, tl, accent, ink

const SHORT = { left: 150, right: 150, top: 1000, height: 240 }
const outline = (u, width) => `-webkit-text-stroke: ${width * u}px #0b0c0f; paint-order: stroke fill; `
  + `filter: drop-shadow(0 ${8 * u}px ${14 * u}px rgba(0, 0, 0, .4));`
const fadeOut = 'tl.to(line, { opacity: 0, duration: 0.1, ease: "power2.in" }, Math.max(start + 0.1, end - 0.1));'

export const STYLES = {
  'word-pop': {
    title: 'كلمة كلمة', format: 'short', when: 'ريل سريع وحماسي: كل كلمة لوحدها كبيرة في النص',
    font: 'rubik', face: '900 100px "Rubik"', accent: '#FFD23F', ink: '#FFFFFF', single: true,
    css: u => `.line { font: 900 ${176 * u}px/1.35 "Rubik"; ${outline(u, 24)} }`,
    enter: 'tl.fromTo(line, { scale: 0.62, rotation: i % 2 ? 4 : -4 }, { scale: 1, rotation: 0, duration: 0.2, ease: "back.out(2.2)" }, start);',
  },
  'word-highlight': {
    title: 'الكلمة المنوّرة', format: 'short', when: 'كلام للكاميرا: الجملة باينة، والكلمة اللي بتتقال بتنوّر',
    font: 'readex', face: '700 100px "Readex Pro"', accent: '#62D8CF', ink: '#FFFFFF', split: { maxWords: 4, maxChars: 20 },
    css: u => `.line { font: 700 ${76 * u}px/1.5 "Readex Pro"; padding: ${14 * u}px ${26 * u}px ${20 * u}px; border-radius: ${28 * u}px; background: rgba(9, 14, 18, .86); }
    .w { padding: 0 ${12 * u}px ${4 * u}px; border-radius: ${16 * u}px; }`,
    enter: `tl.fromTo(line, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.14, ease: "power3.out" }, start);
        words.forEach(([word, at], n) => {
          tl.to(word, { backgroundColor: accent, color: "#0b1014", duration: 0.07 }, at);
          if (words[n + 1]) tl.to(word, { backgroundColor: "rgba(0, 0, 0, 0)", color: ink, duration: 0.1 }, words[n + 1][1]);
        });
        ${fadeOut}`,
  },
  'word-stack': {
    title: 'الجملة بتتبني', format: 'short', when: 'هوك أو جملة مهمة: الكلام بيتركّب كلمة كلمة والمهم أكبر',
    font: 'rubik', face: '900 100px "Rubik"', accent: '#FFD23F', ink: '#FFFFFF', split: { maxWords: 6, maxChars: 30 }, rows: true,
    box: { ...SHORT, top: 800, height: 440 },
    css: u => `.line { display: flex; flex-direction: column; align-items: center; font: 900 ${92 * u}px/1.24 "Rubik"; ${outline(u, 18)} }
    .row.big { font-size: ${178 * u}px; line-height: 1.16; }`,
    enter: `words.forEach(([word, at]) => tl.fromTo(word, { opacity: 0, y: 30, scale: 0.86 }, { opacity: 1, y: 0, scale: 1, duration: 0.18, ease: "back.out(1.6)" }, at));
        ${fadeOut}`,
  },
  'paper-strip': {
    title: 'شريط ورق', format: 'short', when: 'مع ستايل فوكس: كلام مطبوع على ورق مقطوع وتحديد بالماركر',
    font: 'lalezar', face: '400 100px "Lalezar"', accent: '#FFD84D', ink: '#1C1A17', split: { maxWords: 5, maxChars: 24 }, paper: true,
    css: u => `.paper { filter: drop-shadow(${5 * u}px ${9 * u}px ${8 * u}px rgba(0, 0, 0, .42)); }
    .line { font: 400 ${98 * u}px/1.36 "Lalezar"; padding: ${8 * u}px ${46 * u}px ${14 * u}px; background: #F5ECDB; }
    .key { color: inherit; background: linear-gradient(var(--accent), var(--accent)) right 62% / 0% 58% no-repeat; padding: 0 ${10 * u}px; }`,
    enter: `const strip = line.parentElement, lean = i % 2 ? 1.4 : -1.6;
        tl.fromTo(strip, { scale: 1.22, rotation: lean * 3, opacity: 0 }, { scale: 1, rotation: lean, opacity: 1, duration: 0.16, ease: "power4.out" }, start);
        words.forEach(([word, at]) => word.classList.contains("key") && tl.to(word, { backgroundSize: "100% 58%", duration: 0.24, ease: "power2.inOut" }, at + 0.06));
        tl.to(strip, { opacity: 0, duration: 0.08 }, Math.max(start + 0.16, end - 0.08));`,
  },
  'line-clean': {
    title: 'سطر واضح', format: 'long', when: 'يوتيوب وبودكاست: سطر كامل هادي تحت، من غير خلفية',
    font: 'readex', face: '600 100px "Readex Pro"', accent: '#FFD23F', ink: '#FFFFFF', split: { maxWords: 9, maxChars: 40 },
    css: u => `.line { font: 600 ${72 * u}px/1.5 "Readex Pro"; text-shadow: 0 ${2 * u}px ${5 * u}px rgba(0, 0, 0, .75), 0 0 ${30 * u}px rgba(0, 0, 0, .55); }
    .key { color: inherit; }`,
    enter: `tl.fromTo(line, { opacity: 0 }, { opacity: 1, duration: 0.12 }, start);
        ${fadeOut}`,
  },
  'line-plate': {
    title: 'سطر على خلفية', format: 'long', when: 'شرح أو شاشة مزحومة: نفس السطر على خلفية غامقة',
    font: 'readex', face: '600 100px "Readex Pro"', accent: '#FFD23F', ink: '#FFFFFF', split: { maxWords: 9, maxChars: 40 },
    css: u => `.line { font: 600 ${64 * u}px/1.5 "Readex Pro"; padding: ${8 * u}px ${34 * u}px ${15 * u}px; border-radius: ${16 * u}px; background: rgba(8, 12, 16, .82); }
    .key { color: var(--accent); }`,
    enter: `tl.fromTo(line, { opacity: 0 }, { opacity: 1, duration: 0.12 }, start);
        ${fadeOut}`,
  },
  'line-keyword': {
    title: 'سطر كبير بينوّر', format: 'long', when: 'مقطع مهم في فيديو طويل: سطر كبير بينوّر مع الكلام والمهم ملوّن',
    font: 'rubik', face: '800 100px "Rubik"', accent: '#FFD23F', ink: '#FFFFFF', split: { maxWords: 7, maxChars: 34 },
    css: u => `.line { font: 800 ${94 * u}px/1.4 "Rubik"; ${outline(u, 14)} }
    .w { opacity: .42; }`,
    enter: `tl.fromTo(line, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.14, ease: "power3.out" }, start);
        words.forEach(([word, at]) => tl.to(word, { opacity: 1, duration: 0.09 }, at));
        ${fadeOut}`,
  },
  'line-cinema': {
    title: 'سينما', format: 'long', when: 'حكاية أو وثائقي: خط كلاسيكي كريمي بيظهر بهدوء',
    font: 'amiri', face: '700 100px "Amiri"', accent: '#E9B872', ink: '#F4E8D0', split: { maxWords: 9, maxChars: 40 },
    css: u => `.line { font: 700 ${86 * u}px/1.6 "Amiri"; text-shadow: 0 ${2 * u}px ${6 * u}px rgba(0, 0, 0, .8), 0 0 ${40 * u}px rgba(0, 0, 0, .5); }`,
    enter: `tl.fromTo(line, { opacity: 0, filter: "blur(6px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.4, ease: "power1.out" }, start);
        tl.to(line, { opacity: 0, duration: 0.25 }, Math.max(start + 0.4, end - 0.25));`,
  },
}

/** Where the text sits. Short: above the buttons and caption that the apps draw. Long: the usual subtitle line. */
export const placeOf = (style, vertical) => style.box && vertical ? style.box
  : vertical ? SHORT : { left: 150, right: 150, bottom: 64, height: 190 }
