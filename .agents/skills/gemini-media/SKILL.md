---
name: gemini-media
description: Egyptian Arabic voice-over, AI pictures, music and short video clips through the person's own Google Gemini API key. Speech has a free tier, everything else is paid. Use for «اعمل فويس أوفر», «صوت مصري يقرا السكريبت», «ولّد صورة بـ Gemini», «اعمل مزيكا للفيديو», «حرّك الصورة دي», «ضيف مفتاح Gemini», Nano Banana, Lyria, Omni or AI Studio.
---

# Gemini media

| | Command | Cost |
| --- | --- | --- |
| Voice-over | `speak` | Free tier with daily limits. Charged if their project has billing |
| Picture | `image` | Billing only. $0.034 for 1K |
| Music | `music` | Billing only. $0.10 a song, $0.04 for 30 s |
| Video | `video` | Billing only. $0.07 a second at 720p |

Tell them before the key: they must be **18 or older**. On the free tier Google may use what they send and **people there may read it**, so no private information, client material or faces. A project with billing is not used that way.

## Key

```
RUN gemini key
RUN gemini key --check
RUN gemini key --billing off
```

The first creates a private file outside the workflow and opens it in TextEdit or Notepad. They get a key at https://aistudio.google.com/apikey, paste it, save and close. Never ask for the key in the chat, and never read, print or copy that file. A new key can take a minute to work. `--check` only says whether it is there.

Google does not tell the tool whether a key is billed. Ask once whether they added a card in AI Studio, then record `--billing on` or `off`.

## Money

Exit code 3 means nothing was sent. Say the price the tool printed, what they get, and for a paid project that the exact balance is in AI Studio under Billing. After a yes, run the same command with `--approved`. The yes covers that one command. A second version is a new price and a new yes.

Speech on a free key runs without asking. Speech prices double on 2027-01-01; the tool already knows.

## Voice-over

```
RUN gemini voices --gender female
RUN gemini speak script.txt -o <project>/assets/voice.wav --voice ar-eg-podcaster-3 --style "warm and relaxed"
```

- Default voice `ar-eg-podcaster-3` (man, low). The choice of voice is theirs: make one short line in two or three voices and let them listen.
- The file is read word for word, so it holds only spoken text. Delivery goes in `--style`, in English. A pause or laugh inside the text is `<short pause>` or `<laugh>`.
- Write product names the way they should sound. Separate ideas with an empty line.
- A long script is recorded in numbered pieces kept in `voice-parts/`. One wrong line: `--redo 2` (same words) or edit the script and run again; only changed pieces are recorded. `--back 2` returns to the earlier take. Run the same `-o` again to rejoin.
- `--lite` uses the cheaper model with its own daily limit.
- Captions on it: `RUN captions listen <project>/assets/voice.wav -o <project>/words.json --script script.txt`.

## Picture, music, video

```
RUN gemini image --prompt-file prompt.txt -o <project>/assets/bg.png --aspect 9:16 --size 2K
RUN gemini image "Change only the wall to dark blue. Keep everything else." --ref photo.jpg -o wall.png
RUN gemini image "A red ceramic mug, studio light" -o mug.png --transparent
RUN gemini music "calm lo-fi beat, instrumental, no vocals" -o <project>/assets/bed.mp3 --short
RUN gemini video "the camera pushes in slowly" --ref bg.png --seconds 5 -o <project>/assets/shot.mp4
```

- Use `--prompt-file` for a long description or one with quotes, `%` or `&` (Windows mangles them).
- Pictures are 1K unless asked. 1K upright is 756x1344, soft when full screen: use `--size 2K` ($0.05) for a full background. `--ref` repeats up to 14 times. How to describe a picture: [prompting guide](../../../skills/codex-images/SKILL.md#prompting).
- `--transparent` gives a real cut-out PNG. A real photo of a person is better cut out for free: `RUN hyperframes remove-background photo.jpg -o cutout.png`.
- Without `--short`, music is a whole song of 45 s or more.
- Video: 3 to 15 s, 9:16 or 16:9, `--res 360p|720p|1080p`. `--ref` is the first frame; add `--last` to say where it ends (then 10 s at most). Try an idea at 360p first. It takes minutes: give the command 10 minutes.
- Uploading a photo of a real person sends their face to Google: say so and ask first.

## When it stops

| Exit | Meaning | Do |
| --- | --- | --- |
| 3 | Needs a yes | As above |
| 4 | Blocked by Google | Change what is asked. Do not reword to sneak past |
| 5 | No billing or no credit | They add credit in AI Studio (usually $5 minimum), or use a free route |
| 6 | Limit reached | Daily limits reset about 10 am Egypt time. Finished voice pieces are kept |
| 7 | No answer | A paid request may have been charged. The tool refuses to send it again without `--again`: check AI Studio usage and ask them first. A finished video only needs the same command |
