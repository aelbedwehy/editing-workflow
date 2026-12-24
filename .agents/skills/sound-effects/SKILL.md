---
name: sound-effects
description: Sound that supports the edit, meaning real CC0 effects placed so each one lands on its picture, background music set under the voice, and loudness measured on the exported file. Use for «ضيف مؤثرات صوتية», «حط ساوند إفكت», «صوت مع كل حاجة بتظهر», «ضيف مزيكا في الخلفية», «وقّف المزيكا قبل المفاجأة», «صوت الفيديو واطي», sound effects, sound design, whoosh, pop, riser, room tone or music.
---

# Sound

Two rules come before everything else.

1. **Every sound has a cause on screen.** If nothing appears, moves, is clicked or is typed at that second, there is no sound there.
2. **Too many is worse than none.** About one effect every 3 seconds at most; often 3 to 6 in a whole short.

You cannot hear. Never say it sounds good. You measure, then give the person exact seconds to listen to.

## 1. Find the moments

Read them from the edit; do not guess. `RUN hyperframes timeline --json` lists clip starts; times inside a scene are in its file under `compositions/`. A cut inside footage: `RUN ffmpeg -i <video> -vf "select='gt(scene,0.3)',showinfo" -f null -`. Snapshot any moment you are unsure of.

Then pick the few that matter. Captions get no sounds. A talking head with nothing added gets none.

## 2. Write `<project>/cues.json`

```json
{ "cues": [
  { "at": 2.4, "kind": "pop", "why": "رقم 3 بيظهر" },
  { "at": 8.0, "until": 9.6, "kind": "typing", "why": "الأمر بيتكتب" },
  { "at": 14.2, "kind": "riser", "why": "قبل النتيجة" },
  { "at": 14.2, "kind": "impact", "why": "النتيجة بتظهر" }
] }
```

`at` is the second the picture changes, not where the file should start; the tool moves each file earlier so its peak lands one frame after it. `why` is required.

| kind | Only on |
| --- | --- |
| `whoosh`, `transition` | a scene cut, or a large card moving fast |
| `pop` | a badge, sticker or number landing |
| `click` | a real cursor click on screen |
| `tick` | list lines arriving one by one |
| `typing` | text being typed (needs `until`) |
| `riser` | the climb into the one big reveal; `at` is the reveal itself |
| `impact` | that reveal, once or twice in a film |
| `ding` | something succeeds: a check mark, a done state |
| `room` | a quiet room tone, only where the gaps between voice cuts sound dead (`"at": 0` runs to the end unless `until` says otherwise) |

Repeats of a kind rotate through different recordings by themselves. Optional per cue: `"take": 2` to pick one (`RUN sound list`), `"volume": 0.7` to scale it.

## 3. Place them

```
RUN sound place <project>/cues.json --project <project>
```

It copies the files into `assets/sfx/`, writes the `<audio>` tags into `index.html` on one lane, and prints the moments to listen to. Run it again after any change to `cues.json`; it replaces its own tags and nothing else. `{"cues": []}` removes them all. `--volume 0.7` makes every effect softer.

- Refused as "changed by hand": the person moved or deleted a sound in the desktop app. Keep their work: edit `index.html` directly, or ask before `--replace`.
- Refused as too many: cut cues. `--busy` is only for a person who asked for that after hearing the limit.
- The video was re-cut: every `at` is stale. Re-read the times first.

Run `RUN hyperframes check --json`, open the project with `RUN hyperframes review "<project>"`, and send the person the printed seconds: «اسمع عند 0:06، الصوت جاي مع الكارت؟ عالي؟ مزعج؟» Change what they say.

## Music

Never use a song they do not have the right to use; platforms mute or claim it. Ask where the track came from.

| Source | Good to know |
| --- | --- |
| Their own track | Ask for its licence |
| [Mixkit](https://mixkit.co/free-stock-music/), [licence](https://mixkit.co/license/#musicFree) | Free on YouTube, social and online ads. Not on TV, radio, games or CDs. Download into their project only |
| [YouTube Audio Library](https://support.google.com/youtube/answer/3376882) (inside YouTube Studio) | Made for YouTube; some tracks need a credit line in the description |
| [Pixabay Music](https://pixabay.com/music/), [licence](https://pixabay.com/service/license-summary/) | Free; a track can still draw a Content ID claim, so keep its page link |
| The app's own music library | Added while posting, licensed inside that app only; do not bake it into the file |

Read the licence page on the day; terms change. Then:

```
RUN sound music <track.mp3> --project <project> --credit "title, artist, link, licence" [--drop 14.2] [--from 8] [--no-voice]
```

It measures the track and sets it about 16 dB under a voice, fades in and out and repeats a short track. `--drop` is the second of the reveal: the music stops one second before and returns on it. `--from` skips a slow intro. `--no-voice` for a video nobody talks over. Ask which track; offer two or three, never pick silently.

## Levels and the exported file

Aim for about -14 LUFS with true peak at -1 dBTP or lower (-16 is still fine). This is common practice for Reels, TikTok, Shorts and YouTube, not a rule the apps publish. YouTube turns loud videos down but does not turn quiet ones up.

After an export the person asked for, measure the MP4 itself:

```
RUN hyperframes audio <export.mp4>
```

It prints integrated loudness and true peak. `RUN hyperframes audio --at 14.2 --dir <project>` shows what plays at a second; its per-clip numbers are the file before `data-volume`, so judge the mix only on the export. Too quiet or peaking: `RUN sound level <export.mp4>` writes `<name>-leveled.mp4` with the picture untouched.

Report what was placed, the measured numbers, the music's source, and the seconds to listen to. All bundled effects are CC0 (`sfx/sounds.json`); no credit is required.
