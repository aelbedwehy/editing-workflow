---
name: explain-board
description: A board the presenter explains on. While they talk it writes the point by hand, as a list, boxes joined by arrows, a two column comparison, one big number or A + B = C, on a whiteboard, a chalk board or a paper notebook. Use for «اعمل سبورة», «board أشرح عليها», «اكتب النقط وأنا بتكلم», «ارسم الخطوات», «قارن بين الاتنين», «اكتب الرقم كبير», whiteboard, chalkboard or explainer board.
---

# Explain board

You write a small JSON from the transcript; one command draws it, and each item is written as its words are said.

## 1. What they choose

Show [preview.jpg](../../../skills/explain-board/preview.jpg). They answer with numbers: a board (1 to 3) and, if they care, what goes on it (4 to 8). Pick the rest yourself.

| # | `theme` or `kind` | Fits |
| --- | --- | --- |
| 1 | `white` (default) | Anything |
| 2 | `chalk` | A lesson, a classroom feel |
| 3 | `notebook` | Personal notes, students |
| 4 | `steps` (2 to 5) | Tips, mistakes, a checklist |
| 5 | `flow` (2 to 4) | One thing leads to the next |
| 6 | `compare` (1 to 4 a side) | Right and wrong, before and after |
| 7 | `number` (number, then a line under it) | One figure that matters |
| 8 | `equation` (2 to 4 terms, the last is the result) | Ingredients of a result |

Ask one thing in words: does the board take the whole screen (`"layout": "full"`, default), or do they stay visible (`"top"` on vertical: board above, person below; `"side"` on wide: person beside it)?

Use a board where something is being explained, not over the whole video. Two or three boards in a short is plenty; the person's face carries the rest.

## 2. Words

Work on the edited cut. If `<project>/words.json` is missing: `RUN captions listen <video> -o <project>/words.json`, then correct it as the [captions skill](../../../skills/captions/SKILL.md) says. No speech to hear: give seconds instead of phrases.

## 3. Write `<project>/board.json`

```json
{ "theme": "white", "layout": "top", "face": [0.5, 0.3],
  "boards": [
    { "kind": "steps", "title": "قبل ما تصوّر", "until": "وبعدين",
      "items": [
        { "text": "اكتب الهوك", "at": "أول حاجة" },
        { "text": "ظبّط النور", "at": "النور", "mark": "tick" },
        { "text": "متبدأش بالسلام", "at": "السلام", "mark": "cross", "markAt": "غلط" } ] },
    { "kind": "compare", "at": "دلوقتي قارن",
      "columns": [
        { "title": "صح", "mark": "tick", "at": "الصح", "items": [ { "text": "سؤال", "at": "بسؤال" } ] },
        { "title": "غلط", "mark": "cross", "at": "الغلط", "items": [ { "text": "مقدمة", "at": "بمقدمة" } ] } ] }
  ] }
```

- **Board text is not the caption.** Two to four words an item, a title of up to four. Never copy whole sentences.
- `at` is a phrase copied from `words.json` (one to three words), or seconds. Without it the item's own text is looked up. The first item needs one of the two.
- Write items in the order they are said. The right column of `compare` is the first one.
- `mark`: `tick`, `cross`, `circle`, `underline`, `highlight`, `strike`. `markAt` draws it later, on its own phrase. A number and an equation's result are circled by themselves.
- `equation` puts `+` between terms and `=` before the last; `"op": "-"` (or `×`, `÷`) on a term changes its sign.
- A board appears a moment before its first item and leaves after the last is read. `at` and `until` on the board override that.
- Numbers as `0-9`: the handwriting draws `٣` in a way many read as `٢`.
- One board needs no `boards` list. `theme` and `layout` may differ per board. `"accent": "#E4572E"` is their brand colour.

**`face`** (for `top` and `side`) is where the face is in the picture, as parts of width and height. Never guess: `RUN ffmpeg -ss 5 -i <video> -frames:v 1 <project>/face.jpg`, look, then write it (`[0.5, 0.45]` is a face just above the middle). `"zoom": 1.2` enlarges a small person.

## 4. Build

```
RUN board build <project>/board.json --project <project>
```

It reads `words.json` from the project (`--words` for another file), writes `compositions/board.html` and prints each item's time and a `mount` line. Paste that line inside the root element of `index.html` once, before the captions line. Building again replaces the board; the line stays.

For `top` and `side` there is nothing else to do: the scene carries a silent copy of the footage, moves it aside, and hands the full frame back. Do not move or cover the video in `index.html` yourself. It finds `<video>` tags in `index.html`; if the footage lives elsewhere, add `--footage assets/<file>` (a file on the same timeline, uncut).

## 5. Look, then hand over

`RUN hyperframes check --json`, then `RUN hyperframes snapshot --at <times>` shortly after each item's printed time, and look:

- The person's face is whole, under or beside the board, and captions do not cover the mouth. If not, fix `face`.
- Text is large. If it is small, cut words or split into two boards.
- `outside_safe_zone` on the right edge is acceptable; an error is not.

Read every `NOTE` the build prints: a phrase found out of order means the wrong time. Then `RUN hyperframes review "<project>"` and send them the item times to watch. For sound, the printed times are where `tick` cues go ([sound-effects](../../../skills/sound-effects/SKILL.md)).

## Limits

- 9:16 and 16:9 only. Square and 4:5 are refused.
- The video is re-cut, trimmed or regraded: build the board again. Its times and its copy of the picture are fixed when built.
- Dragging the board scene in the desktop app moves the writing but breaks lip sync in `top` and `side`. Change `board.json` and rebuild instead.
- Punch-ins or crops done on the footage in `index.html` are not on the board's copy; a colour grade is.
- It writes and draws simple marks and arrows. It does not draw pictures, charts or icons.
