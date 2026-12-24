---
name: captions
description: Arabic captions on a video in eight ready styles, word by word for shorts and one big line for long videos. Also turns speech into text with word timings that keep the Egyptian dialect. Use for «اعمل كابشن», «كابشن كلمة بكلمة», «ترجمة تحت الفيديو», «فرّغ الفيديو», «غيّر شكل الكابشن», subtitles, transcription or a caption that is wrong or late.
---

# Captions

Speech to text, corrected with the person, drawn by one command. The result is a normal HyperFrames scene, so every caption stays editable in the desktop app.

## 1. Pick the style

Show the picker image and let them answer with a number. If they do not care, use the default for the format.

| # | Style | Use |
| --- | --- | --- |
| 1 | `word-pop` | Short, fast and loud: one big word at a time |
| 2 | `word-highlight` | **Default for shorts.** The phrase stays, the spoken word lights up |
| 3 | `word-stack` | A hook or key line: the sentence builds up, the key word is huge |
| 4 | `paper-strip` | With the Vox look: torn paper, key words get a marker swipe |
| 5 | `line-clean` | **Default for long videos.** One calm line, no background |
| 6 | `line-plate` | Lessons, screen recordings, busy pictures: the same line on a dark plate |
| 7 | `line-keyword` | The strongest part of a long video: a big line that lights up as it is said |
| 8 | `line-cinema` | Stories and documentaries: classic cream type that fades in |

Shorts: [preview-short.jpg](../../../skills/captions/preview-short.jpg). Long videos: [preview-long.jpg](../../../skills/captions/preview-long.jpg). A vertical video takes 1 to 4 and a wide one 5 to 8 unless they ask otherwise. One style per video; the opening line alone may use another (`--hook`).

## 2. Hear the words

Work on the edited cut, not the raw file: captions follow the timing of what will be watched.

```
RUN captions listen <video> -o <project>/words.json
RUN captions listen <video> -o <project>/words.json --script script.txt
```

- **They have the script?** Save it as a text file and pass `--script`. The caption then uses the script's exact spelling on the heard timing.
- **Exit code 3** means the accurate speech model is missing. Tell them it is a one-time 547 MB download, and after a yes run the same command with `--download`. Do not fall back to the `base` model from setup: it garbles Egyptian speech.
- Another language: `--language en`. The dialect hint is for Arabic only.

## 3. Correct it with them

The command prints the text with times. About one word in four can be wrong on natural Egyptian speech, so never build from it unread. Fix what is obvious from context, then show the text and ask about names, brands and numbers only. Edit `text` in `words.json`; leave `start` and `end` alone. Product names are written in English letters. Setting `"key": true` on a word makes it stand out.

If they paste a corrected version, keep the timing: `RUN captions align <project>/words.json --script corrected.txt`.

## 4. Build

```
RUN captions build <project>/words.json --style word-highlight --project <project>
```

It reads the size from the project, copies the font in, writes `compositions/captions.html` and prints the `mount` line. Paste that line inside the root element of `index.html` as its last child, once. Building again with another style replaces the file and needs no new line.

- `--keywords "840, السوبر ماركت"` chooses the coloured words. Without it, numbers and English names are coloured. Two or three a sentence at most.
- `--hook word-stack` draws only the opening line in that style, then the main style takes over. `--hook-until 3.2` sets where, in seconds.
- `--accent "#E4572E"` matches their brand colour. `--size 0.85` shrinks everything.
- `--y 1040` moves the block on a vertical video (pixels from the top, default 1000).

## 5. Look before you hand over

Run `RUN hyperframes check --json`, then snapshot one moment from the start, middle and end.

- The text must not touch the mouth or chin. Faces sit low in many selfies: move the block with `--y`.
- On vertical video, words stay above y 1248; below it the apps draw their own buttons and text. A warning about the right edge on a wide card is acceptable; text under y 1248 is not.
- Footage with captions already burned in needs a clean source, not a second layer.
- Late or early everywhere by the same amount: the words came from another cut. Listen again to the current one.

Then open the project with `RUN hyperframes review "<project>"`.

## Subtitle file

For YouTube, `RUN hyperframes transcribe <project>/words.json --to srt -o <name>.srt` writes the corrected text as an SRT. Burned captions and the SRT are separate; offer both for long videos.
