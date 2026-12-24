# 3. Faceless explainer

Base id: `video-styles/faceless-explainer`

## Choose it when

Nobody appears: a voiceover over pictures that move. Lists, «إيه اللي هيحصل لو», how something works, a story with a few turning points.

## Look

One visual world for the whole video, chosen once and shown to them as one still before making the rest:

- **Paper collage** (free): the [vox](vox-explained.md) scenes.
- **Illustrated** (their plan or credits): one flat style for every picture, written once and pasted into every prompt ([media-tools](../../media-tools/SKILL.md) picks the tool and states the price).
- **Their material** (free): screen recordings, screenshots, their own photos.

Layout on 1080x1920, the same in every beat: a short title (2 to 4 words) around y 300 to 450, the picture as the biggest thing on screen, captions in their band (y 1000 to 1248). Below y 1248 only background. No empty band, no tiny diagram as the main picture, no text too small for a phone.

## Hook

- Frame 0 already shows a picture and a big line. Never black, a logo or «أهلا».
- Open on something that happens to the viewer, as a picture you can see: «تخيّل تصحى تلاقي...», not «في كتاب بيقول...».
- Second sentence: a hard cut to the sharper picture. Then the reason to stay: how many points are coming, or the question answered at the end.
- The last line answers the first. [script-writer](../../script-writer/SKILL.md) writes and checks all of this.

## Voice and pace

1. Their own recording is best. Otherwise `RUN gemini voices`, make one line in two or three voices, and let them pick ([gemini-media](../../gemini-media/SKILL.md), or [elevenlabs](../../elevenlabs/SKILL.md)). Say what it costs first.
2. Ask the tool for a fast, clear Egyptian delivery, one take for the whole script.
3. Tighten the pauses: `RUN ffmpeg -i voice.wav -af "silenceremove=stop_periods=-1:stop_duration=0.15:stop_threshold=-40dB" tight.wav`
4. Measure words divided by seconds. Aim for 2.6 to 2.9. Slower: add `atempo=1.1` to the filter, at most 1.15; beyond that make a new take. Never slow a voice down.

A beat is one sentence, 2 to 4 seconds, none over 5.

## Captions

`word-pop` for fast lists, `word-highlight` otherwise, `paper-strip` on the collage look. Build them from the script's spelling: `RUN captions listen tight.wav -o <project>/words.json --script script.txt` ([captions](../../captions/SKILL.md)).

## Scenes and tools

```
RUN hyperframes init projects/<name> --resolution portrait --audio tight.wav --skip-transcribe --skip-skills --non-interactive
```

This makes the project with the voice on the timeline (`--resolution landscape` for wide). Then one picture per beat: `RUN vox build`, `RUN board build`, or images and clips placed as clips with a slow push of 1.0 to 1.08, direction changing from beat to beat. A generated clip is muted and at least as long as its beat.

## Sound

A `whoosh` on changes of picture, a `pop` on a number or a card, one `impact` on the big turn ([sound-effects](../../sound-effects/SKILL.md)). Quiet music is optional. The exported voice should measure about -14 LUFS.

## Never

- A picture that has nothing to do with the sentence being said.
- A mascot or character that changes face between beats. Use one reference picture for all, or no character.
- Fake headlines, fake screenshots, invented statistics.
- Spending on every beat before one still and its price are approved.

## Order of work

1. Script, approved.
2. Voice, approved by ear; tighten and measure.
3. Words.
4. One still in the chosen look, approved; then the rest.
5. Project, pictures on their beats, captions, sound.
6. QA on the exported file ([pre-publish](../../pre-publish/SKILL.md)): watch a contact sheet of one frame a second. Check that captions match the script, no picture freezes, nothing overlaps and no band is empty.
