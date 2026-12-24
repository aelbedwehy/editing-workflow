---
name: clean-cut
description: Cuts a talking video into an editable HyperFrames project. Removes long pauses, lists repeated takes, restarts and fillers for the person to choose from, keeps the sound and the word timings, and prepares phone footage (rotated, HEVC, HDR). Use for «شيل السكتات», «شيل الكلام المتكرر», «قص الفيديو», «نضّف الفيديو», «شيل الآآآ», «شيل جملة كذا», «قص من الدقيقة كذا لكذا», «خليه بالطول», jump cuts or a rough cut. For several shorts out of one long video use long-to-shorts.
---

# Clean cut

Silence detection only suggests where a cut can go. What leaves the video is the person's decision: long pauses are shortened, everything else is offered to them by number and removed only when they name it.

## 1. Listen, then plan

```
RUN captions listen <video> -o projects/<name>.words.json
RUN cut plan <video> projects/<name>.words.json -o projects/<name>.cuts.json
```

- The words must come from listening to this exact file. Words from another cut or take give wrong cuts and no error.
- `captions listen` exit code 3: the speech model is a one-time 547 MB download. Ask, then add `--download`.
- Fix obvious spelling in the words file now (change `text` only, keep every entry and its punctuation). The fixes carry into every build.
- `plan` writes `<name>.cuts.txt`, a numbered sentence list with times, and suggestions `x1`, `x2`. It changes no video.

## 2. Ask what to remove

Show the numbered sentences (for a long video, the parts that matter) and the suggestions, in Egyptian Arabic, and ask once. Add your own view: which take is better, which line is chatter. «شيل 4 و7» is `--drop "4,7"`. «السكتات بس» means no `--drop`.

- **They said a line several times?** Recommend one take and say why in a few words: complete first, then fluent, then the later one (people warm up). Lines spoken in one breath stay together: one good run beats the best of each. Never mix halves of two takes.
- Suggestions come from the text. Read each before recommending it: a repeat can be on purpose, and a `noise` item can be a laugh they want.
- Never drop a sentence that carries a «مش», a condition or a setup that a later sentence depends on without saying so.
- Restarts Whisper smoothed over are not listed. If they mention one you cannot see, cut it by time.

## 3. Build

```
RUN cut build projects/<name>.cuts.json --project projects/<name> --drop "4,x2,1:02-1:05"
```

| Option | Use |
| --- | --- |
| `--drop` | Sentence numbers, ranges `7-9`, suggestion ids, or times in the original video |
| `--punch` | Every other clip is zoomed 8% to hide the jump. Offer it when the camera never moves |
| `--pace` | `natural` (default), `tight` for fast shorts, `relaxed` when pauses carry meaning |
| `--force` | Replace clips the person changed in the app. Ask first: their changes are lost |

The project gets one `<video>` per kept piece (sound included, all editable), `words.json` on the new timeline, and a light copy in `assets/source.mp4` (upright, normal colour, steady frame rate, up to about 50 MB a minute). The original is never changed. Say that the copy takes a few minutes for long footage.

## 4. Check the joins

The command measures the audio at every cut. A `CHECK` line means that cut goes through sound, usually because they removed words from flowing speech. Tell them the time and ask them to play it. If a word is clipped, keep the whole sentence or drop more of it. Measurement cannot tell whether a join sounds natural, so their ear decides.

Then run `RUN hyperframes check --json` in the project, snapshot the start and two joins, and open it with `RUN hyperframes review "projects/<name>"`.

## 5. Captions

No second listening. `RUN captions build projects/<name>/words.json --style word-highlight --project projects/<name>`, then paste the mount line as the captions skill says.

Building again (another `--drop`) replaces only the clips: captions and other scenes stay mounted, but their timing is stale. Run `captions build` again and move other scenes to their sentences.

## Wide video to vertical

`build` keeps the shape of the video. To make it 9:16, read where the face is first:

```
RUN cut frame <video> --at "12,1:05" -o projects/<name>.frame.jpg
RUN cut build projects/<name>.cuts.json --project projects/<name> --focus 0.68
```

Open the image: lines mark every 0.1 of the width. `--focus` is the middle of the face. Two people or a moving speaker: `--focus "0.7,1:12=0.3"` switches at 1:12 of the original. Use `--fit` when both people or a screen must stay: the whole picture sits over a soft background. Snapshot every focus change.

One passage only: `RUN cut clip projects/<name>.cuts.json --project projects/<name>-part --sentences "12-19"` (or `--from 2:10 --to 2:55`). On a wide video `clip` turns it vertical; `--wide` keeps it wide. The order of `--sentences "9,3-5"` is the playing order.

## Limits

- Loud music or a noisy room hides pauses: `plan` says so. Cut before adding music.
- Text times near a pause can be a word off; the audio cut itself follows the measured silence.
- One video file at a time. No multi-camera sync, no noise removal.
- A full cut with more than about 150 clips is heavy in the app: work in parts with `cut clip`.
