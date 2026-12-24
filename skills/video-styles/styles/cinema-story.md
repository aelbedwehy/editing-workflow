# 14. Cinema story

Base id: `video-styles/cinema-story`

## Choose it when

The video is a story with a turn: how something started, what went wrong, a memory, a biography they have the right to tell. Works with a person on camera or a voiceover over pictures. Not for lists, lessons or anything funny and fast.

## Look

A black and white film world with one warm red. The speaker's footage stays in colour, exactly as shot: no filter, grain or dim on their face. Pictures turn black and white by themselves. Each picture shows the noun of its line (their first shop, the letter, the street). Ask for their own photos first; the built-in alley picture is only a placeholder, so replace it or leave the scene out.

## Captions

`line-cinema` over the camera parts. None while a scene of this style is up: the scene carries the words. Make a copy of `words.json` named `words-camera.json`, delete from the copy the words said during scenes, and build from it:

```
RUN captions build <project>/words-camera.json --style line-cinema --project <project>
```

Paste the printed `mount` line into `index.html` once ([captions](../../captions/SKILL.md)). On vertical video it also notes that the style is made for wide video; that is expected.

## Pace

- Hook: `film-title` on the first sentence, 2.5 to 4 seconds.
- `film-print` 2.5 to 4 seconds, `film-line` 1.8 to 3 seconds. Hard cuts, starting on the first word of a sentence.
- One `film-line` per turn («بس»، «وبعدين»، «لحد ما»), 2 or 3 in a whole video at most.
- The payoff is the slowest part: stay on their face, no scene, no effect. End on a hard cut.

## Scenes and tools

| Need | Command |
| --- | --- |
| Opening title over the footage | `RUN scene add film-title --project <dir> --at 0 --until "last words of the hook" --set kicker="حكاية حقيقية" --set title="الأوضة الصغيرة"` |
| Title over a picture, full frame | the same with `--set picture=<photo.jpg>` |
| A thing or place is said | `RUN scene add film-print --project <dir> --at "first words" --until "last words" --set picture=<photo.jpg> --set line="كل حاجة بدأت من" --set word="أوضة صغيرة @أوضة" --set note="شتا 2019"` |
| The turn | `RUN scene add film-line --project <dir> --at "first words" --duration 2.5 --set line="وبعدين" --set word="كل شيء وقف @said word" --set after="في ليلة واحدة" --set after_at=1.5` |

- `word` is 1 to 3 words from the script; `title` up to about 6.
- After `@` in `word`, and in `after_at`: words copied from `words.json` or seconds inside the scene. The hit lands with the word.
- `note`, `after` and `line` may be empty (`--set note=`). A date or place goes there only if they gave it.

## Sound

Their voice all the way. A soft riser and one hit come with the title, a hit with each big word: `RUN sound place <project>/shot-cues.json --project <project>`. A quiet music bed only if they ask and have the right to the track. No effects on captions or during the payoff.

## Never

- A colour filter, grain or vignette on the speaker.
- A picture of a real or famous person they have no right to use, or an archive photo off the internet.
- A date, name or quote the script does not have.
- Two scenes back to back with nothing of the speaker between them, when they are on camera.

## Order of work

1. Lock the cut, then `RUN captions listen` and correct `words.json`.
2. Show the scene list in Arabic: time, scene, its words, its picture. Ask for photos. Get a yes.
3. `RUN scene add ...` for each. The same `--id shot-01` replaces one.
4. `words-camera.json`, then captions.
5. Sound.
6. `RUN hyperframes check --json`, a snapshot inside every scene (`RUN hyperframes snapshot <project> --at 2,5`), then `RUN hyperframes review "<project>"`.

Grammar adapted from ghost-editor (MIT), see ../credits.md.
