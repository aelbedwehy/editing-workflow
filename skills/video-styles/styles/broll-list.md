# 18. B-roll list

Base id: `video-styles/broll-list`

## Choose it when

A calm voice-over listing 4 to 8 observations about a place, a trip, a routine, or a craft, told over the person's own B-roll shots (a brief selfie opener is fine). Not for straight talking heads, screen tutorials, or data charts.

## Look

Fast, clean B-roll in one warm natural colour world (no posed stock models, no heavy filters). Typography carries the list in two voices: classic `Amiri` (`mood`) for places and feelings, heavy `Rubik` (`fact`) for numbers and surprises. White gallery collage pages (`collage-page`) and 3-band triptychs (`triptych`) break the rhythm. Replace the placeholder coastal photos with the person's own shots.

## Captions

None over the B-roll list: the big word and small subline are the text, and full-sentence captions would clutter the shots. If the reel opens with a short talking-head line before the list starts, run `word-highlight` on those seconds only (`words-camera.json`, [captions](../../captions/SKILL.md)).

## Pace

- Hook: `collage-page` on the opening promise (number + place + hook), 2.5 to 4 seconds.
- B-roll cuts: hard cuts every 1.2 to 2.5 seconds on spoken words, one shot per idea.
- `place-word`: 1.5 to 2.6 seconds, one big key word (1 to 2 words) + a short subline (2 to 6 words) landing on the voice.
- `triptych`: 2.8 to 4 seconds, once or twice in a reel to group three moments or details together.

## Scenes and tools

| Need | Command |
| --- | --- |
| Hook or chapter card on white | `RUN scene add collage-page --project <dir> --at 0 --until "end of hook" --set kicker="5 حاجات هتلاحظها" --set title="المدينة دي" --set "label=هتغيّر يومك @said word" --set tag="جنب البحر"` |
| Big word + subline over a shot | `RUN scene add place-word --project <dir> --at "key word" --duration 2.2 --set word="الهدوء" --set "sub=على بعد خطوتين من البحر @said word" --set voice=mood --set kicker="01"` |
| Fact, number or contrast beat | the same with `--set voice=fact --set word="مفيش عربيات"` |
| Three pictures stacked in order | `RUN scene add triptych --project <dir> --at "first words" --duration 3.4 --set "pictures=a.jpg \| b.jpg \| c.jpg" --set "items=شوارع هادية @said1 \| قهوة الصبح @said2 \| والبحر قدامك @said3"` |

Type a plain `|` between items (it is escaped above only for the table).

- `collage-page` shrinks the project's own footage into the card; pass `--set picture=<photo.jpg>` only when replacing it with a still. `kicker` and `tag` may be empty.
- `triptych`: set `--set title="3 أسباب كفاية"` to show one centered pill instead of three band labels.
- Put `@spoken words` (or `@seconds`) at the end of `sub`, `label`, or any `triptych` item to time it to the voice.

## Sound

Their calm voice-over all the way. Sparse cues from `RUN sound place <project>/shot-cues.json --project <project>` (card shrink, word beats, triptych slides). A soft instrumental bed only if they ask and own the rights.

## Never

- Full-sentence captions on top of `place-word`, `collage-page`, or `triptych`.
- Posed stock models, strangers' faces close up, or brand logos they have no right to show.
- Long paragraphs on a shot: one key word and one short qualifying line.
- Clashing light or colour worlds between back-to-back shots.

## Order of work

1. Put the person's B-roll clips in order on the voice-over, then `RUN captions listen` and correct `words.json`.
2. Show the beat list in Arabic: hook collage, each big word + subline + voice (`mood` or `fact`), and any triptych photos. Get a yes.
3. `RUN scene add ...` for each beat (same `--id shot-01` replaces one).
4. `RUN sound place <project>/shot-cues.json --project <project>`.
5. `RUN hyperframes check --json`, snapshot inside the collage, a word beat, and the triptych, then `RUN hyperframes review "<project>"`.

Grammar adapted from ghost-editor (MIT), see ../credits.md.
