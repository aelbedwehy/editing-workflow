# 20. Swiss poster

Base id: `video-styles/swiss-poster`

## Choose it when

Rules, principles, numbered lessons, essays or opinion reels where clean structure sells the authority. Works with a talking head (short poster cards between camera beats) or audio-only as a sequence of strict typographic pages. Not for warm personal vlogs or messy collage stories.

## Look

International Typographic Style: one warm paper ground (`#ebe9e3`), one typeface (`Alexandria`), crisp black rules and hairline 6-column guides, big Arabic type set flush right, and one signal red (`#e32213`) for the single shape or figure that breaks the grid. No gradients, shadows, blur or stock photos. Override the signal colour once in `<project>/look.json`: `{ "colors": { "accent": "#1f4fd8" } }`.

## Captions

`word-highlight` on vertical (`line-plate` on wide) ([captions](../../captions/SKILL.md)). Both samples keep y 1000-1248 clear on vertical so captions sit in clean paper without touching the type or the lower modules. On audio-only reels where the poster carries the words, captions may be skipped.

## Pace

- With camera: play the speaker live, cut to a poster card for 2 to 4 seconds on each rule or number, then cut back.
- Audio-only: 3 to 5 seconds per page, alternating `swiss-page` (claim) and `swiss-number` (chapter or stat).
- Rotate `swiss-page`'s `--set shape=` across `circle`, `block` and `bar` so consecutive pages never repeat the same red form.

## Scenes and tools

| Beat | Command |
| --- | --- |
| Claim page | `RUN scene add swiss-page --project <dir> --at "الكلمة" --duration 4.5 --set "lines=خطوة @خطوة \| صغيرة \| كل يوم" --set "section=القاعدة" --set index=01 --set shape=circle` |
| Big number | `RUN scene add swiss-number --project <dir> --at "الرقم" --duration 4 --set number=21 --set "line=يوم عشان العادة تثبت" --set "section=النتيجة" --set index=02` |

- `swiss-page`: 1 to 3 short lines (1 to 3 words each), split by `|`. End a line with `@spoken words` from `words.json` to land it on the voice. `side` is the vertical margin note (leave empty to hide).
- `swiss-number`: one giant numeral (`01`, `21`, `80%`, `1000`) plus one short line of 2 to 5 words. `--set tone=ink` sets the numeral black with a red rule instead of red.

## Sound

The voice leads. `RUN sound place <project>/shot-cues.json --project <project>` adds dry print transitions, hits and clicks. No music bed unless asked.

## Never

- Two typefaces, extra colours, gradients, stickers or glossy effects.
- Long paragraphs on a page: if a claim exceeds 3 short lines, split it into two scenes.
- A number or claim the script did not state.

## Order of work

1. Cut the video (or clean the voice note), then `RUN captions listen` and correct `words.json`.
2. Show the programme in Arabic: chapter numbers, scene (`swiss-page` or `swiss-number`), exact words and timing. Get a yes.
3. Add each scene with `RUN scene add ...`, rotating `shape` and `index`.
4. Build `word-highlight` captions if needed, then `RUN sound place <project>/shot-cues.json --project <project>`.
5. `RUN hyperframes check --json`, snapshot every poster card, then `RUN hyperframes review "<project>"`.

A new cut changes timings: listen again, fix `shots.json`, then `RUN scene build --project <dir>`.

Grammar adapted from ghost-editor (MIT), see ../credits.md.
