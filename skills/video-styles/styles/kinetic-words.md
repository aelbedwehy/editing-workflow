# 8. Kinetic words

Base id: `video-styles/kinetic-words`

## Choose it when

A voice note or voiceover with no camera, where the words are the point: an opinion, a piece of advice, a short argument, a few rules. 15 to 45 seconds. Not when something must be seen (a screen, a product, a place).

## Look

Nothing but type on flat grounds with grain: whole words, huge, one key word per sentence in the second colour. All three samples share four colours, so a brand colour is set once, in `<project>/look.json`: `{ "colors": { "bg": "#1f4fd8" } }`.

## Captions

None. The type on screen is the caption; never build captions over these scenes.

## Pace

- One scene per sentence or clause, 1.5 to 4 seconds, back to back with no gap.
- `words-slam` carries most of it. `words-swap` only where they say «مش كذا، كذا» or «بدل». `words-one` where one word (a price, a name, a verdict) is the sentence.
- Never two scenes in a row with the same ground: rotate `--set ground=` `main`, `dark`, `light` (`words-swap` brings its own).

## Scenes and tools

| Sentence | Command |
| --- | --- |
| Builds up | `RUN scene add words-slam --project <dir> --at 0 --until 3.1 --set "words=فويس نوت @فويس \| هيبقى @هيبقى \| *فيديو* @فيديو"` |
| Not this, that | `RUN scene add words-swap --project <dir> --at 3.1 --until 6.4 --set "lead=إنت مش محتاج" --set "then=إنت محتاج" --set "words=كاميرا @كاميرا \| فكرة @فكرة"` |
| One word | `RUN scene add words-one --project <dir> --at 6.4 --until 8.6 --set word=ببلاش --set "line=ومن غير برامج" --set ground=light` |

- In a `words` list the text before `@` is shown and the words after it are what is said, copied exactly from `words.json`. The line lands on them.
- `words-slam`: up to 6 lines of 1 to 3 words; `*stars*` round the one key word. Shown text may drop filler, never add a claim.
- `--at` and `--until` are seconds here: a scene starts 0.1 s before its first word and ends where the next one starts. The last ends with the voice.

## Sound

Their voice. `scene add` writes the effects: `RUN sound place <project>/shot-cues.json --project <project>`. Music only if they ask, far under the voice ([sound-effects](../../sound-effects/SKILL.md)).

## Never

- Letters moving one by one, or spaced out.
- Pictures, emoji or stock behind the words.
- Two key words in one scene, or a whole paragraph on screen.

## Order of work

1. `RUN ffmpeg -i <note> voice.wav`. Long silences: `RUN ffmpeg -i voice.wav -af "silenceremove=stop_periods=-1:stop_duration=0.35:stop_threshold=-40dB" tight.wav`, and use `tight.wav` from here on.
2. `RUN hyperframes init projects/<name> --resolution portrait --audio voice.wav --skip-transcribe --skip-skills --non-interactive` (`landscape` for wide).
3. `RUN captions listen voice.wav -o projects/<name>/words.json` ([captions](../../captions/SKILL.md)), then correct it with them.
4. Show the beat list in Arabic (seconds, sentence, scene, words on screen) and get a yes.
5. `scene add` in order. Then sound, `RUN hyperframes check --json`, a snapshot of every scene, and `RUN hyperframes review "projects/<name>"`.

A new take or a re-cut means new times: listen again, fix `at` and `until` in `shots.json`, then `RUN scene build --project <dir>`.

Grammar adapted from ghost-editor (MIT), see [credits](../credits.md).
