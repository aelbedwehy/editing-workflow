---
name: pre-publish
description: The last look at a finished video before it is posted. Measures the MP4, draws the first 3 seconds and the whole film as contact sheets to watch like a stranger with the sound off, then drafts titles, description, hashtags and a first comment as text. Never posts. Use for «بص على الفيديو قبل ما أنزله», «افحص الفيديو», «الفيديو جاهز للنشر؟», «ليه الناس هتقلب», «اكتبلي الكابشن والهاشتاجات بتاعة البوست», pre-publish check or video QA.
---

# Before posting

Four steps in order: measure, look, say what to fix, draft the post. It needs the exported MP4. If there is only a project, say so and ask before exporting.

## 1. Measure

```
RUN check-video <video.mp4> [--for reels|tiktok|shorts|youtube]
```

Without `--for`, a tall video is judged as a Reel and a wide one as long YouTube. Pass it when they named the app. It writes `report.txt`, `first-3s.jpg` and `whole.jpg` into `<name>-check/` next to the video (`--out <folder>` changes that).

It checks shape and size, length, frame rate, codec, loudness and true peak, silent stretches, black screens, a picture that stops changing, missing sound and an empty first frame. It does not judge the words, the spelling, lip sync, or whether anyone will like it.

## 2. Look, with the sound off

Open **both images** with your image tool. Never report on a video you have not looked at. Times are stamped in seconds and read left to right. The dashed yellow box is not in the video: the apps put their buttons and text outside it.

You know what this video means; a stranger does not. If you can start a helper with no memory of this work, give it only the two images and these questions. Otherwise answer them as someone whose thumb is already moving:

- **Frame 0:** would I stop for this? Is there a face, a result or one big line, or only a person about to speak?
- **First second:** with no sound, what is this about? If the picture cannot say, the hook text is missing.
- **Proof:** if the video has a real before/after, number or result, is it in the first 2 seconds? Never suggest inventing one.
- **Text:** all inside the box? Readable on a phone? Covering a mouth or eyes? Spelled right? More than one thing shouting at once? The right edge of the lower half is where like and share sit.
- **Where I leave:** name the second, and what is on screen there: the same framing for too long, words that add nothing new, a list with no number showing where we are.
- **The promise:** when is it paid? After that, is there still a reason to stay, and does the ending land or just stop?

Check doubts at full size: `RUN ffmpeg -ss <s> -i <video> -frames:v 1 <out.jpg>`. If `words.json` exists, read the opening line and find where the promise is paid. A black or still stretch may be intended: say what you saw and ask.

## 3. Report

Give the Arabic report from the tool as it is, then your own notes: at most 3 changes, the one that matters most first, each with a second and one concrete action. «عند 0:00 مفيش كلام على الشاشة، نحط "3 غلطات" فوق». Say what you did not check: you watched stills, not motion, and heard nothing.

No percentages, scores or view predictions. You cannot know them.

Offer to fix, do not fix unasked. After any change, export again and run step 1 on the new file.

| Finding | Fix |
| --- | --- |
| Too quiet, too loud, peaking | `RUN sound level <video.mp4>`, then check the `-leveled` file |
| No sound or silent track | The video element needs `data-has-audio="true"`, or an `<audio>` is missing; export again |
| Wrong shape | Rebuild the project at 1080×1920 (or 1920×1080). Never stretch |
| Black or empty start | Trim it, or have the first picture and hook text on screen at 0 |
| Still picture | Cut it, or add a punch-in or a card (see the video-styles and sound skills) |
| Low frame rate, odd codec | Export with `--fps 30` as a normal MP4 |

## 4. Draft the post (text only)

Ask which app if unknown. Write in the video's own dialect, from what the video really says:

- 3 title options, short, each a different angle (a question, a result, a mistake).
- A description: the first line works on its own, then 1 to 3 short lines.
- 3 to 5 hashtags about this subject. No unrelated popular ones.
- A first comment that asks one easy, real question.

Save it as `post.txt` in the check folder and show it in the chat. Claim nothing the video does not show, and add no link or offer they did not give you.

**Never post, schedule, upload or send it**, even with a connected account. Publishing needs their explicit request for that exact post, and this skill does not do it.
