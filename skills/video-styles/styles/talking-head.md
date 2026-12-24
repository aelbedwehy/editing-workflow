# 1. Talking head

Base id: `video-styles/talking-head`

## Choose it when

A person is on camera and the value is what they say: tips, opinions, a story, a product they explain. This is the default for shorts. Choose another style when the face is not the point.

## Look

- Full-frame footage, lightly corrected ([color-grade](../../color-grade/SKILL.md)). No frame, border, filter or background swap.
- One accent colour for the whole video. Ask for their brand colour; else keep the caption's own.
- Nothing on the eyes or mouth. One thing on screen besides captions, at most.

## Captions

`word-highlight`. For the first sentence alone, add `--hook word-stack`. See [captions](../../captions/SKILL.md).

## Pace

- Starts on the first useful sentence. No greeting, no «النهارده هنتكلم عن».
- Pauses cut with `--pace tight`. A change on screen every 3 to 6 seconds: a punch-in, a card or a cutaway.
- Usually 30 to 75 seconds.

## Scenes and tools

| Need | Tool |
| --- | --- |
| Cut and punch-ins | `RUN cut build <cuts.json> --project <dir> --punch` ([clean-cut](../../clean-cut/SKILL.md)) |
| Idea card (below) | `RUN scene add idea-card` |
| A list or a comparison | `RUN board` with `"layout": "top"` ([explain-board](../../explain-board/SKILL.md)) |
| A picture for a sentence | Their screenshot, or 1 or 2 [vox](vox-explained.md) cutaways |

**Idea card:** the point of this part in 2 to 6 words. One at a time, 3 to 5 seconds, at least 6 seconds apart, only when a new idea starts:

```
RUN scene add idea-card --project <dir> --at "spoken words" --duration 4 --set kicker="أول حاجة" --set text="اسأل العميل الأول"
```

It sits under the chin and above the captions: snapshot it, and if it covers the mouth, lower the punch-in. On wide video it goes to the side away from the face: `--set side=left`.

## Sound

Their voice, clean. A few effects on real events only (a card lands: `pop`), from [sound-effects](../../sound-effects/SKILL.md). Music only if they ask, far under the voice.

## Never

- A card, a sticker and a b-roll at the same moment.
- Zooming on every sentence, or a punch-in that crops the head.
- Stock footage that only decorates the sentence.
- Emoji rain, progress bars, or a follow request they did not ask for.

## Order of work

1. Listen and cut; they approve what leaves.
2. Color, if the footage needs it.
3. Captions.
4. Cards or cutaways: show the list with times, then build.
5. Sound.
6. `RUN hyperframes check --json`, snapshots, `RUN hyperframes review "<project>"`.
