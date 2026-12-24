# 16. Podcast reel

Base id: `video-styles/podcast-reel`

## Choose it when

A clip from a two-person podcast, interview or debate recorded on one wide 16:9 camera (or split call), turned into a vertical 9:16 reel with both speakers visible and a punchy quote card for the best line. Not for solo talking-head videos (use talking-head) or screen demos.

## Look

Dark studio frame (`#0e0b11`) with rounded camera windows, subtle dimming on whoever is listening, and two speaker colours: warm amber (`#ffb43a`) for speaker 1 and studio teal (`#52d6c2`) for speaker 2. A shared name band with live equalizer bars lights up as the conversation trades back and forth. `quote-card` pulls the best sentence onto a matching dark studio card with the same speaker colour. Override the brand colours once in `<project>/look.json`.

## Captions

`word-highlight` ([captions](../../captions/SKILL.md)). On vertical `duo-split` clips, place captions over the lower-middle band using `--y 600` (or keep them at the default bottom band on the guest frame if the speaker sits higher). Keep captions off while `quote-card` is on screen, because the quote itself carries the words.

## Pace

- Start straight on the hook or a 3 to 4.5 second `quote-card` teaser, then drop into `duo-split`.
- Switch `turns` inside `duo-split` right on each speaker's first spoken word (`1 @كلمة | 2 @كلمة`) so the lit frame and name badge flip cleanly with the voice.
- End on a sharp punchline or a closing `quote-card` (3.5 to 5 seconds). Total reel: 25 to 60 seconds.

## Scenes and tools

| Beat | Command |
| --- | --- |
| Split speakers | `RUN scene add duo-split --project <dir> --at 0 --until "الكلمة" --set "name1=المضيف" --set "role1=بودكاست" --set "name2=الضيف" --set "role2=الخبير" --set "turns=1 @أول | 2 @رد | 1 @تعليق" --set x1=26 --set y1=27 --set x2=75.5 --set y2=27 --set zoom=140` |
| Hero quote | `RUN scene add quote-card --project <dir> --at "الجملة" --duration 4.5 --set "quote=الفكرة مش إنك *تبدأ بسرعة*، الفكرة إنك متقفش" --set "name=د. سلمى" --set "role=الضيفة" --set "show=بودكاست فكرة • حلقة 14" --set speaker=2` |

- `duo-split`: `x1/y1` and `x2/y2` are each face's centre in percent of the wide recording (from left, from top). Snapshot once to confirm both faces are framed cleanly, then adjust `x1/y1/x2/y2` or `zoom` (120 to 160).
- `quote-card`: wrap key words in `*stars*` to light them up in the speaker's colour. Set `speaker=1` or `2` to match `duo-split`, and optionally pass `--set photo=speaker.jpg` for a portrait avatar.

## Sound

The podcast dialogue leads. Add `RUN sound place <project>/shot-cues.json --project <project>` for subtle transitions into `quote-card` (skip heavy hits during dialogue). Keep music off or very low under `quote-card` only.

## Never

- Put a quote on `quote-card` that nobody actually said in the clip.
- Leave one speaker's face half-cropped or covered by captions.
- Switch speaker highlights randomly: anchor every turn in `turns` to real spoken words from `words.json`.

## Order of work

1. Trim the wide podcast clip to the best 25 to 60 seconds, then `RUN captions listen` and correct `words.json`.
2. Show the plan in Arabic: who is speaker 1 and 2, when turns flip, and which sentence (if any) becomes a `quote-card`. Get a yes.
3. Add `duo-split` with initial `x1/y1/x2/y2`, snapshot once to verify face framing, and refine `zoom` or coordinates if needed.
4. Add `quote-card` for the standout line, build `word-highlight` captions (`--y 600` on vertical `duo-split`), and place sounds.
5. `RUN hyperframes check --json`, snapshot both speakers lit and the quote card, then `RUN hyperframes review "<project>"`.
