# 12. Screen demo

Base id: `video-styles/screen-demo`

## Choose it when

They explain an app, a site or a tool, and can give a screenshot or a screen recording of it. Without a real picture of the screen, say so and offer another style: the drawn to-do app in the sample is only a placeholder.

## Look

A blue ground, their screen in a phone or browser window, a big headline, one step card with a number. The camera travels to the spot as it is named, the cursor taps it and a hand-drawn ring closes round it. Set their brand in `bg` and `accent`; keep `accent` bright, it is the ring.

## Captions

`word-highlight`, built after the scenes. The sample leaves their band free.

## Pace

- One spot per spoken step, at least 2 seconds apart, 5 at most in a scene.
- A step card is 2 to 4 words; the headline too.
- Full-frame footage for the hook and the opinion; the screen only while they talk about it.

## Scenes and tools

| Need | Command |
| --- | --- |
| Screen on top, them below | `RUN scene add screen-top --project <dir> --at "<first words>" --until "<last words>" --set screen=shot.png --set title="..." --set "spots=افتح الإعدادات = 50,12 @الإعدادات \| دوس حفظ = 50,88 @حفظ"` |
| Screen fills the frame, face in a circle | Same with `screen-full` (`--set corner=left` moves the circle) |
| A computer screen | Add `--set frame=window` (landscape pictures only) |
| Numbering that continues in the next scene | `--set first=3` |

**Spots.** `name = x,y @spoken words`, `x` and `y` in percent of the picture from its top left. A third number is the zoom (`50,12,1.3`; phone 1.6, window 2 by default). Open the picture to read the spot, then check the ring before building the scene: `RUN scene still screen-top --set screen=shot.png --set "spots=x = 50,12" --time 3 -o check.png`.

**Their face.** `face` is where the face sits from the top of their frame in percent (default 30); wide video also takes `facex`, from the left. Snapshot and adjust if the head is cut.

**A screen recording.** These scenes take pictures only, not video. Take one still per screen that changes, then one scene per still, continuing the numbers with `first`:

`RUN ffmpeg -v error -y -ss 12.5 -i screen.mp4 -frames:v 1 <dir>/assets/step-1.png`

If the movement itself is the point (a drag, a long animation), leave that stretch as a normal full-frame clip in the video and use these scenes around it.

## Sound

`RUN sound place <project>/shot-cues.json --project <project>`: one click per spot. Nothing else unless they ask.

## Never

- A screen with passwords, private messages, other people's names or numbers, or keys. Look at every picture first and ask them to crop or cover.
- Spots guessed without looking at the picture.
- A drawn or generated screen presented as the real app.

## Order of work

1. Lock the cut, then `RUN captions listen` and correct `words.json`.
2. Get the screenshots or the recording. Show the step list: words, picture, spot. Get a yes.
3. `RUN scene add ...` per screen, then `RUN captions build ... --style word-highlight`, then sound.
4. `RUN hyperframes check --json` and a snapshot on every spot: the ring is on the right thing, the face is whole.

Grammar adapted from ghost-editor (MIT), see ../credits.md.
