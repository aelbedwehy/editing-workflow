# 17. Picture box

Base id: `video-styles/picture-box`

## Choose it when

A short talking head (20 to 45 seconds) with one relatable idea, paradox, or common mistake per line, where a captioned reaction picture next to the speaker lands the joke or point. Not for screen tutorials, data charts, or place lists.

## Look

The speaker stays full screen 100% of the time, completely as shot: no grade, no zoom, no split screen, no full-screen cards. One straight, crisp box sits low on one side, well below the chin, and hard-cuts between captioned pictures as things are mentioned. Use their own pictures or shipped cut-outs (`RUN vox pieces`); never crop a picture's own text.

## Captions

`word-pop` ([captions](../../captions/SKILL.md)), placed just under the chin so it stays above the box on vertical video:

```
RUN captions build <project>/words.json --style word-pop --y 800 --size 0.72 --project <project>
```

Paste the printed `mount` line into `index.html` once. On wide video omit `--y` and `--size` so captions stay along the bottom edge.

## Pace

- Frame 1 is speech with the first picture already in the box (no title card, no lead-in pause).
- Each picture stays 1.2 to 3 seconds (at least 0.8 seconds to read), hard-cutting to the next on its spoken word.
- Leave 1 or 2 short empty-box resets (0.5 to 1.5 seconds) before a turn so the next picture lands as a hit.
- Keep the last 0.4 seconds on the face alone for a clean loop; `picture-box` clears itself there.

## Scenes and tools

| Need | Command |
| --- | --- |
| Up to 6 swapping pictures | `RUN scene add picture-box --project <dir> --at 0 --until "last words" --set "items=الوقت بيجري @0 \| بس نبدأ منين؟ = 1.3 @said words \| أيوة هي دي @said words" --set "pictures=clock \| question \| bulb"` |
| More than 6 pictures | add a second `picture-box` scene starting right where the first one ends |

Type a plain `|` between items (it is escaped above only for the table).

- Each item is `short caption @spoken words` (or `@seconds`). Keep captions 2 to 5 words.
- Add `= seconds` (for example `بس نبدأ منين؟ = 1.3 @said`) or put `- @said` to leave an empty-box pause before the next picture.
- `pictures` takes shipped cut-out names (`RUN vox pieces`) or local image paths, in order.
- `--set side=right` flips the box to the right side; `--set drop=60` nudges it down (`-60` up).

## Sound

Their voice only, or a quiet flat instrumental bed if they ask and own the rights. No SFX: the hard picture cuts carry the punchline.

## Never

- Any zoom, colour filter, card, or B-roll that hides the speaker.
- A box over the eyes, mouth, chin, or captions.
- Pictures of real people, logos, or copyrighted memes they have no right to use.
- Long captions inside the box that shrink below phone-readable size.

## Order of work

1. Lock a tight jump-cut edit starting on the first word, then `RUN captions listen` and correct `words.json`.
2. Show the picture plan in Arabic: spoken word, short caption, picture file or cut-out, and any empty-box pauses. Get a yes.
3. `RUN scene add picture-box ...` (split into two scenes if there are more than 6 pictures).
4. `RUN captions build ... --style word-pop --y 800 --size 0.72` (omit `--y` on wide).
5. `RUN hyperframes check --json`, snapshot inside two pictures, one reset, and the last 0.4 seconds, then `RUN hyperframes review "<project>"`.

Grammar adapted from ghost-editor (MIT), see ../credits.md.
