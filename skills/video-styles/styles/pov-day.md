# 24. POV day

Base id: `video-styles/pov-day`

## Choose it when

A day in the life, trip, errand, behind-the-scenes, or first-person vlog cut from several short clips (phone, action cam, or smart glasses) with voiceover or on-camera lines. Not for formal explainers, data charts, or studio lessons.

## Look

Natural, ungraded live clips joined by crisp cuts. Over them sits one light editorial vlog layer: dark frosted time/place camera pills with viewfinder corners, white handwritten Playpen titles with a lime accent swish, and tilted instant-photo freeze moments over a darkened blurred frame. Never filter the live clips or place graphics on a face.

## Captions

`word-highlight` ([captions](../../captions/SKILL.md)) on the spoken live clips. Turn captions off during `pov-freeze` and `pov-title` (when `spot=lower`) so the handwritten words own the frame. Copy `words.json` to `words-camera.json`, delete words said during those scenes, and build from it:

```
RUN captions build <project>/words-camera.json --style word-highlight --project <project>
```

Paste the printed `mount` line into `index.html` once.

## Pace

- Start with `pov-title` (2.5 to 4 seconds) naming the day or trip.
- Add `pov-stamp` (2.5 to 4 seconds) whenever the time or location changes (2 to 5 per short).
- Use `pov-freeze` (2.5 to 4 seconds) on the 1 or 2 funniest or most memorable beats.
- Keep live cuts brisk; let the ambient sound and voice carry the rhythm.

## Scenes and tools

| Need | Command |
| --- | --- |
| Handwritten day or chapter title | `RUN scene add pov-title --project <dir> --at 0.2 --duration 3.5 --set "kicker=يوميات · 08:45 ص" --set "title=يوم في وسط البلد"` |
| Time, place and viewfinder overlay | `RUN scene add pov-stamp --project <dir> --at "said words" --duration 3.5 --set "time=11:20 ص" --set "place=المكتب" --set "label=يوم 1"` |
| Freeze a moment into an instant photo | `RUN scene add pov-freeze --project <dir> --at "said words" --duration 3.4 --set "caption=أحلى لحظة في اليوم" --set "sticker=ثبّت اللحظة" --set "stamp=11:20 ص · المكتب"` |

- `pov-stamp` `spot`: `bottom` (default, below the face and above captions), `top-left`, or `top-right` (best for outdoor/walking scenery).
- `pov-title` `spot`: `lower` (default, under the chin), `center` (scenery clips with no face), or `upper` (keeps caption band free).
- `kicker`, `label`, `place`, `sticker`, and `stamp` may be empty (`--set label=`).

## Sound

Their voice and clip ambience lead. `RUN sound place <project>/shot-cues.json --project <project>` adds the camera shutter click on `pov-freeze`, stamp ticks, and title pops. Light music only if they ask and own the rights.

## Never

- Invented times, dates, or place names the user did not give.
- Any stamp or title on a person's eyes or mouth (snapshot and switch `spot` if needed).
- Filters on the live clips, or freezing on a blink or motion blur (nudge `--at` by 0.2s).
- Highlighting a stranger's face in `pov-freeze` without permission.

## Order of work

1. Order and cut the clips into one timeline, then `RUN captions listen` and correct `words.json`.
2. Show the plan in Arabic: day title, time/place stamps, and freeze moments. Confirm real times and places. Get a yes.
3. Add `pov-title`, `pov-stamp`, and `pov-freeze` with `RUN scene add ...`.
4. Snapshot each overlay and freeze to check framing and face clearance; adjust `spot` or `--at` if needed.
5. Build `word-highlight` captions from `words-camera.json`, then run sound.
6. `RUN hyperframes check --json`, then `RUN hyperframes review "<project>"`.

Grammar adapted from ghost-editor (MIT), see ../credits.md.
