# 4. Board lesson

Base id: `video-styles/board-lesson`

## Choose it when

Someone teaches: steps, a comparison, a process, a sum, one figure with its meaning. It works with their face beside the board or with the board alone.

## Look

One board for the whole video ([explain-board](../../explain-board/SKILL.md)): `white` for work and tools, `chalk` for a class, `notebook` for personal notes. One accent colour.

- Face visible: `"layout": "top"` on vertical, `"side"` on wide. This is the default: people learn from a person.
- Board alone (`"full"`): for a screen of steps or when there is no camera.

## Captions

Short vertical: `word-highlight`. Long or wide: `line-plate` ([captions](../../captions/SKILL.md)). The board carries 2 to 4 words an item; the captions carry the sentence.

## Pace

- Calm cuts: `--pace natural`, so a point has time to be written.
- One board holds one idea, up to 5 items. A new idea is a new board.
- Face alone between boards. A short has 2 or 3 boards; a lesson about one every minute or two.
- Each item is written as it is said, never before.

## Scenes and tools

`RUN board build <project>/board.json --project <project>`. Its kinds: `steps`, `flow`, `compare`, `number`, `equation`. A real screen or product is shown as a screen recording, not drawn. One collage cutaway ([vox](vox-explained.md)) may open the video; do not mix more than that.

## Sound

The voice. A light `tick` when an item is written, only on the boards that matter, and one `ding` when an answer lands ([sound-effects](../../sound-effects/SKILL.md)). No music under teaching unless they ask.

## Never

- Whole sentences on the board.
- A board over the face, or a board that stays after its point is over.
- Numbers, formulas or facts they did not say or give you.
- Two boards' styles in one video.

## Order of work

1. Cut ([clean-cut](../../clean-cut/SKILL.md)) and correct the words.
2. Outline the boards in Arabic: title and items with the words that trigger each. Get a yes.
3. Look at one frame of the footage to place the face, then build.
4. Captions, then sound.
5. `RUN hyperframes check --json`, snapshot every board when it is full, then `RUN hyperframes review "<project>"`.
