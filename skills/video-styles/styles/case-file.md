# 21. Case file

Base id: `video-styles/case-file`

## Choose it when

Putting a habit, a tool, a common mistake or a myth "on file": breaking down why it happens, listing 2 to 4 concrete pieces of evidence, and slamming a verdict on it. Works as cutaways inside a talking-head reel or as a full faceless dossier. Not for gentle personal stories or clean corporate decks.

## Look

Retro risograph print dossier, built to stay visually distinct from Vox collage: deep midnight navy (`#18203f`) cover pages paired with archival cream (`#f4ecdd`) inside evidence sheets, cobalt blue halftone dots (`#2e55d6`), heavy Rubik headlines with crisp misregistered shadow, yellow file-number chips (`#ffc628`) and crimson rubber stamps (`#e8384f`) that slam with a page shake. No torn newspaper scraps, no glossy gradients. Override the inks once in `<project>/look.json`.

## Captions

`word-highlight` on vertical (`line-plate` on wide) ([captions](../../captions/SKILL.md)). Both `case-cover` and `case-page` leave y 1000-1248 open on vertical so captions sit cleanly without covering the exhibit, evidence rows or verdict box.

## Pace

- Open with the speaker live or straight on `case-cover` (3.5 to 4.5 seconds) to name the subject and slam the opening stamp.
- Alternate between the speaker's face (40 to 55 % of the reel) and `case-page` evidence sheets (3.5 to 5 seconds each), cutting on spoken word onsets.
- Use 2 to 3 stamps across a 30-second reel; let the final stamp close the file.

## Scenes and tools

| Beat | Command |
| --- | --- |
| File cover | `RUN scene add case-cover --project <dir> --at "الموبايل" --duration 4.5 --set "title=الموبايل قبل النوم" --set "charge=بيسرق ساعتين كل ليلة" --set number=042 --set picture=phone --set "stamp=ثبتت التهمة"` |
| Evidence page | `RUN scene add case-page --project <dir> --at "أدلة" --duration 5 --set "title=تلت أدلة واضحة" --set "items=ساعتين سكرول @سكرول \| نوم متقطّع @نوم \| تركيز ضايع @تركيز" --set number=042 --set "stamp=دليل مؤكّد" --set "verdict=الحل: ابعد الموبايل قبل النوم بنص ساعة"` |

- `case-cover`: `picture` takes any shipped cut-out name from `RUN vox pieces` (`phone`, `clock`, `money`, `bulb`, `magnifier`, `target`, ...) or a local image file, and prints it as a halftone exhibit inside the mugshot frame.
- `case-page`: up to 4 evidence rows in `items`, split by `|`, each supporting `@spoken words` from `words.json`. Leave `verdict` or `stamp` empty to hide them.

## Sound

The voice leads. `RUN sound place <project>/shot-cues.json --project <project>` adds folder transitions, pops on each evidence row, and heavy stamp hits. No music bed unless asked.

## Never

- Invent case statistics, charges or evidence the speaker did not say.
- Mix torn newspaper or Vox yellow collage backgrounds into a case-file reel.
- Put more than 4 evidence items on one `case-page`: split into a second page instead.

## Order of work

1. Cut the video (or lock the voiceover), then `RUN captions listen` and correct `words.json`.
2. Show the dossier plan in Arabic: case number, cover subject/cut-out, evidence lines, stamp words and timings. Get a yes.
3. Add `case-cover` and each `case-page` with `RUN scene add ...`, keeping the same `number` across the reel.
4. Build `word-highlight` captions and run `RUN sound place <project>/shot-cues.json --project <project>`.
5. `RUN hyperframes check --json`, snapshot the cover and each evidence sheet after its stamp slams, then `RUN hyperframes review "<project>"`.

A new cut changes timings: listen again, update `shots.json`, then `RUN scene build --project <dir>`.

Grammar adapted from ghost-editor (MIT), see ../credits.md.
