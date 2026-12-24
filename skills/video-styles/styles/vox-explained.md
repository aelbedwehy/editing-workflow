# 2. Vox explained

Base id: `video-styles/vox-explained`

## Choose it when

The video explains how or why: a business story, a history, a number, a claim with a source. Two shapes:

- **Full film:** a voiceover or their own voice, collage from first frame to last.
- **Cutaways:** a talking head where 2 to 4 sentences each get 2 to 4 seconds of collage.

Not for emotional or personal moments: keep their face.

## Look

Paper, all the way: saturated grounds with grain, torn newspaper, halftone, printed cut-outs with a pale scissor edge and a real shadow, a torn headline strip that slaps on. `RUN vox` draws all of it ([the builder](../references/collage.md)).

- Ground colour changes with every beat. Red for the problem, cream for the facts, teal for the turn, mustard for numbers, charcoal for the serious line.
- One hero per scene, one to three extras. A scene with seven things says nothing.
- Pictures are literal and simple: money, a clock, a box. If no shipped cut-out fits, use their photo or make one object.

## Captions

`paper-strip` ([captions](../../captions/SKILL.md)). Key words get the marker swipe. The headline is not the caption: it is the 2 to 4 words to remember.

## Pace

- One beat per sentence, 2 to 4 seconds; none over 6.
- Pieces land on their words (`"at"` on the piece). Something moves in the first half second.
- A full film is usually 30 to 90 seconds.

## Scenes and tools

`collage` for most beats. `pair` for «ده ولا ده». `document` for a real article, contract or message, with the key line marked. `photo` for real evidence they own. `number` for the one figure that matters. A list of steps is clearer on a board ([explain-board](../../explain-board/SKILL.md)).

## Sound

The voice leads. Paste `vox-cues.json` into the sound pass: `RUN sound place <project>/vox-cues.json --project <project>`. That command replaces earlier effects, so put any other cues in the same file. No music unless they ask.

## Never

- A number, quote, date or source the script does not have.
- Faces of real or famous people, or logos they have no right to use. A brand name is typed, not drawn.
- Glossy 3D, neon, gradients or glass: it breaks the paper.
- Long text on screen. A document scene is two or three sentences.

## Order of work

1. Lock the script or the cut. Get the voice ([faceless-explainer](faceless-explainer.md) for a voiceover).
2. `RUN captions listen`, then correct `words.json`.
3. Show the beat list: time, ground, headline, pieces. Get a yes.
4. `RUN vox build scenes.json --project <project>`.
5. `RUN captions build ... --style paper-strip`, then sound.
6. `RUN hyperframes check --json`, a snapshot of every beat, then review.

A new voice take or a re-cut means new times: listen again and rebuild.
