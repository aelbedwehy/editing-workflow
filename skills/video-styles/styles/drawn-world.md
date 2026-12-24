# 25. Drawn world

Base id: `video-styles/drawn-world`

## Choose it when

There is no footage and the idea is a metaphor or a slow process: hidden work and visible result, growth, what sits under something. One picture carries the whole video. For lists or facts use [faceless-explainer](faceless-explainer.md).

## Look

- One continuous world and one camera that travels through it. Never a row of slides.
- The subject draws itself: roots spread, a trunk rises, leaves fill in. Nothing pops in from nowhere.
- Warm paper light, few colours, one accent for the result.

## Captions

`line-cinema`, from the first word to the moment the world has its own words; leave them out while labels are on screen (`captions build` on the words outside the scene).

## Pace

Calm: one label every 1.5 to 2 seconds, each on its spoken word. 30 to 60 seconds of voice in all. The tree scene is 8 to 14 seconds; open or close the video with it, not both.

## Scenes and tools

| Need | Command |
| --- | --- |
| The tree: seed, roots, fruit, whole picture | `RUN scene add world-tree --project <dir> --at 0 --duration 12 --set opening="..." --set "roots=... @spoken words \| ... @spoken words" --set "fruits=..." --set title="..."` |
| A calm sentence between pictures | `RUN scene add film-line --project <dir> --at "spoken words"` |
| A chart or a process with steps | [data-story](data-story.md), or a `flow` board |
| Another subject than a tree | Copy `samples/world-tree.html` out of this folder into the project's `compositions/`, and draw that subject with the same rules: one world, one camera, strokes with `pathLength="100"`, circles that grow with `attr: { r }`. Show one still before animating it |

Vertical video only.

## Sound

A slow voice: their own is best, otherwise [gemini-media](../../gemini-media/SKILL.md). `whoosh` when the camera dives, one `riser` into the growth, one `impact` on the whole tree (they are in `shot-cues.json`). Quiet music only if they ask.

## Never

- More than three roots and three fruits, or labels over four words.
- A metaphor explained twice, in the picture and again in the voice.
- A result they did not say they reached.

## Order of work

1. Agree on the sentence the picture proves. Write the voice-over ([script-writer](../../script-writer/SKILL.md)).
2. Voice, then `RUN captions listen`.
3. Show the final still with their words: `RUN scene still world-tree --set ... -o <project>/look.png`. Get a yes.
4. `scene add`, captions, sound.
5. `RUN hyperframes check --json`, snapshots at the seed, the roots and the whole tree, then `RUN hyperframes review "<project>"`.

Grammar adapted from ghost-editor (MIT), see ../credits.md.
