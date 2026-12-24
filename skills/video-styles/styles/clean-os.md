# 7. Clean OS

Base id: `video-styles/clean-os`

## Choose it when

A calm talking-head reel or short explainer where abstract ideas map to phone moments: notifications piling up, clearing distractions, searching for an answer, hitting a stall. Works best with the speaker on camera most of the time, cutting to clean phone screens on the turns. Not for hype, fast comedy, or pure screencasts.

## Look

Two worlds that alternate: the presenter's own footage as shot (with calm blur-resolving words on the chest), and crisp phone OS screens (`Alexandria`, cool white or dusk sky, frosted cards, one accent colour). Change the look once in `<project>/look.json` (`colors.accent`, `colors.bg`).

## Captions

`os-words` replaces captions over the footage stretches where it runs. Do not stack `captions build` on top of `os-words`, `os-lock`, or `os-search`. If the reel has camera stretches without `os-words`, build `word-highlight` captions only from a copy of `words.json` covering those stretches:

```
RUN captions build <project>/words-camera.json --style word-highlight --project <project>
```

## Pace

- Keep the speaker on screen 65 to 80% of the reel; phone screens take 20 to 35%.
- Put at least 2 seconds of camera between two phone screens.
- Land every selection, notification, or search turn on its spoken word with `@words` from `words.json`.
- Short words on `os-words`: 1 to 3 words per beat. Use `= مهم` once per thought, `= شطب` only when rejecting an idea.

## Scenes and tools

| Need | Command |
| --- | --- |
| Calm words over footage | `RUN scene add os-words --project <dir> --at "first words" --until "last words" --set "words=مش محتاج @مش \| وقت أكتر = شطب @وقت \| تركيز = مهم @تركيز"` |
| Notifications piling up or clearing | `RUN scene add os-lock --project <dir> --at "said words" --duration 4.5 --set mode=pile --set "items=رسالة: الشغل = تعديل جديد \| تنبيه: الموبايل = البطارية 4%"` |
| Phone search and result or stall | `RUN scene add os-search --project <dir> --at "said words" --duration 5.5 --set "query=إزاي أركز" --set mode=stuck --set percent=97 --set "label=لسه بيحمّل..."` |

Type a plain `|` between items (escaped above only for the table).

- **os-words:** `كلمة = مهم` highlights with phone selection handles; `كلمة = شطب` selects in red then crosses out.
- **os-lock:** `mode=pile` stacks notifications; `mode=clear` swipes them away (`keep=last` keeps the final card, `keep=none` reveals `--set calm="..."`). Prefix an item with `رسالة:` `ايميل:` `فلوس:` `تنبيه:` `ميعاد:` `قلب:` or `فيديو:` to pick its icon.
- **os-search:** `mode=stuck` climbs to `percent` and stalls; `mode=results` shows up to 3 cards (`العنوان = سطر صغير`) and taps the first; `mode=none` shows empty search with `label`.

## Sound

`RUN sound place <project>/shot-cues.json --project <project>`: subtle pops, typing, and clicks on UI turns. Keep music quiet or off unless asked.

## Never

- Real app logos, brand names, or trademarked phone UI passed off as real proof.
- Captions over `os-words`, `os-lock`, or `os-search`.
- Two phone screens back to back without camera between them, or words covering the speaker's face.
- Invented numbers, messages, or claims the speaker did not say.

## Order of work

1. `RUN captions listen <project>/assets/audio.wav -o <project>/words.json` (or from the video), and fix any misheard words with them.
2. List the phone moments in Arabic (time, spoken line, sample, exact text) and get a yes.
3. Add `os-words`, `os-lock`, and `os-search` with `RUN scene add ...` keyed to `words.json`.
4. Add `word-highlight` captions only for bare camera stretches without `os-words`, if any.
5. Place sounds, run `RUN hyperframes check --json`, inspect snapshots of every scene, then review.

Grammar adapted from ghost-editor (MIT), see [credits](../credits.md).
