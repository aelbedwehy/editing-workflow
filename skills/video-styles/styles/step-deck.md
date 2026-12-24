# 9. Step deck

Base id: `video-styles/step-deck`

## Choose it when

A numbered tips reel, checklist, or top-5 breakdown where the speaker walks through 2 to 6 clear steps on camera. Each step opens on a full-screen numbered card, and checklist cards orient the viewer on what is done and what is next. Not for stories without a list or slow essays.

## Look

Editorial numbered deck alternating three flat surfaces with subtle radial studio light and grain: deep navy (`dark`), warm off-white (`light`), and electric blue (`accent`). Giant skewed serif numerals (`Amiri`) behind bold `Alexandria` headlines. Customise once in `<project>/look.json` (`colors.bg`, `colors.panel`, `colors.accent`).

## Captions

`word-stack` or `word-highlight` on the talking-head stretches only. Never build captions over `step-number` or `step-list` cards; build from a filtered copy of `words.json` that drops words spoken during full-screen cards:

```
RUN captions build <project>/words-camera.json --style word-stack --project <project>
```

## Pace

- Open on the speaker's face (hook), then cut to `step-number` on the spoken word that names each step.
- Hold each `step-number` card 1.8 to 3.4 seconds; drop `step-list` once or twice in the middle to show progress.
- Never put two cards with the same `tone` back to back: rotate `--set tone=` `dark`, `light`, `accent`.
- End flat on the speaker's final line or payoff; no filler end card.

## Scenes and tools

| Need | Command |
| --- | --- |
| Chapter card for one step | `RUN scene add step-number --project <dir> --at "الخطوة الأولى" --duration 2.8 --set number=1 --set total=5 --set "title=ابدأ بأقوى لقطة" --set "line=أول ثانيتين هما اللي بيحكموا" --set tone=dark` |
| Checklist with current step lit | `RUN scene add step-list --project <dir> --at "الخطوة التالتة" --duration 4.2 --set "title=5 خطوات لريل سريع" --set current=3 --set tone=light --set "items=اختار فكرة \| اكتب أول جملة \| قص السكتات = بتوفر نص الوقت @الخطوة التالتة \| ركّب الكابشن \| راجع وانشر"` |

Type a plain `|` between items (escaped above only for the table).

- **step-number:** `number` is the giant numeral (`1`..`10`), `total` draws the top progress bar (`0` hides it), `title` is 2 to 5 words, `line` is one short line (may be empty).
- **step-list:** up to 6 steps in `items`. Steps before `current` are ticked; step `current` lights up (optionally on its `@spoken words` anchor and showing `= short detail`); later steps stay dimmed.

## Sound

`RUN sound place <project>/shot-cues.json --project <project>`: whoosh and hit on card entrances, pop when the active step lights up. Optional steady lo-fi bed far under the voice ([sound-effects](../../sound-effects/SKILL.md)).

## Never

- Two cards in a row with the same `tone`.
- Captions over `step-number` or `step-list`.
- Long paragraphs inside a step title or more than 6 items in `step-list`.
- Invented steps or numbers the speaker did not say.

## Order of work

1. `RUN captions listen` on the edited audio and fix `words.json` with them.
2. List the steps in Arabic (number, spoken trigger, title, tone) and get a yes.
3. Add `step-number` for each step and `step-list` at midpoint transitions with `RUN scene add ...`.
4. Build captions for the camera stretches only.
5. Place sounds, run `RUN hyperframes check --json`, inspect snapshots of every card, then review.

Grammar adapted from ghost-editor (MIT), see [credits](../credits.md).
