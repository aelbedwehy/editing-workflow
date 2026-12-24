---
name: long-to-shorts
description: Turns one long video (podcast, lecture, interview, long YouTube video) into several vertical shorts. Listens to it, proposes 5 to 8 moments in a table for the person to pick, then cuts, reframes on the face and captions each one. Use for «طلعلي ريلز من البودكاست», «قطّع الفيديو الطويل لشورتس», «عايز كام ريل من المحاضرة», «هات أحسن المقاطع», «حوّل الفيديو ده لشورتس», clips, highlights or repurposing a long video.
---

# Long to shorts

Uses the `cut` tool from [clean-cut](../../../skills/clean-cut/SKILL.md). Read its limits too. Choosing moments is your editorial job: the tool has no idea which part is good.

## 1. Get the video and listen

A local file is best. For a YouTube link, only their own video or one they have permission to reuse:

```
RUN yt-dlp --no-playlist -S "res:1080" --merge-output-format mp4 -o "projects/<name>.mp4" "<url>"
```

If YouTube asks for a sign-in, ask which browser before adding `--cookies-from-browser <browser>`.

```
RUN captions listen <video> -o projects/<name>.words.json
RUN cut plan <video> projects/<name>.words.json -o projects/<name>.cuts.json
```

Tell them first that listening to a long video takes a while: minutes on a recent Mac, much longer on a computer without a strong graphics chip. Run it in the background if you can. Its printout is long; work from the next command's `.cuts.txt`. Exit code 3 means the model download: ask, then `--download`.

## 2. Read all of it, then pick 5 to 8 moments

Read `projects/<name>.cuts.txt` to the end, in parts. Do not choose from the first page.

The test for each moment: **someone who saw nothing else understands it and cares.**

- The first sentence works cold. No «ده», «هو», «زي ما قلنا» or an answer to a question that was cut. Move the start until it does.
- It pays off inside the clip: a story ends, a question is answered, a claim gets its reason.
- A strong opening line: a surprise, a number, a mistake, a disagreement, a specific situation. A greeting or an introduction is not one.
- The meaning survives: keep the condition, the «مش», the «في رأيي». Never build a clip that says what the speaker did not.
- Usually 30 to 75 seconds. A complete idea beats a target length.
- Different ideas, not the same point twice.

Show a table and let them choose by number:

| # | الوقت | أول جملة | ليه تقف لوحدها | المدة |
| --- | --- | --- | --- | --- |
| 1 | 12:30 لـ 13:14 (جمل 214 لـ 226) | «أول عميل خسرته...» | قصة كاملة ليها درس في الآخر | 44 ث |

Quote the opening line from the list; fix only what Whisper clearly misheard. If fewer than five moments really stand alone, show those and say so.

## 3. Cut each pick

Read the face position from two moments inside the pick:

```
RUN cut frame <video> --at "12:35,13:05" -o projects/<name>.frame.jpg
RUN cut clip projects/<name>.cuts.json --project projects/<name>-short-1 --sentences "214-226" --focus 0.68 --pace tight
```

- `--drop "x4,219"` removes a stumble inside the passage. Say what you removed.
- A stronger line later in the passage can open it: `--sentences "224,214-223"`. Only if it still makes sense twice, and tell them.
- Speaker changes: `--focus "0.3,12:52=0.7"` with times from the original. Both must stay visible: `--fit`.
- A wide video becomes 9:16; a vertical one stays as it is.
- Report every `CHECK` line with its time.

## 4. Caption and look

For each short:

```
RUN captions build projects/<name>-short-1/words.json --style word-highlight --project projects/<name>-short-1
```

Paste the mount line it prints into that short's `index.html`, inside the root element after the clips. Correct names, numbers and dialect in the words file first, and ask about what you are unsure of.

Then `RUN hyperframes check --json`, and snapshot one moment in every clip that has a different `--focus`: the face must be in frame and clear of the captions. Do the first short completely and let them see it with `RUN hyperframes review "projects/<name>-short-1"` before making the rest in the same way.

Export only when they ask, with `RUN hyperframes render` from the short's folder. Publishing needs their explicit request.
