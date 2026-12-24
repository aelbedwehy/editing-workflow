// The motion every scene shares. It runs inside the scene file, where `tl`, `scope` and `SCENE` exist.
// Everything is a tween on the timeline, so scrubbing and rendering see the same frame.
export const MOTION = `const all = s => [...scope.querySelectorAll(s)];
const one = s => scope.querySelector(s);
const { length, u, pushAt, pushTo } = SCENE;

// Colours set on this one scene land on its host, but the sheet inside declares its own defaults.
const sheet = one(".vx-stage").parentElement;
["ground", "accent"].forEach(name => {
  const chosen = scope.style.getPropertyValue("--" + name);
  if (chosen && sheet !== scope) sheet.style.setProperty("--" + name, chosen);
});

// A scene that has not started yet has no layout to measure, so text is measured on a canvas.
const pen = document.createElement("canvas").getContext("2d");
const widthOf = (el, text, size) => {
  const style = getComputedStyle(el);
  pen.font = style.fontWeight + " " + size + "px " + style.fontFamily;
  return pen.measureText(text).width;
};
const sizeOf = el => parseFloat(getComputedStyle(el).fontSize);

// Long text shrinks, or balances over two lines, instead of leaving its paper.
all("[data-fit]").forEach(el => {
  const room = Number(el.dataset.fit), text = el.textContent.trim(), size = sizeOf(el);
  let fitted = size;
  if (el.dataset.lines === "2") {
    Object.assign(el.style, { whiteSpace: "normal", textWrap: "balance", width: room + "px" });
    fitted = Math.min(size, size * room * 1.8 / widthOf(el, text, size));
    fitted *= Math.min(1, room / Math.max(...text.split(/\\s+/).map(word => widthOf(el, word, fitted))));
  } else {
    fitted *= Math.min(1, room / widthOf(el, text, size));
  }
  if (fitted < size) el.style.fontSize = fitted + "px";
});

// A long article gets smaller type until it fits between the headline area and the captions.
all("[data-tall]").forEach(el => {
  const room = Number(el.dataset.tall), inner = Number(el.dataset.inner), fixed = Number(el.dataset.fixed);
  const blocks = [...el.querySelectorAll("h2, .vx-quote")].map(node => [node, sizeOf(node), node.tagName === "H2" ? 1.35 : 1.8]);
  const rows = (node, size) => node.textContent.trim().split(/\\s+/).reduce((state, word) => {
    const line = state.line ? state.line + " " + word : word;
    return state.line && widthOf(node, line, size) > inner ? { count: state.count + 1, line: word } : { count: state.count, line };
  }, { count: 1, line: "" }).count;
  const tall = k => fixed * k + blocks.reduce((sum, [node, size, leading]) => sum + rows(node, size * k) * size * k * leading, 0);
  let k = 1;
  while (k > 0.6 && tall(k) > room) k -= 0.05;
  el.style.setProperty("--k", k);
});

const MOVES = {
  right: [{ x: 1000, y: 70, rotation: 26 }, 0.5, "back.out(1.15)"],
  left: [{ x: -1000, y: -50, rotation: -26 }, 0.5, "back.out(1.15)"],
  drop: [{ y: -1100, rotation: -9 }, 0.46, "back.out(1.1)"],
  rise: [{ y: 900, rotation: 12 }, 0.5, "back.out(1.2)"],
  slap: [{ scale: 1.45, rotation: 7 }, 0.2, "power4.in"],
  pop: [{ scale: 0.2, rotation: -16 }, 0.34, "back.out(1.9)"],
};
const hits = [];
all("[data-in]").forEach((el, i) => {
  const at = Number(el.dataset.in), rest = Number(el.dataset.rot) || 0, sway = Number(el.dataset.sway) || 0;
  const body = el.firstElementChild;
  const [from, time, ease] = MOVES[el.dataset.move] || MOVES.pop;
  let landed = at + time;
  if (at <= 0) {
    // The opening frame is the thumbnail: already there, just settling.
    landed = 0.34;
    tl.fromTo(body, { scale: 1.12, rotation: rest - 4 }, { scale: 1, rotation: rest, duration: landed, ease: "power3.out" }, 0);
  } else {
    const start = { x: 0, y: 0, scale: 1, rotation: rest, ...from };
    start.x *= u; start.y *= u; start.rotation = rest + (from.rotation || 0);
    tl.fromTo(body, start, { x: 0, y: 0, scale: 1, rotation: rest, duration: time, ease }, at);
    tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.05 }, at);
    if (el.dataset.move === "slap") tl.to(body, { keyframes: { scale: [0.95, 1.02, 1] }, duration: 0.18, ease: "none" }, landed);
    if (el.dataset.quiet !== "1") hits.push(landed - 0.04);
  }
  if (sway) {
    const swing = 1.15, settle = landed + 0.2, side = i % 2 ? sway : -sway;
    const times = Math.ceil((length - settle) / swing);
    if (times > 0) {
      tl.to(body, { rotation: rest + side, duration: 0.55, ease: "sine.inOut" }, settle);
      tl.to(body, { rotation: rest - side, duration: swing, ease: "sine.inOut", repeat: times, yoyo: true }, settle + 0.55);
    }
  }
});

// The camera creeps in, and jolts a little each time paper lands.
const cam = one(".vx-cam"), jolt = one(".vx-jolt");
if (cam) tl.fromTo(cam, { scale: 1 }, { scale: pushTo, duration: Math.max(0.6, length - pushAt), ease: pushAt ? "power2.inOut" : "none" }, pushAt);
let quiet = 0;
hits.sort((a, b) => a - b).forEach(at => {
  if (at < quiet || !jolt) return;
  quiet = at + 0.24;
  tl.fromTo(jolt, { x: 0, y: 0 }, { keyframes: { x: [9 * u, -6 * u, 3 * u, 0], y: [-8 * u, 5 * u, -2 * u, 0] }, duration: 0.22, ease: "none", immediateRender: false }, at);
});

all(".vx-bit").forEach((bit, i) => tl.to(bit, { y: Number(bit.dataset.drift), x: (i % 2 ? 1 : -1) * 18 * u, rotation: Number(bit.dataset.spin), duration: length, ease: "none" }, 0));

// Strokes that draw themselves: crosses and hand circles.
all("[data-draw]").forEach(path => {
  tl.fromTo(path, { strokeDasharray: "100 100", strokeDashoffset: 100, opacity: 0 },
    { strokeDashoffset: 0, duration: 0.24, ease: "power2.inOut" }, Number(path.dataset.draw));
  tl.to(path, { opacity: 1, duration: 0.02 }, Number(path.dataset.draw));
});

// The highlighter runs over the key words from right to left, one word after the other.
const marked = all(".vx-mk");
if (marked.length) {
  const total = marked.reduce((sum, word) => sum + word.textContent.length, 0);
  let at = SCENE.markAt;
  marked.forEach(word => {
    const time = Math.min(1.4, 0.05 * total) * word.textContent.length / total;
    tl.fromTo(word, { backgroundSize: "0% 72%" }, { backgroundSize: "100% 72%", duration: time, ease: "none" }, at);
    at += time;
  });
}

// A number counts up to what is written in the page, so editing the text still works.
all("[data-count]").forEach(el => {
  const text = el.textContent;
  const found = /[0-9٠-٩]+(?:[,٬][0-9٠-٩]{3})*(?:[.٫][0-9٠-٩]+)?/.exec(text);
  if (!found) return;
  const digits = "٠١٢٣٤٥٦٧٨٩", arabic = /[٠-٩]/.test(found[0]);
  const plain = found[0].replace(/[٠-٩]/g, d => digits.indexOf(d)).replace(/[,٬]/g, "").replace("٫", ".");
  const decimals = (plain.split(".")[1] || "").length, grouped = /[,٬]/.test(found[0]);
  const show = value => {
    let out = value.toFixed(decimals);
    if (grouped) out = out.replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",");
    if (arabic) out = out.replace(/\\d/g, d => digits[d]).replace(".", "٫");
    el.textContent = text.slice(0, found.index) + out + text.slice(found.index + found[0].length);
  };
  const state = { value: 0 };
  tl.fromTo(state, { value: 0 }, { value: Number(plain), duration: 0.8, ease: "power2.out", onUpdate: () => show(state.value) }, Number(el.dataset.count));
});

// Paper slides over the last scene, and off again when nothing follows it.
const stage = one(".vx-stage");
const AWAY = { right: { xPercent: 104 }, left: { xPercent: -104 }, up: { yPercent: 104 }, down: { yPercent: -104 } };
if (AWAY[SCENE.enter]) tl.fromTo(stage, AWAY[SCENE.enter], { xPercent: 0, yPercent: 0, duration: SCENE.slide, ease: "power3.inOut" }, 0);
if (SCENE.exit === "out") {
  const back = AWAY[SCENE.enter] || AWAY.right;
  tl.to(stage, { xPercent: -(back.xPercent || 0), yPercent: -(back.yPercent || 0), duration: SCENE.slide, ease: "power3.in" }, length - SCENE.slide);
}`
