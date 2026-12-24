---
name: video-styles
description: 25 numbered looks for a whole video, each with a recipe and ready scenes - talking head, Vox paper collage, faceless, board, YouTube, chat story, phone screen, type only, top 5, charts, news, screen demo, product ad, cinema, polaroid, podcast reel, picture box, b-roll list, freeze and draw, Swiss poster, case file, old paper, hologram, diary, drawn world. Use for «ستايل رقم 12», «وريني الأشكال», «ستايل فوكس», «vox style», «فيديو من غير وشي», «حكاية شات», «توب 5», «إعلان منتج», «اعمله زي خبر», «ضيف كارت», «ضيف مشهد», or when a new video has no saved style.
---

# Video styles

A style is a recipe for the whole video. Read only the one they pick, `styles/<id>.md`, before editing; it names the captions, the pace, the scenes, the sound and the order of work.

## Pick

Show [preview.jpg](../../../skills/video-styles/preview.jpg) and let them answer with a number. If they do not care: a person on camera gets 1, a script with no camera gets 3, a long wide video gets 5. Suggest at most three that fit what they told you, never the whole list.

| # | Style | For |
| --- | --- | --- |
| 1 | [talking-head](../../../skills/video-styles/styles/talking-head.md) | **Default for shorts.** A person on camera, one idea card at a time |
| 2 | [vox-explained](../../../skills/video-styles/styles/vox-explained.md) | Why and how, in paper collage |
| 3 | [faceless-explainer](../../../skills/video-styles/styles/faceless-explainer.md) | A voice over moving pictures |
| 4 | [board-lesson](../../../skills/video-styles/styles/board-lesson.md) | Teaching on a board that writes |
| 5 | [long-form](../../../skills/video-styles/styles/long-form.md) | YouTube and podcasts, wide |
| 6 | [chat-story](../../../skills/video-styles/styles/chat-story.md) | A story told in messages |
| 7 | [clean-os](../../../skills/video-styles/styles/clean-os.md) | Reflective talk, ideas shown as phone moments |
| 8 | [kinetic-words](../../../skills/video-styles/styles/kinetic-words.md) | A voice note becomes a video of type |
| 9 | [step-deck](../../../skills/video-styles/styles/step-deck.md) | Top 5, steps, tips with big numerals |
| 10 | [data-story](../../../skills/video-styles/styles/data-story.md) | Real numbers, charts that draw themselves |
| 11 | [news](../../../skills/video-styles/styles/news.md) | A news-style report that reads with no sound |
| 12 | [screen-demo](../../../skills/video-styles/styles/screen-demo.md) | How to use an app or a site |
| 13 | [product-page](../../../skills/video-styles/styles/product-page.md) | An ad for one product |
| 14 | [cinema-story](../../../skills/video-styles/styles/cinema-story.md) | A true story, slow and dark |
| 15 | [polaroid](../../../skills/video-styles/styles/polaroid.md) | Memories and warm personal talk |
| 16 | [podcast-reel](../../../skills/video-styles/styles/podcast-reel.md) | Two people, one above the other |
| 17 | [picture-box](../../../skills/video-styles/styles/picture-box.md) | A face, with small pictures of what it mentions |
| 18 | [broll-list](../../../skills/video-styles/styles/broll-list.md) | A list over their own shots: places, trips |
| 19 | [telestrator](../../../skills/video-styles/styles/telestrator.md) | Freeze the picture and draw on it |
| 20 | [swiss-poster](../../../skills/video-styles/styles/swiss-poster.md) | Strict poster type, one red |
| 21 | [case-file](../../../skills/video-styles/styles/case-file.md) | A mistake or habit put on trial |
| 22 | [old-paper](../../../skills/video-styles/styles/old-paper.md) | Books, wisdom, history |
| 23 | [hologram](../../../skills/video-styles/styles/hologram.md) | A device or product taken apart |
| 24 | [pov-day](../../../skills/video-styles/styles/pov-day.md) | A day, a trip, a vlog |
| 25 | [drawn-world](../../../skills/video-styles/styles/drawn-world.md) | A metaphor that grows, no footage |

**Their own saved style wins over these** ([my-style](../../../skills/my-style/SKILL.md)). No style fits, or they want a look nobody else has: make them one there. Never edit files in this folder for one person: updates replace them.

One style per video. Borrowing a single scene from another style is fine when a sentence needs it; mixing two whole looks is not.

## An idea that is not on the list

«عايز كلامي يطلع على لافتات محلات», «اعمله زي لعبة قديمة». The 25 are ready-made starts; anything HyperFrames can draw is allowed.

1. Say the idea back in one line and ask only what you cannot guess. Do not offer a number instead.
2. Read the HyperFrames skill (`RUN --paths` prints where) and write the scene as your own composition in the project's `compositions/`, with a plain name such as `shop-signs.html`. Names like `shot-01` belong to the scene tool, which writes over them.
3. Keep what already works: `clean-cut`, `words.json` for timing, captions, ready scenes, `sound place`, their `look.json` colours, and pictures from [media-tools](../../../skills/media-tools/SKILL.md) if they want them.
4. One still with their words and face, then a yes, then the rest. Same checks as any style.
5. They like it? Save it under their name with [my-style](../../../skills/my-style/SKILL.md) or `PREFERENCES.md`, so next time it is one sentence.

Only a real limit is a no: something this computer or these tools cannot do. Say which part, and give the closest version you can make.

## Ready scenes

Most styles are built from scenes that take their words, colours and pictures from you:

```
RUN scene list <style id>
RUN scene show <scene>
RUN scene add <scene> --project <dir> --at "spoken words" --duration 4 --set title="..." --set "points=أول حاجة @spoken words | تاني حاجة"
RUN scene still <scene> --set title="..." --photo frame.jpg -o look.png
```

- `--at` and `--until` are seconds, or words copied from `<dir>/words.json`. In a list, `@` gives an item its own moment and `=` its number or value.
- `show` names every field. Give all of them: a default left in place puts our sample words in their video.
- `scene add` mounts the scene itself and lists it in `shots.json`. `--id shot-02` changes that scene; `RUN scene remove shot-02` takes it out; after a new cut, `RUN scene build` times them all again.
- A card or label that lands on the face: `RUN scene add <scene> --id shot-02 --down 300` moves it 300 px down, `--down=-200` up. Never edit `compositions/shot-*.html` by hand; the next build writes it again.
- Colours come from `<dir>/look.json` (their own style) or `--set accent=#E4572E`.
- Sounds for all scenes are in `shot-cues.json`: `RUN sound place <dir>/shot-cues.json --project <dir>`. Merge other cues into that file first; placing replaces the earlier effects.
- Captions sit at y 1000 to 1248 on vertical. Where a full scene already carries the words, leave captions out of those seconds.

The Vox scenes have a builder of their own: [collage](../../../skills/video-styles/references/collage.md).

## Show before you build

1. The list of moments in Arabic: time, what is said, what appears. A yes.
2. One real still with their words and face. A yes. This is where taste is cheap to change.
3. Build all of it, then one sheet with a still from every scene, before any export. Fix what they name.

Look at each still yourself first: nothing on eyes or mouth, nothing cut at the edge, every word spelled as they said it, no sample text left.

When they correct a choice («الزووم كتير», «مش بحب اللون ده»), fix it and ask once whether it holds for all their videos. If yes, write it in their words in `PREFERENCES.md` or their own style ([editing-workflow](../../../skills/editing-workflow/SKILL.md)).

Sources and licences: [credits.md](../../../skills/video-styles/credits.md).
