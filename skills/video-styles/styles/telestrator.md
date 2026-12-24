# 19. Telestrator (freeze and draw)

Base id: `video-styles/telestrator`

## Choose it when

A person on camera, or their own footage, where something in the picture is worth pointing at: a gesture, an object in the hand, a product on the desk, a sports or gameplay moment. Analysis, reviews, «بص على دي». Not for audio-only or a voice over pictures: there is nothing to draw on.

## Look

Their footage plays clean. On the key word it freezes, loses a little colour, and gets a yellow marker ring and arrow, a red zone and one label, then a yellow band wipes back to the video. One accent for drawings, red only for space. The face is never drawn on.

## Captions

`word-highlight` ([captions](../../captions/SKILL.md)). They run over the drawings; labels keep themselves above the caption band.

## Pace

- Plays first, freezes second. Start the video live for at least 2 seconds.
- A freeze is 3 to 5 seconds, one finding: ring, then arrow or zone, then one label of 2 to 4 words.
- 2 to 4 freezes in a short, at least 4 seconds apart. The voice keeps going under them.

## Scenes and tools

| Need | Command |
| --- | --- |
| 1. Freeze with measuring lines | `RUN scene add freeze-draw --project <dir> --at "الكلمة" --duration 4 --set grid=on --set face=30,9,52,31` |
| 2. See the frozen frame | `RUN hyperframes snapshot <dir> --at <freeze start + 1>` |
| 3. Draw on it | `RUN scene add freeze-draw --project <dir> --id shot-01 --set grid=off --set "face=..." --set "marks=..." --set "kicker=خد بالك"` |

`marks` items are split by `|`, all numbers are percent of the frame (x from the left, y from the top):

- `دايرة = x,y,w,h` ring by its centre; `h` may be left out.
- `سهم = x1,y1,x2,y2` from tail to head.
- `منطقة = x,y,w,h` red area by its top left corner: the floor, a table, a wall, a part of a screen.
- `الكلام بتاعك = x,y` any other text is a label, by its centre.
- End an item with `@كلمة` to land it on a spoken word.

Read `face` from the grid picture as x,y,w,h around the whole head and set it for every freeze. Draw what you can see in that frame, never a guess: the three steps above are per freeze. A punch-in or a new cut moves things, so redo step 2 after it.

## Sound

Their voice. `RUN sound place <project>/shot-cues.json --project <project>` puts the freeze click and marker ticks. No music unless they ask.

## Never

- Anything on the face, or a ring on a spot where nothing is.
- A score, percentage, timer or «تحليل» result nobody said.
- Two labels at once, or a label that repeats the caption word for word.
- A freeze on a blink or mid-mouth: move `--at` by a word and snapshot again.

## Order of work

1. Cut, then `RUN captions listen` and correct `words.json`.
2. Show the list: the word each freeze lands on, what gets drawn, the label. Get a yes.
3. Steps 1 to 3 for each freeze (`shot-01`, `shot-02`, ...). `--set tag=...` renames the «وقّف هنا» badge.
4. `RUN captions build ... --style word-highlight`, then sound.
5. `RUN hyperframes check --json`, a snapshot of every freeze with its drawings, then `RUN hyperframes review "<project>"`.

Grammar adapted from ghost-editor (MIT), see ../credits.md.
