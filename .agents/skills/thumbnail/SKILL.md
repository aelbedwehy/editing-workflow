---
name: thumbnail
description: Makes a finished YouTube thumbnail (1280x720) and a Shorts, Reels or TikTok cover (1080x1920) from a video or a photo, with a title of up to four Arabic words. Picks sharp frames, cuts the person out and draws one of four strong layouts. Use for «اعمل ثمبنيل», «صورة مصغرة», «غلاف للريل», «كوفر للفيديو», «عايز صورة لليوتيوب», «اختار لقطة من الفيديو», thumbnail or cover.
---

# Thumbnail

Show [preview.jpg](../../../skills/thumbnail/preview.jpg) and let them pick a layout by number. If they do not care, use 1.

| # | `--layout` | What it is | Needs |
| --- | --- | --- | --- |
| 1 | `side` | **Default.** Person cut out on one side, title on the other | A person |
| 2 | `top` | Huge title on top, person under it | A person |
| 3 | `full` | The whole picture, title on a dark fade | Any picture |
| 4 | `strip` | The whole picture, title on paper strips | Any picture |

## 1. Get the picture

A photo of theirs is best. From a video:

```
RUN thumb frames <video>
```

Open `sheet.jpg`. You judge what the tool cannot: eyes open, looking at the camera, a mouth and hands that are not mid-blur, and a feeling that fits the title. Open the full `frame-NN.jpg` of your two best to check the eyes, then show the sheet and say which you would take. Use the original footage, not an export with captions burned in.

## 2. Settle the title

At most four words, and fewer is stronger. It adds what the picture does not say, and it promises only what the video delivers. Offer three options if they have none. Pass `--key` with the word that carries the meaning; it gets the colour and the size. Without it the last word does. `"وشك طالع | ضلمة؟"` forces the line break.

## 3. Make it

```
RUN thumb make <picture> --title "وشك طالع ضلمة؟" --key "ضلمة؟"
RUN thumb make <video> --at 12.5 --title "3 غلطات في التصوير" --key "غلطات" --layout top
```

| Option | Use |
| --- | --- |
| `--theme blue\|red\|green\|dark\|yellow\|cream` | Colours. Pick one that stands apart from their clothes |
| `--accent "#2EE6D6"` | Their brand colour on the key word |
| `--flip` | Person and title swap sides |
| `--bg photo` or `--bg <file>` | Behind the cut-out person: their own room blurred, or a picture |
| `--font lalezar` | A rounder, poster-like letter |
| `--face 70,35` | Face centre in percent, when the tool says it could not locate it |
| `--size youtube\|vertical` | Only one of the two |
| `-o <folder>` | Keep several options side by side |

- **Exit code 3:** cutting a person out needs a one-time 170 MB download. Tell them, and after a yes add `--download`. On slow internet it can pass 10 minutes: run it in the background. `full` and `strip` work without it.
- A generated background comes from the codex-images skill, with its own rules. Ask for no text in it and a calm area for the title.

Output: `projects/covers/<name>/youtube-1280x720.png`, `cover-1080x1920.png` and `phone.jpg`.

## 4. Look before you hand over

Open `phone.jpg`: it shows both at 160 px wide, and the tall one cropped as the Instagram grid shows it. If you cannot read the title there at a glance, shorten it. Then open the PNGs: no word across eyes or mouth, the head whole, no odd edge around hair or hands. Fix with another layout, frame, theme or `--flip`, and show them the result.

To move things by hand, add `--project <folder>`: the HyperFrames project of each size is kept there and opens with `RUN hyperframes review "<folder>/vertical"`.

## Limits

- The cut-out is made for people. A product, a screen or a logo: use `full` or `strip`.
- Fine hair, glasses, a microphone or a hand at the edge of the frame can cut badly. Try another frame.
- A tall source on a YouTube thumbnail looks best with `side` or `top`.
- A small or blurry source stays blurry. Frames from 1080p or better look right.
- A picture the tool cannot open (some iPhone HEIC files): ask for a JPG.

Everything runs on their computer. Upload the cover themselves; set it in YouTube Studio, or as the cover while posting the Reel.
