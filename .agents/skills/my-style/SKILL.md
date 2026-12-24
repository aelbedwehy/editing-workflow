---
name: my-style
description: Creates a personal video style from who the person is, their logo, photo, colours or a video they like, shows three looks to choose from, saves the chosen one under their name and applies it to later videos. Use for «اعملّي ستايل باسمي», «ستايل خاص بيا», «خد الألوان من اللوجو», «بستايلي», «عايز شكل ثابت لفيديوهاتي», brand kit or personal style.
---

# My style

Build a reusable personal style from whatever the person brings, prove it on one 3-look sheet, save it outside the workflow folder and apply it to every later video. Everything here runs locally for free.

## 1. Conversation (at most two short questions)

Take whatever they already shared (who they are, audience, logo, photo, colour, reference clip or picture). Never run an interview; ask **at most two short questions** in Egyptian Arabic only for what is missing:
1. Who they are and who watches them (if unknown).
2. What vibe fits them (calm, bold or warm) and whether they have a photo, logo or reference file in `Downloads` to use.

If they say «اسألني», ask those two questions one at a time.

- **When they have nothing:** do not stall. Pick the closest `--mood` (`calm`, `bold` or `warm`) from who they are and who watches them, or omit `--mood` so the three columns span all three moods. Run `RUN style looks` with no `--photo` and no `--colors`; it builds curated contrast-checked palettes and studio previews.
- **Logo or brand picture:** extract real hex colours (ignoring white, black and grey backgrounds):
  `RUN style colors logo.png`
- **Reference video or picture they like:** measure cuts, length and colours first:
  `RUN style study reference.mp4`
  Open `sheet.jpg` and judge type, framing, pacing and mood yourself. Ask what they liked (colour, pace or words). Learn the shape and rhythm only — never copy another creator's brand, logo, face or footage.

## 2. Show three looks and judge first

```
RUN style looks [--photo me.jpg] [--logo logo.png] [--colors "#1B8A7A,#E4572E"] [--name "الاسم"] [--job "الشغل"] [--mood calm|bold|warm]
```

This renders one 3-column sheet (`<presets>/.drafts/looks.jpg`) showing the same four real pieces per look: a caption, an idea card, a full scene and a cover.

**Open and inspect the sheet before showing it to the person.** Check:
- All three columns look unmistakably different (surfaces, fonts, captions, covers).
- Every Arabic word is sharp, unclipped and readable with strong contrast.
- Captions and idea cards sit clear of the eyes, mouth and chin.
- Colours stay true to any logo or hex they gave.

If a column looks cramped, off-brand or generic, adjust `--colors` or `--mood` and re-run before showing it. Then show the sheet and let them pick `1`, `2` or `3`.

## 3. Save to their personal library

```
RUN style save <1|2|3> --as "<name>" --who "<role>" --audience "<who watches>"
```

Writes `modules/<slug>/look.json`, copies any logo to `assets/`, and writes `MODULE.md` under their personal library (`--paths` → `presets`, overridden by `EDITING_PRESETS_HOME`). Never save styles inside the workflow folder: updates overwrite it. Multiple styles (e.g. personal vs work) live side by side in `modules/`.

## 4. Use on later videos («بستايلي»)

- Unsure which style they mean? Run `RUN style list` and ask.
- Apply to a project before building scenes or captions:
  `RUN style use "<name>" --project <project>`
  This writes `<project>/look.json`, copies their logo into `<project>/assets/` and prints the path to `MODULE.md`. Read `MODULE.md` before planning the edit.
- Once `<project>/look.json` exists, `RUN captions build`, `RUN board build`, `RUN scene add` and `RUN vox build` obey it automatically when flags are omitted (explicit flags still win).
- For covers, pass `--look "<name>"` (or `--look <project>/look.json`) to `RUN thumb make`.
- After changing a look on an existing project, run `RUN scene build --project <project>` to refresh scenes.

## 5. Change and learn

```
RUN style edit "<name>" accent=#E4572E captions=word-pop display=rubik board=chalk size=0.9 y=1040 --note "خلّي الكلام أهدى"
```

Every correction the person gives across videos ("make it calmer", "no music", "smaller captions") is written into their `MODULE.md` under `## Rules and corrections` **in their own words**. Never invent preferences they did not state, and keep one-off changes inside that project unless they ask to remember them.

## Recognisable without repeating

- **Fixed across every video:** type (display and body fonts), brand colours, caption style, card and board shape, sound mood.
- **Varying from video to video:** full-screen scenes, pictures and B-roll, shot order, opening hooks and topic headlines.

The saved, learning style workflow is adapted from ghost-editor (MIT); see [credits](../../../skills/video-styles/credits.md).
