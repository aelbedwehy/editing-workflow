# 10. Data story

Base id: `video-styles/data-story`

## Choose it when

The speaker compares quantities, tracks a change over time or shows a share of a whole: reports, budgets, study figures or their own measurements. Works as cutaways in a talking head or as a full voiceover film. Without real numbers and a source, ask for them first or offer another style.

## Look

Cream dot-grid paper taped on a green cutting mat, drawn live by a red-blue pencil with shavings and a rubber on the desk. Blue pencil for the data, red for the standout bar, last point or slice, plus a hand-drawn red circle. Between chart pages the speaker stays as shot: no filter or graphic on the face.

## Captions

`word-highlight` ([captions](../../captions/SKILL.md)) on shorts (`line-plate` on wide). Every chart detects `captions` in `index.html` and shifts up out of the caption band automatically, hiding the handwritten `note`. If they want `note` shown on a chart, omit those seconds from `words-camera.json` when building captions.

## Pace

- Hard cut to the paper on the sentence that introduces the number, 4 to 7 seconds per chart, back to the face between pages.
- One question and one chart per page: 2 to 6 bars, 2 to 7 points, or 1 share.
- Land each bar, point or slice on the word that names it (`@words` or `said`).

## Scenes and tools

| Need | Command |
| --- | --- |
| Compare categories | `RUN scene add chart-bars --project <dir> --at "first words" --until "last words" --set title="وقتي بيروح فين؟" --set unit="بالدقيقة" --set "items=تصوير = 20 @تصوير \| مونتاج = 90 @مونتاج \| نشر = 10 @نشر" --set key="مونتاج" --set source="تجربتي آخر شهر"` |
| Change over time | `RUN scene add chart-line --project <dir> --at "first words" --until "last words" --set title="وقت المونتاج كل أسبوع" --set unit="بالدقيقة" --set "points=أسبوع 1 = 90 @أسبوع 1 \| أسبوع 4 = 25 @أسبوع 4" --set source="جدول شغلي مارس 2026"` |
| Part of a whole | `RUN scene add chart-share --project <dir> --at "first words" --until "last words" --set title="الوقت راح فين؟" --set value=70 --set total=100 --set what="في المونتاج" --set said="سبعين" --set source="حسابي على 10 ريلز"` |

Type a plain `|` between items (escaped above only for the table). Items run right to left (first item on the right); scales always start at zero.

- **Real numbers and source are mandatory.** Never invent, estimate or extrapolate figures, and never keep the example source. Always pass `--set source="..."` with the real source and date (or their own count). If `source` is left empty after changing numbers, the chart prints a red warning on screen so it cannot ship unsourced.
- `chart-bars` colours `key` red (or the largest bar if empty). `chart-share` displays `70%` when `total=100`, or `7 من 10` for any other `total`. `note` (bars, line) appears only when captions are off.

## Sound

Their voice, plus `RUN sound place <project>/shot-cues.json --project <project>`: a page transition and a tick on each bar, point or slice. No music unless they ask.

## Never

- A number, percentage, date or source the person did not provide or confirm.
- Shipping a chart with the placeholder source or the red missing-source warning.
- Two charts on one page, or scales that do not start at zero.
- Two chart pages back to back with no camera beat between them, when they are on camera.

## Order of work

1. Lock the cut, then `RUN captions listen` and correct `words.json`.
2. Get the exact numbers, units and source from the person for every chart. Show the beat list (time, chart, figures, source) and get a yes.
3. `RUN scene add ...` for each chart (at least 4 seconds so the pencil finishes cleanly).
4. `RUN captions build ... --style word-highlight` (paste its `mount` line into `index.html` once), then sound.
5. `RUN hyperframes check --json` and a snapshot near the end of each chart to verify numbers, source and spacing, then `RUN hyperframes review "<project>"`.

Grammar adapted from ghost-editor (MIT), see ../credits.md.
