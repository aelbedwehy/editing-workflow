# 22. Old paper

Base id: `video-styles/old-paper`

## Choose it when

A reflective talk, book takeaway, lesson, or story with depth. Works on camera with paper cutaways or voiceover-only from start to finish. Not for fast tech demos, product promos, or comedy.

## Look

Aged parchment, printed book pages on dark wood, ink engraving plates, torn paper strips with tape, and a red pencil that underlines the key line in stepped stop-motion beats. Speaker footage stays natural as shot: never add sepia or grain to the face.

## Captions

`line-cinema` ([captions](../../captions/SKILL.md)). On `old-page`, captions may stay on (the caption band stays clear). While `old-plate` is up, turn captions off: copy `words.json` to `words-camera.json`, delete the words said during `old-plate` scenes, and build from it:

```
RUN captions build <project>/words-camera.json --style line-cinema --project <project>
```

Paste the printed `mount` line into `index.html` once.

## Pace

- Deliberate and calm: stepped landings, continuous slow push on holds.
- `old-plate`: 3.5 to 5.5 seconds. Drop the torn label on its spoken noun.
- `old-page`: 5 to 7 seconds. Start the red pencil on the first spoken words of `key`.
- On camera: 2 to 4 paper scenes per short, returning to the face on personal lines.

## Scenes and tools

| Need | Command |
| --- | --- |
| Engraved plate with torn label | `RUN scene add old-plate --project <dir> --at "first words" --duration 5 --set "title=الجذور قبل الثمر @الجذور" --set "line=اللي مش شايفه هو اللي شايلك" --set "number=لوحة ١"` |
| Plate from a cut-out or their photo | the same with `--set picture=money` (from `RUN vox pieces`) or `--set picture=<photo.jpg>` |
| Printed book page with red pencil | `RUN scene add old-page --project <dir> --at "first words" --duration 6 --set "head=الباب التالت" --set "number=٤٧" --set "before=..." --set "key=الجملة المهمة @أول كلمة" --set "after=..." --set "note=دي الخلاصة"` |

- Leave `picture` empty on `old-plate` for the built-in oak engraving; any cut-out or photo is redrawn as an ink engraving automatically.
- `title` on `old-plate`: 2 to 4 words. `key` on `old-page`: 4 to 10 words they really say.
- `line`, `number`, `note`, `head`, `before`, `after` may be empty (`--set note=`).

## Sound

Their voice leads. `RUN sound place <project>/shot-cues.json --project <project>` adds the page settle and torn-label pop. A quiet piano or acoustic bed only if they ask and own the rights.

## Never

- Sepia, parchment texture, or any filter on the speaker's face.
- Invented quotes, book titles, or page numbers they did not say.
- More than one underlined idea per `old-page`, or long titles on `old-plate`.
- Unlicensed stock photos or famous people's portraits in `picture`.

## Order of work

1. Lock the cut or voiceover, then `RUN captions listen` and correct `words.json`.
2. Show the beat list in Arabic: time, scene (`old-plate` or `old-page`), words, and picture. Get a yes.
3. `RUN scene add ...` for each beat, anchoring `title` or `key` with `@said words`.
4. Build `line-cinema` captions from `words-camera.json`, then run sound.
5. `RUN hyperframes check --json`, snapshot each scene, then `RUN hyperframes review "<project>"`.

Grammar adapted from ghost-editor (MIT), see ../credits.md.
